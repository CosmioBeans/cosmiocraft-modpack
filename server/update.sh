#!/usr/bin/env bash
# Updates a CosmioCraft server (mods, NeoForge, quest book) to the newest release, or to the one asked for.
#
#   ./update.sh                  update to the newest release (while the server runs: at its next start)
#   ./update.sh --check          show what an update would change, and change nothing
#   ./update.sh --version 1.2.0  update, or go back, to that release
#   ./update.sh --yes            don't ask anything (for timers and scripts)
#   ./update.sh --rollback       undo the last update
#   ./update.sh --from FILE      use a release .tar.gz that is already on this machine
#
# With a system service made by install.sh, run <service>-update as root instead (same options). Settings (how to
# stop and start the server, backups) are in cosmiocraft/settings.conf, which explains each one.
#
# An update never stops or starts the server. It downloads the release and every changed mod and gun pack and checks
# each file's checksum. When the server is stopped, it puts the new files in right away. When the server is running,
# the files wait in cosmiocraft/pending and go in at the server's next start, before the game starts: start.sh, or the
# system service's start, runs this release's copy of the script with --at-start. Either way, everything an update
# replaces (and a copy of the world) is kept in a backup folder, and an update that fails part-way is undone. Mods and
# gun packs the server's owner added (not part of the pack) are left alone.
set -Eeuo pipefail   # -E: the ERR trap below also covers failures inside functions
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { sed -n '2,12p' "$SCRIPT_DIR/update.sh" | sed 's/^# \{0,1\}//'; exit "$1"; }

SERVER_DIR=; PHASE=fetch; CHECK=0; YES=0; WANT=; FROM=; INSTALL=0; HAVE_LOCK=0; AT_START=0
while [ $# -gt 0 ]; do
  case $1 in
    --server-dir) SERVER_DIR=${2:?}; shift ;;
    --check) CHECK=1 ;;
    --yes|-y) YES=1 ;;
    --version) WANT=${2:?}; WANT=${WANT#v}; shift ;;
    --from) FROM=${2:?}; shift ;;
    --rollback) PHASE=rollback ;;
    --apply) PHASE=apply ;;          # internal: apply the release this copy of the script came with
    --install) INSTALL=1 ;;          # internal: first run, from install.sh
    --have-lock) HAVE_LOCK=1 ;;      # internal
    --at-start) AT_START=1 ;;        # internal: from start.sh or the service's start, as this release's copy in
                                     # cosmiocraft/pending: puts this waiting update in before the server starts
    -h|--help) usage 0 ;;
    *) printf 'Unknown option: %s\n\n' "$1" >&2; usage 2 ;;
  esac
  shift
