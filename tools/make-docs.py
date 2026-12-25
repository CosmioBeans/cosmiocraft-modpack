#!/usr/bin/env python3
"""Writes the documents made from the pack's data, so they never drift from it.

    tools/make-docs.py           write docs/keys.md (from pack/keybinds.json) and docs/mods.md (from pack/mods.json)
    tools/make-docs.py --check   only report whether they are out of date (exit 1 if so; CI runs this)
"""
import json, os, re, sys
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

def keys_markdown(keybinds, pack_name):
    keys = keybinds["keys"]
    out = [GENERATED.format(source="pack/keybinds.json"), "", "# Keys", "",
           f"{pack_name} gives the mods' keys a layout where nothing clashes: the common actions get a key of their own,",
           "rarer ones are Alt + a key, and a few are left unbound on purpose (each with the reason). Everything not",
           "listed keeps its usual key (WASD, E, F, Q, T, Tab, F5 and so on).", "",
           "The CosmioCraft app sets these keys when it installs or updates the pack. A key a player changed in game",
           "is kept. **Reset all keys to the pack layout**, on the app's **Controls** page, puts the whole layout",
           "back. Alt+X means hold Alt and press X.", ""]
    for g in groups(keys):
        members = [k for k in keys if k["group"] == g]
        out += [f"## {g}", "", "| Key | Action | What It Does | Note |", "|---|---|---|---|"]
        for k in members:
            name = key_name(k["key"], k["modifier"])
            cells = [k["label"], k.get("about", ""), k["note"]]
            label, about, note = (c.replace("|", "\\|") for c in cells)
            out.append(f"| {name or '*not bound*'} | {label} | {about} | {note} |")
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

    def wiki(m):
        return f"[wiki]({m['wiki']})" if m.get("wiki") else "-"

    def license_name(m):
        text = m.get("license") or "?"
        if text.startswith("LicenseRef-"):
            text = text[len("LicenseRef-"):].replace("-", " ")
            text = text[:1].upper() + text[1:]
        return text

    def order(m):
        return re.sub(r"[^a-z0-9]", "", m["name"].lower())

    def table(rows, with_side=False, head="Mod", extras=False):
        cells = "| " + head + " | Version | " + ("Side | " if with_side else "") + ("With | " if extras else "")
        out = [cells + "Size | License | Wiki |",
               "|---|---|" + ("---|" if with_side else "") + ("---|" if extras else "") + "---:|---|---|"]
        for m in sorted(rows, key=order):
            side = {"both": "both", "client": "players", "server": "server"}[m["side"]]
            with_ = ", ".join(names.get(s, s) for s in comes_with(m))
            out.append(f"| {link(m)} | {m['version']} | " + (f"{side} | " if with_side else "") +
                       (f"{with_} | " if extras else "") + f"{size(m['size'])} | {license_name(m)} | {wiki(m)} |")
        return out

    def kind(m):
        return m.get("type", "mod")

    by_slug = {m["slug"]: m for m in mods}
    names = {m["slug"]: m["name"] for m in mods}

    def comes_with(m):
        """The optional extras an included entry requires: it is installed with them, and removed with them."""
        if m["status"] != "included":
            return []
        return [r for r in m.get("requires", []) if by_slug.get(r, {}).get("status") == "optional"]

    included = [m for m in mods if m["status"] == "included" and kind(m) == "mod" and not comes_with(m)]
    both = [m for m in included if m["side"] == "both"]
    client = [m for m in included if m["side"] == "client"]
    server = [m for m in included if m["side"] == "server"]
    optional = [m for m in mods if m["status"] == "optional"]
    with_extra = [m for m in mods if kind(m) == "mod" and comes_with(m)]
    shaderpacks = [m for m in mods if m["status"] == "included" and kind(m) == "shaderpack"]
    gunpacks = [m for m in mods if m["status"] == "included" and kind(m) == "gunpack"]
    rejected = [m for m in mods if m["status"] == "rejected"]
    proposed = [m for m in mods if m["status"] == "proposed"]
    shipped = [m for m in mods if m["status"] in ("included", "optional")]
    hosts = sorted({urlparse(m["url"]).hostname for m in shipped})
    player_bytes = sum(m["size"] for m in both + client + gunpacks)

    def count(n, one, many):
        return f"{n} {one if n == 1 else many}"

    packs = [text for text in (count(len(shaderpacks), "shader pack", "shader packs") if shaderpacks else "",
                               count(len(gunpacks), "gun pack", "gun packs") if gunpacks else "") if text]
    out = [GENERATED.format(source="pack/mods.json"), "", "# Mods", "",
           f"{name} is Minecraft **{manifest['minecraft']}** with **NeoForge {loader['version']}**: "
           f"{len(included)} mods ({len(both)} on both the server and players' games, {len(client)} for players only, "
           f"{len(server)} for the server only), and {len(optional)} optional extras for players"
           + (f", with {len(with_extra)} more {'mod that comes' if len(with_extra) == 1 else 'mods that come'} with "
              f"them" if with_extra else "")
           + (f". It also ships {' and '.join(packs)}" if packs else "") + ".", "",
           f"A player downloads {len(both) + len(client)} mods" +
           (f" and {count(len(gunpacks), 'gun pack', 'gun packs')}" if gunpacks else "") +
           f", about {player_bytes / 1_000_000:.0f} MB. Every file is "
           f"pinned by its exact version and SHA-512 in `pack/mods.json`, and is downloaded straight from where its "
           f"author publishes it ({', '.join(hosts)}); nothing is re-hosted.", ""]
    sections = [
        ("On the Server and in Every Player's Game", "Content mods and the libraries they need: the server refuses a player "
                                                     "whose game is missing one.", both, "Mod", False),
        ("In Players' Games Only", "Performance, looks, sound, maps and menus.", client, "Mod", False),
        ("On the Server Only", "World generation, server tools and libraries players don't need.", server, "Mod", False),
        ("Optional Extras", "Players choose these on the CosmioCraft app's **Extras & graphics** page. Iris adds shaders and "
                            "Distant Horizons adds far terrain; both need a capable graphics card.", optional, "Mod",
         False),
        ("With an Optional Extra", "Each comes with the optional extra it needs: the app installs it in a player's "
                                   "game when the player chooses that extra, and removes it with the extra.",
         with_extra, "Mod", True),
        ("Shader Packs", "They come with Iris: the app puts every one in the game's `shaderpacks` folder when a player "
                         "chooses Iris, and takes them out with it. Players pick one in Iris's shader pack menu in "
                         "the game.", shaderpacks, "Shader Pack", False),
        ("Gun Packs", "Guns for Timeless and Classics Zero (TaCZ), in the `tacz` folder of the server and of every "
                      "player's game: the server reads their data and sends it to players, whose games need the "
                      "same packs for the guns' models, textures and sounds.", gunpacks, "Gun Pack", False),
    ]
    for title, text, rows, head, extras in sections:
        if rows:
            out += [f"## {title} ({len(rows)})", "", text, ""] + table(rows, head=head, extras=extras) + [""]
    if proposed:
        out += [f"## Proposed ({len(proposed)})", "", "Suggested, not decided yet.", ""] + table(proposed, True) + [""]
    if rejected:
        out += [f"## Left Out ({len(rejected)})", "", "Tried or considered, and kept out of the pack:", ""]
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
