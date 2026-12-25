#!/usr/bin/env bash
# Installs a CosmioCraft server on Linux or macOS: NeoForge, every server mod and the quest book, plus an updater
# that keeps it up to date.
#
#   ./install.sh [SERVER_FOLDER]
#
# Run it from the unzipped release (CosmioCraft/server/install.sh), either as the user that will run the server or
# as root, which can also set it up as a system service that starts with the machine and runs as its own account.
# It asks before every choice. A folder that already holds a NeoForge server can be used: its world and settings
# are kept, and the pack takes over its mods folder (mods that aren't part of the pack stay).
# On a server it installed, the installer of that server's release runs again: it sets up the dashboard and brings
# the commands it made, such as <service>-update, up to date. As root, it runs only from a release no other account
# can change, such as one unzipped as root: never from the server folder, which belongs to the server's account.
# uninstall.sh, beside it, removes what it made; for a system service, root runs <service>-uninstall instead.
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
    printf '\nSTOPPED: as root, the installer runs only from a release that no other account can change, and\n' >&2
    printf '   %s is not one: it belongs to another account, every account or another group can write\n' "$bad" >&2
    printf '   to it, or it is a link.\n' >&2
    printf '   Unzip the release as root (or as the account that runs sudo) and run its server/install.sh from there.\n' >&2
    exit 1
  fi
fi
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"
read_env "$RELEASE_DIR/pack/release.env" PACK
: "${PACK_NAME:?}" "${PACK_VERSION:?}" "${PACK_REPOSITORY:?}" "${PACK_MINECRAFT:?}" "${PACK_NEOFORGE_VERSION:?}" "${PACK_SERVER_JAVA:?}"

case ${1:-} in -h|--help) sed -n '2,14p' "$SCRIPT_DIR/install.sh" | sed 's/^# \{0,1\}//'; exit 0 ;; esac
LOWER=$(printf '%s' "$PACK_NAME" | tr '[:upper:]' '[:lower:]')
SBIN=/usr/local/sbin

step "$PACK_NAME $PACK_VERSION Server: Minecraft $PACK_MINECRAFT with NeoForge $PACK_NEOFORGE_VERSION"
for tool in tar sed grep cut cmp; do command -v "$tool" >/dev/null 2>&1 || die "this needs '$tool', which isn't installed."; done
JAVA=$(find_java "$PACK_SERVER_JAVA") || die "the server needs Java $PACK_SERVER_JAVA or newer, and none was found.
   Install it first: the system's openjdk-$PACK_SERVER_JAVA package where there is one, or Eclipse Temurin from
   https://adoptium.net (or set JAVA=/path/to/java). Then run this again."
note "Java $(java_major "$JAVA"): $JAVA"

# ------------------------------------------------------------------ questions (nothing changes until the end)

DIR=${1:-}
if [ "${RELEASE_DIR##*/}" = release ] && [ -f "${RELEASE_DIR%/*}/state" ]; then
  default_dir=${RELEASE_DIR%/*}; default_dir=${default_dir%/*}   # the server this release is installed in
elif [ "$(id -u)" = 0 ]; then default_dir="/srv/$LOWER-server"; else default_dir="$HOME/$LOWER-server"; fi
[ -n "$DIR" ] || DIR=$(ask "Folder for the server (made if it doesn't exist):" "$default_dir")
case $DIR in "~") DIR=$HOME ;; "~"/*) DIR="$HOME/${DIR#"~/"}" ;; esac
case $DIR in /*) ;; *) DIR="$(pwd -P)/$DIR" ;; esac
DIR=${DIR%"${DIR##*[!/]}"}; DIR=${DIR:-/}   # without a slash at the end
# The folder is only made once every question is answered. Until then its full path is worked out from the nearest
# folder above it that exists.
parent=$DIR; rest=
while [ ! -d "$parent" ]; do
  [ ! -e "$parent" ] || die "$parent is a file, not a folder."
  rest="/${parent##*/}$rest"; parent=$(dirname "$parent")
