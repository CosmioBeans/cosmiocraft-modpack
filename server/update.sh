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
# stop and start the server, backups) are in cosmiocraft/settings.conf; docs/server.md explains each one.
#
# An update downloads the release and every changed mod and checks each file's checksum, warns the players, stops
# the server, keeps everything it replaces (and a copy of the world) in a backup folder, puts the new files in, then
# starts the server and watches its log. If the server doesn't start, it puts the old files back and starts it again.
# Mods the server's owner added (not part of the pack) are left alone.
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
SERVER_DIR=$(cd "$SERVER_DIR" && pwd -P)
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

WORK=$(mktemp -d "${TMPDIR:-/tmp}/cosmiocraft.XXXXXX")
# shellcheck disable=SC2329  # run by the EXIT trap below
cleanup() {
  rm -rf "$WORK" "$TOOL/staging" "$TOOL/incoming"   # incoming is gone already when an update finished
  [ "${LOCKED:-0}" = 0 ] || rmdir "$TOOL/lock" 2>/dev/null || true
}
trap cleanup EXIT

# Only one update at a time. The lock is handed on when this script runs the next release's copy of itself.
LOCKED=0
if [ "$HAVE_LOCK" = 1 ]; then LOCKED=1
elif mkdir "$TOOL/lock" 2>/dev/null; then LOCKED=1
else die "another update is running. (If one was interrupted, remove the folder $TOOL/lock and run this again.)"
fi

stop_server() {
  step "Stopping the server"
  if [ -n "$CFG_STOP_COMMAND" ]; then
    server_command stop || warn "The stop command failed: $CFG_STOP_COMMAND"
    can_see_server || return 0
  elif can_see_server; then
    note "Stop it now: type stop in its console. Waiting for it to close..."
  else
    ask_yes_no "Stop the server now (type stop in its console). Has it stopped?" y || die "nothing was changed."
    return 0
  fi
  local i=0
  while server_running; do
    i=$((i + 1))
    [ $i -le 600 ] || die "the server is still running after 10 minutes. Nothing was changed."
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

# Puts back what the update in backup folder $1 changed, newest change first. Carries on past a step that fails.
restore_backup() {
  local bk=$1 line kind value
  sed '1!G;h;$!d' "$bk/manifest" > "$WORK/undo"
  while IFS= read -r line; do
    kind=${line%%=*}; value=${line#*=}
    case $kind in
      added) rm -f "$SERVER_DIR/mods/$value" ;;
      moved) mv -f "$bk/mods/$value" "$SERVER_DIR/mods/$value" || warn "couldn't put back mods/$value" ;;
      mirror) rm -rf "${SERVER_DIR:?}/$value"
              if [ -e "$bk/mirror/$value" ]; then mv "$bk/mirror/$value" "$SERVER_DIR/$value" || warn "couldn't put back $value"; fi ;;
      file) cp -p "$bk/files/$value" "$SERVER_DIR/$value" || warn "couldn't put back $value" ;;
      release) rm -rf "$TOOL/release"; mv "$bk/release" "$TOOL/release" || warn "couldn't put back the previous release files" ;;
    esac
  done < "$WORK/undo"
  if [ -f "$bk/state" ]; then cp "$bk/state" "$TOOL/state"; else rm -f "$TOOL/state"; fi
  printf 'rolled_back=%s
' "$(date '+%Y-%m-%d %H:%M:%S')" >> "$bk/manifest"
}

