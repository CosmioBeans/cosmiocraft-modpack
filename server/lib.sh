# Functions shared by install.sh and update.sh. Not meant to be run on its own.
# Written for bash 3.2 and later (macOS ships 3.2), with only POSIX tools plus curl or wget.
# shellcheck shell=bash

UA="cosmiocraft-server-tool"

step() { printf '\n== %s\n' "$*"; }
note() { printf '   %s\n' "$*"; }
warn() { printf '   ! %s\n' "$*" >&2; }
die()  { printf '\nSTOPPED: %s\n' "$*" >&2; exit 1; }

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

# fetch URL FILE: downloads URL to FILE ("-" for standard output).
fetch() {
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL --retry 3 --connect-timeout 20 -A "$UA" -o "$2" "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --tries=3 --timeout=60 -U "$UA" -O "$2" "$1"
  else
    die "this needs curl or wget to download files. Install one of them and run it again."
  fi
}

# sha 256|512 FILE: prints the file's SHA-256 or SHA-512 in hex.
sha() {
  if command -v "sha$1sum" >/dev/null 2>&1; then "sha$1sum" "$2" | cut -d' ' -f1
  else shasum -a "$1" "$2" | cut -d' ' -f1; fi
}

# fetch_checked URL FILE 256|512 HEX: downloads and checks; tries three times, then stops the script.
fetch_checked() {
  local try
  for try in 1 2 3; do
    if fetch "$1" "$2.part" 2>/dev/null && [ "$(sha "$3" "$2.part")" = "$4" ]; then
      mv -f "$2.part" "$2"; return 0
    fi
    rm -f "$2.part"; sleep $((try * 2))
  done
  die "couldn't download $1 (or it didn't match its checksum). Nothing was changed. Check the internet connection and run this again."
}

# read_env FILE PREFIX: reads NAME=value lines into variables PREFIX_NAME. "#" lines and blank lines are skipped.
read_env() {
  local line key
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}
    case $line in ''|'#'*) continue ;; esac
    key=${line%%=*}
    case $key in ''|*[!A-Za-z0-9_]*) continue ;; esac
    printf -v "$2_$key" '%s' "${line#*=}"
  done < "$1"
}

# Settings in <server>/cosmiocraft/settings.conf, with their defaults.
SETTINGS="STOP_COMMAND START_COMMAND CONSOLE_COMMAND WARN_SECONDS BACKUP_DIR KEEP_BACKUPS BACKUP_WORLD START_TIMEOUT"
# shellcheck disable=SC2034  # the CFG_ variables are used by the scripts that source this file
load_settings() {
  CFG_STOP_COMMAND=; CFG_START_COMMAND=; CFG_CONSOLE_COMMAND=; CFG_WARN_SECONDS=60
  CFG_BACKUP_DIR=cosmiocraft/backups; CFG_KEEP_BACKUPS=3; CFG_BACKUP_WORLD=yes; CFG_START_TIMEOUT=900
  [ -f "$1" ] || return 0
  local line key
  while IFS= read -r line || [ -n "$line" ]; do
    line=${line%$'\r'}
    case $line in ''|'#'*) continue ;; esac
    key=${line%%=*}
    case " $SETTINGS " in
      *" $key "*) printf -v "CFG_$key" '%s' "${line#*=}" ;;
      *) warn "settings.conf: unknown setting '$key' (ignored)." ;;
    esac
  done < "$1"
  case $CFG_WARN_SECONDS$CFG_KEEP_BACKUPS$CFG_START_TIMEOUT in *[!0-9]*) die "settings.conf: WARN_SECONDS, KEEP_BACKUPS and START_TIMEOUT must be whole numbers." ;; esac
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

# Process ids of Java programs whose working folder is the server folder (the server itself).
server_pids() {
  local p
  if [ -d /proc/self ]; then
    for p in /proc/[0-9]*; do
      [ "$(readlink "$p/cwd" 2>/dev/null)" = "$SERVER_DIR" ] || continue
      case $(cat "$p/comm" 2>/dev/null) in java*) printf '%s\n' "${p#/proc/}" ;; esac
    done
  elif command -v lsof >/dev/null 2>&1; then
    lsof -a -d cwd -c java -Fpn 2>/dev/null | awk -v d="$SERVER_DIR" '/^p/ { p = substr($0, 2) } /^n/ { if (substr($0, 2) == d) print p }'
  fi
}
can_see_server() { [ -d /proc/self ] || command -v lsof >/dev/null 2>&1; }
server_running() { [ -n "$(server_pids)" ]; }

# The owner of the server folder ("user:group"), so files this script adds as root can be given to it.
folder_owner() {
  stat -c '%U:%G' "$1" 2>/dev/null || stat -f '%Su:%Sg' "$1"
}
give_to_owner() {  # give_to_owner PATH...: as root, hand new files to the server folder's owner
  [ "$(id -u)" = 0 ] || return 0
  local owner
  owner=$(folder_owner "$SERVER_DIR")
  [ "$owner" = "root:root" ] || [ "$owner" = "root:wheel" ] || chown -R "$owner" "$@"
}

# property FILE NAME: prints a server.properties value.
property() {
  [ -f "$1" ] || return 0
  sed -n "s/^$2=//p" "$1" | tail -n 1 | tr -d '\r'
}
