#!/usr/bin/env python3
"""Checks that no window of the game or its mods is light, in a pack whose windows are dark.

    tools/check-windows.py --steps FILE                 writes the steps a test game plays
    tools/check-windows.py --steps FILE --blocks A,B    the same for those blocks alone, after a window was changed
    tools/check-windows.py LOG                          checks what that game measured

The pack's dark look repaints the pictures windows are drawn from (mods/README.md, "The Dark Look"). It finds the
windows of the game's kind by the folder nearly every mod keeps them in, and a list names the rest. A window that
neither reaches stays light gray, or its mod's own color, and until this check only a picture a player sent told.
The game can tell: the DevSteps step "windowmap" (mods/README.md, "With the Pack's Mods") sets every kind of block
that can have a window in front of the player, opens it, and logs how many of a thousand pixels inside the window are
light, with a picture of each in screenshots/windows. A dark window has 10 to 30, the game's own gray one over 900.

pack/windows.json holds what is looked at and what is accepted:
- "limit": how many of a thousand pixels of a window may be light;
- "world": the steps that prepare the test world: a closed room of a dark block, so that a screen without a frame
  of the game's kind (a sign, a mod's own screen) is measured against black;
- "skip": blocks left out, each with the reason (a block that harms the test world);
- "scenes": windows that no block opens (the inventory, a villager's trades), each with the steps that open it and
  "after", the steps that put things back;
- "accepted": windows that may be lighter, each with the reason and "up_to", how light it may be. A window is named
  by its menu ("minecraft:cartography_table") or, where it has none, by its screen's class.

--steps writes the steps file from those lists. The game needs a screen and about ten minutes, so this check is run
by hand when a mod with a window was added or changed, not by the checks of a push. The world of the name in
"world_name" has to be new.

It stops with exit status 1 on: a window lighter than the limit that "accepted" doesn't list, or lighter than its entry
there allows; a scene the log has no measurement of; a run that didn't reach its end (the last block tried is named: it
stopped the game); a window that opened and could not be measured; a block named with --blocks that the game doesn't
have. It also lists, without failing, accepted windows that the game didn't show or that are no longer light, and blocks
that moved the player.

What the measurement can't see: a window that only opens under conditions (a built machine, a key item, an owner),
a window opened from an item or a mob that no scene names, and a window that is dark gray where the look is night
blue: it measures light, not the look.
"""
import collections, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

BLOCKS = re.compile(r"DevSteps: windows blocks (\d+) of (\d+) at ")
TRY = re.compile(r"DevSteps: window try (\S+)\s*$")
WINDOW = re.compile(r"DevSteps: window from (\S+) screen (\S+) menu (\S+) box (\S+) (\S+) (\S+) (\S+) light (\d+) "
                    r"frame (\d+) mean (\d+) pictures (\S+) title ?(.*)$")
UNMEASURED = re.compile(r"DevSteps: window unmeasured (\S+)\s*$")
MOVED = re.compile(r"DevSteps: window moved (\S+)\s*$")
UNKNOWN = re.compile(r"DevSteps: window unknown (\S+)\s*$")
DONE = re.compile(r"DevSteps: windows done (\d+) blocks (\d+) windows\s*$")


