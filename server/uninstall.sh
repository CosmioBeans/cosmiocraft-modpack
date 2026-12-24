#!/usr/bin/env bash
# Removes a CosmioCraft server from Linux or macOS: the server folder's contents, and what the installer made outside
# it (the system services, the commands in /usr/local/sbin, the polkit rule, the account). It asks before it changes
# anything, and keeps the world and the backups unless the answers say otherwise.
#
#   bash <server folder>/cosmiocraft/release/server/uninstall.sh [SERVER_FOLDER]
#   <service>-uninstall     (as root, for a server that runs as a system service)
#
# Run it as the account that owns the server folder, or, for a system service, as root with <service>-uninstall,
# which has its own copy of this script. A service, command or account that was there before the install stays.
set -Eeuo pipefail
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# As root, only from a release no other account can change: an account could change a script in a folder of its own,
# and root would run what it put there. (A server folder belongs to the server's account.) The release's files and the
# folders above it belong to root, or to the account that became root with sudo, which can run anything as root
# anyway. Checked before lib.sh, beside this file, is read.
if [ "$(id -u)" = 0 ]; then
  up=(); p=$RELEASE_DIR
  while [ "$p" != / ]; do p=$(dirname "$p"); up+=("$p"); done
  # What stops it: a file or folder that belongs to another account, or that every account or a group can change
  # (except a folder with the sticky bit, such as /tmp, where each account changes only its own entries), a link
  # inside the release, or a find that fails. Two groups may have the right to write: root's, and the own group of
  # the account that became root, which is the group named after it (on Debian, Ubuntu and Fedora an account's
  # files are writable by that group). A group accounts share, such as "users" or macOS's "staff", is not its own.
  own=0
  if [ -n "${SUDO_USER:-}" ] && [ "$(id -gn "$SUDO_USER" 2> /dev/null)" = "$SUDO_USER" ]; then
    own=$(id -g "$SUDO_USER" 2> /dev/null) || own=0
  fi
  open=( -perm -0002 ! -perm -1000 -o -perm -0020 ! -perm -1000 ! -group 0 ! -group "$own" )
  bad=$( { find "${up[@]}" -prune \( ! -user root ! -user "${SUDO_USER:-root}" -o "${open[@]}" \) -print &&
           find "$RELEASE_DIR" \( -type l -o ! -user root ! -user "${SUDO_USER:-root}" -o "${open[@]}" \) -print
         } 2> /dev/null ) || bad=$RELEASE_DIR
  bad=${bad%%$'\n'*}
  if [ -n "$bad" ]; then
    printf '\nSTOPPED: as root, the uninstaller runs only from a release that no other account can change, and\n' >&2
    printf '   %s is not one: it belongs to another account, every account or another group can write\n' "$bad" >&2
    printf '   to it, or it is a link.\n' >&2
    printf '   For a system service, run /usr/local/sbin/<service>-uninstall. For one installed before that command,\n' >&2
    printf '   unzip its release as root and run: bash <that folder>/server/uninstall.sh <server folder>\n' >&2
    exit 1
  fi
fi
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"
read_env "$RELEASE_DIR/pack/release.env" PACK
: "${PACK_NAME:?}"
LOWER=$(printf '%s' "$PACK_NAME" | tr '[:upper:]' '[:lower:]')
SBIN=/usr/local/sbin
UNITS=/etc/systemd/system
RULES=/etc/polkit-1/rules.d
RECORDS=/var/lib/$LOWER
# Root's own copies of the uninstaller (<service>-uninstall), one folder per service.
COPIES=/usr/local/lib/$LOWER
NL='
'

# The work is done in functions, which bash has read whole before main runs: the script is deleted on the way, with
# the rest of the server folder.

# ------------------------------------------------------------------ what is there

