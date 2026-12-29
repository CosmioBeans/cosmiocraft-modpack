#!/usr/bin/env python3
"""Checks that no two parts of the HUD draw in one place, on the screens players have.

    tools/check-hud.py --steps FILE     writes the steps a test game plays
    tools/check-hud.py LOG              checks what that game measured

The pack's mods each put something on the HUD (a minimap, a tooltip for the block looked at, notes of what was
picked up, a held gun's ammunition, the oxygen left in a space suit), and each mod places its part alone. On a small
screen two of them meet, and nothing but a player's eyes told. The game can tell: the DevSteps step "hudmap"
(mods/README.md, "With the Pack's Mods") measures what each part draws in one frame and logs every two parts whose
shapes meet. A part is a layer of the HUD by its name ("minecraft:chat", "tacz:tac_gun_hud_overlay"); what a mod
draws when it is told of a layer, by that name with "/before" or "/after"; or what mods draw after the layers and
after the HUD, where several share one moment and are told apart by the ninth of the screen they stand in:
"after-the-layers/top" is Jade's tooltip, "after-the-layers/right" FTB Quests' pinned quests,
"after-the-layers/bottom-right" the notes of picked-up items, and "after-the-hud/..." a toast or an advancement's
plaque.

pack/hud.json holds what is looked at and what is accepted:
- "sizes": the windows and interface scales, each with the screen it stands for;
- "world": the steps that prepare the test world, and "each": the steps before every measurement, for what fades
  (a line of chat, the notes of picked-up items);
- "scenes": each with the steps that set it up and "shows", the parts that have to draw in it: a scene that no
  longer shows a part checks nothing for it, so that is a problem too;
- "accepted": two parts that may share a place, with the reason. The game's own layers are in it too (the level on
  the experience bar): the chat on the armor is the game's own layout as well, and a fault;
- "edge": "margin", the pixels of the screen a part keeps from the window's edge (the pack's mod's setting
  hud.edgeMargin as it comes, which is the room Xaero's minimap keeps), and "accepted", the parts that may stand
  nearer, each with the reason: the game's hotbar on the lower edge for one. A part that fills the window is not
  asked. The margin is turned into the interface's pixels as the mod does it (interface_margin, the mod's
  HudPlace.margin).

--steps writes the steps file from those lists: every scene at every size, as "hudmap SCENE-WIDTHxHEIGHT-sSCALE"
with a screenshot of the same name. The game needs a screen, so this check is run by hand when a mod with a part
on the HUD was added or changed, not by the checks of a push. The world of the name in "world_name" has to be new:
the steps toggle things in it.

It stops with exit status 1 on: two parts in one place that "accepted" doesn't list; a part nearer to the window's
edge than the margin that "edge" doesn't accept; a scene that didn't show one of its parts; a measurement the log
lacks. It also lists, without failing, accepted pairs and accepted parts at the edge that no measurement needed, and
the measurements in which a toast or a plaque showed: Jade hides while a plaque shows, so that scene wants a longer
wait.

The measured frame is not the one a player sees: the meter forgets the depths after each part, so a part that the
game draws behind another one (the start of a picked-up item's note behind the chat's background) is drawn whole and
counts as sharing that place.
"""
import collections, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

SCREEN = re.compile(r"DevSteps: hud (\S+) screen (\d+) (\d+) scale (\d+)\s*$")
PART = re.compile(r"DevSteps: hud (\S+) part (\S+) box (\d+) (\d+) (\d+) (\d+) pixels (\d+)( whole)?\s*$")
OVER = re.compile(r"DevSteps: hud (\S+) over (\S+) (\S+) box (\d+) (\d+) (\d+) (\d+) pixels (\d+)\s*$")
DONE = re.compile(r"DevSteps: hud (\S+) done (\d+) parts (\d+) overlaps\s*$")


def capture_name(scene, size):
    width, height = size["window"]
    return f"{scene['name']}-{width}x{height}-s{size['scale']}"


