"""Fills cosmiocraft/run/pack-client with the CosmioCraft pack's player set, the way the app installs it, for
gradlew -Pbinary_minecraft=true :cosmiocraft:runClientPack.

    python scripts/fill-pack-client.py [--pack <folder>] [--extras iris,ok-zoomer] [--without slug,slug]
                                       [--steps steps.txt] [--low]

- mods/: every pack/mods.json entry of type mod for the client or both sides that is included, plus the chosen
  optional extras and the included entries that come with them (whose requires names a chosen extra). Jars come from
  the pack's downloads folder (tools/check-mods.py there fills it). The CosmioCraft mod itself is left out: the
  development game loads this repository's build of it. --without leaves entries out, to find which mod causes
  something.
- shaderpacks/, tacz/: the shader packs and gun packs of the same set. As in the app, a file the pack doesn't list
  stays (the player's own, and what mods make there, such as Euphoria Patches' patched copies); a pack file that
  isn't in the set any more goes.
- options.txt: the pack's key layout (key_<name>:<key>[:<MODIFIER>]) and options version; other lines stay. A file
  without an onboardAccessibility line gets onboardAccessibility:false: the game's first start in a new folder would
  open its accessibility screen before the title screen, where the steps of --steps wait for the title screen.
- config/: the client values of pack/settings.json, written into their TOML, JSON, INI, style-sheet and plain files
  (made when missing), and its resource packs turned on or off in options.txt, below the player's own ("file/..."). A
  JSON file is written again with two spaces per level, so its spacing can change; its values don't.
  --low adds the mod settings of the Low graphics level; without it they go back to the mods' own defaults. The video
  settings in options.txt stay.
- config/ftbquests/quests/: the quest book, built from pack/quests by tools/build-quests.py; replaced completely.
- cosmiocraft-dev-steps.txt: a copy of --steps, which DevSteps plays; removed when --steps is not given.

The pack is --pack, else COSMIOCRAFT_PACK, else the repository this mods folder is in. The game's own folders
(saves, screenshots, logs) stay as they are.
"""
import importlib.util
import json
import os
import re
import shutil
import sys
import zipfile

# REPO is the mods folder (the Gradle project); the pack repository is the folder around it.
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RUN = os.path.join(REPO, "cosmiocraft", "run", "pack-client")
GAMETEST = b"net/neoforged/neoforge/gametest/GameTestHolder"
# The folder each kind of pack file goes in, and its ending, as tools/check-mods.py in the pack has them.
FOLDERS = {"mod": ("mods", ".jar"), "shaderpack": ("shaderpacks", ".zip"), "gunpack": ("tacz", ".zip")}
# The pack's entries for this repository's mods: the development game runs the build here, never the pinned jar.
OWN_SLUGS = {"cosmiocraft", "cosmiocraft-server"}


def parse_args():
    options = {"pack": os.environ.get("COSMIOCRAFT_PACK") or os.path.dirname(REPO),
               "extras": set(), "without": set(), "steps": None, "low": False}
    rest = sys.argv[1:]
    while rest:
        flag = rest.pop(0)
        if flag == "--low":
            options["low"] = True
        elif flag in ("--extras", "--without") and rest:
            options[flag[2:]] = {slug for slug in rest.pop(0).split(",") if slug}
        elif flag in ("--pack", "--steps") and rest:
            options[flag[2:]] = rest.pop(0)
        else:
            sys.exit(f"unknown option or missing value: {flag}\n{__doc__}")
    return options


def player_set(mods, extras):
    optional = {m["slug"] for m in mods if m["status"] == "optional"}
    chosen = []
    for m in mods:
        if m["side"] not in ("client", "both"):
            continue
        if m["status"] == "optional" and m["slug"] in extras:
            chosen.append(m)
        elif m["status"] == "included":
            needs = [slug for slug in m.get("requires", []) if slug in optional]
            if all(slug in extras for slug in needs):
                chosen.append(m)
    return chosen


def own_mod_ids(jar):
    """The mod ids a jar declares: only its [[mods]] blocks, since [[dependencies.*]] blocks name other mods."""
    ids = set()
    with zipfile.ZipFile(jar) as z:
        for name in z.namelist():
            if name.endswith("neoforge.mods.toml"):
                text = z.read(name).decode("utf-8", "replace")
                for block in re.split(r"(?m)^\s*\[\[", text)[1:]:
                    if block.startswith("mods]]"):
                        ids.update(re.findall(r'modId\s*=\s*"([^"]+)"', block)[:1])
    return ids