find_folder() {
  local dir=$1
  if [ -z "$dir" ]; then
    # The server this release is installed in: <server>/cosmiocraft/release.
    if [ "${RELEASE_DIR##*/}" = release ] && [ -f "${RELEASE_DIR%/*}/state" ]; then
      dir=${RELEASE_DIR%/*}; dir=${dir%/*}
    else
      die "name the server folder: bash $0 <server folder>"
    fi
  fi
  [ -d "$dir" ] || die "there's no folder $dir."
  SERVER_DIR=$(cd "$dir" && pwd -P)
  TOOL="$SERVER_DIR/cosmiocraft"
  [ -f "$TOOL/settings.conf" ] || [ -f "$TOOL/state" ] ||
    die "$SERVER_DIR has no $PACK_NAME server: it has no cosmiocraft/settings.conf. Nothing was changed."
  VERSION=
  [ ! -f "$TOOL/state" ] || VERSION=$(sed -n 's/^version=//p' "$TOOL/state" | head -n 1)
}

# mine WHAT: whether the installer made the account, service or console (MADE, from its record or its files).
mine() { case $MADE in *" $1 "*) return 0 ;; esac; return 1; }

# The system service the installer set up for this folder: from its record in /var/lib, or, for an install from
# before the record, from the <service>-update it made, with what it made told from the files themselves.
find_service() {
  local f dir_line
  SERVICE=; RUN_USER=; RECORD=; MADE=' '; GUESSED=0
  dir_line="dir=$(printf '%q' "$SERVER_DIR")"
  for f in "$RECORDS"/*.installed; do
    if [ -f "$f" ] && grep -qxF -- "$dir_line" "$f"; then
      RECORD=$f; SERVICE=$(line_value "$f" service); RUN_USER=$(line_value "$f" user)
      MADE=" $(sed -n 's/^made=//p' "$f" | tr '\n' ' ')"
      break
    fi
  done
  if [ -z "$RECORD" ]; then
    for f in "$SBIN"/*-update; do
      if [ -f "$f" ] && made_here "$f" && grep -qxF -- "$dir_line" "$f"; then
        SERVICE=$(line_value "$f" service); RUN_USER=$(line_value "$f" user); GUESSED=1
        if [ "$(head -n 1 "$UNITS/$SERVICE.service" 2>/dev/null)" = \
             "# $PACK_NAME Minecraft server in $SERVER_DIR, made by its install.sh." ]; then MADE="$MADE service "; fi
        if [ "$(sed -n 2p "$SBIN/$SERVICE-console" 2>/dev/null)" = \
             "# Sends one command to the $SERVICE server's console and shows what it printed: $SERVICE-console whitelist add Steve" ]
        then MADE="$MADE console "; fi
        # The installer makes an account with the server folder as its home, which nobody can log in to.
        if [ "$(getent passwd "$RUN_USER" 2>/dev/null | cut -d: -f6,7)" = "$SERVER_DIR:/usr/sbin/nologin" ]; then
          MADE="$MADE account "
        fi
        break
      fi
    done
  fi
  [ -n "$SERVICE" ] || return 0
  case $SERVICE in ''|*[!A-Za-z0-9_-]*) die "the installer's files name the service '$SERVICE', which can't be right." ;; esac
  case $RUN_USER in ''|root|*[!a-z0-9_-]*) die "the installer's files name the account '$RUN_USER', which can't be right." ;; esac
}

# Who runs this: root for a server with a system service (it works in the server folder as the service's account),
# otherwise the folder's owner.
check_account() {
  local owner
  owner=$(folder_owner "$SERVER_DIR"); owner=${owner%%:*}
  if [ -n "$SERVICE" ]; then
    [ "$(id -u)" = 0 ] || die "the server in $SERVER_DIR runs as the system service $SERVICE: run this as root."
    [ "$owner" = "$RUN_USER" ] ||
      die "$SERVER_DIR belongs to $owner, but its service $SERVICE runs as $RUN_USER. Nothing was changed."
  else
    RUN_USER=
    [ "$(id -un)" = "$owner" ] || die "$SERVER_DIR belongs to $owner: run this as $owner. Nothing was changed."
  fi
}

check_busy() {
  local holder
  if [ -d "$TOOL/lock" ]; then
    holder=
    [ ! -f "$TOOL/lock/pid" ] || holder=$(head -n 1 "$TOOL/lock/pid" | tr -cd '0-9')
    [ -n "$holder" ] || die "an install or update is at work in $SERVER_DIR: it holds cosmiocraft/lock. If none is
   (one that was stopped part-way leaves the folder behind), delete that folder and run this again."
    ! lock_holder_runs "$TOOL/lock" "$holder" ||
      die "an update is at work in $SERVER_DIR (process $holder). Run this again when it has finished."
  fi
  # With a service, the uninstall stops the server and the dashboard itself.
  [ -z "$SERVICE" ] || return 0
  ! server_running || die "the server is running. Stop it first (type stop in its console), then run this again."
  [ -z "$(java_pids_in "$TOOL/dashboard")" ] ||
    die "the dashboard is running. Stop it first (Ctrl+C where it runs), then run this again."
}

# real PATH: the folder's full path without links when it exists, otherwise PATH as it is.
real() { if [ -d "$1" ]; then (cd "$1" && pwd -P); else printf '%s' "$1"; fi; }
inside() { case $1 in "$SERVER_DIR"/*) return 0 ;; esac; return 1; }

# The world (level-name in server.properties) and the backups: the updater's BACKUP_DIR (settings.conf) and the
# dashboard's world backups (WORLD_BACKUPS in dashboard.conf, or a world folder in BACKUP_DIR).
find_data() {
  local level wb
  # The file holds some characters after a backslash, as Lets Go\! for the folder Lets Go!.
  level=$(property "$SERVER_DIR/server.properties" level-name | sed 's/\\\(.\)/\1/g')
  case $level in ''|/*|*..*) level=world ;; esac
  WORLD="$SERVER_DIR/$level"
  if [ ! -d "$WORLD" ]; then
    # Another name, or one this can't read: the folder whose world was played last.
    # shellcheck disable=SC2012 # find has no order by time that macOS knows
    level=$(ls -t "$SERVER_DIR"/*/level.dat 2> /dev/null | head -n 1) || level=
    [ -z "$level" ] || WORLD=${level%/level.dat}
  fi
  BACKUPS=$( (load_settings "$TOOL/settings.conf" 2> /dev/null; printf '%s' "$CFG_BACKUP_DIR") ) || BACKUPS=
  [ -n "$BACKUPS" ] || BACKUPS="$TOOL/backups"
  BACKUPS=$(real "$BACKUPS")
  # A server without the dashboard has no dashboard.conf.
  wb=
  if [ -f "$TOOL/dashboard.conf" ]; then
    wb=$(sed -n 's/^[[:space:]]*WORLD_BACKUPS[[:space:]]*=[[:space:]]*//p' "$TOOL/dashboard.conf" | tail -n 1 | tr -d '\r')
  fi
  wb=${wb%"${wb##*[![:space:]]}"}
  case $wb in '') WORLD_BACKUPS="$BACKUPS/world" ;; /*) WORLD_BACKUPS=$wb ;; *) WORLD_BACKUPS="$SERVER_DIR/$wb" ;; esac
  WORLD_BACKUPS=$(real "$WORLD_BACKUPS")
}

# The backups, one path per line: a backup folder inside the server folder as a whole; in a folder outside it, only
# what the pack put there (the update backups of this server, the copies the installer and the dashboard made of files
# they replaced, the dashboard's world backups), since such a folder may hold other backups too.
backup_paths() {
  local d e n
  for d in "$BACKUPS" "$WORLD_BACKUPS"; do
    [ -d "$d" ] || continue
    # By default the world backups are a folder in BACKUP_DIR, which a backup folder in the server folder covers.
    if [ "$d" = "$WORLD_BACKUPS" ] && inside "$BACKUPS"; then
      case $d in "$BACKUPS"|"$BACKUPS"/*) continue ;; esac
    fi
    if inside "$d"; then
      [ -z "$(ls -A "$d")" ] || printf '%s\n' "$d"
      continue
    fi
    # An update's backup names its server in its manifest, or, when the update stopped before the manifest, in
    # manifest.part.
    for e in "$d/$LOWER"-$STAMP_GLOB; do
      [ -d "$e" ] && [ ! -L "$e" ] || continue
      for m in manifest manifest.part; do
        if grep -qxF -- "server=$SERVER_DIR" "$e/$m" 2> /dev/null; then printf '%s\n' "$e"; break; fi
      done
    done
    for n in "$SERVICE-update" "$SERVICE-uninstall" cosmiocraft-update.conf "$SERVICE-dashboard.service" \
             "50-$SERVICE-dashboard.rules" "$SERVICE-dashboard-password" dashboard.sh start.sh update.sh \
             server.properties server-icon.png; do
      for e in "$d/$n"-$STAMP_GLOB; do [ ! -f "$e" ] || printf '%s\n' "$e"; done
    done
    for e in "$d"/world-[0-9]*.tar.gz "$d"/world-[0-9]*.tar.gz.*; do
      case $e in *"$NL"*) ;; *) [ ! -f "$e" ] || printf '%s\n' "$e" ;; esac
    done
  done
}

# Files outside the server folder that the installer made for the service. Each says so in its first lines, except
# the service, its socket and the console command, which count only when the record (or the service's own first line)
# says the installer made them.
outside_files() {
  local f
  OUTSIDE=()
  [ -n "$SERVICE" ] || return 0
  for f in "$SBIN/$SERVICE-update" "$UNITS/$SERVICE.service.d/cosmiocraft-update.conf" \
           "$UNITS/$SERVICE-dashboard.service" "$RULES/50-$SERVICE-dashboard.rules" "$SBIN/$SERVICE-dashboard-password"; do
    if [ -f "$f" ] && made_here "$f"; then OUTSIDE+=("$f"); fi
  done
  if [ -f "$SBIN/$SERVICE-uninstall" ] && made_here "$SBIN/$SERVICE-uninstall"; then OUTSIDE+=("$SBIN/$SERVICE-uninstall"); fi
  # The copy of the uninstaller that <service>-uninstall runs, perhaps this very script (bash has read it whole).
  for f in server/uninstall.sh server/lib.sh pack/release.env; do
    [ ! -f "$COPIES/$SERVICE/$f" ] || OUTSIDE+=("$COPIES/$SERVICE/$f")
  done
  if mine service; then
    for f in "$UNITS/$SERVICE.service" "$UNITS/$SERVICE.socket"; do [ ! -f "$f" ] || OUTSIDE+=("$f"); done
  fi
  if mine console && [ -f "$SBIN/$SERVICE-console" ]; then OUTSIDE+=("$SBIN/$SERVICE-console"); fi
  [ -z "$RECORD" ] || OUTSIDE+=("$RECORD")
}

# size PATH...: their size on disk, in MB or GB.
size() {
  { du -sk "$@" 2> /dev/null || true; } |
    awk '{ s += $1 } END { if (s >= 1048576) printf "%.1f GB", s / 1048576; else printf "%d MB", (s + 1023) / 1024 }'
}

# kept PATH: whether PATH is kept (0), holds something kept (2), or goes (1).
kept() {
  local k
  for k in ${KEEP[@]+"${KEEP[@]}"}; do
    [ "$1" != "$k" ] || return 0
    case $k in "$1"/*) return 2 ;; esac
  done
  return 1
}

# remove_except DIR: deletes what DIR holds (hidden names too), as the folder's owner, except the kept paths and the
# folders that lead to them. What can't be deleted is listed in FAILED.
remove_except() {
  local e status
  for e in "$1"/* "$1"/.[!.]* "$1"/..?*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    status=0; kept "$e" || status=$?
    case $status in
      1) as_owner rm -rf -- "$e" < /dev/null || FAILED+=("$e") ;;
      2) if [ -d "$e" ] && [ ! -L "$e" ]; then remove_except "$e"; fi ;;
    esac
  done
}

# ------------------------------------------------------------------ removing

stop_services() {
  if [ -f "$UNITS/$SERVICE-dashboard.service" ] && made_here "$UNITS/$SERVICE-dashboard.service"; then
    systemctl disable --now --quiet "$SERVICE-dashboard.service" 2> /dev/null || true
    note "Stopped and turned off the service $SERVICE-dashboard."
  fi
  if mine service; then
    systemctl disable --now --quiet "$SERVICE.service" "$SERVICE.socket" 2> /dev/null || true
    note "Stopped and turned off the service $SERVICE."
  elif systemctl is-active --quiet "$SERVICE.service"; then
    systemctl stop "$SERVICE.service" || true
    note "Stopped the service $SERVICE."
  fi
  ! systemctl is-active --quiet "$SERVICE.service" ||
    die "the service $SERVICE didn't stop, so its files were left as they are. Stop it (systemctl stop $SERVICE) and
   run this again."
}

remove_outside() {
  local f
  for f in ${OUTSIDE[@]+"${OUTSIDE[@]}"}; do rm -f -- "$f"; note "Removed $f"; done
  rmdir "$UNITS/$SERVICE.service.d" 2> /dev/null || true
  rmdir "$RECORDS" 2> /dev/null || true
  for f in "$COPIES/$SERVICE/server" "$COPIES/$SERVICE/pack" "$COPIES/$SERVICE" "$COPIES"; do rmdir "$f" 2> /dev/null || true; done
  systemctl daemon-reload
  systemctl reset-failed "$SERVICE.service" "$SERVICE.socket" "$SERVICE-dashboard.service" > /dev/null 2>&1 || true
}

delete_account() {
  local tmp="/tmp/hsperfdata_$RUN_USER"
  # Java keeps a folder for each account that ran it in /tmp, and the dashboard and the updater ran as this one. It
  # is removed as the account itself, which can delete nothing but its own files.
  if [ -d "$tmp" ] && [ ! -L "$tmp" ]; then
    if as_owner rm -rf -- "$tmp" < /dev/null 2> /dev/null && [ ! -e "$tmp" ]; then note "Removed $tmp"; fi
  fi
  if ! userdel "$RUN_USER"; then warn "couldn't delete the account $RUN_USER (userdel failed)."; return 0; fi
  note "Deleted the account $RUN_USER."
  # useradd --user-group made a group of the same name, which userdel leaves when other accounts are in it.
  if getent group "$RUN_USER" > /dev/null 2>&1 && [ -z "$(getent group "$RUN_USER" | cut -d: -f4)" ]; then
    if groupdel "$RUN_USER"; then note "Deleted the group $RUN_USER."; fi
  fi
}

# ------------------------------------------------------------------ main

main() {
  local backups=() goes=() e status listed more default where
  case ${1:-} in -h|--help) sed -n '2,10p' "$SCRIPT_DIR/uninstall.sh" | sed 's/^# \{0,1\}//'; exit 0 ;; esac
  find_folder "${1:-}"
  find_service
  check_account
  check_busy
  find_data
  outside_files
  # Every path from here on is a full one: nothing depends on the folder this was started in.
  cd /
  while IFS= read -r e; do case $e in /*) backups+=("$e") ;; esac; done <<EOF
$(backup_paths | sort -u)
EOF

  step "$PACK_NAME ${VERSION:-} in $SERVER_DIR"
  if [ -n "$SERVICE" ]; then
    if mine service; then note "It runs as the system service $SERVICE, which the installer made, as $RUN_USER."
    else note "It runs as the system service $SERVICE, which was there before the install, as $RUN_USER."; fi
  fi
  note "This removes the server and what its installer made. The world and the backups stay unless the answers below"
  note "say otherwise."

  KEEP=(); KEEP_WORLD=0; KEEP_BACKUPS=0
  if [ -d "$WORLD" ]; then
    step "The world"
    if ask_yes_no "Keep the world (${WORLD#"$SERVER_DIR"/}/, $(size "$WORLD"))?" y; then KEEP_WORLD=1; KEEP+=("$WORLD"); fi
  fi
  if [ ${#backups[@]} -gt 0 ]; then
    where=$BACKUPS
    if [ "${WORLD_BACKUPS#"$BACKUPS"/}" = "$WORLD_BACKUPS" ] && [ "$WORLD_BACKUPS" != "$BACKUPS" ]; then
      where="$BACKUPS and $WORLD_BACKUPS"
    fi
    step "The backups"
    if ask_yes_no "Keep the backups (in $where, $(size "${backups[@]}"))?" y; then
      KEEP_BACKUPS=1
      for e in "${backups[@]}"; do if inside "$e"; then KEEP+=("$e"); fi; done
    fi
  fi
  DELETE_ACCOUNT=0
  if [ -n "$SERVICE" ] && mine account && id "$RUN_USER" > /dev/null 2>&1; then
    step "The account"
    if [ $KEEP_WORLD = 1 ] || [ $KEEP_BACKUPS = 1 ]; then
      note "The account $RUN_USER, which the installer made, stays: it owns the files that stay."
    else
      default=y; [ $GUESSED = 0 ] || default=n
      if ask_yes_no "Delete the account $RUN_USER, which the installer made for the server?" $default; then DELETE_ACCOUNT=1; fi
    fi
  fi

  # What goes from the server folder, by name.
  for e in "$SERVER_DIR"/* "$SERVER_DIR"/.[!.]* "$SERVER_DIR"/..?*; do
    [ -e "$e" ] || [ -L "$e" ] || continue
    status=0; kept "$e" || status=$?
    [ $status != 1 ] || goes+=("${e##*/}")
  done

  step "Ready to uninstall"
  if [ -n "$SERVICE" ]; then
    if [ -f "$UNITS/$SERVICE-dashboard.service" ] && made_here "$UNITS/$SERVICE-dashboard.service"; then
      note "Stops and removes the service $SERVICE-dashboard."
    fi
    if mine service; then note "Stops and removes the service $SERVICE."
    else note "Stops the service $SERVICE, and leaves it in place: the installer didn't make it."; fi
    for e in ${OUTSIDE[@]+"${OUTSIDE[@]}"}; do note "Removes $e"; done
  fi
  if [ ${#KEEP[@]} = 0 ]; then
    note "Deletes the server folder $SERVER_DIR, with everything in it."
  else
    listed=$(printf '%s, ' ${goes[@]+"${goes[@]:0:12}"}); listed=${listed%, }
    more=$(( ${#goes[@]} - 12 )); [ $more -le 0 ] || listed="$listed and $more more"
    note "Deletes from $SERVER_DIR: ${listed:-nothing at its top level}, and what the folders that stay hold"
    note "besides the world and the backups."
  fi
  if [ $KEEP_BACKUPS = 0 ]; then
    for e in ${backups[@]+"${backups[@]}"}; do inside "$e" || { note "Deletes this server's backups in $where (other files there stay)."; break; }; done
  fi
  [ $KEEP_WORLD = 0 ] || note "Keeps the world: $WORLD"
  [ $KEEP_BACKUPS = 0 ] || note "Keeps the backups: $where"
  [ $DELETE_ACCOUNT = 0 ] || note "Deletes the account $RUN_USER."
  ask_yes_no "Uninstall now? Nothing deleted can be brought back." n || die "nothing was changed."

  # An update, or the server, may have started while the questions waited for their answers.
  check_busy
  # The lock keeps an update from starting meanwhile; it goes with the rest of cosmiocraft/.
  as_owner rm -rf -- "$TOOL/lock" < /dev/null
  as_owner mkdir "$TOOL/lock" < /dev/null || die "an install or update started in $SERVER_DIR meanwhile. Nothing was changed."
  printf '%s\n' "$$" | as_owner tee "$TOOL/lock/pid" > /dev/null
  trap 'as_owner rm -rf -- "$TOOL/lock" < /dev/null 2> /dev/null || true' EXIT

  step "Uninstalling"
  if [ -n "$SERVICE" ]; then stop_services; remove_outside; fi
  FAILED=()
  remove_except "$SERVER_DIR"
  if [ $KEEP_BACKUPS = 0 ]; then
    for e in ${backups[@]+"${backups[@]}"}; do inside "$e" || as_owner rm -rf -- "$e" < /dev/null || FAILED+=("$e"); done
    # The backup folders outside the server folder go too once they are empty.
    for e in "$WORLD_BACKUPS" "$BACKUPS"; do
      if [ -d "$e" ] && ! inside "$e"; then as_owner rmdir "$e" < /dev/null 2> /dev/null || true; fi
    done
  fi
  trap - EXIT
  if [ ${#KEEP[@]} = 0 ] && [ ${#FAILED[@]} = 0 ]; then
    # The folder itself is removed by whoever can: its parent may belong to root. It is empty by now.
    rmdir "$SERVER_DIR" 2> /dev/null || as_owner rmdir "$SERVER_DIR" < /dev/null 2> /dev/null || true
  fi
  note "Deleted the server's files in $SERVER_DIR."
  [ $DELETE_ACCOUNT = 0 ] || delete_account

  step "Uninstalled"
  for e in ${FAILED[@]+"${FAILED[@]}"}; do warn "couldn't delete $e"; done
  if [ ! -d "$SERVER_DIR" ]; then
    note "The server folder $SERVER_DIR is gone."
  elif [ ${#KEEP[@]} = 0 ] && [ ${#FAILED[@]} = 0 ]; then
    note "The server folder $SERVER_DIR is empty, and stays (it couldn't be removed)."
  fi
  [ $KEEP_WORLD = 0 ] || note "The world stays in $WORLD."
  [ $KEEP_BACKUPS = 0 ] || note "The backups stay in $where."
  if [ -n "$SERVICE" ] && ! mine service; then
    note "The service $SERVICE stays, as it was there before the install. Its server is gone: turn it off with"
    note "systemctl disable $SERVICE, or point it at another server."
  fi
  if [ -n "$SERVICE" ] && mine account && [ $DELETE_ACCOUNT = 0 ] && id "$RUN_USER" > /dev/null 2>&1; then
    note "The account $RUN_USER stays. Delete it later with: userdel $RUN_USER"
  fi
  [ ${#FAILED[@]} = 0 ] || exit 1
}

main "$@"; exit
