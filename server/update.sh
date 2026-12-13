#!/usr/bin/env bash
# Updates a CosmioCraft server (mods, NeoForge, quest book) to the newest release, or to the one asked for.
#
#   ./update.sh                  update to the newest release (asks before it stops the server)
#   ./update.sh --check          show what an update would change, and change nothing
#   ./update.sh --version 1.2.0  update, or go back, to that release
#   ./update.sh --yes            don't ask anything (for timers and scripts)
#   ./update.sh --rollback       undo the last update
#   ./update.sh --from FILE      use a release .tar.gz that is already on this machine
#
# With a system service made by install.sh, run <service>-update as root instead (same options). Settings (how to
# stop and start the server, backups) are in cosmiocraft/settings.conf, which explains each one.
#
# An update downloads the release and every changed mod and gun pack and checks each file's checksum, warns the
# players, stops the server, keeps everything it replaces (and a copy of the world) in a backup folder, and puts the
# new files in. When it can start the server itself, it starts it and watches its log; if the server doesn't start, it
# puts the old files back and starts it again. Mods and gun packs the server's owner added (not part of the pack) are
# left alone.
set -Eeuo pipefail   # -E: the ERR trap below also covers failures inside functions
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { sed -n '2,12p' "$SCRIPT_DIR/update.sh" | sed 's/^# \{0,1\}//'; exit "$1"; }

SERVER_DIR=; PHASE=fetch; CHECK=0; YES=0; WANT=; FROM=; INSTALL=0; HAVE_LOCK=0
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

# Under <service>-update (made by install.sh), this runs as the server's account, and stopping, starting and warning
# the players are asked of that command, which does them as root. It reads one "stop", "start" or "say TEXT" line
# from COSMIOCRAFT_CONTROL/request and answers with the exit status in COSMIOCRAFT_CONTROL/reply.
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

# Only one update at a time. The lock is handed on when this script runs the next release's copy of itself (exec: the
# same process, so the process id in the lock stays right). The dashboard starts, stops and backs up nothing while
# the lock is there.
if [ "$HAVE_LOCK" = 0 ] && ! take_lock "$TOOL/lock"; then
  die "another update is running. (If one was interrupted and this message stays, remove the folder $TOOL/lock and run this again.)"
fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/cosmiocraft.XXXXXX")
# shellcheck disable=SC2329  # run by the EXIT trap below
cleanup() {
  rm -rf "$WORK" "$TOOL/staging" "$TOOL/incoming"   # incoming is gone already when an update finished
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

# Starts the server with START_COMMAND and waits for "Done (" in its log. Returns 1 if it doesn't get there.
start_and_watch() {
  local log="$SERVER_DIR/logs/latest.log" waited=0
  step "Starting the server"
  touch "$WORK/started"; sleep 1
  server_command start || { warn "The start command failed: $CFG_START_COMMAND"; return 1; }
  note "Waiting for it to finish starting (up to $CFG_START_TIMEOUT seconds; the first start takes longest)..."
  while [ $waited -lt "$CFG_START_TIMEOUT" ]; do
    sleep 5; waited=$((waited + 5))
    if [ "$log" -nt "$WORK/started" ]; then
      if grep -q 'Done (' "$log"; then note "Running: $(grep -o 'Done ([^)]*)' "$log" | tail -n 1)."; return 0; fi
      grep -qE 'Missing or unsupported mandatory dependencies|Crash report saved|Failed to start the minecraft server' "$log" && break
    fi
    if [ $waited -ge 30 ] && can_see_server && ! server_running; then break; fi
  done
  warn "The server didn't finish starting. The end of its log:"
  if [ -f "$log" ]; then grep -E '/ERROR\]|Missing or unsupported|requires |Crash report' "$log" | tail -n 15 | cut -c1-220 >&2 || true; fi
  return 1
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
  [ "$YES" = 1 ] || ask_yes_no "Put the server's files back as they were before?" y || die "nothing was changed."
  running=0
  if server_running || ! can_see_server; then running=1; stop_server
  elif [ -n "$CONTROL" ]; then server_command stop >/dev/null 2>&1 || true   # one waiting to restart after a crash
  fi
  restore_backup "$BK"
  if [ "$from" = none ]; then note "Done: the server's files are as they were before the install. ./update.sh installs the pack again."
  else note "Done: the server has $from's files again."; fi
  [ ! -f "$BK/world.tar.gz" ] || note "The world as it was before is in $BK/world.tar.gz (not put back: to restore it, stop the server, rename the world folder, and unpack this in the server folder)."
  if [ $running = 1 ] && [ -n "$CFG_START_COMMAND" ]; then start_and_watch || exit 1
  elif [ $running = 1 ]; then note "Start the server again now."; fi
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

note "Mods: $keep up to date, $gets to download ($(( (bytes + 1048575) / 1048576 )) MB), $removes to take out."
[ "$pack_keep$pack_gets$pack_removes" = 000 ] || note "Gun packs: $pack_keep up to date, $pack_gets to download ($(( (pack_bytes + 1048575) / 1048576 )) MB), $pack_removes to take out."
[ "$mirrors" = 0 ] || note "Pack files to replace: $(paste -sd ' ' "$WORK/mirrors")"
[ "$settings" = 0 ] || note "Settings to change: $(awk -F"$US" '{ printf "%s%s in %s", (NR > 1 ? "; " : ""), $6, $2 }' "$WORK/settings")"
[ "$need_neoforge" = 0 ] || note "NeoForge $PACK_NEOFORGE_VERSION to install."
if [ -s "$WORK/theirs" ]; then
  note "Not part of the pack, left in place:"
  sed 's/^/     /' "$WORK/theirs"
fi

finish_release() {  # the release that was just applied becomes the server's current one
  if [ "$RELEASE_DIR" = "$TOOL/incoming/$PACK_NAME" ]; then
    if [ -d "$TOOL/release" ]; then
      if [ -n "${BK:-}" ]; then printf 'release=yes\n' >> "$BK/manifest"; mv "$TOOL/release" "$BK/release"
      else rm -rf "$TOOL/release"; fi
    fi
    mv "$RELEASE_DIR" "$TOOL/release"; rmdir "$TOOL/incoming" 2>/dev/null || true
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
  if [ "$CHECK" = 0 ]; then finish_release; stamp_motd; fi
  note "Nothing to change: the server already matches $PACK_NAME $PACK_VERSION."
  exit 0
fi
if [ "$CHECK" = 1 ]; then
  cut -f1 "$WORK/get" | sed 's/^/   + /'
  sed 's/^/   - /' "$WORK/remove"
  cut -f1,2 "$WORK/get-packs" | tr '\t' '/' | sed 's/^/   + /'
  sed 's/^/   - /' "$WORK/remove-packs"
  note "Check only: nothing was changed."
  exit 0
fi

# running: the server was running before the update, so it is stopped first and started again afterwards. When this
# machine can't show which programs are running, the server is taken to be running.
running=0; if server_running || ! can_see_server; then running=1; fi
if [ "$YES" = 0 ] && [ "$INSTALL" = 0 ]; then
  if [ $running = 0 ]; then question="Update the server now?"
  elif [ -n "$CFG_START_COMMAND" ]; then question="This stops the server, updates it, and starts it again. Go ahead?"
  else question="This stops the server and updates it; you start it again afterwards. Go ahead?"; fi
  ask_yes_no "$question" y || die "nothing was changed."
fi

# Every download is checked before the server is touched.
rm -rf "$TOOL/staging"; mkdir -p "$TOOL/staging"
if [ "$gets" != 0 ]; then
  if [ "$gets" = 1 ]; then step "Downloading 1 mod"; else step "Downloading $gets mods"; fi
  n=0
  while IFS=$'\t' read -r file sha512 size url name; do
    n=$((n + 1)); note "[$n/$gets] $name"
    fetch_checked "$url" "$TOOL/staging/$file" 512 "$sha512"
  done < "$WORK/get"
fi
if [ "$pack_gets" != 0 ]; then
  if [ "$pack_gets" = 1 ]; then step "Downloading 1 gun pack"; else step "Downloading $pack_gets gun packs"; fi
  n=0
  while IFS=$'\t' read -r folder file sha512 size url name; do
    n=$((n + 1)); note "[$n/$pack_gets] $name"
    mkdir -p "$TOOL/staging/$folder"
    fetch_checked "$url" "$TOOL/staging/$folder/$file" 512 "$sha512"
  done < "$WORK/get-packs"
fi
if [ "$need_neoforge" = 1 ]; then
  JAVA=$(find_java "${PACK_SERVER_JAVA:-21}") || die "NeoForge needs Java ${PACK_SERVER_JAVA:-21} or newer, and none was found. Install it (Eclipse Temurin from adoptium.net, for example) and run this again."
  allowed_url "$PACK_NEOFORGE_INSTALLER_URL" || die "this release downloads NeoForge from a site the pack doesn't use: $PACK_NEOFORGE_INSTALLER_URL"
  note "NeoForge $PACK_NEOFORGE_VERSION installer"
  fetch_checked "$PACK_NEOFORGE_INSTALLER_URL" "$TOOL/staging/neoforge-installer.jar" 256 "$PACK_NEOFORGE_INSTALLER_SHA256"
fi

# The downloads can take a while: look again at whether the server is running.
if [ $running = 0 ] && server_running; then
  running=1
  if [ "$YES" = 0 ]; then ask_yes_no "The server has been started since. Stop it and update it?" y || die "nothing was changed."; fi
elif [ $running = 1 ] && can_see_server && ! server_running; then
  running=0
fi

# Stopped part-way through stopping the server (Ctrl+C, or a failure) before anything was changed: start it again.
# shellcheck disable=SC2329  # run by the trap below
aborted() {
  trap - ERR INT TERM HUP; set +e
  if [ "$running" = 1 ] && [ -n "$CFG_START_COMMAND" ] && can_see_server && ! server_running; then
    warn "The update was stopped before it changed anything. Starting the server again."
    start_and_watch
  fi
  die "the update was stopped. Nothing was changed."
}

if [ $running = 1 ]; then
  trap aborted ERR INT TERM HUP
  if [ -n "$CFG_CONSOLE_COMMAND" ] && [ "$CFG_WARN_SECONDS" -gt 0 ]; then
    if server_command say "The server restarts in $CFG_WARN_SECONDS seconds for an update." >/dev/null; then
      note "Warned the players; waiting $CFG_WARN_SECONDS seconds."
      sleep "$CFG_WARN_SECONDS"
    elif [ -n "$CONTROL" ]; then
      warn "Couldn't warn the players through the server console."
    else
      warn "Couldn't warn the players: the console command failed (CONSOLE_COMMAND in settings.conf)."
    fi
  fi
  stop_server
elif [ -n "$CONTROL" ]; then
  server_command stop >/dev/null 2>&1 || true   # a service waiting to restart after a crash stays stopped
fi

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
  if [ "$running" = 1 ] && [ -n "$CFG_START_COMMAND" ]; then start_and_watch; fi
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
  if ! (cd "$TOOL/staging" && "$JAVA" -jar neoforge-installer.jar --installServer "$SERVER_DIR" > neoforge.log 2>&1); then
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

if [ "$running" = 0 ]; then
  prune_backups
  [ "$INSTALL" = 1 ] || note "Done. The server wasn't running, so it wasn't started."
  exit 0
fi
if [ -z "$CFG_START_COMMAND" ]; then
  prune_backups
  note "Done. Start the server now (./run.sh, or however you usually start it)."
  note "If it won't start, ./update.sh --rollback puts the old files back."
  exit 0
fi
if start_and_watch; then
  prune_backups
  server_command say "Updated to $PACK_NAME $PACK_VERSION." >/dev/null 2>&1 || true
  note "Done: $PACK_NAME $PACK_VERSION. What was replaced is in $BK."
  exit 0
fi
warn "Putting the previous files back."
GIVE_UP="The new files are still in place: once it has stopped, an update with --rollback puts the old ones back."
# A service is always stopped: after a crash, it would start again by itself while the files are put back.
if [ -n "$CONTROL" ] || server_running || ! can_see_server; then stop_server; fi
restore_backup "$BK"
if start_and_watch; then warn "The previous version is running again."
else warn "The previous version didn't start either. Look at logs/latest.log."; fi
die "the update to $PACK_VERSION didn't start, so it was undone. Its backup folder is $BK."
