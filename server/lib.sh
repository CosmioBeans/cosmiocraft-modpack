# Functions shared by install.sh, uninstall.sh, update.sh and dashboard.sh. Not meant to be run on its own.
# Written for bash 3.2 and later (macOS ships 3.2), with only POSIX tools. The update itself is done by the dashboard's
# jar (java -jar dashboard.jar update), which update.sh runs.
# shellcheck shell=bash

# Colors on a terminal that shows them, never with NO_COLOR set (no-color.org): a step bold cyan, a warning yellow, a
# stop bold red, as in update.ps1 and the updater.
if [ -t 1 ] && [ -t 2 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != dumb ]; then
  C_STEP=$'\033[1;36m'; C_WARN=$'\033[33m'; C_STOP=$'\033[1;31m'; C_OFF=$'\033[0m'
else
  C_STEP=; C_WARN=; C_STOP=; C_OFF=
fi
step() { printf '\n%s== %s%s\n' "$C_STEP" "$*" "$C_OFF"; }
note() { printf '   %s\n' "$*"; }
warn() { printf '%s   ! %s%s\n' "$C_WARN" "$*" "$C_OFF" >&2; }
# die stops the script with a message. In a subshell (a command substitution, a pipe), it exits with 86 instead of 1,
# which tells on_error in the script's own shell that the reason has been given already.
die()  {
  printf '\n%sSTOPPED: %s%s\n' "$C_STOP" "$*" "$C_OFF" >&2
  if [ "${BASH_SUBSHELL:-0}" -gt 0 ]; then exit 86; fi
  exit 1
}
# A command that fails unexpectedly (under set -e, which stops the script there) is named, rather than the script
# ending without a word. Failures the scripts expect are tested with if, || or &&, which don't come here; neither do
# failures inside a command substitution, where set -e doesn't apply.
on_error() {   # on_error STATUS LINE
  local cmd
  case $- in *e*) ;; *) return 0 ;; esac
  [ "${BASH_SUBSHELL:-0}" = 0 ] || return 0
  [ "$1" != 86 ] || exit 1
  cmd=$(printf '%s' "$BASH_COMMAND" | head -n 1 | cut -c1-200)
  printf '\n%sSTOPPED: this failed (exit status %s, %s line %s): %s%s\n' "$C_STOP" "$1" "${BASH_SOURCE[1]##*/}" "$2" "$cmd" "$C_OFF" >&2
  printf '   What came before it is done. Once the cause is fixed, running this again carries on.\n' >&2
}
trap 'on_error $? $LINENO' ERR

# ask_yes_no QUESTION y|n: returns 0 for yes. Pressing Enter takes the default.
ask_yes_no() {
  local hint answer
  if [ "$2" = y ]; then hint='[Y/n]'; else hint='[y/N]'; fi
  while :; do
    printf '%s %s ' "$1" "$hint" >&2
    IFS= read -r answer || die "no answer (input closed)."
    case $(printf '%s' "$answer" | tr '[:upper:]' '[:lower:]') in
      '') [ "$2" = y ]; return ;;
      y|yes) return 0 ;;
      n|no) return 1 ;;
      *) warn "Answer y or n (Enter: $2)." ;;
    esac
  done
}

# ask QUESTION [DEFAULT]: prints the answer (the default if Enter is pressed).
ask() {
  local answer
  if [ -n "${2-}" ]; then printf '%s [%s] ' "$1" "$2" >&2; else printf '%s ' "$1" >&2; fi
  IFS= read -r answer || die "no answer (input closed)."
  printf '%s' "${answer:-${2-}}"
}

# ask_number QUESTION DEFAULT MIN MAX
ask_number() {
  local n
  while :; do
    n=$(ask "$1" "$2")
    case $n in ''|*[!0-9]*) ;; *) if [ "$n" -ge "$3" ] && [ "$n" -le "$4" ]; then printf '%s' "$n"; return; fi ;; esac
    warn "Type a whole number from $3 to $4."
  done
}

