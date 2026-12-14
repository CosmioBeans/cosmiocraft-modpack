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
# The update itself is done by the dashboard's jar (java -jar dashboard.jar update), the same program on every
# system: this script finds Java and runs it.
#
# An update never stops or starts the server. It downloads the release and every changed mod and gun pack and checks
# each file's checksum. When the server is stopped, it puts the new files in right away. When the server is running,
# the files wait in cosmiocraft/pending and go in at the server's next start, before the game starts: start.sh, or the
# system service's start, runs this release's copy of the script with --at-start. Either way, everything an update
# replaces (and a copy of the world) is kept in a backup folder, and an update that fails part-way is undone. Mods and
# gun packs the server's owner added (not part of the pack) are left alone.
set -Eeuo pipefail
SCRIPT_DIR=$(cd "$(dirname "$0")" && pwd -P)
RELEASE_DIR=$(dirname "$SCRIPT_DIR")
# shellcheck source=lib.sh
. "$SCRIPT_DIR/lib.sh"

usage() { sed -n '2,12p' "$SCRIPT_DIR/update.sh" | sed 's/^# \{0,1\}//'; exit "$1"; }

SERVER_DIR=; ARGS=()
while [ $# -gt 0 ]; do
  case $1 in
    --server-dir) SERVER_DIR=${2:?}; shift ;;
    --version) ARGS+=(--version "${2:?}"); shift ;;
    --from)
      FROM=${2:?}; shift
      case $FROM in /*) ;; *) FROM="$(pwd -P)/$FROM" ;; esac
      [ -f "$FROM" ] || die "there's no file $FROM."
      ARGS+=(--from "$FROM") ;;
    --check|--yes|-y|--rollback) ARGS+=("$1") ;;
    # internal: --apply applies the release this copy of the script came with; --install is the first run, from
    # install.sh; --at-start comes from start.sh or the service's start, as this release's copy in cosmiocraft/pending.
    --apply|--install|--have-lock|--at-start) ARGS+=("$1") ;;
    -h|--help) usage 0 ;;
    *) printf 'Unknown option: %s\n\n' "$1" >&2; usage 2 ;;
  esac
  shift
done
[ -n "$SERVER_DIR" ] || die "run this through the update.sh in the server folder."
SERVER_DIR=$(cd "$SERVER_DIR" && pwd -P)
[ -d "$SERVER_DIR/cosmiocraft" ] || die "$SERVER_DIR has no cosmiocraft folder. Install the server with install.sh first."
read_env "$RELEASE_DIR/pack/release.env" PACK
[ -f "$SCRIPT_DIR/dashboard.jar" ] || die "this copy of ${PACK_NAME:-the pack} ${PACK_VERSION:-} has no dashboard.jar, which does the update (a
   development build made without a JDK). Use a published release."
JAVA=$(find_java "${PACK_SERVER_JAVA:-21}") || die "the updater runs on the server's Java (${PACK_SERVER_JAVA:-21} or newer), and none was found.
   Install it (Eclipse Temurin from adoptium.net, for example) and run this again."
# On a terminal, the updater shows how far each download is on one line, with the terminal's width, and colors as
# these scripts do (C_STEP from lib.sh is set when they show).
if [ -t 1 ]; then
  cols=$(stty size 2>/dev/null < /dev/tty | cut -d' ' -f2)
  case $cols in ''|*[!0-9]*) cols=80 ;; esac
  export COSMIOCRAFT_TERMINAL="$cols"
  if [ -n "$C_STEP" ]; then export COSMIOCRAFT_COLOR=1; else unset COSMIOCRAFT_COLOR; fi
else
  unset COSMIOCRAFT_TERMINAL COSMIOCRAFT_COLOR
fi
# Not in the server folder: the updater tells the game's own process by the folder it runs in.
cd "$SERVER_DIR/cosmiocraft"
# exec: the same process, so a lock that the script before this one took (an older release's updater hands its update
# on that way) stays this process's, and the updater lets it go at the end.
exec "$JAVA" -Xmx256m -jar "$SCRIPT_DIR/dashboard.jar" update --server "$SERVER_DIR" --release "$RELEASE_DIR" ${ARGS[@]+"${ARGS[@]}"}