def problems_in(data):
    """What is wrong in pack/windows.json itself."""
    problems = []
    if not re.fullmatch(r"[A-Za-z0-9]+", data.get("world_name", "")):
        problems.append("world_name: letters and digits only")
    window = data.get("window")
    if not (isinstance(window, list) and len(window) == 2 and all(isinstance(n, int) for n in window)
            and isinstance(data.get("scale"), int)):
        problems.append("needs window [width, height] and scale")
    if not (isinstance(data.get("limit"), int) and 0 < data["limit"] < 1000):
        problems.append("limit: a number of pixels in a thousand, from 1 to 999")
    if not data.get("world"):
        problems.append("world is missing or empty")
    names = [scene.get("name", "") for scene in data.get("scenes", [])]
    for name in names:
        if not re.fullmatch(r"[a-z][a-z0-9]*", name):
            problems.append(f"scene name {name!r}: lowercase letters and digits only, as it is part of a step")
    for name, count in collections.Counter(names).items():
        if count > 1:
            problems.append(f"{count} scenes are named {name}")
    for scene in data.get("scenes", []):
        if not scene.get("what") or not scene.get("steps"):
            problems.append(f"scene {scene.get('name')}: needs what and steps")
    for key, field in (("skip", "block"), ("accepted", "window")):
        seen = set()
        for entry in data.get(key, []):
            if not entry.get(field) or not entry.get("why"):
                problems.append(f"{key} {entry.get(field)}: needs {field} and why")
            elif entry[field] in seen:
                problems.append(f"{key} {entry[field]}: listed twice")
            seen.add(entry.get(field))
    for entry in data.get("accepted", []):
        up_to = entry.get("up_to")
        if not (isinstance(up_to, int) and isinstance(data.get("limit"), int) and data["limit"] < up_to <= 1000):
            problems.append(f"accepted {entry.get('window')}: needs up_to, a number above the limit")
    return problems


def steps(data, only=()):
    """The lines of the steps file: the world, the scenes, then the blocks (all that can have a window, or those
    named in only)."""
    lines = ["title 5", "focused", f"window {data['window'][0]} {data['window'][1]}", f"guiscale {data['scale']}",
             "wait 2", f"singleplayer {data['world_name']}", "world 6", "wait 20"]
    lines += data["world"]
    for scene in data.get("scenes", []):
        lines += scene["steps"]
        lines.append(f"windowmap screen {scene['name']}")
        lines += scene.get("after", [])
    lines += [f"windowmap skip {entry['block']}" for entry in data.get("skip", [])]
    lines += [f"windowmap only {block}" for block in only]
    lines += ["windowmap blocks", "quit"]
    return lines


def window_name(menu, screen):
    return menu if menu != "-" else screen


def read_log(text):
    """{"blocks": the kinds of blocks to try or None, "tried": [ids], "windows": [{...}], "unmeasured": [ids],
    "moved": [ids], "unknown": [ids], "done": bool}; a window is {"from", "name", "screen", "menu", "light", "frame",
    "mean", "pictures": [..], "title"}."""
    log = {"blocks": None, "tried": [], "windows": [], "unmeasured": [], "moved": [], "unknown": [], "done": False}
    for line in text.splitlines():
        m = WINDOW.search(line)
        if m:
            source, screen, menu = m.group(1), m.group(2), m.group(3)
            log["windows"].append({
                "from": source, "name": window_name(menu, screen), "screen": screen, "menu": menu,
                "light": int(m.group(8)), "frame": int(m.group(9)), "mean": int(m.group(10)),
                "pictures": [] if m.group(11) == "-" else m.group(11).split(","), "title": m.group(12).strip()})
            continue
        m = TRY.search(line)
        if m:
            log["tried"].append(m.group(1))
            continue
        m = BLOCKS.search(line)
        if m:
            log["blocks"] = int(m.group(1))
            continue
        m = UNMEASURED.search(line)
        if m:
            log["unmeasured"].append(m.group(1))
            continue
        m = MOVED.search(line)
        if m:
            log["moved"].append(m.group(1))
            continue
        m = UNKNOWN.search(line)
        if m:
            log["unknown"].append(m.group(1))
            continue
        if DONE.search(line):
            log["done"] = True
    return log