# read_env FILE PREFIX: reads NAME=value lines into variables PREFIX_NAME. "#" lines and blank lines are skipped.
read_env() {
  local line key
  # The release's pack/release.env is made by tools/build-release.py: the scripts in the repository have none.
  [ -f "$1" ] || die "there's no $1.
   Run this from a release (the .tar.gz on the pack's GitHub releases page), not from the repository."
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}
    case $line in ''|'#'*) continue ;; esac
    key=${line%%=*}
    case $key in ''|*[!A-Za-z0-9_]*) continue ;; esac
    printf -v "$2_$key" '%s' "${line#*=}"
  done < "$1"
}

# The time in the names of backup folders and copies: <name>-YYYY-MM-DD_HH-MM-SS.
# shellcheck disable=SC2034  # used by the scripts that source this file
STAMP_GLOB='[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]_[0-9][0-9]-[0-9][0-9]-[0-9][0-9]'

# Settings in <server>/cosmiocraft/settings.conf, with their defaults.
SETTINGS="STOP_COMMAND START_COMMAND CONSOLE_COMMAND WARN_SECONDS BACKUP_DIR KEEP_BACKUPS BACKUP_WORLD START_TIMEOUT"
# shellcheck disable=SC2034  # the CFG_ variables are used by the scripts that source this file
load_settings() {
  CFG_STOP_COMMAND=; CFG_START_COMMAND=; CFG_CONSOLE_COMMAND=; CFG_WARN_SECONDS=60
  CFG_BACKUP_DIR=cosmiocraft/backups; CFG_KEEP_BACKUPS=3; CFG_BACKUP_WORLD=yes; CFG_START_TIMEOUT=900
  [ -f "$1" ] || return 0
  local line key value
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}; line=${line#"${line%%[![:space:]]*}"}
    case $line in ''|'#'*) continue ;; esac
    key=${line%%=*}; key=${key%"${key##*[![:space:]]}"}
    value=${line#*=}
    value=${value#"${value%%[![:space:]]*}"}; value=${value%"${value##*[![:space:]]}"}   # trim spaces at both ends
    case " $SETTINGS " in
      *" $key "*) printf -v "CFG_$key" '%s' "$value" ;;
      *) warn "settings.conf: unknown setting '$key' (ignored)." ;;
    esac
  done < "$1"
  for key in WARN_SECONDS KEEP_BACKUPS START_TIMEOUT; do
    eval "value=\$CFG_$key"
    case $value in ''|*[!0-9]*) die "settings.conf: $key must be a whole number (it is '$value')." ;; esac
  done
  [ "$CFG_KEEP_BACKUPS" -ge 1 ] || die "settings.conf: KEEP_BACKUPS must be 1 or more: the newest backup is what --rollback uses."
  CFG_BACKUP_WORLD=$(printf '%s' "$CFG_BACKUP_WORLD" | tr '[:upper:]' '[:lower:]')
  case $CFG_BACKUP_WORLD in yes|no) ;; *) die "settings.conf: BACKUP_WORLD must be yes or no (it is '$CFG_BACKUP_WORLD')." ;; esac
  [ -n "$CFG_BACKUP_DIR" ] || die "settings.conf: BACKUP_DIR is empty."
  case $CFG_BACKUP_DIR in /*) ;; *) CFG_BACKUP_DIR="$SERVER_DIR/$CFG_BACKUP_DIR" ;; esac
}

# java_major JAVA: prints the major version (8, 17, 21, 25...), or 0.
java_major() {
  local v
  v=$("$1" -version 2>&1 | sed -n 's/.*version "\([^"]*\)".*/\1/p' | head -n 1)
  case $v in 1.*) v=${v#1.} ;; esac
  v=${v%%[!0-9]*}
  printf '%s' "${v:-0}"
}

