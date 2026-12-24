#!/usr/bin/env python3
"""Compares the keys a game of the pack registers with the pack's key layout.

    tools/check-keys.py LOG [--defaults]

pack/keybinds.json is written by hand, and nothing else tells when a mod's new version adds a key, renames one or
drops one. The game knows: LOG is the log of a test game with the pack's mods that played the DevSteps step "keys"
(mods/README.md, "With the pack's mods"), or any file with its "DevSteps: key ..." lines. Such a game needs a
screen, so this check is run by hand when mods were added or changed, not by the checks of a push.

It stops with exit status 1 on:
- a key the game registers that the layout leaves out. Left out on purpose are the game's own keys (the layout lists
  only the ones it changes) and keys that only work in their own screens, which "not_clashes" in keybinds.json
  matches;
- two keys on the same key and modifier that can meet: both in the world, both in screens, or one of them
  everywhere. Shared on purpose are the keys in "shared_keys", and the screens' own keys again.

It also lists, without failing: layout keys this game lacks (an optional extra that was left out of the test game,
or a key its mod no longer has), and keys bound differently in the game than in the layout (a test game filled by
mods/scripts/fill-pack-client.py has none). With --defaults it prints every key whose own default the layout
changes, the mod's key beside the pack's.
"""
import collections, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# The game's own key bindings in Minecraft 1.21.1 (Options.java). The layout lists the two it unbinds.
VANILLA = {"key." + n for n in (
    "attack use forward left back right jump sneak sprint drop inventory chat playerlist pickItem command "
    "socialInteractions screenshot togglePerspective smoothCamera fullscreen spectatorOutlines swapOffhand "
    "saveToolbarActivator loadToolbarActivator advancements").split()} | {f"key.hotbar.{n}" for n in range(1, 10)}

LINE = re.compile(r"DevSteps: key (\S+) (\S+) (\S+) (.*?)(?: default (\S+) (\S+) category (.*))?$")
UNBOUND = "key.keyboard.unknown"


def read_log(text):
    """The game's keys, in its order: {name: {key, modifier, context, default_key, default_modifier, category}};
    the last three are None in a log from before the step wrote them. A game logs the step once; of a file with
    several games' lines the last one counts."""
    keys = {}
    for line in text.splitlines():
        m = LINE.search(line.rstrip())
        if m:
            name, key, modifier, context, default_key, default_modifier, category = m.groups()
            keys[name] = {"key": key, "modifier": "" if modifier == "NONE" else modifier, "context": context,
                          "default_key": default_key,
                          "default_modifier": None if default_modifier is None
                          else "" if default_modifier == "NONE" else default_modifier,
                          "category": category}
    return keys


def where(context):
    """Where a key works, from its conflict context: "world", "screens" or "everywhere". A context of a mod's own
    counts as everywhere, so that an unknown one is never taken as harmless."""
    if context.startswith("IN_GAME"):
        return "world"
    if context == "GUI" or context.startswith("JEI_GUI"):
        return "screens"
    return "everywhere"


def can_meet(a, b):
    return a == "everywhere" or b == "everywhere" or a == b


def shown(key, modifier):
    name = key.replace("key.keyboard.", "").replace("key.mouse.", "mouse ")
    return (modifier.capitalize() + "+" if modifier else "") + ("not bound" if key == UNBOUND else name)


def check(layout, game):
    """(problems, notes) for a layout (keybinds.json as read) and the game's keys (read_log)."""
    problems, notes = [], []
    listed = {k["name"]: k for k in layout["keys"]}
    own_screens = re.compile(layout["not_clashes"])
    shared = set(layout["shared_keys"])

    for name in game:
        if name not in listed and name not in VANILLA and not own_screens.search(name):
            g = game[name]
            problems.append(f"{name} ({shown(g['key'], g['modifier'])}"
                            + (f", {g['category']}" if g["category"] else "") + ") is not in pack/keybinds.json")

    on = collections.defaultdict(list)
    for name, g in game.items():
        if g["key"] != UNBOUND and not own_screens.search(name):
            on[(g["key"], g["modifier"])].append(name)
    for (key, modifier), names in sorted(on.items()):
        if key in shared:
            continue
        meeting = sorted({n for i, a in enumerate(names) for b in names[i + 1:]
                          if can_meet(where(game[a]["context"]), where(game[b]["context"])) for n in (a, b)})
        if meeting:
            problems.append(f"{shown(key, modifier)} is the key of {', '.join(meeting)}")

    missing = [name for name in listed if name not in game]
    if missing:
        notes.append("In the layout and not in this game (an optional extra left out of it, or a key its mod no "
                     "longer has): " + ", ".join(missing))
    for name, k in listed.items():
        g = game.get(name)
        if g and (g["key"], g["modifier"]) != (k["key"], k.get("modifier", "")):
            notes.append(f"{name} is {shown(g['key'], g['modifier'])} in this game and "
                         f"{shown(k['key'], k.get('modifier', ''))} in the layout")
    return problems, notes


def changed_defaults(layout, game):
    """Lines for the keys whose own default the layout changes, or None when the log has no defaults."""
    if not any(g["default_key"] for g in game.values()):
        return None
    lines = []
    for k in layout["keys"]:
        g = game.get(k["name"])
        if not g or g["default_key"] is None:
            continue
        own = (g["default_key"], g["default_modifier"] or "")
        pack = (k["key"], k.get("modifier", ""))
        if own != pack:
            lines.append(f"{k['label']}: {shown(*own)} -> {shown(*pack)}")
    return lines


def main():
    args = sys.argv[1:]
    defaults = "--defaults" in args
    args = [a for a in args if a != "--defaults"]
    if len(args) != 1:
        sys.exit(__doc__)
    with open(os.path.join(ROOT, "pack", "keybinds.json"), encoding="utf-8") as f:
        layout = json.load(f)
    with open(args[0], encoding="utf-8", errors="replace") as f:
        game = read_log(f.read())
    if not game:
        sys.exit(f"{args[0]} has no \"DevSteps: key\" lines: the test game didn't play the step \"keys\".")
    problems, notes = check(layout, game)
    for note in notes:
        print(note)
    if defaults:
        lines = changed_defaults(layout, game)
        if lines is None:
            print("The log has no defaults: it is from a game before the step wrote them.")
        else:
            print(f"The layout changes {len(lines)} keys from their own default:")
            for line in lines:
                print("  " + line)
    if problems:
        print(f"{len(problems)} problems:")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    print(f"{len(game)} keys in the game, {len(layout['keys'])} in the layout: every key has its place, and none clash.")


if __name__ == "__main__":
    main()