done
[ -n "$SERVER_DIR" ] || die "run this through the update.sh in the server folder."
case $FROM in ''|/*) ;; *) FROM="$(pwd -P)/$FROM" ;; esac
SERVER_DIR=$(cd "$SERVER_DIR" && pwd -P)
cd "$SERVER_DIR"   # the commands in settings.conf run in the server folder
TOOL="$SERVER_DIR/cosmiocraft"
[ -d "$TOOL" ] || die "$SERVER_DIR has no cosmiocraft folder. Install the server with install.sh first."

# Root never runs the updater in a folder that another account owns: that account can change these very files.
if [ "$(id -u)" = 0 ]; then
  owner=$(folder_owner "$SERVER_DIR"); owner=${owner%%:*}
  [ "$owner" = root ] || die "$SERVER_DIR belongs to $owner, so run this as $owner, not as root.
   With a system service made by install.sh, run /usr/local/sbin/<service>-update as root instead: it runs the
   update as $owner and only stops and starts the service itself."
fi
load_settings "$TOOL/settings.conf"

# Under <service>-update (made by install.sh), this runs as the server's account, and stopping the service (for
# --rollback) is asked of that command, which does it as root. It reads one "stop", "start" or "say TEXT" line from
# COSMIOCRAFT_CONTROL/request and answers with the exit status in COSMIOCRAFT_CONTROL/reply.
CONTROL=${COSMIOCRAFT_CONTROL:-}
if [ -n "$CONTROL" ]; then
  svc=${COSMIOCRAFT_SERVICE:-the service}
  CFG_STOP_COMMAND="systemctl stop $svc"; CFG_START_COMMAND="systemctl start $svc"; CFG_CONSOLE_COMMAND="$svc-console"
fi
server_command() {   # server_command stop|start|say [TEXT]
  if [ -n "$CONTROL" ]; then
    local rc=
    printf '%s %s\n' "$1" "${2-}" > "$CONTROL/request" && IFS= read -r rc < "$CONTROL/reply" || return 1
    [ "$rc" = 0 ]
  else
    case $1 in
      stop) sh -c "$CFG_STOP_COMMAND" ;;
      start) sh -c "$CFG_START_COMMAND" ;;
      say) sh -c "$CFG_CONSOLE_COMMAND \"\$@\"" sh "say ${2-}" ;;
    esac
  fi
}
read_env "$RELEASE_DIR/pack/release.env" PACK
: "${PACK_NAME:?}" "${PACK_VERSION:?}" "${PACK_REPOSITORY:?}" "${PACK_NEOFORGE_VERSION:?}"

# An update that waits for the server's next start: its release (pending/<pack name>), its checked downloads
# (pending/files), and last pending/ready, which says it is complete.
PENDING="$TOOL/pending"
pending_version() { [ ! -f "$PENDING/ready" ] || sed -n 's/^version=//p' "$PENDING/ready" | head -n 1; }
clear_pending() { rm -f "$PENDING/ready"; rm -rf "$PENDING"; }   # the ready file first: a start never takes part of it
# Whether the system service puts a waiting update in at its start: the drop-in file install.sh makes (1.3.0 and
# later) gives it that step.
service_has_start_step() { systemctl show -p ExecStartPre --value "${COSMIOCRAFT_SERVICE:-}" 2>/dev/null | grep -q -- --at-start; }

# At the start: only this release's copy in cosmiocraft/pending puts itself in, only once it is complete, and never
# into a server that is already running. Whatever happens, the server starts afterwards.
if [ "$AT_START" = 1 ]; then
  [ -f "$PENDING/ready" ] || exit 0
  [ "$RELEASE_DIR" = "$(cd "$PENDING/$PACK_NAME" 2>/dev/null && pwd -P)" ] ||
    die "only the update that waits in cosmiocraft/pending goes in at the start."
  ! server_running || die "the server is already running. The downloaded update waits for its next start."
  PHASE=apply; YES=1
fi

# Only one update at a time. The lock is handed on when this script runs the next release's copy of itself (exec: the
# same process, so the process id in the lock stays right). The dashboard starts, stops and backs up nothing while
# the lock is there.
if [ "$HAVE_LOCK" = 0 ] && ! take_lock "$TOOL/lock"; then
  [ "$AT_START" = 0 ] || die "another update is running, so the server starts without the downloaded update."
  die "another update is running. (If one was interrupted and this message stays, remove the folder $TOOL/lock and run this again.)"
fi

# At the start, a system service may keep /tmp read-only (ProtectSystem=strict without PrivateTmp): the work folder is
# in the server's own cosmiocraft folder then.
if [ "$AT_START" = 1 ]; then WORK=$(mktemp -d "$TOOL/work.XXXXXX"); else WORK=$(mktemp -d "${TMPDIR:-/tmp}/cosmiocraft.XXXXXX"); fi
# shellcheck disable=SC2329  # run by the EXIT trap below
cleanup() {
  rm -rf "$WORK" "$TOOL/staging" "$TOOL/incoming"   # incoming: the release this update came with (copied to release)
  # A downloaded update gets one try at the start: if it didn't go in, it doesn't hold up every start after this one.
  [ "$AT_START" = 0 ] || clear_pending
  drop_lock "$TOOL/lock"
}
trap cleanup EXIT

GIVE_UP="Nothing was changed."   # what stop_server says when the server won't stop
stop_server() {
  step "Stopping the server"
  if [ -n "$CFG_STOP_COMMAND" ]; then
    server_command stop || warn "The stop command failed: $CFG_STOP_COMMAND"
    can_see_server || return 0
  elif can_see_server; then
    note "Stop it now: type stop in its console. Waiting for it to close..."
  else
    ask_yes_no "Stop the server now (type stop in its console). Has it stopped?" y || die "the server wasn't stopped. $GIVE_UP"
    return 0
  fi
  local i=0
  while server_running; do
    i=$((i + 1))
    [ $i -le 600 ] || die "the server is still running after 10 minutes. $GIVE_UP"
    sleep 1
  done
  note "Stopped."
}

# How the server is started again: the service, or start.sh.
start_hint() { if [ -n "$CONTROL" ]; then printf 'systemctl start %s' "$svc"; else printf './start.sh'; fi; }

# start.sh, for a server without a system service (the folder has update.sh from install.sh then), written only when
# it differs; install.sh writes it for a new install.
set_start_files() {
  [ -z "$CONTROL" ] && [ -f "$SERVER_DIR/update.sh" ] || return 0
  start_script "$PACK_NAME" > "$WORK/start.sh"
  if [ -f "$SERVER_DIR/start.sh" ] && cmp -s "$WORK/start.sh" "$SERVER_DIR/start.sh"; then return 0; fi
  if [ -f "$SERVER_DIR/start.sh" ]; then note "Updated start.sh."
  else note "Made start.sh, which starts the server from now on (it puts a waiting update in first)."; fi
  cat "$WORK/start.sh" > "$SERVER_DIR/start.sh.new" && chmod 755 "$SERVER_DIR/start.sh.new" &&
    mv -f "$SERVER_DIR/start.sh.new" "$SERVER_DIR/start.sh"
}

# Puts back what the update in backup folder $1 changed, newest change first. Carries on past a step that fails, and
# skips anything the update hadn't got to (see the manifest note further down).
restore_backup() {
  local bk=$1 line kind value
  sed '1!G;h;$!d' "$bk/manifest" > "$WORK/undo"
  while IFS= read -r line; do
    kind=${line%%=*}; value=${line#*=}
    case $kind in
      added) rm -f "$SERVER_DIR/mods/$value" ;;
      moved) # still in mods/ when the move didn't finish (the new file of the same name is already gone)
             if [ -e "$bk/mods/$value" ] && [ ! -e "$SERVER_DIR/mods/$value" ]; then
               mv "$bk/mods/$value" "$SERVER_DIR/mods/$value" || warn "couldn't put back mods/$value"
             fi ;;
      added_file) rm -f "${SERVER_DIR:?}/$value" ;;   # a gun pack: <folder>/<file>
      moved_file) if [ -e "$bk/packfiles/$value" ] && [ ! -e "$SERVER_DIR/$value" ]; then
                    mkdir -p "$SERVER_DIR/${value%/*}"
                    mv "$bk/packfiles/$value" "$SERVER_DIR/$value" || warn "couldn't put back $value"
                  fi ;;
      mirror) rm -rf "${SERVER_DIR:?}/$value"
              if [ -e "$bk/mirror/$value" ]; then mv "$bk/mirror/$value" "$SERVER_DIR/$value" || warn "couldn't put back $value"; fi ;;
      file) cp -p "$bk/files/$value" "$SERVER_DIR/$value" || warn "couldn't put back $value" ;;
      created) rm -f "${SERVER_DIR:?}/$value" ;;
      release) if [ -d "$bk/release" ]; then
                 rm -rf "$TOOL/release"; mv "$bk/release" "$TOOL/release" || warn "couldn't put back the previous release files"
               fi ;;
    esac
  done < "$WORK/undo"
  if [ -f "$bk/state" ]; then cp "$bk/state" "$TOOL/state"; else rm -f "$TOOL/state"; fi
  printf 'rolled_back=%s\n' "$(date '+%Y-%m-%d %H:%M:%S')" >> "$bk/manifest"
}

# This server's backup folders, oldest first: cosmiocraft-<date>_<time> folders whose manifest names this server
# folder, or names none (backups made by 1.0.0 and 1.0.1). Other servers may share BACKUP_DIR.
our_backups() {
  local d s
  for d in "$CFG_BACKUP_DIR"/cosmiocraft-[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]_[0-9][0-9]-[0-9][0-9]-[0-9][0-9]; do
    [ -f "$d/manifest" ] || continue
    s=$(sed -n 's/^server=//p' "$d/manifest" | head -n 1)
    if [ -z "$s" ] || [ "$s" = "$SERVER_DIR" ]; then printf '%s\n' "$d"; fi
  done
}

# Keeps the newest KEEP_BACKUPS of this server's backups, counting the one this update made ($BK).
prune_backups() {
  local all=() d extra i=0
  while IFS= read -r d; do [ "$d" = "${BK:-}" ] || all+=("$d"); done < <(our_backups)
  extra=$(( ${#all[@]} - CFG_KEEP_BACKUPS + 1 ))
  while [ $i -lt $extra ]; do
    rm -rf "${all[$i]}" || warn "couldn't remove the old backup ${all[$i]}"
    i=$((i + 1))
  done
}

# ------------------------------------------------------------------ rollback

if [ "$PHASE" = rollback ]; then
  BK=
  while IFS= read -r d; do grep -q '^rolled_back=' "$d/manifest" || BK=$d; done < <(our_backups)
  [ -n "$BK" ] || die "there is no update to undo in $CFG_BACKUP_DIR."
  from=$(sed -n 's/^from=//p' "$BK/manifest"); to=$(sed -n 's/^to=//p' "$BK/manifest")
  if [ "$from" = none ]; then
    step "Undoing the install of $PACK_NAME $to ($BK)"
    note "This takes out what the install put in: the pack's mods, NeoForge's start files and the quest book."
  else
    step "Undoing the update from $from to $to ($BK)"
  fi
  waiting=$(pending_version)
  [ -z "$waiting" ] || note "The downloaded update to $PACK_NAME $waiting, which waits for the server's next start, is dropped as well."
  [ "$YES" = 1 ] || ask_yes_no "Put the server's files back as they were before?" y || die "nothing was changed."
  # The files can't change under a running server, so it is stopped, and left stopped.
  running=0
  if server_running || ! can_see_server; then running=1; stop_server
  elif [ -n "$CONTROL" ]; then server_command stop >/dev/null 2>&1 || true   # one waiting to restart after a crash
  fi
  clear_pending
  restore_backup "$BK"
  if [ "$from" = none ]; then note "Done: the server's files are as they were before the install. ./update.sh installs the pack again."
  else note "Done: the server has $from's files again."; fi
  [ ! -f "$BK/world.tar.gz" ] || note "The world as it was before is in $BK/world.tar.gz (not put back: to restore it, stop the server, rename the world folder, and unpack this in the server folder)."
  if [ "$from" != none ] && { [ $running = 1 ] || [ -n "$CONTROL" ]; }; then note "The server stays stopped. $(start_hint) starts it again."; fi
  exit 0
fi

# ------------------------------------------------------------------ fetch: get the release to apply

if [ "$PHASE" = fetch ]; then
  if [ -z "$FROM" ]; then
    if [ -n "$WANT" ]; then
      version=$WANT
    else
      version=$(fetch "https://api.github.com/repos/$PACK_REPOSITORY/releases/latest" - 2>/dev/null |
        grep -o '"tag_name": *"[^"]*"' | head -n 1 | sed 's/.*"v\{0,1\}\([^"]*\)"$/\1/') || true
      [ -n "$version" ] || die "couldn't ask GitHub for the newest release. Check the internet connection. (GitHub also
   turns away a machine that has asked too often in the last hour; to skip asking, name the release: --version X.Y.Z.)"
    fi
    if [ "$version" = "$PACK_VERSION" ]; then
      PHASE=apply   # already this release: check that the server matches it
    else
      # A new major version can need a new world, so it's never installed without asking.
      if [ -z "$WANT" ] && [ "$CHECK" = 0 ] && [ "${version%%.*}" != "${PACK_VERSION%%.*}" ]; then
        notes="https://github.com/$PACK_REPOSITORY/releases/tag/v$version"
        [ "$YES" = 0 ] || die "$PACK_NAME $version is a new major version, which may need a new world, so it isn't
   installed without asking. Read its release notes ($notes), then update with --version $version."
        warn "$PACK_NAME $version is a new major version, which may need a new world. Its release notes: $notes"
        ask_yes_no "Update to it?" n || die "nothing was changed."
      fi
      step "Downloading $PACK_NAME $version"
      base="https://github.com/$PACK_REPOSITORY/releases/download/v$version"
      fetch "$base/SHA256SUMS" "$WORK/SHA256SUMS" 2>/dev/null || die "there is no release $version (or GitHub can't be reached)."
      want=$(sed -n "s/^\([0-9a-f]\{64\}\)  $PACK_NAME-$version\.tar\.gz\$/\1/p" "$WORK/SHA256SUMS")
      [ -n "$want" ] || die "release $version has no $PACK_NAME-$version.tar.gz."
      fetch_checked "$base/$PACK_NAME-$version.tar.gz" "$WORK/release.tar.gz" 256 "$want"
      FROM="$WORK/release.tar.gz"
    fi
  fi
  if [ "$PHASE" = fetch ]; then
    rm -rf "$TOOL/incoming"; mkdir -p "$TOOL/incoming"
    tar -xzf "$FROM" -C "$TOOL/incoming" || die "couldn't unpack $FROM."
    next="$TOOL/incoming/$PACK_NAME/server/update.sh"
    [ -f "$next" ] || die "$FROM isn't a $PACK_NAME release."
    args=(--apply --have-lock --server-dir "$SERVER_DIR")
    [ "$CHECK" = 0 ] || args+=(--check)
    [ "$YES" = 0 ] || args+=(--yes)
    rm -rf "$WORK"; trap - EXIT
    exec bash "$next" "${args[@]}"
  fi
fi

# ------------------------------------------------------------------ apply: bring the server in line with this release

OLD_VERSION=$(sed -n 's/^version=//p' "$TOOL/state" 2>/dev/null | head -n 1 || true)
sed -n 's/^mod=//p' "$TOOL/state" 2>/dev/null > "$WORK/old" || : > "$WORK/old"
cut -f1 "$RELEASE_DIR/pack/server-mods.tsv" > "$WORK/new"
if [ -n "$OLD_VERSION" ] && [ "$OLD_VERSION" != "$PACK_VERSION" ]; then step "$PACK_NAME $OLD_VERSION -> $PACK_VERSION"
else step "$PACK_NAME $PACK_VERSION"; fi
note "Server folder: $SERVER_DIR"

# Mods: download what's missing or different; take out the pack's old mods; leave everything else alone.
mkdir -p "$SERVER_DIR/mods"
: > "$WORK/get"; : > "$WORK/remove"; : > "$WORK/theirs"
keep=0; bytes=0
while IFS=$'\t' read -r file sha512 size url name; do
  case $file in *.jar) ;; *) die "this release lists a mod file that isn't a .jar: $file" ;; esac
  case $file in */*|.*) die "this release lists a mod file with a folder in its name: $file" ;; esac
  allowed_url "$url" || die "this release downloads $file from a site the pack doesn't use: $url"
  if [ -f "$SERVER_DIR/mods/$file" ] && [ "$(sha 512 "$SERVER_DIR/mods/$file")" = "$sha512" ]; then
    keep=$((keep + 1))
  else
    printf '%s\t%s\t%s\t%s\t%s\n' "$file" "$sha512" "$size" "$url" "$name" >> "$WORK/get"
    bytes=$((bytes + size))
    [ ! -f "$SERVER_DIR/mods/$file" ] || printf '%s\n' "$file" >> "$WORK/remove"   # same name, different file
  fi