done
case "$rest/" in */./*|*/../*) die "give the folder's path without . or .. in it." ;; esac
SERVER_DIR="$(cd "$parent" && pwd -P)"; SERVER_DIR="${SERVER_DIR%/}$rest"
TOOL="$SERVER_DIR/cosmiocraft"
if [ -n "$rest" ]; then NEW_DIR=1; OWNER=$(id -un)
else NEW_DIR=0; OWNER=$(folder_owner "$SERVER_DIR"); OWNER=${OWNER%%:*}; fi
# A finished install (EXISTING=1) keeps its server, world and settings: only the dashboard and the commands the
# installer made are set up or brought up to date, and the server may keep running.
EXISTING=0
if [ -f "$TOOL/settings.conf" ]; then
  if [ -f "$TOOL/state" ] && [ -d "$TOOL/release" ]; then
    installed=$(sed -n 's/^version=//p' "$TOOL/state" | tail -n 1)
    if [ "$installed" != "$PACK_VERSION" ]; then
      die "$SERVER_DIR already has $PACK_NAME ${installed:-(no version)}, and this installer comes with $PACK_VERSION.
   To update the server: ./update.sh in that folder, or, if it runs as a system service, <service>-update as root.
   To change its setup, run the installer of its own release: bash \"$TOOL/release/server/install.sh\" as the folder's
   account, or, for a system service, as root from $PACK_NAME $installed unzipped as root:
   https://github.com/$PACK_REPOSITORY/releases/tag/v$installed"
    fi
    EXISTING=1
    note "$SERVER_DIR already has $PACK_NAME $PACK_VERSION."
    note "Its server, world and settings stay as they are: this sets up the dashboard and brings the commands the"
    note "installer made up to date."
  else
    note "An earlier install into $SERVER_DIR didn't finish. This one picks up where it stopped."
  fi
fi
[ $EXISTING = 1 ] || ! server_running || die "a server is running in $SERVER_DIR. Stop it first."
if [ $NEW_DIR = 0 ] && [ -n "$(ls -A "$SERVER_DIR")" ] && [ ! -f "$TOOL/settings.conf" ]; then
  if [ -f "$SERVER_DIR/server.properties" ] || [ -d "$SERVER_DIR/mods" ]; then
    note "$SERVER_DIR already holds a server. Its world and settings are kept; the pack takes over its mods"
    note "folder (mods that aren't part of the pack stay)."
    ask_yes_no "Use it?" y || die "nothing was changed."
  else
    ask_yes_no "$SERVER_DIR isn't empty. Install the server into it anyway?" n || die "nothing was changed."
  fi
fi

EULA=0
if [ $EXISTING = 0 ] && ! grep -qs '^eula=true' "$SERVER_DIR/eula.txt"; then
  step "Minecraft's EULA"
  note "Running a Minecraft server means agreeing to Mojang's End User License Agreement:"
  note "https://aka.ms/MinecraftEULA"
  ask_yes_no "Agree to the EULA?" n || die "a Minecraft server can't run without agreeing to the EULA. Nothing was installed."
  EULA=1
fi

MEMORY=
if [ $EXISTING = 0 ] && ! grep -qs '^-Xmx' "$SERVER_DIR/user_jvm_args.txt"; then
  total=0
  if [ -r /proc/meminfo ]; then total=$(( ($(sed -n 's/^MemTotal: *\([0-9]*\) kB.*/\1/p' /proc/meminfo) + 524288) / 1048576 ))
  elif sysctl -n hw.memsize >/dev/null 2>&1; then total=$(( ($(sysctl -n hw.memsize) + 536870912) / 1073741824 )); fi
  step "Memory"
  if [ "$total" -gt 0 ]; then
    suggest=$((total - 2)); [ $suggest -le 10 ] || suggest=10; [ $suggest -ge 4 ] || suggest=4
    most=$((total - 1)); [ $most -ge 2 ] || most=2; [ $suggest -le $most ] || suggest=$most
    note "This machine has $total GB. The pack runs well with 6 to 8 GB for a few players; leave at least 2 GB for the system."
  else
    suggest=6; most=64
  fi
  MEMORY=$(ask_number "GB of memory for the server:" "$suggest" 2 "$most")
fi

WHITELIST=no
if [ $EXISTING = 0 ] && [ ! -f "$SERVER_DIR/server.properties" ]; then
  step "Who Can Join"
  note "Bots scan the internet for Minecraft servers all day long. With the whitelist on, only players on it can"
  note "join (the console command whitelist add <name> adds one)."
  if ask_yes_no "Turn the whitelist on?" y; then WHITELIST=yes; fi
fi

