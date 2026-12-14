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
    curl -fsSL --proto '=https' --proto-redir '=https' --retry 3 --connect-timeout 20 --speed-limit 1024 \
      --speed-time 60 -A "$UA" -o "$2" "$1"
  elif command -v wget >/dev/null 2>&1; then
    wget -q --tries=3 --timeout=60 -U "$UA" -O "$2" "$1"
  else
    die "this needs curl or wget to download files. Install one of them and run it again."
  fi
}

# The sites the pack's mods and NeoForge come from. A release that names any other is refused. (The same list is in
# server/Common.ps1 for the Windows updater, in the app's Downloader, and in tools/check-mods.py.) The pack's own mods
# come from files of releases in the pack's repository (PACK_REPOSITORY, from release.env), and nothing else on GitHub.
MOD_HOSTS="cdn.modrinth.com maven.ftb.dev maven.neoforged.net"
allowed_url() {
  local host rest
  case $1 in https://*/*) ;; *) return 1 ;; esac
  host=${1#https://}; host=${host%%/*}
  case " $MOD_HOSTS " in *" $host "*) return 0 ;; esac
  [ "$host" = github.com ] && [ -n "${PACK_REPOSITORY:-}" ] || return 1
  rest=${1#"https://github.com/$PACK_REPOSITORY/releases/download/"}
  [ "$rest" != "$1" ] || return 1
  case $rest in */*/*|/*|*/|*'?'*|*'#'*) return 1 ;; ?*/?*) return 0 ;; *) return 1 ;; esac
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

# folder_owner PATH: prints the owner of a file or folder as "user:group".
folder_owner() {
  stat -c '%U:%G' "$1" 2>/dev/null || stat -f '%Su:%Sg' "$1"
}

# property FILE NAME: prints a server.properties value.
property() {
  [ -f "$1" ] || return 0
  sed -n "s/^$2=//p" "$1" | tail -n 1 | tr -d '\r'
}

# motd_stamp FILE NAME VERSION OUT: when the motd line of server.properties FILE names the pack with a version
# ("CosmioCraft 1.1.0", colour codes and other words around it allowed), writes the file to OUT with that version
# made VERSION, and succeeds. Fails, writing nothing, when the motd has no such version or has this one already: the
# version is never added. Every other byte stays as it was (LC_ALL=C: no character set is assumed, so \u escapes and
# line endings come through untouched).
motd_stamp() {
  [ -f "$1" ] || return 1
  case $2 in ''|*[!A-Za-z0-9]*) return 1 ;; esac
  printf '%s\n' "$3" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+$' || return 1
  LC_ALL=C sed -E "/^motd=/s/$2 [0-9]+\.[0-9]+\.[0-9]+/$2 $3/g" "$1" > "$4" || return 1
  if LC_ALL=C cmp -s "$1" "$4"; then rm -f "$4"; return 1; fi
}

# take_lock FOLDER: one update at a time. Makes FOLDER, with this process's id in FOLDER/pid, so that the dashboard
# knows an update is at work. A lock whose process has gone (an update that was killed) is taken over.
take_lock() {
  local pid
  if mkdir "$1" 2>/dev/null; then printf '%s\n' "$$" > "$1/pid"; return 0; fi
  pid=$(head -n 1 "$1/pid" 2>/dev/null | tr -cd '0-9') || pid=
  # Without a pid (an older updater, or one that has just made the folder), or without ps, the lock stands.
  [ -n "$pid" ] && command -v ps >/dev/null 2>&1 || return 1
  ! ps -p "$pid" >/dev/null 2>&1 || return 1
  warn "Took over the lock of an update that was stopped part-way (process $pid is gone)."
  rm -f "$1/pid"; rmdir "$1" 2>/dev/null || return 1
  mkdir "$1" 2>/dev/null || return 1
  printf '%s\n' "$$" > "$1/pid"
}

# drop_lock FOLDER: lets the lock go.
drop_lock() {
  rm -f "$1/pid"; rmdir "$1" 2>/dev/null || true
}

# start_script NAME: prints start.sh, which starts a server without a system service, for the pack NAME. While the
# server runs, an update waits in cosmiocraft/pending: start.sh runs that release's update.sh with --at-start first.
# (A system service has the same step from its own drop-in file, made by install.sh.) The script is one block, which sh
# reads whole before it runs it: the update at start can rewrite start.sh while it runs.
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
  cd "\$here" && exec ./run.sh "\$@"
  exit 1
}
EOF
}