done < "$RELEASE_DIR/pack/server-mods.tsv"
for f in "$SERVER_DIR"/mods/*.jar; do
  [ -f "$f" ] || continue
  f=${f##*/}
  grep -Fxq -- "$f" "$WORK/new" && continue
  if grep -Fxq -- "$f" "$WORK/old"; then printf '%s\n' "$f" >> "$WORK/remove"; else printf '%s\n' "$f" >> "$WORK/theirs"; fi
done
gets=$(wc -l < "$WORK/get" | tr -d ' '); removes=$(wc -l < "$WORK/remove" | tr -d ' ')

# The pack's files in other folders (pack/server-packs.tsv: folder, file, SHA-512, size, URL, name): gun packs, which
# Timeless and Classics Zero reads from tacz/. Downloaded and checked like the mods. Only a file the pack put there
# itself (a packfile= line in cosmiocraft/state) is ever taken out; the files TaCZ writes there and the server owner's
# own gun packs stay.
sed -n 's/^packfile=//p' "$TOOL/state" 2>/dev/null > "$WORK/old-packs" || : > "$WORK/old-packs"
: > "$WORK/new-packs"; : > "$WORK/get-packs"; : > "$WORK/remove-packs"
pack_keep=0; pack_bytes=0
if [ -f "$RELEASE_DIR/pack/server-packs.tsv" ]; then
  while IFS=$'\t' read -r folder file sha512 size url name; do
    case $folder in ''|.*|*[!A-Za-z0-9._-]*) die "this release names a folder that isn't a plain folder name: $folder" ;; esac
    case $file in *.zip) ;; *) die "this release lists a pack file that isn't a .zip: $file" ;; esac
    case $file in */*|.*) die "this release lists a pack file with a folder in its name: $file" ;; esac
    allowed_url "$url" || die "this release downloads $file from a site the pack doesn't use: $url"
    printf '%s/%s\n' "$folder" "$file" >> "$WORK/new-packs"
    if [ -f "$SERVER_DIR/$folder/$file" ] && [ "$(sha 512 "$SERVER_DIR/$folder/$file")" = "$sha512" ]; then
      pack_keep=$((pack_keep + 1))
    else
      printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$folder" "$file" "$sha512" "$size" "$url" "$name" >> "$WORK/get-packs"
      pack_bytes=$((pack_bytes + size))
      [ ! -f "$SERVER_DIR/$folder/$file" ] || printf '%s/%s\n' "$folder" "$file" >> "$WORK/remove-packs"   # same name, different file
    fi
  done < "$RELEASE_DIR/pack/server-packs.tsv"
fi
while IFS= read -r path; do
  case $path in /*|*/*/*|.*|*/.*|*..*) continue ;; */*.zip) ;; *) continue ;; esac   # only what this script wrote
  grep -Fxq -- "$path" "$WORK/new-packs" && continue
  [ ! -f "$SERVER_DIR/$path" ] || printf '%s\n' "$path" >> "$WORK/remove-packs"
done < "$WORK/old-packs"
pack_gets=$(wc -l < "$WORK/get-packs" | tr -d ' '); pack_removes=$(wc -l < "$WORK/remove-packs" | tr -d ' ')

# Folders the pack owns outright (the quest book): replaced as a whole when this release's copy differs from the one
# the server last got, or the folder is missing. The live copy isn't compared: FTB Quests saves the book back in its
# own layout.
: > "$WORK/mirrors"
while IFS= read -r path || [ -n "$path" ]; do
  path=${path%$'\r'}
  case $path in ''|/*|*..*) continue ;; esac
  last="$TOOL/release/pack/server-files/$path"
  if [ -e "$SERVER_DIR/$path" ] && [ -e "$last" ] && diff -rq "$RELEASE_DIR/pack/server-files/$path" "$last" >/dev/null 2>&1; then
    continue
  fi
  printf '%s\n' "$path" >> "$WORK/mirrors"
done < "$RELEASE_DIR/pack/server-mirror.txt"
mirrors=$(wc -l < "$WORK/mirrors" | tr -d ' ')

# Settings the pack sets in mods' config files (pack/settings.json, "server" and "server_other"). A value the server's
# owner changed is kept: only a value that is missing, or still what the pack last set (remembered in
# cosmiocraft/state), is changed. The lists are read with the unit separator in place of tabs, because bash joins
# empty tab-separated fields (a TOML section of "" is the top of the file). $WORK/settings has one line per change:
# kind, file, section or path or key, key or separator, value, name, why.
US=$(printf '\037')
same_setting() {  # kind, a, b: JSON values compare as JSON, the others ignoring case
  if [ "$1" = json ]; then json_same "$2" "$3"
  else [ "$(printf '%s' "$2" | tr '[:upper:]' '[:lower:]')" = "$(printf '%s' "$3" | tr '[:upper:]' '[:lower:]')" ]; fi
}
: > "$WORK/settings"; : > "$WORK/setting-state"
if [ -f "$RELEASE_DIR/pack/server-settings.tsv" ]; then
  while IFS=$US read -r file section key value why || [ -n "$file" ]; do
    why=${why%$'\r'}
    case $file in ''|/*|*..*) continue ;; esac
    printf 'setting=%s|%s|%s\t%s\n' "$file" "$section" "$key" "$value" >> "$WORK/setting-state"
    if now=$(toml_get "$SERVER_DIR/$file" "$section" "$key"); then
      [ "$now" != "$value" ] || continue
      last=$(grep -F -- "setting=$file|$section|$key"$'\t' "$TOOL/state" 2>/dev/null | head -n 1 | cut -f2-) || true
      if [ -n "$last" ] && [ "$now" != "$last" ]; then
        note "Kept the server's own setting: $key = $now in $file"
        continue
      fi
    fi
    printf '%s\n' "toml$US$file$US$section$US$key$US$value$US$key$US$why" >> "$WORK/settings"
  done < <(tr '\t' "$US" < "$RELEASE_DIR/pack/server-settings.tsv")
fi
# The JSON and plain files' settings (server-other-settings.tsv: kind, file, path or key, separator, value, why).
if [ -f "$RELEASE_DIR/pack/server-other-settings.tsv" ]; then
  while IFS=$US read -r kind file target separator value why || [ -n "$kind" ]; do
    why=${why%$'\r'}
    case $file in ''|/*|*..*) continue ;; esac
    case $kind in
      json) names=$(json_path_names "$target"); name=$(printf '%s' "$names" | tr '\t' '.')
            now=$(json_get "$SERVER_DIR/$file" "$names") && got=0 || got=$? ;;
      lines) name=$target; now=$(lines_get "$SERVER_DIR/$file" "$target") && got=0 || got=$? ;;
      *) continue ;;   # a kind of a later release
    esac
    printf 'setting=%s|%s\t%s\n' "$file" "$name" "$value" >> "$WORK/setting-state"
    case $got in
      0) ! same_setting "$kind" "$now" "$value" || continue
         last=$(grep -F -- "setting=$file|$name"$'\t' "$TOOL/state" 2>/dev/null | head -n 1 | cut -f2-) || true
         if [ -n "$last" ] && ! same_setting "$kind" "$now" "$last"; then
           note "Kept the server's own setting: $name = $now in $file"
           continue
         fi ;;
      1) ;;
      2) warn "Left $file as it is: something on the way to $name isn't a JSON object, so $name can't be set."; continue ;;
      *) warn "Left $file as it is: it isn't valid JSON, so $name can't be set."; continue ;;
    esac
    printf '%s\n' "$kind$US$file$US$target$US$separator$US$value$US$name$US$why" >> "$WORK/settings"
  done < <(tr '\t' "$US" < "$RELEASE_DIR/pack/server-other-settings.tsv")
fi
settings=$(wc -l < "$WORK/settings" | tr -d ' ')

# NeoForge: installed when its start files are missing, or when the server last got another version (going back to
# an older release leaves the newer one's files in place, and run.sh would still start that one).
need_neoforge=0
[ -f "$SERVER_DIR/libraries/net/neoforged/neoforge/$PACK_NEOFORGE_VERSION/unix_args.txt" ] || need_neoforge=1
last_neoforge=$(sed -n 's/^neoforge=//p' "$TOOL/state" 2>/dev/null | head -n 1) || true
[ -z "$last_neoforge" ] || [ "$last_neoforge" = "$PACK_NEOFORGE_VERSION" ] || need_neoforge=1

note "Mods: $keep up to date, $gets to add or replace ($(( (bytes + 1048575) / 1048576 )) MB), $removes to take out."
[ "$pack_keep$pack_gets$pack_removes" = 000 ] || note "Gun packs: $pack_keep up to date, $pack_gets to add or replace ($(( (pack_bytes + 1048575) / 1048576 )) MB), $pack_removes to take out."
[ "$mirrors" = 0 ] || note "Pack files to replace: $(paste -sd ' ' "$WORK/mirrors")"
[ "$settings" = 0 ] || note "Settings to change: $(awk -F"$US" '{ printf "%s%s in %s", (NR > 1 ? "; " : ""), $6, $2 }' "$WORK/settings")"
[ "$need_neoforge" = 0 ] || note "NeoForge $PACK_NEOFORGE_VERSION to install."
if [ -s "$WORK/theirs" ]; then
  note "Not part of the pack, left in place:"
  sed 's/^/     /' "$WORK/theirs"
fi

finish_release() {  # the release that was just applied becomes the server's current one
  if [ "$RELEASE_DIR" = "$TOOL/incoming/$PACK_NAME" ] || [ "$RELEASE_DIR" = "$PENDING/$PACK_NAME" ]; then
    if [ -d "$TOOL/release" ]; then
      if [ -n "${BK:-}" ]; then printf 'release=yes\n' >> "$BK/manifest"; mv "$TOOL/release" "$BK/release"
      else rm -rf "$TOOL/release"; fi
    fi
    # A copy: this script runs from there, and some systems can't move a folder with an open file in it. The one in
    # incoming or pending goes at the end.
    cp -Rp "$RELEASE_DIR" "$TOOL/release"
  fi
  { printf 'version=%s\nneoforge=%s\n' "$PACK_VERSION" "$PACK_NEOFORGE_VERSION"
    sed 's/^/mod=/' "$WORK/new"; sed 's/^/packfile=/' "$WORK/new-packs"; cat "$WORK/setting-state"; } > "$TOOL/state.new"
  mv -f "$TOOL/state.new" "$TOOL/state"
}

# The server list's message names the release when the owner put "CosmioCraft 1.2.3" in it (see motd_stamp). The
# game reads server.properties when it starts, so a running server shows it from its next start (and writes its own
# copy back over it if /whitelist on or off is used before then).
stamp_motd() {
  motd_stamp "$SERVER_DIR/server.properties" "$PACK_NAME" "$PACK_VERSION" "$WORK/server.properties" || return 0
  if [ -n "${BK:-}" ] && ! grep -Fxq -- "file=server.properties" "$BK/manifest"; then
    mkdir -p "$BK/files"; cp -p "$SERVER_DIR/server.properties" "$BK/files/server.properties"
    printf 'file=%s\n' server.properties >> "$BK/manifest"
  fi
  cat "$WORK/server.properties" > "$SERVER_DIR/server.properties"   # in place: the owner and permissions stay
  note "Server list message: now names $PACK_NAME $PACK_VERSION"
}

if [ "$gets$removes$pack_gets$pack_removes$mirrors$settings$need_neoforge" = 0000000 ]; then
  if [ "$CHECK" = 0 ]; then finish_release; stamp_motd; clear_pending; set_start_files; fi
  note "Nothing to change: the server already matches $PACK_NAME $PACK_VERSION."
  exit 0
fi
if [ "$CHECK" = 1 ]; then
  cut -f1 "$WORK/get" | sed 's/^/   + /'
  sed 's/^/   - /' "$WORK/remove"
  cut -f1,2 "$WORK/get-packs" | tr '\t' '/' | sed 's/^/   + /'
  sed 's/^/   - /' "$WORK/remove-packs"
  waiting=$(pending_version)
  [ -z "$waiting" ] || note "$PACK_NAME $waiting is downloaded already, and goes in at the server's next start."
  note "Check only: nothing was changed."
  exit 0
fi

# The server is never stopped for an update. While it runs, the update waits for its next start; at the start itself,
# at the install, and while the server is stopped, it goes in now. When this machine can't show which programs are
# running, the server is taken to be running.
later=0
if [ "$AT_START" = 0 ] && [ "$INSTALL" = 0 ] && { server_running || ! can_see_server; }; then later=1; fi
if [ $later = 1 ] && [ -n "$CONTROL" ] && ! service_has_start_step; then
  die "the service $svc is running, and it has no step yet that puts an update in at its start (the installer of
   $PACK_NAME 1.3.0 and later adds it). Nothing was changed. To update it now: stop the service
   (systemctl stop $svc), run this again, run the installer of the new release once as root
   (bash $TOOL/release/server/install.sh), and start the service."
fi
if [ "$YES" = 0 ] && [ "$INSTALL" = 0 ]; then
  if [ $later = 1 ]; then question="The server is running: download the update now, to go in at the server's next start?"
  else question="Update the server now?"; fi
  ask_yes_no "$question" y || die "nothing was changed."
fi

# Every file is downloaded and checked before anything changes: into pending/next for an update that waits (it becomes
# pending/files once complete), or into staging for one that goes in now. What an earlier download left in
# pending/files is used when it is the right file.
if [ $later = 1 ]; then DL="$PENDING/next"; rm -f "$PENDING/ready"; else DL="$TOOL/staging"; fi
rm -rf "$DL"; mkdir -p "$DL"
# get_file URL NAME 256|512 HEX LABEL: puts a file this update needs in $DL/NAME.
get_file() {
  local earlier="$PENDING/files/$2"
  if [ -f "$earlier" ] && [ "$(sha "$3" "$earlier")" = "$4" ]; then mv -f "$earlier" "$DL/$2"; return 0; fi
  note "$5"
  fetch_checked "$1" "$DL/$2" "$3" "$4"
}
# missing < NAMES: how many of these paths under pending/files aren't there yet, which is what is left to download.
missing() {
  local n=0 name
  while IFS= read -r name; do [ -f "$PENDING/files/$name" ] || n=$((n + 1)); done
  printf '%s' "$n"
}
if [ "$gets" != 0 ]; then
  m=$(cut -f1 "$WORK/get" | missing)
  if [ "$m" = 1 ]; then step "Downloading 1 mod"; elif [ "$m" != 0 ]; then step "Downloading $m mods"; fi
  n=0
  while IFS=$'\t' read -r file sha512 size url name; do
    n=$((n + 1)); get_file "$url" "$file" 512 "$sha512" "[$n/$gets] $name"
  done < "$WORK/get"
fi
if [ "$pack_gets" != 0 ]; then
  m=$(cut -f1,2 "$WORK/get-packs" | tr '\t' '/' | missing)
  if [ "$m" = 1 ]; then step "Downloading 1 gun pack"; elif [ "$m" != 0 ]; then step "Downloading $m gun packs"; fi
  n=0
  while IFS=$'\t' read -r folder file sha512 size url name; do
    n=$((n + 1)); mkdir -p "$DL/$folder"
    get_file "$url" "$folder/$file" 512 "$sha512" "[$n/$pack_gets] $name"
  done < "$WORK/get-packs"
fi
if [ "$need_neoforge" = 1 ]; then
  JAVA=$(find_java "${PACK_SERVER_JAVA:-21}") || die "NeoForge needs Java ${PACK_SERVER_JAVA:-21} or newer, and none was found. Install it (Eclipse Temurin from adoptium.net, for example) and run this again."
  allowed_url "$PACK_NEOFORGE_INSTALLER_URL" || die "this release downloads NeoForge from a site the pack doesn't use: $PACK_NEOFORGE_INSTALLER_URL"
  get_file "$PACK_NEOFORGE_INSTALLER_URL" neoforge-installer.jar 256 "$PACK_NEOFORGE_INSTALLER_SHA256" "NeoForge $PACK_NEOFORGE_VERSION installer"
fi

if [ $later = 1 ]; then
  if [ "$RELEASE_DIR" != "$PENDING/$PACK_NAME" ]; then rm -rf "${PENDING:?}/$PACK_NAME"; cp -Rp "$RELEASE_DIR" "$PENDING/$PACK_NAME"; fi
  rm -rf "$PENDING/files"; mv "$DL" "$PENDING/files"
  printf 'version=%s\nfrom=%s\nsince=%s\n' "$PACK_VERSION" "$OLD_VERSION" "$(date '+%Y-%m-%d %H:%M:%S')" > "$PENDING/ready"
  set_start_files
  step "Ready for the next start"
  note "$PACK_NAME $PACK_VERSION is downloaded and checked, and the server keeps running. The update goes in at the"
  if [ -n "$CONTROL" ]; then
    note "service's next start, before the game starts: systemctl restart $svc, or the dashboard's restart."
  else
    note "server's next start with ./start.sh, before the game starts."
    case $CFG_START_COMMAND in ''|*start.sh*) ;;
      *) warn "START_COMMAND in settings.conf doesn't run start.sh, so a start with it doesn't put the update in." ;;
    esac
  fi
  exit 0
fi
# Whatever waited in pending/files is in staging now, and the update that waited is this one or one this replaces. At
# the start, this release itself is still in pending: it moves to cosmiocraft/release once the update is in.
if [ "$AT_START" = 1 ]; then rm -f "$PENDING/ready"; else clear_pending; fi
[ -z "$CONTROL" ] || server_command stop >/dev/null 2>&1 || true   # a service waiting to restart after a crash stays stopped

STAMP=$(date +%Y-%m-%d_%H-%M-%S)
BK="$CFG_BACKUP_DIR/cosmiocraft-$STAMP"
mkdir -p "$BK"
printf 'server=%s\nfrom=%s\nto=%s\n' "$SERVER_DIR" "${OLD_VERSION:-none}" "$PACK_VERSION" > "$BK/manifest"
[ ! -f "$TOOL/state" ] || cp "$TOOL/state" "$BK/state"

# From here on, a failure or Ctrl+C puts the old files back. Each manifest line is written before its change, except
# for a folder moved into the backup, which is written once the move is done.
# shellcheck disable=SC2329  # run by the trap below
failed() {
  trap - ERR INT TERM HUP; set +e
  warn "The update stopped part-way. Putting the old files back."
  restore_backup "$BK"
  [ "$AT_START" = 0 ] || warn "The update to $PACK_NAME $PACK_VERSION didn't go in. The server starts with the files it had; the updater downloads the update again."
  die "the update didn't finish, and was undone. What it replaced is in $BK."
}
trap failed ERR INT TERM HUP

level=$(property "$SERVER_DIR/server.properties" level-name); level=${level:-world}
if [ "$CFG_BACKUP_WORLD" = yes ] && [ -d "$SERVER_DIR/$level" ] && [ "$INSTALL" = 0 ]; then
  step "Backing up the world ($(du -sh "$SERVER_DIR/$level" | cut -f1))"
  tar -czf "$BK/world.tar.gz" -C "$SERVER_DIR" "$level"
fi

step "Updating"
if [ "$need_neoforge" = 1 ]; then
  mkdir -p "$BK/files"
  for f in run.sh run.bat user_jvm_args.txt; do
    if [ -f "$SERVER_DIR/$f" ]; then cp -p "$SERVER_DIR/$f" "$BK/files/$f"; printf 'file=%s\n' "$f" >> "$BK/manifest"
    else printf 'created=%s\n' "$f" >> "$BK/manifest"; fi
  done
  note "Installing NeoForge $PACK_NEOFORGE_VERSION (a minute or two)..."
  if ! (cd "$TOOL/staging" && "$JAVA" -Djava.io.tmpdir="$WORK" -jar neoforge-installer.jar --installServer "$SERVER_DIR" > neoforge.log 2>&1); then
    tail -n 20 "$TOOL/staging/neoforge.log" >&2; false
  fi
  [ ! -f "$BK/files/user_jvm_args.txt" ] || cp -p "$BK/files/user_jvm_args.txt" "$SERVER_DIR/user_jvm_args.txt"
  [ -f "$SERVER_DIR/libraries/net/neoforged/neoforge/$PACK_NEOFORGE_VERSION/unix_args.txt" ]
  rm -f "$SERVER_DIR/installer.log" "$SERVER_DIR"/neoforge-*-installer.jar.log
  note "NeoForge installed."
fi
while IFS= read -r f; do
  mkdir -p "$BK/mods"
  printf 'moved=%s\n' "$f" >> "$BK/manifest"; mv -f "$SERVER_DIR/mods/$f" "$BK/mods/$f"
done < "$WORK/remove"
while IFS=$'\t' read -r file _; do
  printf 'added=%s\n' "$file" >> "$BK/manifest"; mv -f "$TOOL/staging/$file" "$SERVER_DIR/mods/$file"
done < "$WORK/get"
[ "$gets$removes" = 00 ] || note "Mods: $gets added or replaced, $removes taken out (kept in the backup)."
while IFS= read -r path; do
  mkdir -p "$BK/packfiles/${path%/*}"
  printf 'moved_file=%s\n' "$path" >> "$BK/manifest"; mv -f "$SERVER_DIR/$path" "$BK/packfiles/$path"
done < "$WORK/remove-packs"
while IFS=$'\t' read -r folder file _; do
  mkdir -p "$SERVER_DIR/$folder"
  printf 'added_file=%s/%s\n' "$folder" "$file" >> "$BK/manifest"; mv -f "$TOOL/staging/$folder/$file" "$SERVER_DIR/$folder/$file"
done < "$WORK/get-packs"
[ "$pack_gets$pack_removes" = 00 ] || note "Gun packs: $pack_gets added or replaced, $pack_removes taken out (kept in the backup)."
while IFS= read -r path; do
  if [ -e "$SERVER_DIR/$path" ]; then mkdir -p "$BK/mirror/$(dirname "$path")"; mv "$SERVER_DIR/$path" "$BK/mirror/$path"; fi
  printf 'mirror=%s\n' "$path" >> "$BK/manifest"
  mkdir -p "$SERVER_DIR/$(dirname "$path")"
  cp -R "$RELEASE_DIR/pack/server-files/$path" "$SERVER_DIR/$path"
  note "Replaced $path"
done < "$WORK/mirrors"
while IFS=$US read -r kind file a b value name why; do
  # Each file once: a copy before its first change, or a note that this update made it.
  if grep -Fxq -e "file=$file" -e "created=$file" "$BK/manifest"; then :
  elif [ -f "$SERVER_DIR/$file" ]; then
    mkdir -p "$BK/files/$(dirname "$file")"; cp -p "$SERVER_DIR/$file" "$BK/files/$file"; printf 'file=%s\n' "$file" >> "$BK/manifest"
  else
    printf 'created=%s\n' "$file" >> "$BK/manifest"
  fi
  case $kind in
    toml) toml_set "$SERVER_DIR/$file" "$a" "$b" "$value" ;;
    json) json_set "$SERVER_DIR/$file" "$(json_path_names "$a")" "$value" ;;
    lines) lines_set "$SERVER_DIR/$file" "$a" "$b" "$value" ;;
  esac
  note "Setting: $why"
done < "$WORK/settings"
stamp_motd
finish_release
trap - ERR INT TERM HUP

set_start_files
prune_backups
if [ "$AT_START" = 1 ]; then
  note "Done: $PACK_NAME $PACK_VERSION is in; what it replaced is in $BK. The server starts now."
  note "If the server doesn't start, an update with --rollback puts the previous files back."
elif [ "$INSTALL" = 0 ]; then
  note "Done: $PACK_NAME $PACK_VERSION; what it replaced is in $BK. The server wasn't running, and $(start_hint) starts it."
  note "If the server doesn't start, an update with --rollback puts the previous files back."
  if [ -n "$CONTROL" ] && ! service_has_start_step; then
    note "The service has no step yet that puts an update in at its start: the installer of this release adds it, once,"
    note "as root: bash $TOOL/release/server/install.sh"
  fi
fi
exit 0