prune_backups() {
  local all=() d
  for d in "$CFG_BACKUP_DIR"/cosmiocraft-*; do [ -d "$d" ] && all+=("$d"); done
  local extra=$(( ${#all[@]} - CFG_KEEP_BACKUPS )) i=0
  while [ $i -lt $extra ]; do rm -rf "${all[$i]}"; i=$((i + 1)); done
}

# ------------------------------------------------------------------ rollback

if [ "$PHASE" = rollback ]; then
  BK=
  for d in "$CFG_BACKUP_DIR"/cosmiocraft-*; do
    [ -f "$d/manifest" ] && ! grep -q '^rolled_back=' "$d/manifest" && BK=$d
  done
  [ -n "$BK" ] || die "there is no update to undo in $CFG_BACKUP_DIR."
  from=$(sed -n 's/^from=//p' "$BK/manifest"); to=$(sed -n 's/^to=//p' "$BK/manifest")
  step "Undo the update from $from to $to ($BK)"
  [ "$YES" = 1 ] || ask_yes_no "Put the server's files back as they were before that update?" y || die "nothing was changed."
  running=0; if server_running; then running=1; stop_server; fi
  restore_backup "$BK"
  note "Done: the server has $from's files again."
  [ ! -f "$BK/world.tar.gz" ] || note "The world as it was before that update is in $BK/world.tar.gz (not put back; see docs/server.md)."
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
      [ -n "$version" ] || die "couldn't reach GitHub to look for a new release. Check the internet connection."
    fi
    if [ "$version" = "$PACK_VERSION" ]; then
      PHASE=apply   # already this release: check that the server matches it
    else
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

# Folders the pack owns outright (the quest book): replaced as a whole when this release's copy differs from the one
# the server last got, or the folder is missing. The live copy isn't compared: FTB Quests saves the book back in its
# own layout.
: > "$WORK/mirrors"
while IFS= read -r path || [ -n "$path" ]; do
  path=${path%$'\r'}
  [ -n "$path" ] || continue
  last="$TOOL/release/pack/server-files/$path"
  if [ -e "$SERVER_DIR/$path" ] && [ -e "$last" ] && diff -rq "$RELEASE_DIR/pack/server-files/$path" "$last" >/dev/null 2>&1; then
    continue
  fi
  printf '%s\n' "$path" >> "$WORK/mirrors"
done < "$RELEASE_DIR/pack/server-mirror.txt"
mirrors=$(wc -l < "$WORK/mirrors" | tr -d ' ')

need_neoforge=0
[ -f "$SERVER_DIR/libraries/net/neoforged/neoforge/$PACK_NEOFORGE_VERSION/unix_args.txt" ] || need_neoforge=1

note "Mods: $keep up to date, $gets to download ($(( (bytes + 1048575) / 1048576 )) MB), $removes to take out."
[ "$mirrors" = 0 ] || note "Pack files to replace: $(paste -sd ' ' "$WORK/mirrors")"
[ "$need_neoforge" = 0 ] || note "NeoForge $PACK_NEOFORGE_VERSION to install."
if [ -s "$WORK/theirs" ]; then
  note "Not part of the pack, left in place:"
  sed 's/^/     /' "$WORK/theirs"
fi
if [ "$CHECK" = 1 ]; then
  cut -f1 "$WORK/get" | sed 's/^/   + /'
  sed 's/^/   - /' "$WORK/remove"
  note "Check only: nothing was changed."
  exit 0
fi

finish_release() {  # the release that was just applied becomes the server's current one
  if [ "$RELEASE_DIR" = "$TOOL/incoming/$PACK_NAME" ]; then
    if [ -d "$TOOL/release" ]; then
      if [ -n "${BK:-}" ]; then mv "$TOOL/release" "$BK/release"; printf 'release=yes\n' >> "$BK/manifest"
      else rm -rf "$TOOL/release"; fi
    fi
    mv "$RELEASE_DIR" "$TOOL/release"; rmdir "$TOOL/incoming" 2>/dev/null || true
  fi
  { printf 'version=%s\n' "$PACK_VERSION"; sed 's/^/mod=/' "$WORK/new"; } > "$TOOL/state.new"
  mv -f "$TOOL/state.new" "$TOOL/state"
}

if [ "$gets$removes$mirrors$need_neoforge" = 0000 ]; then
  finish_release
  note "Nothing to change: the server already matches $PACK_NAME $PACK_VERSION."
  exit 0
fi

running=0; if server_running; then running=1; fi
if [ "$YES" = 0 ] && [ "$INSTALL" = 0 ]; then
  if [ $running = 1 ]; then ask_yes_no "This stops the server, updates it, and starts it again. Go ahead?" y || die "nothing was changed."
  else ask_yes_no "Update the server now?" y || die "nothing was changed."; fi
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
if [ "$need_neoforge" = 1 ]; then
  JAVA=$(find_java "${PACK_SERVER_JAVA:-21}") || die "NeoForge needs Java ${PACK_SERVER_JAVA:-21} or newer, and none was found. Install it (docs/server.md says how) and run this again."
  note "NeoForge $PACK_NEOFORGE_VERSION installer"
  fetch_checked "$PACK_NEOFORGE_INSTALLER_URL" "$TOOL/staging/neoforge-installer.jar" 256 "$PACK_NEOFORGE_INSTALLER_SHA256"
fi

if [ $running = 1 ]; then
  if [ -n "$CFG_CONSOLE_COMMAND" ] && [ "$CFG_WARN_SECONDS" -gt 0 ]; then
    if server_command say "The server restarts in $CFG_WARN_SECONDS seconds for an update." >/dev/null; then
      note "Warned the players; waiting $CFG_WARN_SECONDS seconds."
      sleep "$CFG_WARN_SECONDS"
    else
      warn "Couldn't send the warning to the server console (CONSOLE_COMMAND)."
    fi
  fi
  stop_server
fi

STAMP=$(date +%Y-%m-%d_%H-%M-%S)
BK="$CFG_BACKUP_DIR/cosmiocraft-$STAMP"
mkdir -p "$BK"
printf 'from=%s\nto=%s\n' "${OLD_VERSION:-none}" "$PACK_VERSION" > "$BK/manifest"
[ ! -f "$TOOL/state" ] || cp "$TOOL/state" "$BK/state"
level=$(property "$SERVER_DIR/server.properties" level-name); level=${level:-world}
if [ "$CFG_BACKUP_WORLD" = yes ] && [ -d "$SERVER_DIR/$level" ] && [ "$INSTALL" = 0 ]; then
  step "Backing up the world ($(du -sh "$SERVER_DIR/$level" | cut -f1))"
  tar -czf "$BK/world.tar.gz" -C "$SERVER_DIR" "$level"
fi

# shellcheck disable=SC2329  # run by the ERR trap below
failed() {
  trap - ERR; set +e
  warn "Something went wrong part-way. Putting the old files back."
  restore_backup "$BK"
  if [ "$running" = 1 ] && [ -n "$CFG_START_COMMAND" ]; then start_and_watch; fi
  die "the update didn't finish and was undone. What it replaced is in $BK."
}
trap failed ERR

step "Updating"
if [ "$need_neoforge" = 1 ]; then
  mkdir -p "$BK/files"
  for f in run.sh run.bat user_jvm_args.txt; do
    if [ -f "$SERVER_DIR/$f" ]; then cp -p "$SERVER_DIR/$f" "$BK/files/$f"; printf 'file=%s\n' "$f" >> "$BK/manifest"; fi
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
  mv -f "$SERVER_DIR/mods/$f" "$BK/mods/$f"; printf 'moved=%s\n' "$f" >> "$BK/manifest"
done < "$WORK/remove"
while IFS=$'\t' read -r file _; do
  mv -f "$TOOL/staging/$file" "$SERVER_DIR/mods/$file"; printf 'added=%s\n' "$file" >> "$BK/manifest"
done < "$WORK/get"
[ "$gets$removes" = 00 ] || note "Mods: $gets added or replaced, $removes taken out (kept in the backup)."
while IFS= read -r path; do
  printf 'mirror=%s\n' "$path" >> "$BK/manifest"
  if [ -e "$SERVER_DIR/$path" ]; then mkdir -p "$BK/mirror/$(dirname "$path")"; mv "$SERVER_DIR/$path" "$BK/mirror/$path"; fi
  mkdir -p "$SERVER_DIR/$(dirname "$path")"
  cp -R "$RELEASE_DIR/pack/server-files/$path" "$SERVER_DIR/$path"
  note "Replaced $path"
done < "$WORK/mirrors"
finish_release
trap - ERR
prune_backups

if [ "$running" = 0 ]; then
  [ "$INSTALL" = 1 ] || note "Done. The server wasn't running, so it wasn't started."
  exit 0
fi
if [ -z "$CFG_START_COMMAND" ]; then
  note "Done. Start the server now (./run.sh, or however you usually start it)."
  note "If it won't start, ./update.sh --rollback puts the old files back."
  exit 0
fi
if start_and_watch; then
  server_command say "Updated to $PACK_NAME $PACK_VERSION." >/dev/null 2>&1 || true
  note "Done: $PACK_NAME $PACK_VERSION. What was replaced is in $BK."
  exit 0
fi
warn "Putting the previous files back."
if server_running || [ -n "$CFG_STOP_COMMAND" ]; then stop_server; fi
restore_backup "$BK"
if start_and_watch; then warn "The previous version is running again."
else warn "The previous version didn't start either. Look at logs/latest.log."; fi
die "the update to $PACK_VERSION didn't start, so it was undone. Its backup folder is $BK."