# One key in one [section] of a mod's TOML config file, the way the app does it in players' games.
# Values are TOML as written ("text" with its quotes, true, 16). The arguments reach awk through the environment, so
# backslashes stay as they are.
TOML_AWK='
function trim(s) { sub(/^[ \t]+/, "", s); sub(/[ \t\r]+$/, "", s); return s }
function header(t) { return t ~ /^\[[^]]+\]$/ ? trim(substr(t, 2, length(t) - 2)) : "\001" }
function is_key(t) { return index(t, key) == 1 && substr(t, length(key) + 1) ~ /^[ \t]*=/ }
BEGIN { sec = ENVIRON["TOML_SECTION"]; key = ENVIRON["TOML_KEY"]; val = ENVIRON["TOML_VALUE"]; insec = (sec == "") }
'
# toml_get FILE SECTION KEY: prints the value; fails if the file or the key isn't there.
toml_get() {
  [ -f "$1" ] || return 1
  TOML_SECTION=$2 TOML_KEY=$3 awk "$TOML_AWK"'
    { t = trim($0); h = header(t) }
    h != "\001" { insec = (h == sec); next }
    insec && is_key(t) { v = substr(t, length(key) + 1); sub(/^[ \t]*=[ \t]*/, "", v); print v; found = 1; exit }
    END { exit !found }' "$1"
}
# toml_set FILE SECTION KEY VALUE: sets the key in its section, adding the key, the section or the file if needed.
toml_set() {
  local new="$1.cosmiocraft-new"
  if [ ! -f "$1" ]; then
    mkdir -p "$(dirname "$1")"
    if [ -n "$2" ]; then printf '[%s]\n\t%s = %s\n' "$2" "$3" "$4"; else printf '%s = %s\n' "$3" "$4"; fi > "$1"
    return
  fi
  TOML_SECTION=$2 TOML_KEY=$3 TOML_VALUE=$4 awk "$TOML_AWK"'
    FNR == NR {   # first pass: find the section header and the key
      t = trim($0); h = header(t)
      if (h != "\001") { insec = (h == sec); if (insec && !hl) hl = FNR; next }
      if (insec && !kl && is_key(t)) kl = FNR
      next
    }
    {
      cr = /\r$/ ? "\r" : ""; match($0, /^[ \t]*/); indent = substr($0, 1, RLENGTH)
      if (FNR == kl) { print indent key " = " val cr; next }
      print; last = $0
      if (!kl && FNR == hl) print indent "\t" key " = " val cr
    }
    END {
      if (kl || hl) exit
      if (trim(last) != "") print ""
      if (sec != "") print "[" sec "]"
      print key " = " val
    }' "$1" "$1" > "$new"
  cat "$new" > "$1" && rm -f "$new"   # rewritten in place, so the file keeps its owner and mode
}