def check(data, log):
    """(problems, notes) for pack/windows.json as read and a log (read_log)."""
    problems, notes = [], []
    limit = data["limit"]
    accepted = {entry["window"]: entry for entry in data.get("accepted", [])}
    if log["blocks"] is None:
        problems.append("the log has no run over the blocks (the step \"windowmap blocks\")")
    elif not log["done"]:
        last = log["tried"][-1] if log["tried"] else "the first block"
        problems.append(f"the run over the blocks stopped at {last}, after {len(log['tried'])} of {log['blocks']}: "
                        "see the game's log or crash report, fix the pack or list the block under \"skip\" with "
                        "the reason")
    sources = {window["from"] for window in log["windows"]}
    for scene in data.get("scenes", []):
        if scene["name"] not in sources:
            problems.append(f"scene {scene['name']}: the log has no measurement of it")
    for source in log["unmeasured"]:
        problems.append(f"{source}: its window opened and could not be measured")
    for source in log["unknown"]:
        problems.append(f"{source}: named with --blocks, and the game has no such block")
    worst = {}
    for window in log["windows"]:
        if window["name"] not in worst or window["light"] > worst[window["name"]]["light"]:
            worst[window["name"]] = window
    pictures = collections.defaultdict(list)
    for window in log["windows"]:
        for picture in window["pictures"]:
            if picture not in pictures[window["name"]]:
                pictures[window["name"]].append(picture)
    for name, window in sorted(worst.items(), key=lambda item: -item[1]["light"]):
        if window["light"] <= limit:
            if name in accepted:
                notes.append(f"Accepted and no longer light: {name} ({window['light']} of 1000)")
            continue
        allowed = accepted[name]["up_to"] if name in accepted else limit
        if window["light"] <= allowed:
            continue
        told = (f"{name}: {window['light']} of 1000 pixels are light (the limit is {limit}), opened from "
                f"{window['from']}")
        if name in accepted:
            told = (f"{name}: {window['light']} of 1000 pixels are light, more than the {allowed} it is accepted "
                    f"with, opened from {window['from']}")
        if window["title"]:
            told += f", titled \"{window['title']}\""
        if pictures[name]:
            told += "; pictures loaded with it: " + ", ".join(pictures[name][:8])
        problems.append(told)
    for name in accepted:
        if name not in worst:
            notes.append(f"Accepted and not shown in this game: {name}")
    if log["moved"]:
        notes.append("Blocks that moved the player (put back each time): " + ", ".join(sorted(set(log["moved"]))))
    return problems, notes


def main():
    args = sys.argv[1:]
    with open(os.path.join(ROOT, "pack", "windows.json"), encoding="utf-8") as f:
        data = json.load(f)
    wrong = problems_in(data)
    if wrong:
        print(f"pack/windows.json: {len(wrong)} problems:")
        for p in wrong:
            print("  " + p)
        sys.exit(1)
    if len(args) in (2, 4) and args[0] == "--steps" and (len(args) == 2 or args[2] == "--blocks"):
        only = [block for block in args[3].split(",") if block] if len(args) == 4 else []
        lines = steps(data, only)
        with open(args[1], "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
        blocks = f"{len(only)} blocks" if only else "every block with a window"
        print(f"{args[1]}: {len(lines)} steps for {len(data.get('scenes', []))} scenes and {blocks}, in a new world "
              f"{data['world_name']}.")
        return
    if len(args) != 1 or args[0].startswith("-"):
        sys.exit(__doc__)
    with open(args[0], encoding="utf-8", errors="replace") as f:
        log = read_log(f.read())
    if log["blocks"] is None and not log["windows"]:
        sys.exit(f"{args[0]} has no \"DevSteps: window\" lines: the test game didn't play the step \"windowmap\".")
    problems, notes = check(data, log)
    for note in notes:
        print(note)
    if problems:
        print(f"{len(problems)} problems:")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    names = {window["name"] for window in log["windows"]}
    print(f"{log['blocks']} kinds of blocks tried and {len(data.get('scenes', []))} scenes: {len(log['windows'])} "
          f"windows opened, {len(names)} different ones, and none is lighter than {data['limit']} of 1000 that isn't "
          "accepted.")


if __name__ == "__main__":
    main()