SERVICE=; RUN_USER=; MAKE_USER=0; NEW_SERVICE=0; START_NOW=0
# unit_exists NAME: whether systemd knows a unit of that name, wherever its file is. (Unsure counts as yes.)
unit_exists() { [ "$(systemctl show -p LoadState --value "$1" 2>/dev/null || true)" != not-found ]; }
if [ $EXISTING = 1 ]; then
  # Its system service, if the installer made one: the <service>-update it made for this folder names it.
  for f in "$SBIN"/*-update; do
    if ! { [ -f "$f" ] && made_here "$f" && grep -qxF -- "dir=$(printf '%q' "$SERVER_DIR")" "$f"; }; then continue; fi
    SERVICE=$(line_value "$f" service); RUN_USER=$(line_value "$f" user)
    case $SERVICE in ''|*[!A-Za-z0-9_-]*) die "$f names the service '$SERVICE', which can't be right." ;; esac
    case $RUN_USER in ''|root|*[!a-z0-9_-]*) die "$f names the account '$RUN_USER', which can't be right." ;; esac
    [ "$(id -u)" = 0 ] || die "the server in $SERVER_DIR runs as the system service $SERVICE: run this as root."
    unit_exists "$SERVICE.service" || die "$f is for the service $SERVICE, which isn't on this machine anymore."
    [ "$RUN_USER" = "$OWNER" ] ||
      die "$SERVER_DIR belongs to $OWNER, but its service $SERVICE runs as $RUN_USER. Nothing was changed."
    note "It runs as the system service $SERVICE, as $RUN_USER."
    break
  done
  if [ -z "$SERVICE" ] && [ "$(id -un)" != "$OWNER" ]; then
    die "$SERVER_DIR belongs to $OWNER, and no system service made by this installer runs it: run this as $OWNER.
   Nothing was changed."
  fi
elif [ "$(id -u)" = 0 ] && [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
  step "Starting and Stopping"
  note "As a system service the server starts with the machine, restarts after a crash and runs as its own account."
  note "Without one, it is started by hand with ./start.sh. Either way, an update downloaded while the server runs"
  note "goes in at its next start."
  if ask_yes_no "Set it up as a system service?" y; then
    while :; do
      SERVICE=$(ask "Name for the service:" "$LOWER")
      case $SERVICE in ''|*[!A-Za-z0-9_-]*) warn "Use only letters, digits, - and _."; continue ;; esac
      if unit_exists "$SERVICE.socket" && ! unit_exists "$SERVICE.service"; then
        warn "There's already a $SERVICE.socket on this machine. Choose another name."; continue
      fi
      if unit_exists "$SERVICE.service"; then
        # A service that's already there can be used if it runs this folder's server as the folder's owner.
        RUN_USER=$(systemctl show -p User --value "$SERVICE" 2>/dev/null || true)
        workdir=$(systemctl show -p WorkingDirectory --value "$SERVICE" 2>/dev/null || true)
        if [ -n "$RUN_USER" ] && [ "$RUN_USER" != root ] && [ "$RUN_USER" = "$OWNER" ] && [ "$workdir" = "$SERVER_DIR" ]; then
          ask_yes_no "There's already a service called $SERVICE, running this folder's server as $RUN_USER. Use it?" y && break
        else
          warn "There's already a service called $SERVICE, and it doesn't run this folder's server as the folder's owner."
        fi
        RUN_USER=; continue
      fi
      NEW_SERVICE=1; break
    done
    if [ $NEW_SERVICE = 1 ]; then
      case $SERVER_DIR in /root|/root/*|/home/*)
        die "a service can't run from $SERVER_DIR (a home folder). Run this again with a folder such as /srv/$LOWER-server." ;;
      esac
      while :; do
        RUN_USER=$(ask "User account to run it as (not root):" "minecraft")
        case $RUN_USER in ''|root|*[!a-z0-9_-]*) warn "Use a lowercase account name other than root."; continue ;; esac
        # The folder is handed to this account. One that already belongs to someone else, with files in it, isn't.
        if [ $NEW_DIR = 0 ] && [ "$OWNER" != root ] && [ "$OWNER" != "$RUN_USER" ] && [ -n "$(ls -A "$SERVER_DIR")" ]; then
          warn "$SERVER_DIR and its files belong to $OWNER. Run the service as $OWNER, or install into another folder."
          continue
        fi
        break
      done
      if ! id "$RUN_USER" >/dev/null 2>&1; then
        ask_yes_no "There's no account '$RUN_USER'. Make it (a system account nobody can log in to)?" y || die "nothing was changed."
        MAKE_USER=1
      fi
    fi
    if [ -e "$SBIN/$SERVICE-update" ] && ! made_here "$SBIN/$SERVICE-update"; then
      die "$SBIN/$SERVICE-update already exists, and this installer didn't make it. Nothing was changed."
    fi
    if ask_yes_no "Start the server when the install is done? (The first start makes the world: a few minutes.)" y; then START_NOW=1; fi
  fi
fi
# systemd reads %, $, " and \ in its unit files as its own syntax, so the paths the units name can't have them.
if [ -n "$SERVICE" ]; then
  # Root's own copy of the uninstaller, for $SBIN/$SERVICE-uninstall.
  ROOT_COPY="/usr/local/lib/$LOWER/$SERVICE"
  if [ -e "$SBIN/$SERVICE-uninstall" ] && ! made_here "$SBIN/$SERVICE-uninstall"; then
    die "$SBIN/$SERVICE-uninstall already exists, and this installer didn't make it. Nothing was changed."
  fi
  for p in "$SERVER_DIR" "$JAVA"; do
    case $p in *[%\$\"\\]*|*[[:cntrl:]]*)
      die "a system service can't use the path $p: systemd reads %, \$, \" and \\ in it as its own syntax. Nothing was changed." ;;
    esac
  done
fi
if [ -z "$SERVICE" ] && [ "$(id -u)" = 0 ] && [ "$OWNER" != root ]; then
  die "$SERVER_DIR belongs to $OWNER: run this as $OWNER (or as root with a system service). Nothing was changed."
fi

# DASH_NEW=0: the dashboard was set up before (it has its dashboard.conf), and only its files are brought up to date.
DASHBOARD=0; DASH_PORT=8443; DASH_NEW=1
if [ -f "$RELEASE_DIR/server/dashboard.jar" ]; then
  if [ $EXISTING = 1 ] && [ -f "$TOOL/dashboard.conf" ]; then
    DASHBOARD=1; DASH_NEW=0
    DASH_PORT=$(sed -n 's/^[[:space:]]*PORT[[:space:]]*=//p' "$TOOL/dashboard.conf" | tail -n 1 | tr -d ' \t\r')
    case $DASH_PORT in ''|*[!0-9]*) DASH_PORT=8443 ;; esac
  else
    step "The Dashboard"
    note "A web page for running the server from any computer or phone on the local network: what happened and who"
    note "couldn't get in, who's playing and where, letting players in, the console, backups and health. Its password"
    note "is set afterwards. It talks to the game through RCON (port 25575), which this turns on with a long random"
    note "password. Keep both ports closed to the internet."
    if ask_yes_no "Set up the dashboard?" y; then
      DASHBOARD=1
      DASH_PORT=$(ask_number "Port for it (https):" 8443 1024 65535)
    fi
  fi
  if [ $DASHBOARD = 1 ] && [ -n "$SERVICE" ]; then
    for f in "/etc/systemd/system/$SERVICE-dashboard.service" "/etc/polkit-1/rules.d/50-$SERVICE-dashboard.rules" \
             "$SBIN/$SERVICE-dashboard-password"; do
      [ ! -e "$f" ] || made_here "$f" || die "$f already exists, and this installer didn't make it. Nothing was changed."
    done
  fi
fi
# Whether the game's RCON, which the dashboard needs, was on before: the dashboard's setup turns it on.
RCON_WAS_ON=0
if [ "$(property "$SERVER_DIR/server.properties" enable-rcon)" = true ] &&
   [ -n "$(property "$SERVER_DIR/server.properties" rcon.password)" ]; then RCON_WAS_ON=1; fi

if [ $EXISTING = 1 ]; then
  step "Ready"
  note "Folder:    $SERVER_DIR ($PACK_NAME $PACK_VERSION)"
  if [ -n "$SERVICE" ]; then
    note "Updates:   $SBIN/$SERVICE-update, brought up to date, and the service's start step, which puts in an"
    note "           update downloaded while the server runs (/etc/systemd/system/$SERVICE.service.d)"
    note "Uninstall: $SBIN/$SERVICE-uninstall, with its own copy of the uninstaller in $ROOT_COPY"
  else note "Updates:   update.sh and start.sh in the server folder, brought up to date"; fi
  as=$([ -z "$SERVICE" ] || printf ', as the service %s' "$SERVICE-dashboard")
  if [ $DASHBOARD = 0 ]; then note "Dashboard: Not Set Up"
  elif [ $DASH_NEW = 1 ]; then note "Dashboard: Set up on port $DASH_PORT$as."
  else note "Dashboard: On port $DASH_PORT$as, its files brought up to date."; fi
  note "A file that changes is copied to the updater's backup folder first."
  ask_yes_no "Go ahead?" y || die "nothing was changed."
else
  step "Ready to Install"
  note "Folder:   $SERVER_DIR$([ $NEW_DIR = 0 ] || printf ' (new)')"
  [ -z "$MEMORY" ] || note "Memory:   $MEMORY GB"
  [ "$WHITELIST" = no ] || note "Whitelist: On"
  if [ $NEW_SERVICE = 1 ]; then note "Service:  $SERVICE, running as $RUN_USER$([ $MAKE_USER = 0 ] || printf ' (new account)')"
  elif [ -n "$SERVICE" ]; then note "Service:  $SERVICE (already there), running as $RUN_USER"
  else note "Starting: By Hand (./start.sh)"; fi
  [ -z "$SERVICE" ] || note "Updates:  $SBIN/$SERVICE-update, as root (the update itself runs as $RUN_USER)"
  [ -z "$SERVICE" ] || note "Uninstall: $SBIN/$SERVICE-uninstall, as root"
  [ $DASHBOARD = 0 ] || note "Dashboard: On port $DASH_PORT$([ -z "$SERVICE" ] || printf ', as the service %s' "$SERVICE-dashboard")."
  ask_yes_no "Install now?" y || die "nothing was changed."
fi

# ------------------------------------------------------------------ install

# With a service, everything in the server folder is written as the account that runs the server (as_owner).
write_file() { as_owner tee "$1" > /dev/null; }   # write_file FILE < CONTENT

# The files the installer makes are rewritten only when they change, and the ones they replace are copied to the
# updater's backup folder first (as <file name>-<date and time>), like every file the updater replaces. The newest
# KEEP_BACKUPS copies of each file are kept.
STAMP=$(date '+%Y-%m-%d_%H-%M-%S')
prune_copies() {   # prune_copies NAME
  local copies=() f n
  # shellcheck disable=SC2086  # STAMP_GLOB is a pattern; the names it matches come in time order
  for f in "$CFG_BACKUP_DIR/$1"-$STAMP_GLOB; do [ ! -f "$f" ] || copies+=("$f"); done
  n=$(( ${#copies[@]} - CFG_KEEP_BACKUPS ))
  while [ "$n" -gt 0 ]; do n=$((n - 1)); as_owner rm -f -- "${copies[$n]}" < /dev/null; done
}
said() { if [ -f "$1" ]; then note "Updated $1"; else note "Made $1"; fi; }
# put_root FILE MODE < CONTENT: a file outside the server folder, written by root. CHANGED says whether it changed
# (in the caller's shell only when the content comes from a redirection: after a pipe, put_root ran in a subshell).
put_root() {
  local new="$1.new.$$"
  cat > "$new"
  if [ -f "$1" ] && cmp -s "$new" "$1"; then rm -f "$new"; CHANGED=0; note "Up to date: $1"; return 0; fi
  if [ -f "$1" ]; then
    as_owner mkdir -p "$CFG_BACKUP_DIR"
    as_owner tee "$CFG_BACKUP_DIR/${1##*/}-$STAMP" < "$1" > /dev/null
    prune_copies "${1##*/}"
  fi
  chmod "$2" "$new"; said "$1"; mv -f "$new" "$1"; CHANGED=1
}
# put_owned FILE MODE < CONTENT: the same for a file in the server folder, written as the account that owns it.
put_owned() {
  local new="$TOOL/${1##*/}.new"
  write_file "$new"
  if [ -f "$1" ] && as_owner cmp -s "$new" "$1" < /dev/null; then
    as_owner rm -f "$new"; CHANGED=0; note "Up to date: $1"; return 0
  fi
  if [ -f "$1" ]; then
    as_owner mkdir -p "$CFG_BACKUP_DIR"; as_owner cp -p "$1" "$CFG_BACKUP_DIR/${1##*/}-$STAMP"; prune_copies "${1##*/}"
  fi
  as_owner chmod "$2" "$new"; said "$1"; as_owner mv -f "$new" "$1"; CHANGED=1
}