# One value in a mod's JSON config file, found by the member names that lead to it, and one "key<separator>value"
# line in a plain one (BadOptimizations' .txt, .properties, .cfg): edited the way the app edits them in players' games
# (app/src/core/game/json-config.ts and lines-config.ts). Only the value's text changes, or one member or line is
# added; the rest of the file stays as written. A name that is there twice means its last copy. The names of a JSON
# path are plain ASCII without quotes or backslashes (tools/build-release.py checks), passed joined by tabs.
# shellcheck disable=SC2016  # an awk program: its $ expressions are awk's, not the shell's
JSON_AWK='
function fail(code) { exit code }
function ch(i) { return substr(t, i, 1) }
function ws() { while (p <= n && index(" \t\n", ch(p))) p++ }
function str(   s, c) {
  s = ++p
  while (p <= n) {
    c = ch(p)
    if (c == "\\") { p += 2; continue }
    if (c == "\"") { p++; return substr(t, s, p - 1 - s) }
    if (c == "\n") fail(3)
    p++
  }
  fail(3)
}
function lit(   s, tok) {
  s = p
  while (p <= n && index("-+.0123456789eEtrufalsn", ch(p))) p++
  tok = substr(t, s, p - s)
  if (tok !~ /^(-?(0|[1-9][0-9]*)(\.[0-9]+)?([eE][+-]?[0-9]+)?|true|false|null)$/) fail(3)
}
function value(k, onpath,   c) {
  ws(); c = ch(p)
  if (c == "{") { obj(k, onpath); return 1 }
  if (c == "[") { arr(); return 0 }
  if (c == "\"") { str(); return 0 }
  lit(); return 0
}
function arr(   c) {
  p++; ws()
  if (ch(p) == "]") { p++; return }
  while (1) {
    value(0, 0); ws(); c = ch(p); p++
    if (c == "]") return
    if (c != ",") fail(3)
  }
}
function obj(k, onpath,   name, keyat, vs, isobj, child, j, c) {
  if (onpath) { exists[k] = 1; has[k] = 0; open_[k] = p }
  p++; ws()
  if (ch(p) == "}") { if (onpath) close_[k] = p; p++; return }
  while (1) {
    ws()
    if (ch(p) != "\"") fail(3)
    keyat = p; name = str(); ws()
    if (ch(p) != ":") fail(3)
    p++
    child = onpath && name == P[k + 1]
    if (child) { for (j = k + 1; j <= L; j++) exists[j] = 0; found = 0; blocked = 0 }
    ws(); vs = p
    isobj = value(k + 1, child && k + 1 < L)
    if (child) {
      if (k + 1 == L) { found = 1; ts = vs; te = p }
      else if (!isobj) blocked = 1
    }
    if (onpath) { has[k] = 1; lastkey[k] = keyat; lastend[k] = p }
    ws(); c = ch(p); p++
    if (c == "}") { if (onpath) close_[k] = p - 1; return }
    if (c != ",") fail(3)
  }
}
function indent(at,   s, e) {
  s = at; while (s > 1 && ch(s - 1) != "\n") s--
  e = s; while (index(" \t", ch(e)) && e <= n) e++
  return substr(t, s, e - s)
}
function step() { return match(t, /\n[ \t]+[^ \t\n]/) ? substr(t, RSTART + 1, RLENGTH - 2) : "  " }
function rep(s, k,   r) { r = ""; while (k-- > 0) r = r s; return r }
function emit(text) { if (crlf) gsub(/\n/, "\r\n", text); printf "%s%s", text, (crlf ? "\r\n" : "\n") }
BEGIN { mode = ENVIRON["JSON_MODE"]; L = split(ENVIRON["JSON_PATH"], P, "\t"); val = ENVIRON["JSON_VALUE"] }
{ if (sub(/\r$/, "")) crlf = 1; t = (NR == 1 ? $0 : t "\n" $0) }
END {
  n = length(t); p = (substr(t, 1, 3) == "\357\273\277") ? 4 : 1
  if (substr(t, p) ~ /^[ \t\n]*$/) {
    if (mode == "get") exit 1
    doc = val
    for (i = L; i >= 1; i--) doc = "{\n" rep("  ", i) "\"" P[i] "\": " doc "\n" rep("  ", i - 1) "}"
    emit(doc); exit 0
  }
  ws(); isobj = (ch(p) == "{"); value(0, isobj); ws()
  if (p <= n) fail(3)
  if (!isobj || blocked) exit 2
  if (found) {
    if (mode == "get") { print substr(t, ts, te - ts); exit 0 }
    emit(substr(t, 1, ts - 1) val substr(t, te)); exit 0
  }
  if (mode == "get") exit 1
  for (d = 0; d + 1 < L && exists[d + 1]; d++) ;
  inner = val
  for (i = L; i > d + 1; i--) inner = "{\"" P[i] "\": " inner "}"
  m = "\"" P[d + 1] "\": " inner
  if (has[d]) {
    sep = index(substr(t, open_[d], lastkey[d] - open_[d]), "\n") ? ",\n" indent(lastkey[d]) : ", "
    emit(substr(t, 1, lastend[d] - 1) sep m substr(t, lastend[d]))
  } else if (!index(t, "\n")) {
    emit(substr(t, 1, open_[d] - 1) "{" m "}" substr(t, close_[d] + 1))
  } else {
    o = indent(open_[d])
    emit(substr(t, 1, open_[d] - 1) "{\n" o step() m "\n" o "}" substr(t, close_[d] + 1))
  }
}'
# json_get FILE PATH: prints the value as written. Fails with 1 when it isn't there (or there is no file), 2 when a
# name on the way isn't an object, and 3 when the file isn't valid JSON.
json_get() {
  [ -f "$1" ] || return 1
  JSON_MODE=get JSON_PATH=$2 LC_ALL=C awk "$JSON_AWK" "$1"
}
# json_set FILE PATH VALUE: sets the value, adding the members it needs, or the file. Fails like json_get, leaving
# the file as it was.
json_set() {
  local new="$1.cosmiocraft-new"
  if [ ! -f "$1" ]; then
    mkdir -p "$(dirname "$1")"
    JSON_MODE=set JSON_PATH=$2 JSON_VALUE=$3 LC_ALL=C awk "$JSON_AWK" /dev/null > "$1"
    return
  fi
  if JSON_MODE=set JSON_PATH=$2 JSON_VALUE=$3 LC_ALL=C awk "$JSON_AWK" "$1" > "$new"; then
    cat "$new" > "$1" && rm -f "$new"
  else
    local code=$?; rm -f "$new"; return "$code"
  fi
}
# json_same A B: whether two JSON values are the same, whatever their spacing (numbers compared as numbers).
json_same() {
  JSON_A=$1 JSON_B=$2 LC_ALL=C awk '
    function norm(s,   r, i, c, q) {
      r = ""; q = 0
      for (i = 1; i <= length(s); i++) {
        c = substr(s, i, 1)
        if (q) { r = r c; if (c == "\\") { i++; r = r substr(s, i, 1) } else if (c == "\"") q = 0 }
        else if (c == "\"") { q = 1; r = r c }
        else if (!index(" \t\r\n", c)) r = r c
      }
      return r
    }
    BEGIN {
      a = norm(ENVIRON["JSON_A"]); b = norm(ENVIRON["JSON_B"]); num = "^-?[0-9]+(\\.[0-9]+)?([eE][+-]?[0-9]+)?$"
      exit !(a == b || (a ~ num && b ~ num && a + 0 == b + 0))
    }'
}
# The JSON path of server-other-settings.tsv (a JSON list of names) as names joined by tabs.
json_path_names() {
  printf '%s\n' "$1" | sed -e 's/^\[ *"//' -e 's/" *\]$//' -e 's/", *"/	/g'
}

