#!/usr/bin/env bash
# Runs the server's web dashboard on Linux and macOS. In the server folder, ./dashboard.sh runs this:
#   ./dashboard.sh              runs it: https://<this machine>:8443 (settings: cosmiocraft/dashboard.conf); Ctrl+C stops it
#   ./dashboard.sh password     sets its password (it asks on this terminal)
#   ./dashboard.sh setup        turns on the game's RCON, which the dashboard needs; restart the server after it
# A server that runs as a system service has <service>-dashboard (a service) and <service>-dashboard-password instead.
set -Eeuo pipefail
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"
read_env "$RELEASE_DIR/pack/release.env" PACK
: "${PACK_SERVER_JAVA:?}"

case ${1:-} in -h|--help) sed -n '2,6p' "$SCRIPT_DIR/dashboard.sh" | sed 's/^# \{0,1\}//'; exit 0 ;; esac
[ "${1:-}" = --server-dir ] && [ -n "${2:-}" ] || die "run this through the dashboard.sh in the server folder."
SERVER_DIR=$(cd "$2" && pwd -P) || die "there's no folder $2."
shift 2
case ${1:-} in -h|--help) sed -n '2,6p' "$SCRIPT_DIR/dashboard.sh" | sed 's/^# \{0,1\}//'; exit 0 ;; esac
[ -f "$SERVER_DIR/server.properties" ] || die "$SERVER_DIR has no server.properties: is it the server folder?"
[ -f "$SCRIPT_DIR/dashboard.jar" ] || die "this release of $PACK_NAME has no dashboard.jar."
JAVA=$(find_java "$PACK_SERVER_JAVA") || die "the dashboard runs on the server's Java ($PACK_SERVER_JAVA or newer), and none was found."

# It works in cosmiocraft/dashboard, never in the server folder: the updater takes a Java program working there for
# the server itself.
mkdir -p "$SERVER_DIR/cosmiocraft/dashboard"
cd "$SERVER_DIR/cosmiocraft/dashboard"
[ $# -gt 0 ] || set -- run
# A cap on its memory: without one, Java may take up to a quarter of the machine's memory, which belongs to the game.
# The dashboard keeps two months of the logbook and the newest few thousand log lines; 256 MB holds that with room.
status=0
"$JAVA" -Xmx256m -jar "$SCRIPT_DIR/dashboard.jar" "$@" --server "$SERVER_DIR" || status=$?
# 75: a new release of the pack went in while the dashboard ran (an update at the server's start), and that release's
# dashboard takes over.
[ "$status" = 75 ] || exit "$status"
exec bash "$SERVER_DIR/cosmiocraft/release/server/dashboard.sh" --server-dir "$SERVER_DIR" "$@"
