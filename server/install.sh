#!/usr/bin/env bash
# Installs a CosmioCraft server on Linux or macOS: NeoForge, every server mod and the quest book, plus an update.sh
# in the server folder that keeps it up to date.
#
#   ./install.sh [SERVER_FOLDER]
#
# Run it from the unzipped release (CosmioCraft/server/install.sh), either as the user that will run the server or
# as root (root can also set it up as a system service that starts with the machine). It asks before every choice.
# A folder that already holds a NeoForge server can be used: its world and settings are kept, and the pack takes
# over its mods folder (mods that aren't part of the pack stay).
set -Eeuo pipefail
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"
read_env "$RELEASE_DIR/pack/release.env" PACK
: "${PACK_NAME:?}" "${PACK_VERSION:?}" "${PACK_MINECRAFT:?}" "${PACK_NEOFORGE_VERSION:?}" "${PACK_SERVER_JAVA:?}"

case ${1:-} in -h|--help) sed -n '2,10p' "$SCRIPT_DIR/install.sh" | sed 's/^# \{0,1\}//'; exit 0 ;; esac
LOWER=$(printf '%s' "$PACK_NAME" | tr '[:upper:]' '[:lower:]')

step "$PACK_NAME $PACK_VERSION server: Minecraft $PACK_MINECRAFT with NeoForge $PACK_NEOFORGE_VERSION"
for tool in tar sed grep diff cut; do command -v "$tool" >/dev/null 2>&1 || die "this needs '$tool', which isn't installed."; done
command -v curl >/dev/null 2>&1 || command -v wget >/dev/null 2>&1 || die "this needs curl or wget, and neither is installed."
JAVA=$(find_java "$PACK_SERVER_JAVA") || die "the server needs Java $PACK_SERVER_JAVA or newer, and none was found.
   Install it first: your system's openjdk-$PACK_SERVER_JAVA package if it has one, or Eclipse Temurin from
   https://adoptium.net (or set JAVA=/path/to/java). Then run this again."
note "Java $(java_major "$JAVA"): $JAVA"

# ------------------------------------------------------------------ questions (nothing changes until the end)