# find_java MIN: prints the path of a Java at least MIN: $JAVA, then "java" on the PATH, then the usual folders.
find_java() {
  local j
  for j in ${JAVA:+"$JAVA"} "$(command -v java 2>/dev/null)" /usr/lib/jvm/*/bin/java /opt/*/bin/java \
           /Library/Java/JavaVirtualMachines/*/Contents/Home/bin/java; do
    [ -n "$j" ] && [ -x "$j" ] || continue
    if [ "$(java_major "$j")" -ge "$1" ]; then printf '%s' "$j"; return 0; fi
  done
  return 1
}

# java_pids_in DIR: process ids of Java programs whose working folder is DIR.
java_pids_in() {
  local p
  if [ -d /proc/self ]; then
    for p in /proc/[0-9]*; do
      [ "$(readlink "$p/cwd" 2>/dev/null)" = "$1" ] || continue
      case $(cat "$p/comm" 2>/dev/null) in java*) printf '%s\n' "${p#/proc/}" ;; esac
    done
  elif command -v lsof >/dev/null 2>&1; then
    lsof -a -d cwd -c java -Fpn 2>/dev/null | awk -v d="$1" '/^p/ { p = substr($0, 2) } /^n/ { if (substr($0, 2) == d) print p }'
  fi
}
# Whether the server runs: a Java program works in the server folder.
server_running() { [ -n "$(java_pids_in "$SERVER_DIR")" ]; }

# Whether the process that took the lock in the folder $1 (cosmiocraft/lock) still runs: lock_holder_runs LOCK PID.
# A process id names a process only until the machine restarts, and after a power cut during an update another
# program has that id. The updater writes a second line under its id in lock/pid, on Linux boot:<the machine's boot
# id>:<its start>, and a lock from another boot is nobody's, whatever runs under its id now. Without that line (a
# script's lock, another system), the id alone decides.
lock_holder_runs() {
  local mark boot
  ps -p "$2" > /dev/null 2>&1 || return 1
  mark=$(sed -n '2p' "$1/pid" 2>/dev/null) || mark=
  case $mark in boot:*) ;; *) return 0 ;; esac
  boot=$(cat /proc/sys/kernel/random/boot_id 2>/dev/null) || boot=
  [ -n "$boot" ] || return 0
  case $mark in "boot:$boot:"*) return 0 ;; esac
  return 1
}

# made_here FILE: whether the installer made FILE, which says so in its first lines.
made_here() { head -n 3 "$1" 2>/dev/null | grep -iF -- "made by $PACK_NAME's install.sh" > /dev/null; }

# line_value FILE NAME: the value of the first NAME=value line in FILE.
line_value() {
  local line
  while IFS= read -r line; do case $line in "$2="*) printf '%s' "${line#"$2="}"; return ;; esac; done < "$1"
}

# as_owner COMMAND...: runs a command as the account in RUN_USER (the system service's), or as this one when RUN_USER
# is empty. With a service, root works in the server folder only this way: that account owns the folder, and a link
# it left there could otherwise send root's writes and deletions anywhere.
as_owner() {
  if [ -z "${RUN_USER:-}" ]; then "$@"; return; fi
  if [ -t 0 ] && runuser --help 2>&1 | grep -q -- '--pty'; then runuser --pty -u "$RUN_USER" -- "$@"
  else runuser -u "$RUN_USER" -- "$@"; fi
}

# folder_owner PATH: prints the owner of a file or folder as "user:group".
folder_owner() {
  stat -c '%U:%G' "$1" 2>/dev/null || stat -f '%Su:%Sg' "$1"
}

# property FILE NAME: prints a server.properties value.
property() {
  [ -f "$1" ] || return 0
  sed -n "s/^$2=//p" "$1" | tail -n 1 | tr -d '\r'
}

# start_script NAME: prints start.sh, which starts a server without a system service, for the pack NAME. While the
# server runs, an update waits in cosmiocraft/pending: start.sh runs that release's update.sh with --at-start first.
# (A system service has the same step from its own drop-in file, made by install.sh.) The script is one block, which sh
# reads whole before it runs it: the update at start can rewrite start.sh while it runs. The updater writes the same
# text (startScript in server/dashboard's UpdateStartFiles.java) and brings start.sh up to date with it.
start_script() {
  cat <<EOF
#!/bin/sh
# Starts this $1 server in this terminal; typing stop stops it. An update that update.sh downloaded while the
# server was running goes in first. Settings: cosmiocraft/settings.conf
{
  here=\$(cd "\$(dirname "\$0")" && pwd -P) || exit 1
  if [ -f "\$here/cosmiocraft/pending/ready" ]; then
    bash "\$here/cosmiocraft/pending/$1/server/update.sh" --server-dir "\$here" --at-start
  fi
  # run.sh starts the game with the first java on PATH: the one the updater checked goes first.
  java=\$(cat "\$here/cosmiocraft/java.txt" 2>/dev/null) && [ -x "\$java" ] && PATH="\${java%/*}:\$PATH" && export PATH
  cd "\$here" && exec ./run.sh "\$@"
  exit 1
}
EOF
}