def write_mods(pack, chosen):
    folder = os.path.join(RUN, "mods")
    os.makedirs(folder, exist_ok=True)
    for name in os.listdir(folder):
        if name.endswith(".jar"):
            os.remove(os.path.join(folder, name))
    sources = []
    for m in chosen:
        src = os.path.join(pack, "downloads", m["filename"])
        if not os.path.isfile(src):
            sys.exit(f"missing {src}: run tools/check-mods.py in the pack first")
        sources.append((m["slug"], src))
    ids = set()
    for _, src in sources:
        ids |= own_mod_ids(src)
    stripped = []
    for slug, src in sources:
        # A development game always scans @GameTestHolder classes, and a mod's tests for an integration with a mod
        # the pack lacks crash it. A real game never loads them, so the copies here leave those out.
        with zipfile.ZipFile(src) as zin:
            tests = [n for n in zin.namelist() if n.endswith(".class")
                     and (hit := re.search(r"/integration/([a-z0-9_]+)/", n)) and hit.group(1) not in ids
                     and GAMETEST in zin.read(n)]
            if not tests:
                shutil.copy2(src, folder)
                continue
            with zipfile.ZipFile(os.path.join(folder, os.path.basename(src)), "w", zipfile.ZIP_DEFLATED) as zout:
                for item in zin.infolist():
                    if item.filename not in tests:
                        zout.writestr(item, zin.read(item.filename))
            stripped.append(f"{slug} ({', '.join(os.path.basename(t)[:-6] for t in tests)})")
    print(f"mods: {len(sources)} jars; GameTest classes left out of: {', '.join(stripped) or 'none'}")


def write_pack_files(pack, mods, chosen):
    for kind in ("shaderpack", "gunpack"):
        name, _ = FOLDERS[kind]
        folder = os.path.join(RUN, name)
        wanted = {m["filename"] for m in chosen if m.get("type") == kind}
        listed = {m["filename"] for m in mods if m.get("type") == kind}
        if not wanted and not os.path.isdir(folder):
            continue
        os.makedirs(folder, exist_ok=True)
        for present in os.listdir(folder):
            if present in listed and present not in wanted:
                os.remove(os.path.join(folder, present))
        for filename in sorted(wanted):
            src = os.path.join(pack, "downloads", filename)
            if not os.path.isfile(src):
                sys.exit(f"missing {src}: run tools/check-mods.py in the pack first")
            dest = os.path.join(folder, filename)
            if not os.path.isfile(dest) or os.path.getsize(dest) != os.path.getsize(src):
                shutil.copy2(src, dest)
        print(f"{name}: {len(wanted)} files")


def write_options(keybinds):
    path = os.path.join(RUN, "options.txt")
    lines = open(path, encoding="utf-8").read().splitlines() if os.path.isfile(path) else []
    out = [f"version:{keybinds['options_version']}"]
    out += [line for line in lines if not line.startswith("key_") and not line.startswith("version:")]
    # The game writes this line itself once its first-start accessibility screen was closed: a file that has it is
    # left alone.
    if not any(line.startswith("onboardAccessibility:") for line in lines):
        out.append("onboardAccessibility:false")
    for key in keybinds["keys"]:
        out.append(f"key_{key['name']}:{key['key']}" + (f":{key['modifier']}" if key.get("modifier") else ""))
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out) + "\n")
    print(f"options.txt: {len(keybinds['keys'])} keys")


def set_toml(path, section, key, value):
    lines = open(path, encoding="utf-8").read().splitlines() if os.path.isfile(path) else []
    start = 0
    if section:
        header = next((i for i, line in enumerate(lines) if line.strip() == f"[{section}]"), None)
        if header is None:
            lines += ["", f"[{section}]", f"{key} = {value}"]
            start = None
        else:
            start = header + 1
    if start is not None:
        end = next((i for i in range(start, len(lines)) if lines[i].strip().startswith("[")), len(lines))
        pattern = re.compile(rf"^\s*{re.escape(key)}\s*=")
        for i in range(start, end):
            if pattern.match(lines[i]):
                lines[i] = re.sub(r"=.*$", f"= {value}", lines[i], count=1)
                break
        else:
            lines.insert(end, f"{key} = {value}")
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


def set_json(path, names, value):
    root = json.load(open(path, encoding="utf-8")) if os.path.isfile(path) else {}
    node = root
    for name in names[:-1]:
        node = node.setdefault(name, {})
    node[names[-1]] = json.loads(value)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(root, indent=2, ensure_ascii=False) + "\n")


def set_line(path, key, separator, value):
    """The value on the key's last line, keeping its indent and separator, or key + separator + value at the end."""
    lines = open(path, encoding="utf-8").read().splitlines() if os.path.isfile(path) else []
    pattern = re.compile(rf"^([ \t]*{re.escape(key)}[ \t]*[:=][ \t]*)")
    for i in range(len(lines) - 1, -1, -1):
        found = pattern.match(lines[i])
        if found:
            lines[i] = found.group(1) + value
            break
    else:
        lines.append(key + separator + value)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


