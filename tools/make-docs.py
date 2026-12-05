#!/usr/bin/env python3
"""Writes the documents made from the pack's data, so they never drift from it.

    tools/make-docs.py           write docs/keys.md (from pack/keybinds.json) and docs/mods.md (from pack/mods.json)
    tools/make-docs.py --check   only report whether they are out of date (exit 1 if so; CI runs this)

tools/build-release.py also uses keybinds_text() for the release's KEYBINDS.txt.
"""
import json, os, re, sys, textwrap
from urllib.parse import urlparse

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
GENERATED = "<!-- Made by tools/make-docs.py from {source}. Edit that file and run the tool, not this page. -->"

SPECIAL_KEYS = {
    "grave.accent": "` (left of 1)", "apostrophe": "' (apostrophe)", "equal": "= (equals)", "minus": "- (minus)",
    "comma": ", (comma)", "period": ". (period)", "slash": "/ (slash)", "semicolon": "; (semicolon)",
    "left.bracket": "[", "right.bracket": "]", "backslash": "\\ (backslash)", "keypad.add": "Keypad +",
    "space": "Space", "tab": "Tab", "caps.lock": "Caps Lock", "left.shift": "Left Shift", "right.shift": "Right Shift",
    "left.control": "Left Ctrl", "right.control": "Right Ctrl", "left.alt": "Left Alt", "right.alt": "Right Alt",
    "page.up": "Page Up", "page.down": "Page Down", "enter": "Enter", "backspace": "Backspace",
}
MOUSE = {"left": "Left click", "right": "Right click", "middle": "Middle click (wheel)", "4": "Mouse 4 (back)",
         "5": "Mouse 5 (forward)"}
MODIFIERS = {"ALT": "Alt+", "CONTROL": "Ctrl+", "SHIFT": "Shift+"}


def load(*parts):
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return json.load(f)


def key_name(key, modifier=""):
    """How a player reads a key: "Alt+P", "Middle click (wheel)". None for a key left unbound on purpose."""
    if key.startswith("key.keyboard.unknown"):
        return None
    if key.startswith("key.mouse."):
        k = key[len("key.mouse."):]
        name = MOUSE.get(k, "Mouse " + k)
    else:
        k = key[len("key.keyboard."):]
        name = SPECIAL_KEYS.get(k) or (k.upper() if len(k) == 1 else k.replace(".", " ").title())
    return MODIFIERS.get(modifier, "") + name


def groups(keys):
    order = []
    for k in keys:
        if k["group"] not in order:
            order.append(k["group"])
    return order


# ---------------------------------------------------------------- keys

def keybinds_text(keybinds, pack_name):
    """KEYBINDS.txt in the release: plain text for players."""
    keys = keybinds["keys"]
    title = f"{pack_name} keys"
    lines = [title, "=" * len(title),
             "The CosmioCraft menu sets these when it installs or updates the pack; its option 3, Reset keys, puts back",
             "any you changed.",
             "Alt+X means hold Alt and press X. Everything not listed keeps its usual key (WASD, E inventory,",
             "F swap hands, Q drop, T chat, Tab player list, F5 camera and so on). Change any key in game:",
             "Options > Controls > Key Binds.", ""]
    order = groups(keys)
    bound = [g for g in order if any(key_name(k["key"], k["modifier"]) for k in keys if k["group"] == g)]
    for g in bound + [g for g in order if g not in bound]:
        lines.append(g.upper())
        off = {}
        for k in (k for k in keys if k["group"] == g):
            name = key_name(k["key"], k["modifier"])
            if name:
                lines.append("  %-21s %s" % (name, k["label"] + (" - " + k["note"] if k["note"] else "")))
            else:
                off.setdefault(k["note"], []).append(k["label"])
        for note, labels in off.items():
            text = "Not bound%s: %s." % (" (" + note + ")" if note else "", "; ".join(labels))
            lines += textwrap.wrap(text, 108, initial_indent="  ", subsequent_indent="    ")
        lines.append("")
    return "\n".join(lines)


def keys_markdown(keybinds, pack_name):
    keys = keybinds["keys"]
    out = [GENERATED.format(source="pack/keybinds.json"), "", "# Keys", "",
           f"{pack_name} gives the mods' keys a layout where nothing clashes: the common actions get a key of their own,",
           "rarer ones are Alt + a key, and a few are left unbound on purpose (each with the reason). Everything not",
           "listed keeps its usual key (WASD, E, F, Q, T, Tab, F5 and so on).", "",
           "The CosmioCraft menu sets these keys when it installs or updates the pack. A key a player changed in game",
           "is kept; the menu's option 3, **Reset keys**, puts the whole layout back. The release's `KEYBINDS.txt` has",
           "the same list. Alt+X means hold Alt and press X.", ""]
    for g in groups(keys):
        members = [k for k in keys if k["group"] == g]
        out += [f"## {g}", "", "| Key | Action | Note |", "|---|---|---|"]
        for k in members:
            name = key_name(k["key"], k["modifier"])
            note = k["note"].replace("|", "\\|")
            out.append(f"| {name or '*not bound*'} | {k['label'].replace('|', chr(92) + '|')} | {note} |")
        out.append("")
    return "\n".join(out)