LINES_AWK='
function is_key(l) { sub(/^[ \t]+/, "", l); return index(l, key) == 1 && substr(l, length(key) + 1) ~ /^[ \t]*[:=]/ }
BEGIN { key = ENVIRON["LINES_KEY"]; sep = ENVIRON["LINES_SEP"]; val = ENVIRON["LINES_VALUE"] }
'
# lines_get FILE KEY: prints the value after the key and its separator; fails if the file or the key isn't there.
lines_get() {
  [ -f "$1" ] || return 1
  LINES_KEY=$2 awk "$LINES_AWK"'
    { sub(/\r$/, "") }
    is_key($0) { v = $0; sub(/^[ \t]+/, "", v); v = substr(v, length(key) + 1); sub(/^[ \t]*[:=][ \t]*/, "", v)
                 sub(/[ \t]+$/, "", v); last = v; found = 1 }
    END { if (!found) exit 1; print last }' "$1"
}
# lines_set FILE KEY SEPARATOR VALUE: sets the value on the key's last line, keeping its indent and separator, or
# adds "KEY SEPARATOR VALUE" at the end (or as a new file).
lines_set() {
  local new="$1.cosmiocraft-new"
  if [ ! -f "$1" ]; then
    mkdir -p "$(dirname "$1")"
    printf '%s%s%s\n' "$2" "$3" "$4" > "$1"
    return
  fi
  LINES_KEY=$2 LINES_SEP=$3 LINES_VALUE=$4 awk "$LINES_AWK"'
    FNR == NR { if (is_key($0)) kl = FNR; next }
    {
      cr = /\r$/ ? "\r" : ""
      if (FNR == kl) {
        line = $0; sub(/\r$/, "", line)
        match(line, /^[ \t]*/); pre = substr(line, 1, RLENGTH) key; rest = substr(line, RLENGTH + length(key) + 1)
        match(rest, /^[ \t]*[:=][ \t]*/); print pre substr(rest, 1, RLENGTH) val cr; next
      }
      print; last = cr
    }
    END { if (!kl) print key sep val last }' "$1" "$1" > "$new"
  cat "$new" > "$1" && rm -f "$new"
}