def set_css(path, block, key, value):
    """As in the app: the value on the key's last line in its "#block { }", or a new line at the top of the block, or
    a new block at the end of the file."""
    lines = open(path, encoding="utf-8").read().splitlines() if os.path.isfile(path) else []
    pattern = re.compile(rf"^([ \t]*{re.escape(key)}[ \t]*:[ \t]*)(\"[^\"]*\"|'[^']*'|[^;]*?)[ \t]*(;.*)?$")
    header, found = None, None
    for i, line in enumerate(lines):
        text = line.strip()
        if header is None:
            opened = re.fullmatch(r"[#.]?(\w+)\s*\{", text, re.ASCII)
            if opened and opened.group(1) == block:
                header = i
        elif text.startswith("}"):
            break
        elif pattern.match(line):
            found = i
    if found is not None:
        match = pattern.match(lines[found])
        lines[found] = match.group(1) + value + (match.group(3) or ";")
    elif header is not None:
        indent = re.match(r"\s*", lines[header]).group(0)
        lines.insert(header + 1, f"{indent}\t{key}: {value};")
    else:
        if lines and lines[-1].strip():
            lines.append("")
        lines += [f"#{block} {{", f"\t{key}: {value};", "}"]
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


def set_resource_pack(path, pack, on):
    """As in the app: a pack turned on goes below the first of the player's own ("file/..."), else at the end."""
    lines = open(path, encoding="utf-8").read().splitlines() if os.path.isfile(path) else []
    at = next((i for i in range(len(lines) - 1, -1, -1) if lines[i].startswith("resourcePacks:")), None)
    packs = json.loads(lines[at].split(":", 1)[1]) if at is not None else []
    packs = [p for p in packs if p != pack]
    if on:
        own = next((i for i, p in enumerate(packs) if p.startswith("file/")), len(packs))
        packs.insert(own, pack)
    line = "resourcePacks:" + json.dumps(packs, separators=(",", ":"), ensure_ascii=False)
    if at is None:
        lines.append(line)
    else:
        lines[at] = line
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")


def write_settings(settings, at_low):
    other = settings.get("client_other", [])
    low = settings.get("client_low", [])
    for s in settings["client"] + other + low:
        path = os.path.join(RUN, s["file"])
        if "normal" in s:
            # As in the app: a JSON file waits until its mod has made it.
            if not os.path.isfile(path) and (not at_low or s.get("format") == "json"):
                continue
            if not at_low:
                s = dict(s, value=s["normal"])
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if s.get("format") == "resource_pack":
            set_resource_pack(path, s["pack"], s["value"] == "on")
        elif s.get("format") == "json":
            set_json(path, s["path"], s["value"])
        elif s.get("format") == "lines":
            set_line(path, s["key"], s["separator"], s["value"])
        elif s.get("format") == "ini":
            # As in the app: "key = value" under a [section], which the TOML writer's lines are too.
            set_toml(path, s["section"], s["key"], s["value"])
        elif s.get("format") == "css":
            set_css(path, s["section"], s["key"], s["value"])
        else:
            set_toml(path, s.get("section", ""), s["key"], s["value"])
    print(f"settings: {len(settings['client'])} TOML values, {len(other)} others"
          + (f", {len(low)} for Low graphics" if at_low else ""))


def write_quests(pack):
    tools = os.path.join(pack, "tools")
    sys.path.insert(0, tools)
    spec = importlib.util.spec_from_file_location("build_quests", os.path.join(tools, "build-quests.py"))
    build = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(build)
    book, problems = build.load_book(os.path.join(pack, "pack", "quests"))
    if problems:
        sys.exit("pack/quests/ has problems: python tools/build-quests.py --check lists them")
    build.write_book(book, os.path.join(RUN, "config", "ftbquests", "quests"))
    print(f"quest book: {len(book.chapters)} chapters")


def main():
    options = parse_args()
    pack = options["pack"]

    def load(name):
        with open(os.path.join(pack, "pack", name), encoding="utf-8") as f:
            return json.load(f)

    if not os.path.isfile(os.path.join(pack, "pack", "mods.json")):
        sys.exit(f"no pack/mods.json in {pack}: pass --pack or set COSMIOCRAFT_PACK")
    mods = load("mods.json")["mods"]
    unknown = (options["extras"] | options["without"]) - {m["slug"] for m in mods}
    if unknown:
        sys.exit(f"not in pack/mods.json: {', '.join(sorted(unknown))}")
    os.makedirs(RUN, exist_ok=True)
    chosen = [m for m in player_set(mods, options["extras"])
              if m["slug"] not in options["without"] and m["slug"] not in OWN_SLUGS]
    write_mods(pack, [m for m in chosen if m.get("type", "mod") == "mod"])
    write_pack_files(pack, mods, chosen)
    write_options(load("keybinds.json"))
    write_settings(load("settings.json"), options["low"])
    write_quests(pack)
    target = os.path.join(RUN, "cosmiocraft-dev-steps.txt")
    if options["steps"]:
        shutil.copyfile(options["steps"], target)
    elif os.path.isfile(target):
        os.remove(target)


if __name__ == "__main__":
    main()