# What the installer makes outside the server folder for a system service, recorded before it makes any of it, in a
# file only root can change: uninstall.sh removes what this lists, and never a service, console command or account
# that was there before. An install that didn't finish keeps what the earlier run recorded.
if [ $EXISTING = 0 ] && [ -n "$SERVICE" ]; then
  record="/var/lib/$LOWER/$SERVICE.installed"
  made=
  if [ -f "$record" ] && grep -qxF -- "dir=$(printf '%q' "$SERVER_DIR")" "$record"; then
    made=$(sed -n 's/^made=//p' "$record" | tr '\n' ' ')
  fi
  [ $MAKE_USER = 0 ] || made="$made account"
  [ $NEW_SERVICE = 0 ] || made="$made service"
  [ $NEW_SERVICE = 0 ] || [ -e "$SBIN/$SERVICE-console" ] || made="$made console"
  mkdir -p "/var/lib/$LOWER"
  {
    printf "# Made by %s's install.sh: what it made for the server in %s. uninstall.sh reads it.\n" "$PACK_NAME" "$SERVER_DIR"
    printf '# made=account: the account; made=service: the service and its socket; made=console: %s.\n' "$SBIN/$SERVICE-console"
    printf 'service=%q\nuser=%q\ndir=%q\n' "$SERVICE" "$RUN_USER" "$SERVER_DIR"
    for m in account service console; do case " $made " in *" $m "*) printf 'made=%s\n' "$m" ;; esac; done
  } > "$record.new.$$"
  chmod 644 "$record.new.$$"; mv -f "$record.new.$$" "$record"
fi
if [ $MAKE_USER = 1 ]; then
  useradd --system --user-group --home-dir "$SERVER_DIR" --no-create-home --shell /usr/sbin/nologin "$RUN_USER"
  note "Made the account $RUN_USER."
fi
[ $NEW_DIR = 0 ] || mkdir -p "$SERVER_DIR" || die "couldn't make the folder $SERVER_DIR. Nothing was installed."
if [ $NEW_SERVICE = 1 ]; then
  chown -R -P "$RUN_USER:$(id -gn "$RUN_USER")" "$SERVER_DIR"
  # A folder made for the service is its account's: other accounts can't read the RCON password in server.properties,
  # nor the backups that hold copies of it.
  [ $NEW_DIR = 0 ] || chmod 750 "$SERVER_DIR"