DIR=${1:-}
[ -n "$DIR" ] || DIR=$(ask "Folder for the server (made if it doesn't exist):" "$HOME/$LOWER-server")
case $DIR in "~"/*) DIR="$HOME/${DIR#"~/"}" ;; esac
mkdir -p "$DIR"
SERVER_DIR=$(cd "$DIR" && pwd -P)
TOOL="$SERVER_DIR/cosmiocraft"
[ ! -f "$TOOL/settings.conf" ] || die "$SERVER_DIR already has a $PACK_NAME server. Update it with $SERVER_DIR/update.sh instead."
! server_running || die "a server is running in $SERVER_DIR. Stop it first."
if [ -n "$(ls -A "$SERVER_DIR")" ]; then
  if [ -f "$SERVER_DIR/server.properties" ] || [ -d "$SERVER_DIR/mods" ]; then
    note "$SERVER_DIR already holds a server. Its world and settings are kept; the pack takes over its mods"
    note "folder (mods that aren't part of the pack stay)."
    ask_yes_no "Use it?" y || die "nothing was changed."
  else
    ask_yes_no "$SERVER_DIR isn't empty. Install the server into it anyway?" n || die "nothing was changed."
  fi
fi

EULA=0
if ! grep -qs '^eula=true' "$SERVER_DIR/eula.txt"; then
  step "Minecraft's EULA"
  note "Running a Minecraft server means agreeing to Mojang's End User License Agreement:"
  note "https://aka.ms/MinecraftEULA"
  ask_yes_no "Do you agree to it?" n || die "a Minecraft server can't run without agreeing to the EULA. Nothing was installed."
  EULA=1
fi

MEMORY=
if ! grep -qs '^-Xmx' "$SERVER_DIR/user_jvm_args.txt"; then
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
if [ ! -f "$SERVER_DIR/server.properties" ]; then
  step "Who can join"
  note "Bots scan the internet for Minecraft servers all day long. With the whitelist on, only players you add"
  note "can join (add them with the console command: whitelist add <name>)."
  if ask_yes_no "Turn the whitelist on?" y; then WHITELIST=yes; fi
fi

SERVICE=; RUN_USER=; MAKE_USER=0; START_NOW=0
if [ "$(id -u)" = 0 ] && [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; then
  step "Starting and stopping"
  note "As a system service the server starts with the machine and restarts after a crash, and update.sh can stop"
  note "and start it by itself. Without one, you start it yourself with ./run.sh."
  if ask_yes_no "Set it up as a system service?" y; then
    while :; do
      SERVICE=$(ask "Name for the service:" "$LOWER")
      case $SERVICE in ''|*[!A-Za-z0-9_-]*) warn "Use only letters, digits, - and _."; continue ;; esac
      if [ -e "/etc/systemd/system/$SERVICE.service" ]; then warn "There's already a service called $SERVICE."; continue; fi
      break
    done
    while :; do
      RUN_USER=$(ask "User account to run it as (not root):" "minecraft")
      case $RUN_USER in ''|root|*[!a-z0-9_-]*) warn "Use a lowercase account name other than root."; continue ;; esac
      break
    done
    if ! id "$RUN_USER" >/dev/null 2>&1; then
      ask_yes_no "There's no account '$RUN_USER'. Make it (a system account nobody can log in to)?" y || die "nothing was changed."
      MAKE_USER=1
    fi
    if ask_yes_no "Start the server when the install is done? (The first start makes the world: a few minutes.)" y; then START_NOW=1; fi
  fi
fi

step "Ready to install"
note "Folder:   $SERVER_DIR"
[ -z "$MEMORY" ] || note "Memory:   $MEMORY GB"
[ "$WHITELIST" = no ] || note "Whitelist: on"
if [ -n "$SERVICE" ]; then note "Service:  $SERVICE, running as $RUN_USER$([ $MAKE_USER = 0 ] || printf ' (new account)')"
else note "Starting: by hand (./run.sh)"; fi
ask_yes_no "Install now?" y || die "nothing was changed."

# ------------------------------------------------------------------ install

if [ $MAKE_USER = 1 ]; then
  useradd --system --user-group --home-dir "$SERVER_DIR" --no-create-home --shell /usr/sbin/nologin "$RUN_USER"
  note "Made the account $RUN_USER."
fi
mkdir -p "$TOOL/backups"
mkdir "$TOOL/lock" 2>/dev/null || die "another install or update is running in $SERVER_DIR."
trap 'rmdir "$TOOL/lock" 2>/dev/null || true' EXIT

if [ $EULA = 1 ]; then
  printf '# Agreed to by %s on %s, through install.sh (https://aka.ms/MinecraftEULA)\neula=true\n' "$(id -un)" "$(date '+%Y-%m-%d %H:%M')" > "$SERVER_DIR/eula.txt"
fi
if [ ! -f "$SERVER_DIR/server.properties" ]; then
  cp "$RELEASE_DIR/pack/server.properties" "$SERVER_DIR/server.properties"
  [ "$WHITELIST" = no ] || printf 'white-list=true\nenforce-whitelist=true\n' >> "$SERVER_DIR/server.properties"
fi
if [ -n "$MEMORY" ]; then
  cat > "$SERVER_DIR/user_jvm_args.txt" <<EOF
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
EOF
fi

STOP=; START=; CONSOLE=
if [ -n "$SERVICE" ]; then
  STOP="systemctl stop $SERVICE"; START="systemctl start $SERVICE"; CONSOLE="$SERVER_DIR/console.sh"
fi
cat > "$TOOL/settings.conf" <<EOF
# Settings for update.sh, which keeps this $PACK_NAME server up to date. One NAME=value per line.

# How update.sh stops and starts the server. Leave them empty if you start the server yourself: update.sh then
# asks you to stop it, and tells you when to start it again.
STOP_COMMAND=$STOP
START_COMMAND=$START

# A command that sends one line to the server console, used to warn players before a restart, and how many
# seconds to wait after the warning. Empty: no warning.
CONSOLE_COMMAND=$CONSOLE
WARN_SECONDS=60

# Where backups go (a folder inside the server folder, or a full path), how many updates' backups to keep, and
# whether each backup also gets a copy of the world (yes or no).
BACKUP_DIR=cosmiocraft/backups
KEEP_BACKUPS=3
BACKUP_WORLD=yes

# How long to wait for the server to finish starting after an update, in seconds.
START_TIMEOUT=900
EOF

cat > "$SERVER_DIR/update.sh" <<'EOF'
#!/bin/sh
# Updates this server to the newest release of the pack. ./update.sh --help lists the options.
# Settings: cosmiocraft/settings.conf
here=$(cd "$(dirname "$0")" && pwd -P)
exec bash "$here/cosmiocraft/release/server/update.sh" --server-dir "$here" "$@"
EOF
chmod 755 "$SERVER_DIR/update.sh"

if [ -n "$SERVICE" ]; then
  cat > "$SERVER_DIR/console.sh" <<EOF
#!/bin/sh
# Sends a command to the running server's console and shows what it printed, e.g. ./console.sh whitelist add Steve
[ \$# -gt 0 ] || { echo "usage: \$0 <command>" >&2; exit 2; }
systemctl is-active --quiet $SERVICE || { echo "The server isn't running." >&2; exit 1; }
since=\$(date '+%Y-%m-%d %H:%M:%S')
printf '%s\n' "\$*" > /run/$SERVICE.stdin
sleep 2
journalctl -u $SERVICE --since "\$since" -o cat --no-pager
EOF
  chmod 750 "$SERVER_DIR/console.sh"
  cat > "/etc/systemd/system/$SERVICE.socket" <<EOF
# Console input for the $SERVICE Minecraft server: $SERVER_DIR/console.sh writes commands here.
[Unit]
Description=Console of the $SERVICE Minecraft server
PartOf=$SERVICE.service

[Socket]
ListenFIFO=/run/$SERVICE.stdin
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
Group=$(id -gn "$RUN_USER")
WorkingDirectory=$SERVER_DIR
Environment=PATH=$(dirname "$JAVA"):/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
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

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --quiet "$SERVICE.service"
  note "Made the service $SERVICE (starts with the machine)."
fi

rm -rf "$TOOL/incoming"; mkdir -p "$TOOL/incoming"
cp -R "$RELEASE_DIR" "$TOOL/incoming/$PACK_NAME"
if [ -n "$RUN_USER" ]; then chown -R "$RUN_USER:$(id -gn "$RUN_USER")" "$SERVER_DIR"; fi
args=(--apply --install --have-lock --yes --server-dir "$SERVER_DIR")
[ $START_NOW = 0 ] || args+=(--start)
JAVA="$JAVA" bash "$TOOL/incoming/$PACK_NAME/server/update.sh" "${args[@]}" || die "the install didn't finish (see above). Run this again to retry."

port=$(property "$SERVER_DIR/server.properties" server-port)
step "Installed"
note "Server folder: $SERVER_DIR"
if [ -n "$SERVICE" ]; then
  note "Start, stop:   systemctl start $SERVICE / systemctl stop $SERVICE"
  note "Its log:       journalctl -u $SERVICE -f"
  note "Console:       $SERVER_DIR/console.sh <command>     (for example: op <your name>)"
else
  note "Start it:      cd \"$SERVER_DIR\" && ./run.sh nogui      (stop it by typing stop)"
  note "The first start makes the world, which takes a few minutes."
fi
note "Update it:     $SERVER_DIR/update.sh"
[ "$WHITELIST" = no ] || note "Whitelist:     on. Let players in with the console command: whitelist add <name>"
note "Players connect on port ${port:-25565} (TCP). For voice chat, UDP port 24454 must be open as well."