def problems_in(data):
    """What is wrong in pack/hud.json itself."""
    problems = []
    names = [scene.get("name", "") for scene in data.get("scenes", [])]
    for name in names:
        if not re.fullmatch(r"[a-z][a-z0-9]*", name):
            problems.append(f"scene name {name!r}: lowercase letters and digits only, as it is part of a step")
    for name, count in collections.Counter(names).items():
        if count > 1:
            problems.append(f"{count} scenes are named {name}")
    if not re.fullmatch(r"[A-Za-z0-9]+", data.get("world_name", "")):
        problems.append("world_name: letters and digits only")
    for size in data.get("sizes", []):
        window = size.get("window")
        if not (isinstance(window, list) and len(window) == 2 and all(isinstance(n, int) for n in window)
                and isinstance(size.get("scale"), int) and size.get("stands_for")):
            problems.append(f"size {size}: needs window [width, height], scale and stands_for")
    for scene in data.get("scenes", []):
        if not scene.get("what") or not scene.get("shows"):
            problems.append(f"scene {scene.get('name')}: needs what and shows")
    seen = set()
    for entry in data.get("accepted", []):
        parts = entry.get("parts")
        if not (isinstance(parts, list) and len(parts) == 2 and parts[0] != parts[1] and entry.get("why")):
            problems.append(f"accepted {parts}: needs two different parts and why")
            continue
        if frozenset(parts) in seen:
            problems.append(f"accepted {parts[0]} and {parts[1]}: listed twice")
        seen.add(frozenset(parts))
    for key in ("sizes", "scenes", "world", "each"):
        if not data.get(key):
            problems.append(f"{key} is missing or empty")
    edge = data.get("edge")
    if not (isinstance(edge, dict) and isinstance(edge.get("margin"), int) and edge["margin"] >= 0
            and isinstance(edge.get("accepted"), list)):
        problems.append("edge: needs margin, a whole number from 0, and accepted, a list")
        return problems
    parts = [entry.get("part") for entry in edge["accepted"]]
    for entry in edge["accepted"]:
        if not entry.get("part") or not entry.get("why"):
            problems.append(f"edge, accepted {entry.get('part')}: needs part and why")
    for part, count in collections.Counter(parts).items():
        if part and count > 1:
            problems.append(f"edge, accepted {part}: listed {count} times")
    return problems


def interface_margin(pixels, window, scale):
    """The margin in the interface's pixels for one of that many pixels on the screen, in a window [width, height] at
    an interface scale: the rule of the mod's HudPlace.margin, with its numbers. A window of 1500 pixels or more on
    its short side gets more, as Xaero's minimap does."""
    if pixels <= 0:
        return 0
    short = min(window)
    minimap_scale = 2 if short < 1500 else short // 500
    return max(1, int(pixels * minimap_scale / 2 / scale + 0.5))


def from_edge(box, screen):
    """How many pixels a part's box keeps from the nearest edge of a screen (width, height, scale)."""
    return min(box[0], box[1], screen[0] - box[2], screen[1] - box[3])


def steps(data):
    """The lines of the steps file: the world, then every scene at every size."""
    lines = ["title 5", "focused"]
    first = data["sizes"][0]
    lines += [f"window {first['window'][0]} {first['window'][1]}", f"guiscale {first['scale']}", "wait 2",
              f"singleplayer {data['world_name']}", "world 6", "wait 45"]
    lines += data["world"]
    for scene in data["scenes"]:
        lines += scene.get("steps", [])
        for size in data["sizes"]:
            name = capture_name(scene, size)
            lines += [f"window {size['window'][0]} {size['window'][1]}", "wait 1.5", f"guiscale {size['scale']}",
                      "wait 1.5"]
            lines += data["each"]
            lines += ["wait 1.5", f"hudmap {name}", f"screenshot hud-{name}"]
    lines += data.get("end", [])
    lines.append("quit")
    return lines


def read_log(text):
    """{capture: {"screen": (width, height, scale), "parts": {name: (box, pixels, whole)},
    "over": [(a, b, box, pixels)], "done": bool}}; of a capture measured twice the last one counts."""
    captures = {}
    for line in text.splitlines():
        m = SCREEN.search(line)
        if m:
            captures[m.group(1)] = {"screen": tuple(int(n) for n in m.groups()[1:]), "parts": {}, "over": [],
                                    "done": False}
            continue
        m = PART.search(line)
        if m and m.group(1) in captures:
            captures[m.group(1)]["parts"][m.group(2)] = (tuple(int(n) for n in m.groups()[2:6]), int(m.group(7)),
                                                         m.group(8) is not None)
            continue
        m = OVER.search(line)
        if m and m.group(1) in captures:
            captures[m.group(1)]["over"].append((m.group(2), m.group(3), tuple(int(n) for n in m.groups()[3:7]),
                                                 int(m.group(8))))
            continue
        m = DONE.search(line)
        if m and m.group(1) in captures:
            captures[m.group(1)]["done"] = True
    return captures