fi
as_owner mkdir -p "$TOOL/backups"
# One install or update at a time: the folder cosmiocraft/lock, with this installer's process id in lock/pid, so that
# the dashboard and the updater know who holds it. A lock whose process has gone (an install or update that was
# stopped part-way) is taken over, by one taker at a time: the one that makes cosmiocraft/lock.takeover, which looks
# at the lock again once it has, as the updater does. A lock.takeover older than a minute was left by a killed run.
STALE_HOLDER=
stale_lock() {
  local holder=
  [ ! -f "$TOOL/lock/pid" ] || holder=$(head -n 1 "$TOOL/lock/pid" | tr -cd '0-9')
  [ -n "$holder" ] && ! lock_holder_runs "$TOOL/lock" "$holder" && STALE_HOLDER=$holder
}
take_lock() {
  local got=1
  as_owner mkdir "$TOOL/lock" 2>/dev/null && return 0
  stale_lock || return 1
  if ! as_owner mkdir "$TOOL/lock.takeover" 2>/dev/null; then
    [ -n "$(find "$TOOL/lock.takeover" -maxdepth 0 -mmin +1 2>/dev/null)" ] || return 1
    as_owner rmdir "$TOOL/lock.takeover" 2>/dev/null || true
    as_owner mkdir "$TOOL/lock.takeover" 2>/dev/null || return 1
  fi
  if as_owner mkdir "$TOOL/lock" 2>/dev/null; then
    got=0
  elif stale_lock; then
    warn "took over the lock of an install or update that was stopped part-way (process $STALE_HOLDER is gone)."
    as_owner rm -rf "$TOOL/lock"
    as_owner mkdir "$TOOL/lock" 2>/dev/null && got=0
  fi
  as_owner rmdir "$TOOL/lock.takeover" 2>/dev/null || true
  return $got
}
take_lock || die "another install or update is running in $SERVER_DIR (it holds cosmiocraft/lock)."
printf '%s\n' "$$" | as_owner tee "$TOOL/lock/pid" > /dev/null
trap 'as_owner rm -rf "$TOOL/lock" 2>/dev/null || true' EXIT

if [ $EULA = 1 ]; then
  printf '# Agreed to by %s on %s, through install.sh (https://aka.ms/MinecraftEULA)\neula=true\n' \
    "$(id -un)" "$(date '+%Y-%m-%d %H:%M')" | write_file "$SERVER_DIR/eula.txt"
fi
if [ $EXISTING = 0 ] && [ ! -f "$SERVER_DIR/server.properties" ]; then
  { cat "$RELEASE_DIR/pack/server.properties"; [ "$WHITELIST" = no ] || printf 'white-list=true\nenforce-whitelist=true\n'; } |
    write_file "$SERVER_DIR/server.properties"
fi
# The options are a copy of pack/facts.conf, as are update.ps1's; tools/test-tools.py compares the three.
if [ -n "$MEMORY" ]; then
  write_file "$SERVER_DIR/user_jvm_args.txt" <<EOF
# Java settings for the server, read by run.sh. -Xmx is the most memory it may use.
-Xms2G
-Xmx${MEMORY}G
-XX:+UseG1GC
-XX:+ParallelRefProcEnabled
-XX:MaxGCPauseMillis=200
-XX:+UnlockExperimentalVMOptions
-XX:+DisableExplicitGC
-XX:G1NewSizePercent=30
-XX:G1MaxNewSizePercent=40
-XX:G1HeapRegionSize=8M
-XX:G1ReservePercent=20
-XX:InitiatingHeapOccupancyPercent=15
-XX:+UseCompactObjectHeaders
EOF
fi

[ $EXISTING = 1 ] || [ ! -f "$TOOL/settings.conf" ] || note "Kept the settings from the earlier install: $TOOL/settings.conf"
[ -f "$TOOL/settings.conf" ] || {
  printf '# Settings for the updater, which keeps this %s server up to date, and for the dashboard. One NAME=value\n' "$PACK_NAME"
  printf '# per line.\n\n'
  if [ -n "$SERVICE" ]; then
    printf '# The system service %s is stopped and started with systemctl, so these two stay empty.\n' "$SERVICE"
  else
    printf '# How the dashboard (and ./update.sh --rollback) stops and starts the server. Empty STOP_COMMAND: the\n'
    printf "# console's own stop. A START_COMMAND runs ./start.sh, which puts in an update downloaded while the server\n"
    printf '# was running before the game starts. Empty START_COMMAND: nothing starts it.\n'
  fi
  cat <<'EOF'
STOP_COMMAND=
START_COMMAND=

# How many seconds the dashboard warns the players before it stops or restarts the server. 0: no warning.
WARN_SECONDS=60

# Where backups go (a folder inside the server folder, or a full path), how many updates' backups to keep, and
# whether each backup also gets a copy of the world (yes or no).
BACKUP_DIR=cosmiocraft/backups
KEEP_BACKUPS=3
BACKUP_WORLD=yes
EOF
} | write_file "$TOOL/settings.conf"
load_settings "$TOOL/settings.conf"   # for BACKUP_DIR

# The service, and the two commands root runs for it. They live outside the server folder, where only root can
# change them.
if [ $NEW_SERVICE = 1 ]; then
  group=$(id -gn "$RUN_USER")
  if [ -e "$SBIN/$SERVICE-console" ]; then
    note "Kept the $SBIN/$SERVICE-console that was already there."
  else
    cat > "$SBIN/$SERVICE-console" <<EOF
