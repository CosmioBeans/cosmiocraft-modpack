#!/usr/bin/env python3
"""Asks Modrinth whether each mod of the pack is still looked after, before a release.

    tools/check-upkeep.py

The other checks read the pinned files and never notice that a project has been given up: Noisium stayed in the
pack for a year and a half after its author stopped, until an audit found it. This one needs the network, so it is
run by hand before a release (CONTRIBUTING.md, "Releases") and not by the checks of every push.

For every included and optional entry of pack/mods.json that comes from Modrinth it reads the project and the
newest file for the pack's Minecraft version and loader, in a handful of requests, and prints three lists:

  - Given up: the project is archived or withdrawn, Modrinth no longer has it, or it is unlisted and has not
    changed for a year. Each of these is replaced, left out or kept on the maintainer's word. Exit code 1.
  - Quiet: a listed project that has not changed for a year. Most of these are finished, not abandoned; the list is
    there to be read once in a while.
  - Newer files: a file for the pack's game version and loader that was published after the pinned one. Some
    entries are pinned to an older file on purpose (their notes say why).

Entries from other sources (GitHub, FTB's Maven, the Twilight Forest's Maven) are counted and not asked about.
Exit code 0 when nothing is given up, 1 when something is, 2 when Modrinth could not be asked.
"""
import datetime, json, os, sys, urllib.error, urllib.parse, urllib.request

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
API = "https://api.modrinth.com/v2"
AGENT = {"User-Agent": "modpack-tools"}

# A project without any change for this long counts as quiet; an unlisted one as given up.
QUIET_DAYS = 365
# Modrinth's project states that mean its author or Modrinth took it out of circulation.
GIVEN_UP_STATES = {"archived": "archived by its author", "withdrawn": "withdrawn by its author",
                   "private": "made private", "rejected": "rejected by Modrinth"}
# Shader packs are published for a shader loader, not for the mod loader.
SHADER_LOADERS = ["iris"]
# The loader's name as its makers write it, for the report.
LOADER_NAMES = {"neoforge": "NeoForge", "forge": "Forge", "fabric": "Fabric", "quilt": "Quilt"}


def asked(manifest):
    """The entries this check asks Modrinth about, and how many in use come from elsewhere."""
    used = [m for m in manifest["mods"] if m["status"] in ("included", "optional")]
    ours = [m for m in used if m["source"] == "modrinth"]
    return ours, len(used) - len(ours)


def day(stamp):
    """The date of one of Modrinth's time stamps (2026-12-08T10:11:12.345678Z)."""
    return datetime.date.fromisoformat(stamp[:10])


def judge(project, today):
    """("given up" or "quiet", why) for a project as Modrinth returned it (None when it has none), or None."""
    if project is None:
        return "given up", "Modrinth has no such project any more"
    state = project.get("status", "")
    if state in GIVEN_UP_STATES:
        return "given up", GIVEN_UP_STATES[state]
    last = day(project["updated"])
    if (today - last).days <= QUIET_DAYS:
        return None
    if state == "unlisted":
        return "given up", f"unlisted, and unchanged since {last}"
    return "quiet", f"unchanged since {last}"


def newer_file(entry, pinned, latest):
    """What to print about a file newer than the pinned one, or None. pinned and latest are Modrinth's versions."""
    if latest is None or latest["id"] == entry["version_id"]:
        return None
    if pinned is not None and latest["date_published"] <= pinned["date_published"]:
        return None
    since = f" ({day(pinned['date_published'])})" if pinned is not None else ""
    return (f"{entry['version']}{since} -> {latest['version_number']}, {latest['version_type']}, "
            f"{day(latest['date_published'])}")


def report(manifest, projects, pinned, latest, today):
    """The three lists as (given up, quiet, newer), each a list of lines. The arguments are keyed as Modrinth keys
    them: projects by project id, pinned by version id, latest by the pinned file's SHA-512."""
    given_up, quiet, newer = [], [], []
    for entry in asked(manifest)[0]:
        verdict = judge(projects.get(entry["project_id"]), today)
        if verdict is not None:
            (given_up if verdict[0] == "given up" else quiet).append(f"{entry['name']} ({entry['slug']}): {verdict[1]}")
        line = newer_file(entry, pinned.get(entry["version_id"]), latest.get(entry["sha512"]))
        if line is not None:
            newer.append(f"{entry['name']}: {line}")
    return given_up, quiet, newer


def fetch(path, body=None):
    """One answer from Modrinth: a GET, or a POST of `body` as JSON."""
    headers = dict(AGENT, **({"Content-Type": "application/json"} if body else {}))
    request = urllib.request.Request(API + path, headers=headers, data=json.dumps(body).encode() if body else None)
    with urllib.request.urlopen(request, timeout=60) as answer:
        return json.load(answer)


def by_ids(path, ids):
    """Modrinth's bulk lookups take a JSON list of ids; 100 at a time keeps the address short."""
    found = []
    for start in range(0, len(ids), 100):
        found += fetch(f"{path}?ids=" + urllib.parse.quote(json.dumps(ids[start:start + 100])))
    return found


def ask_modrinth(manifest):
    """The projects, the pinned versions and the newest files of the entries this check asks about."""
    entries = asked(manifest)[0]
    projects = {p["id"]: p for p in by_ids("/projects", sorted({m["project_id"] for m in entries}))}
    pinned = {v["id"]: v for v in by_ids("/versions", sorted({m["version_id"] for m in entries}))}
    latest = {}
    for loaders, kind in (([manifest["loader"]["name"]], None), (SHADER_LOADERS, "shaderpack")):
        hashes = [m["sha512"] for m in entries if m.get("type") == kind]
        if hashes:
            latest.update(fetch("/version_files/update", {"hashes": hashes, "algorithm": "sha512", "loaders": loaders,
                                                          "game_versions": [manifest["minecraft"]]}))
    return projects, pinned, latest


def main():
    if len(sys.argv) > 1:
        print(__doc__.strip())
        return 0 if sys.argv[1] in ("-h", "--help") else 2
    with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    entries, elsewhere = asked(manifest)
    try:
        projects, pinned, latest = ask_modrinth(manifest)
    except (urllib.error.URLError, TimeoutError, ValueError) as problem:
        print(f"Modrinth could not be asked: {problem}", file=sys.stderr)
        return 2
    given_up, quiet, newer = report(manifest, projects, pinned, latest, datetime.date.today())
    loader = manifest["loader"]["name"]
    game = f"Minecraft {manifest['minecraft']} on {LOADER_NAMES.get(loader, loader)}"
    for title, lines in ((f"Given up ({len(given_up)})", given_up),
                         (f"Quiet for over a year ({len(quiet)})", quiet),
                         (f"Newer files for {game} ({len(newer)})", newer)):
        print(title + (":" if lines else ""))
        for line in lines:
            print("  " + line)
    print(f"Asked about {len(entries)} entries; {elsewhere} from other sources were not asked about.")
    return 1 if given_up else 0


if __name__ == "__main__":
    sys.exit(main())