def check(data, captures):
    """(problems, notes) for pack/hud.json as read and a log's captures (read_log)."""
    problems, notes = [], []
    accepted = {frozenset(entry["parts"]): entry for entry in data["accepted"]}
    used = set()
    at_edge = {entry["part"] for entry in data["edge"]["accepted"]}
    met_at_edge = set()
    for scene in data["scenes"]:
        for size in data["sizes"]:
            name = capture_name(scene, size)
            capture = captures.get(name)
            if capture is None or not capture["done"]:
                problems.append(f"{name}: the log has no measurement of it")
                continue
            for part in scene["shows"]:
                if part not in capture["parts"]:
                    problems.append(f"{name}: {part} drew nothing, so the scene checks nothing for it")
            for a, b, box, pixels in capture["over"]:
                pair = frozenset((a, b))
                if pair in accepted:
                    used.add(pair)
                else:
                    problems.append(f"{name}: {b} draws over {a}, {pixels} pixels within "
                                    f"{box[0]},{box[1]} to {box[2]},{box[3]} of {capture['screen'][0]} by "
                                    f"{capture['screen'][1]}")
            margin = interface_margin(data["edge"]["margin"], size["window"], size["scale"])
            for part, (box, _pixels, whole) in capture["parts"].items():
                near = from_edge(box, capture["screen"])
                # A part that fills the window, the vignette for one, has no place of its own to keep.
                if whole or near >= margin:
                    continue
                if part in at_edge:
                    met_at_edge.add(part)
                else:
                    problems.append(f"{name}: {part} stands {max(near, 0)} pixels of the interface from the window's "
                                    f"edge, under the margin of {margin}: {box[0]},{box[1]} to {box[2]},{box[3]} of "
                                    f"{capture['screen'][0]} by {capture['screen'][1]}")
    late = [name for name, capture in captures.items()
            if any(part.startswith("after-the-hud") for part in capture["parts"])]
    if late:
        notes.append("A toast or an advancement's plaque showed in " + ", ".join(late) + ": Jade hides while a plaque "
                     "shows, so the scene wants a longer wait before it.")
    for pair, entry in accepted.items():
        if pair not in used:
            notes.append(f"Accepted and not met in this game: {entry['parts'][0]} and {entry['parts'][1]}")
    for part in sorted(at_edge - met_at_edge):
        notes.append(f"Accepted at the edge and not met there in this game: {part}")
    return problems, notes


def main():
    args = sys.argv[1:]
    with open(os.path.join(ROOT, "pack", "hud.json"), encoding="utf-8") as f:
        data = json.load(f)
    wrong = problems_in(data)
    if wrong:
        print(f"pack/hud.json: {len(wrong)} problems:")
        for p in wrong:
            print("  " + p)
        sys.exit(1)
    if len(args) == 2 and args[0] == "--steps":
        lines = steps(data)
        with open(args[1], "w", encoding="utf-8", newline="\n") as f:
            f.write("\n".join(lines) + "\n")
        count = len(data["scenes"]) * len(data["sizes"])
        print(f"{args[1]}: {len(lines)} steps for {count} measurements, in a new world {data['world_name']}.")
        return
    if len(args) != 1 or args[0].startswith("-"):
        sys.exit(__doc__)
    with open(args[0], encoding="utf-8", errors="replace") as f:
        captures = read_log(f.read())
    if not captures:
        sys.exit(f"{args[0]} has no \"DevSteps: hud\" lines: the test game didn't play the step \"hudmap\".")
    problems, notes = check(data, captures)
    for note in notes:
        print(note)
    if problems:
        print(f"{len(problems)} problems:")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    count = len(data["scenes"]) * len(data["sizes"])
    print(f"{count} measurements of {len(data['scenes'])} scenes at {len(data['sizes'])} sizes: every part showed, "
          f"no two parts share a place that isn't accepted, and no part stands under {data['edge']['margin']} pixels "
          "of the screen from the window's edge that isn't accepted there.")


if __name__ == "__main__":
    main()