#!/bin/sh
# Sends one command to the $SERVICE server's console and shows what it printed: $SERVICE-console whitelist add Steve
[ \$# -gt 0 ] || { echo "usage: $SERVICE-console <command>" >&2; exit 2; }
systemctl is-active --quiet $SERVICE || { echo "The server isn't running." >&2; exit 1; }
since=\$(date '+%Y-%m-%d %H:%M:%S')
printf '%s\n' "\$*" > /run/$SERVICE.stdin
sleep 2
journalctl -u $SERVICE --since "\$since" -o cat --no-pager
EOF
    chmod 755 "$SBIN/$SERVICE-console"
  fi
  cat > "/etc/systemd/system/$SERVICE.socket" <<EOF
# Console input for the $SERVICE Minecraft server: $SERVICE-console writes commands here.
[Unit]
Description=Console of the $SERVICE Minecraft server
PartOf=$SERVICE.service

[Socket]
ListenFIFO=/run/$SERVICE.stdin
SocketUser=$RUN_USER
SocketGroup=$group
SocketMode=0600
RemoveOnStop=true
EOF
  cat > "/etc/systemd/system/$SERVICE.service" <<EOF
# $PACK_NAME Minecraft server in $SERVER_DIR, made by its install.sh.
[Unit]
Description=Minecraft server ($PACK_NAME)
Wants=network-online.target
After=network-online.target $SERVICE.socket
BindsTo=$SERVICE.socket

[Service]
Type=simple
User=$RUN_USER
Group=$group
WorkingDirectory=$SERVER_DIR
Environment="PATH=$(dirname "$JAVA"):/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
ExecStart="$SERVER_DIR/run.sh" nogui
# Saves the world and waits until the server has really exited.
ExecStop=/bin/sh -c '[ -n "\$MAINPID" ] || exit 0; echo stop > /run/$SERVICE.stdin; tail -f --pid="\$MAINPID" /dev/null'
StandardInput=socket
StandardOutput=journal
StandardError=journal
TimeoutStopSec=180
Restart=on-failure
RestartSec=20
SuccessExitStatus=0 143
# If the server is ever taken over, it can still only write to its own folder.
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=strict
ProtectHome=read-only
ReadWritePaths="$SERVER_DIR"
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --quiet "$SERVICE.service"
  note "Made the service $SERVICE (starts with the machine)."
fi
if [ -n "$SERVICE" ]; then
  {
    printf '#!/bin/bash\n'
    printf "# Made by %s's install.sh: updates the %s server in %s (service %s).\n" "$PACK_NAME" "$PACK_NAME" "$SERVER_DIR" "$SERVICE"
    cat <<'EOF'
# Run it as root, with update.sh's options: --check, --rollback, --version X, --yes, --help.
# The update itself runs as the server's account, never as root, since that account can change the updater's files
# in the server folder. This script only stops the service (for --rollback) when the update asks it to. An update
# downloaded while the server runs goes in at the service's next start (its drop-in file cosmiocraft-update.conf).
EOF
    printf 'service=%q\nuser=%q\ndir=%q\nconsole=%q\n' "$SERVICE" "$RUN_USER" "$SERVER_DIR" "$SBIN/$SERVICE-console"
    cat <<'EOF'
set -u
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 1; }
cd "$dir" || exit 1

# The update asks through two pipes in a folder that only root can change: "stop", "start" or "say TEXT".
ctl=$(mktemp -d /run/cosmiocraft-update.XXXXXX) || exit 1
trap 'rm -rf "$ctl"' EXIT
mkfifo -m 600 "$ctl/request" "$ctl/reply" && chown "$user" "$ctl/request" "$ctl/reply" && chmod 711 "$ctl" || exit 1
while :; do
  IFS=' ' read -r verb text < "$ctl/request" || continue
  case $verb in
    stop) systemctl stop "$service" ;;
    # A start by hand is a new attempt: it first clears the count of failed starts behind the service's start limit.
    start) systemctl reset-failed "$service" 2> /dev/null; systemctl start "$service" ;;
    say) text=$(printf '%s' "$text" | tr -cd 'A-Za-z0-9 .,:;!?()+-' | cut -c1-200)
         [ -x "$console" ] && "$console" "say $text" > /dev/null 2>&1 ;;
    *) false ;;
  esac
  echo "$?" > "$ctl/reply"
done &
helper=$!
trap 'kill "$helper" 2> /dev/null; rm -rf "$ctl"' EXIT

pty=
if [ -t 0 ] && runuser --help 2>&1 | grep -q -- '--pty'; then pty=--pty; fi
before=$(cat "$dir/cosmiocraft/state" 2>/dev/null)
runuser ${pty:+"$pty"} -u "$user" -- env COSMIOCRAFT_CONTROL="$ctl" COSMIOCRAFT_SERVICE="$service" \
  bash "$dir/cosmiocraft/release/server/update.sh" --server-dir "$dir" "$@"
status=$?
# The dashboard runs from the release folder: after an update (or a rollback) it restarts with the new one.
if [ "$(cat "$dir/cosmiocraft/state" 2>/dev/null)" != "$before" ]; then
  systemctl try-restart "$service-dashboard.service" > /dev/null 2>&1