# ---------------------------------------------------------------- mods

def mods_markdown(manifest):
    mods = manifest["mods"]
    name = manifest["name"]
    loader = manifest["loader"]

    def size(n):
        return f"{n / 1_000_000:.1f} MB" if n >= 1_000_000 else f"{max(1, round(n / 1000))} KB"

    def link(m):
        text = m["name"].replace("[", r"\[").replace("]", r"\]")
        return f"[{text}]({m['page']})" if m.get("page") else text

    def license_name(m):
        text = m.get("license") or "?"
        if text.startswith("LicenseRef-"):
            text = text[len("LicenseRef-"):].replace("-", " ")
            text = text[:1].upper() + text[1:]
        return text

    def order(m):
        return re.sub(r"[^a-z0-9]", "", m["name"].lower())

    def table(rows, with_side=False):
        head = "| Mod | Version | " + ("Side | " if with_side else "") + "Size | License |"
        out = [head, "|---|---|" + ("---|" if with_side else "") + "---:|---|"]
        for m in sorted(rows, key=order):
            side = {"both": "both", "client": "players", "server": "server"}[m["side"]]
            out.append(f"| {link(m)} | {m['version']} | " + (f"{side} | " if with_side else "") +
                       f"{size(m['size'])} | {license_name(m)} |")
        return out

    included = [m for m in mods if m["status"] == "included"]
    both = [m for m in included if m["side"] == "both"]
    client = [m for m in included if m["side"] == "client"]
    server = [m for m in included if m["side"] == "server"]
    optional = [m for m in mods if m["status"] == "optional"]
    rejected = [m for m in mods if m["status"] == "rejected"]
    proposed = [m for m in mods if m["status"] == "proposed"]
    hosts = sorted({urlparse(m["url"]).hostname for m in included + optional})
    player_bytes = sum(m["size"] for m in both + client)

    out = [GENERATED.format(source="pack/mods.json"), "", "# Mods", "",
           f"{name} is Minecraft **{manifest['minecraft']}** with **NeoForge {loader['version']}**: "
           f"{len(included)} mods ({len(both)} on both the server and players' games, {len(client)} for players only, "
           f"{len(server)} for the server only), and {len(optional)} optional extras for players.", "",
           f"A player downloads {len(both) + len(client)} mods, about {player_bytes / 1_000_000:.0f} MB. Every file is "
           f"pinned by its exact version and SHA-512 in `pack/mods.json`, and is downloaded straight from where its "
           f"author publishes it ({', '.join(hosts)}); nothing is re-hosted.", ""]
    sections = [
        ("On the server and in every player's game", "Content mods and the libraries they need: the server refuses a player "
                                                     "whose game is missing one.", both),
        ("In players' games only", "Performance, looks, sound, maps and menus.", client),
        ("On the server only", "World generation, server tools and libraries players don't need.", server),
        ("Optional extras", "Players choose these in the CosmioCraft menu (option 2, Optional extras). Iris adds shaders "
                            "and Distant Horizons adds far terrain; both need a capable graphics card.", optional),
    ]
    for title, text, rows in sections:
        if rows:
            out += [f"## {title} ({len(rows)})", "", text, ""] + table(rows) + [""]
    if proposed:
        out += [f"## Proposed ({len(proposed)})", "", "Suggested, not decided yet.", ""] + table(proposed, True) + [""]
    if rejected:
        out += [f"## Left out ({len(rejected)})", "", "Tried or considered, and kept out of the pack:", ""]
        for m in sorted(rejected, key=order):
            out.append(f"- **{link(m)}**: {m.get('notes', '').strip()}")
        out.append("")
    return "\n".join(out)


def outputs():
    manifest = load("pack", "mods.json")
    keybinds = load("pack", "keybinds.json")
    return {
        os.path.join("docs", "keys.md"): keys_markdown(keybinds, manifest["name"]),
        os.path.join("docs", "mods.md"): mods_markdown(manifest),
    }


def main():
    args = sys.argv[1:]
    if args not in ([], ["--check"]):
        sys.exit("usage: tools/make-docs.py [--check]")
    stale = []
    for rel, text in outputs().items():
        path = os.path.join(ROOT, rel)
        text = text.rstrip("\n") + "\n"
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old == text:
            continue
        if args:
            stale.append(rel.replace(os.sep, "/"))
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
            print("wrote", rel.replace(os.sep, "/"))
    if stale:
        sys.exit(f"out of date: {', '.join(stale)}. Run tools/make-docs.py and commit the result.")
    if args:
        print("docs are up to date")


if __name__ == "__main__":
    main()