fi
exit $status
EOF
  } | put_root "$SBIN/$SERVICE-update" 755

  # The service's start step: an update downloaded while the server was running goes in before the game starts. It
  # runs as the service's account, in its working folder (the server folder). An update that doesn't go in is undone,
  # and the game starts all the same (the "-": its failure doesn't stop the start). A drop-in file, so the service's
  # own unit file stays as it is.
  # The start limit is in the same file: a server that fails at every start (a mod that doesn't load, a damaged world)
  # is restarted by the service 20 seconds after each failure, with a crash report and a log each time, for as long as
  # nobody looks. After five starts in half an hour the service stays stopped. The limit counts starts by hand too,
  # so the update command and the dashboard clear the count (systemctl reset-failed) before they start the server.
  mkdir -p "/etc/systemd/system/$SERVICE.service.d"
  {
    printf "# Made by %s's install.sh: an update that %s downloaded while the server was running goes in at the\n" "$PACK_NAME" "$SERVICE-update"
    printf "# service's next start, before the game starts. A server that fails at every start stays stopped after\n"
    printf '# five starts in half an hour; systemctl reset-failed %s clears that count.\n' "$SERVICE"
    printf '[Unit]\n'
    printf 'StartLimitIntervalSec=1800\n'
    printf 'StartLimitBurst=5\n'
    printf '\n'
    printf '[Service]\n'
    printf "ExecStartPre=-/bin/sh -c '[ ! -f cosmiocraft/pending/ready ] || exec bash cosmiocraft/pending/%s/server/update.sh --server-dir . --at-start'\n" "$PACK_NAME"
    printf '# The update, with a copy of the world first, takes longer than a start on its own.\n'
    printf 'TimeoutStartSec=30min\n'
    case $CFG_BACKUP_DIR in "$SERVER_DIR"|"$SERVER_DIR"/*) ;; *) printf 'ReadWritePaths=-"%s"\n' "$CFG_BACKUP_DIR" ;; esac
  } | put_root "/etc/systemd/system/$SERVICE.service.d/cosmiocraft-update.conf" 644
  # Every time, not only when the file changed: put_root ran in the pipe's subshell, so CHANGED isn't known here, and a
  # run that stopped before this line left the file written but not loaded.
  systemctl daemon-reload

  # The uninstaller, as root's own command with its own copy of uninstall.sh: the copy in the server folder belongs to
  # the server's account, which could change it before root ran it. The copy comes from this release, which root runs
  # from a folder of its own; the updates leave it as it is, as they make nothing outside the server folder.
  for f in server/uninstall.sh server/lib.sh pack/release.env; do
    mkdir -p "$ROOT_COPY/${f%/*}"
    cp "$RELEASE_DIR/$f" "$ROOT_COPY/$f.new.$$"
    chmod 644 "$ROOT_COPY/$f.new.$$"
    mv -f "$ROOT_COPY/$f.new.$$" "$ROOT_COPY/$f"
  done
  chmod 755 "${ROOT_COPY%/*}" "$ROOT_COPY" "$ROOT_COPY/server" "$ROOT_COPY/pack"
  note "Copied the uninstaller to $ROOT_COPY"
  {
    printf '#!/bin/bash\n'
    printf "# Made by %s's install.sh: uninstalls the %s server in %s (service %s), with a copy of\n" "$PACK_NAME" "$PACK_NAME" "$SERVER_DIR" "$SERVICE"
    printf '# its uninstaller that only root can change. Run it as root: it asks before it changes anything.\n'
    printf 'dir=%q\nscript=%q\n' "$SERVER_DIR" "$ROOT_COPY/server/uninstall.sh"
    cat <<'EOF'
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 1; }
case ${1:-} in -h|--help) exec bash "$script" --help ;; esac
exec bash "$script" "$dir"
EOF
  } | put_root "$SBIN/$SERVICE-uninstall" 755
fi

if [ $EXISTING = 0 ]; then
  as_owner rm -rf "$TOOL/incoming"
  as_owner mkdir -p "$TOOL/incoming/$PACK_NAME"
  tar -C "$RELEASE_DIR" -cf - . | as_owner tar -C "$TOOL/incoming/$PACK_NAME" -xf -
  (cd "$SERVER_DIR" && as_owner env JAVA="$JAVA" bash "$TOOL/incoming/$PACK_NAME/server/update.sh" \
    --apply --install --have-lock --yes --server-dir "$SERVER_DIR") || die "the install didn't finish (see above). Run this again to retry."
fi

# The dashboard: RCON and its settings file (its setup command), then a service, or a dashboard.sh to run it by hand.
if [ $DASHBOARD = 1 ]; then
  jar="$TOOL/release/server/dashboard.jar"
  as_owner mkdir -p "$TOOL/dashboard"
  if ! (cd "$TOOL/dashboard" && as_owner "$JAVA" -jar "$jar" setup --server "$SERVER_DIR" --port "$DASH_PORT" \
        ${SERVICE:+--service "$SERVICE"}); then
    warn "the dashboard's setup didn't finish. Nothing else of the install depends on it."
    DASHBOARD=0
  fi
fi
if [ $DASHBOARD = 1 ] && [ -n "$SERVICE" ]; then
  group=$(id -gn "$RUN_USER")
  put_root "/etc/systemd/system/$SERVICE-dashboard.service" 644 <<EOF
# Web dashboard of the $SERVICE Minecraft server in $SERVER_DIR, made by $PACK_NAME's install.sh.
[Unit]
Description=Web dashboard of the $SERVICE Minecraft server
Wants=network-online.target
After=network-online.target

[Service]
Type=simple
User=$RUN_USER
Group=$group
# Not the server folder: the updater takes a Java program working there for the server itself.
WorkingDirectory=$TOOL/dashboard
ExecStart="$JAVA" -Xmx256m -jar "$jar" run --server "$SERVER_DIR"
Restart=on-failure
RestartSec=10
# Java ends with 143 when systemd stops it: a normal stop, not a failure. The dashboard ends with 75 when a new release
# of the pack went in while it ran (an update at the server's start): it starts again, with the new release's jar.
SuccessExitStatus=0 143 75
RestartForceExitStatus=75
NoNewPrivileges=true
PrivateTmp=true
PrivateDevices=true
ProtectSystem=full
ProtectHome=read-only
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true

[Install]
WantedBy=multi-user.target
EOF
  unit_changed=$CHANGED
  # Lets the dashboard's account start, stop and restart the server's service and clear its count of failed starts,
  # and nothing else.
  if [ -d /etc/polkit-1 ]; then
    mkdir -p /etc/polkit-1/rules.d
    put_root "/etc/polkit-1/rules.d/50-$SERVICE-dashboard.rules" 644 <<EOF
// Made by $PACK_NAME's install.sh: the $SERVICE dashboard, running as $RUN_USER, may start, stop and restart
// $SERVICE.service and clear its count of failed starts (reset-failed), and nothing else.
polkit.addRule(function (action, subject) {
  if (action.id === "org.freedesktop.systemd1.manage-units" && subject.user === "$RUN_USER" &&
      action.lookup("unit") === "$SERVICE.service" &&
      ["start", "stop", "restart", "reset-failed"].indexOf(action.lookup("verb")) >= 0) {
    return polkit.Result.YES;
  }
});
EOF
  else
    warn "polkit isn't installed, so the dashboard can't start, stop or restart the server; everything else works."
  fi
  {
    printf '#!/bin/sh\n'
    printf "# Made by %s's install.sh: sets the password of the %s server's web dashboard. Run it as root.\n" "$PACK_NAME" "$SERVICE"
    printf 'user=%q\ndir=%q\njava=%q\n' "$RUN_USER" "$SERVER_DIR" "$JAVA"
    cat <<'EOF'
[ "$(id -u)" = 0 ] || { echo "Run this as root." >&2; exit 1; }
cd "$dir/cosmiocraft/dashboard" || exit 1
pty=
if [ -t 0 ] && runuser --help 2>&1 | grep -q -- '--pty'; then pty=--pty; fi
exec runuser ${pty:+"$pty"} -u "$user" -- "$java" -jar "$dir/cosmiocraft/release/server/dashboard.jar" password --server "$dir"
EOF
  } | put_root "$SBIN/$SERVICE-dashboard-password" 755
  systemctl daemon-reload
  # A dashboard that is running restarts when its service changed.
  [ "$unit_changed" = 0 ] || systemctl try-restart "$SERVICE-dashboard.service"
  systemctl enable --quiet --now "$SERVICE-dashboard.service"
fi
if [ $DASHBOARD = 1 ] && [ -z "$SERVICE" ]; then
  put_owned "$SERVER_DIR/dashboard.sh" 755 <<'EOF'
#!/bin/sh
# Runs the server's web dashboard (Ctrl+C stops it). ./dashboard.sh --help lists what else it does.
# Settings: cosmiocraft/dashboard.conf
here=$(cd "$(dirname "$0")" && pwd -P)
exec bash "$here/cosmiocraft/release/server/dashboard.sh" --server-dir "$here" "$@"
EOF
fi

# start.sh and the updater, for a server without a service. update.sh is made last, so a folder with an update.sh has
# a finished install.
if [ -z "$SERVICE" ]; then
  start_script "$PACK_NAME" | put_owned "$SERVER_DIR/start.sh" 755
  put_owned "$SERVER_DIR/update.sh" 755 <<'EOF'
#!/bin/sh
# Updates this server to the newest release of the pack. ./update.sh --help lists the options.
# Settings: cosmiocraft/settings.conf
here=$(cd "$(dirname "$0")" && pwd -P)
exec bash "$here/cosmiocraft/release/server/update.sh" --server-dir "$here" "$@"
EOF
fi

port=$(property "$SERVER_DIR/server.properties" server-port)
if [ $EXISTING = 1 ]; then
  step "Done"
  note "Server Folder: $SERVER_DIR ($PACK_NAME $PACK_VERSION)"
  if [ -n "$SERVICE" ]; then note "Update It:     $SERVICE-update     (as root)"
  else note "Update It:     $SERVER_DIR/update.sh"; fi
  if [ -n "$SERVICE" ]; then note "Remove It:     $SERVICE-uninstall     (as root)"
  else note "Remove It:     bash \"$TOOL/release/server/uninstall.sh\""; fi
elif [ -n "$SERVICE" ]; then
  step "Installed"
  note "Server Folder: $SERVER_DIR"
  if [ $START_NOW = 1 ]; then
    systemctl start "$SERVICE"
    note "Started:       The first start makes the world, which takes a few minutes."
  fi
  note "Start, Stop:   systemctl start $SERVICE / systemctl stop $SERVICE"
  note "Its Log:       journalctl -u $SERVICE -f"
  [ ! -x "$SBIN/$SERVICE-console" ] || note "Console:       $SERVICE-console <command>     (for example: op <player name>)"
  note "Update It:     $SERVICE-update     (as root)"
  note "Remove It:     $SERVICE-uninstall     (as root)"
else
  step "Installed"
  note "Server Folder: $SERVER_DIR"
  note "Start It:      cd \"$SERVER_DIR\" && ./start.sh nogui      (stop it by typing stop)"
  note "The first start makes the world, which takes a few minutes."
  note "Update It:     $SERVER_DIR/update.sh"
  note "Remove It:     bash \"$TOOL/release/server/uninstall.sh\""
fi
[ "$WHITELIST" = no ] || note "Whitelist:     On. Let players in with the console command: whitelist add <name>"
if [ $DASHBOARD = 1 ]; then
  where="https://$(hostname 2>/dev/null || printf 'this-machine'):$DASH_PORT"
  if [ -f "$TOOL/dashboard/password" ]; then
    if [ -n "$SERVICE" ]; then note "Dashboard:     $where"
    else note "Dashboard:     ./dashboard.sh in the server folder runs it; then $where"; fi
  elif [ -n "$SERVICE" ]; then
    note "Dashboard:     $where, once it has a password, set with"
    note "               $SERVICE-dashboard-password     (as root)"
  else
    note "Dashboard:     ./dashboard.sh password, then ./dashboard.sh, in the server folder; then $where"
  fi
  [ $DASH_NEW = 0 ] ||
    note "               Its certificate is its own, so the browser warns the first time; accept it for this address."
  if [ $RCON_WAS_ON = 1 ]; then :
  elif [ $EXISTING = 1 ] && [ -n "$SERVICE" ] && systemctl is-active --quiet "$SERVICE"; then
    note "               RCON, which it talks to the game through, starts with the server's next start:"
    note "               systemctl restart $SERVICE"
  elif [ $EXISTING = 1 ] && server_running; then
    note "               RCON, which it talks to the game through, starts with the server's next start: restart it."
  else
    note "               RCON starts with the server's next start."
  fi
  note "               Don't forward ports $DASH_PORT or 25575 on the router."
fi
[ $EXISTING = 1 ] || note "Players connect on port ${port:-25565} (TCP). For voice chat, UDP port 24454 must be open as well."
