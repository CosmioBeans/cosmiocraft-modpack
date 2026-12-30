#!/usr/bin/env python3
"""Builds a release of the pack: what players and server owners download.

    tools/build-release.py VERSION [--repository OWNER/NAME]

VERSION is the release's version without the "v" (1.2.0), or "dev" for a local test build. Every build checks
CHANGELOG.md: its newest dated section starts "## [x.y.z] - YYYY-MM-DD" and has its link reference at the end of the
file ("[x.y.z]: https://github.com/OWNER/NAME/releases/tag/vx.y.z"). For a real version, that section is the top one
and x.y.z is VERSION; a dev build skips an "## [Unreleased]" section above it. The repository (where the app and the
server updaters look for releases) comes from --repository, else $GITHUB_REPOSITORY (set in GitHub Actions), else the
git remote "origin".

It checks pack/ (mods.json, keybinds.json, settings.json, crash-rules.toml), builds the quest book, and writes to
dist/:

    <Name>-<VERSION>.zip       for Windows: the pack data the CosmioCraft app reads, and the Windows server installer
    <Name>-<VERSION>.tar.gz    the same files, for Linux and macOS servers (scripts keep their execute bit)
    SHA256SUMS                 checksums of both; the app and the updaters refuse a download that doesn't match
    release-notes.md           this version's section of CHANGELOG.md, for the GitHub release page

Both archives hold one folder, <Name>/:

    README.txt, LICENSE.txt
    server/     install.sh, update.sh, uninstall.sh, lib.sh (Linux and macOS), update.ps1, uninstall.ps1,
                Common.ps1 (Windows), and dashboard.jar, the server's web dashboard and its updater (built by
                tools/build-dashboard.py; a dev build without a JDK leaves it out, and can't update a server)
    pack/       mods.json, keybinds.json, settings.json, server.properties, and, made here:
                release.json / release.env   name, version, repository, Minecraft, NeoForge and Java versions
                crash-rules.json             pack/crash-rules.toml, for the app's Help page (checked by
                                             tools/check-crash-rules.py; older apps ignore the file)
                server-mods.tsv              the server's mods: file, SHA-512, size, URL, name
                server-packs.tsv             the server's other pinned files (gun packs): folder, file, SHA-512,
                                             size, URL, name (empty when there are none)
                server-settings.tsv          settings.json's "server" list, for the server's mod config files:
                                             file, section, key, value, why (empty when there are none)
                server-other-settings.tsv    settings.json's "server_other" list (JSON and plain files): format,
                                             file, path (a JSON list) or key, separator, value, why. Older
                                             updaters never read it
                server-mirror.txt            folders the pack owns on the server (replaced as a whole)
                server-files/                their contents (the built quest book)

Run tools/check-mods.py and tools/check-quests.py first (the release workflow does): they read the mod files
themselves, which this script does not.
"""
import datetime, gzip, hashlib, importlib.util, io, json, os, re, shutil, subprocess, sys, tarfile, time, tomllib
import zipfile
from urllib.parse import urlsplit

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
DIST = os.path.join(ROOT, "dist")
STATUSES = {"included", "optional", "proposed", "rejected"}
SIDES = {"client", "server", "both"}
MIRRORS = ["config/ftbquests/quests"]
CRLF = (".ps1", ".txt")
# release.json fields the CosmioCraft app reads. FORMAT goes up when release.json changes in a way older apps would
# misread; APP_MIN is the oldest app version that can install this pack version. A mods.json with shader packs or gun
# packs ("type"), or with an included entry that comes with an optional extra, is format 3: apps before 0.5.0 refuse
# any file name but *.jar and would install such an entry in every game, so they are told to update instead.
RELEASE_FORMAT = 2
APP_MIN = "0.1.0"
TYPES_FORMAT = 3
TYPES_APP_MIN = "0.5.0"
# Download sites apps before the given version refuse (ALLOWED_HOSTS in app/src/core/http.ts): those apps are told to
# update instead of failing in the middle of the downloads.
HOST_APP_MIN = {"maven.tamaized.com": "0.7.5"}
# What mods.json's other types must be. A shader pack comes with Iris (an optional extra), so it is a players' file
# that requires Iris; a gun pack is read by Timeless and Classics Zero on the server and in every player's game. Neither
# is an extra of its own.
TYPE_RULES = {
    "shaderpack": {"side": "client", "requires": "iris", "what": "a shader pack"},
    "gunpack": {"side": "both", "requires": "timeless-and-classics-zero", "what": "a gun pack"},
}
# settings.json: one key in one [section] of a TOML file ("" is the top of the file), and what each entry holds.
SETTING_FIELDS = ("file", "section", "key", "value", "why")
# settings.json's "client_other" and "server_other": settings in JSON files (one value, found by the member names
# leading to it) and in plain "key<separator>value" files, which the app and the server updaters edit the same way.
# "client_other" also sets one key in one [section] of an INI file ("ini") and one key in one "#section { }" block of
# a style-sheet file, as EMI's emi.css ("css"), neither of which the server updaters know, and turns built-in resource
# packs on or off in options.txt, one pack each ("resource_pack").
OTHER_FORMATS = ("json", "lines", "ini", "css", "resource_pack")
# The two formats for players' games only, and what each is called in a problem's line.
CLIENT_FORMATS = {"ini": "an ini", "css": "a css"}
# A resource pack's id as options.txt lists it, such as "mod/culturaldelights:resourcepacks/supplementaries". The
# player's own packs ("file/...") stay theirs.
RESOURCE_PACK_ID = re.compile(r'(?!file/)[^\s"\\]+')
LINES_FILE = re.compile(r".+\.(?:txt|properties|cfg|ini)", re.IGNORECASE)
LINES_KEY = re.compile(r"[^\s:=#!][^\s:=]*")
LINES_SEPARATOR = re.compile(r" *[:=] *")
INI_NAME = re.compile(r"[A-Za-z0-9_.-]+")
INI_VALUE = re.compile(r"[^\s#;](?:[^#;]*[^\s#;])?")
# A style-sheet file's block ("#ui {" is "ui") and a value in it: a text in its quotes, or bare without ; { } " and '.
CSS_BLOCK = re.compile(r"[A-Za-z0-9_]+")
CSS_VALUE = re.compile(r"\"[^\"]*\"|[^\s;{}\"'](?:[^;{}\"']*[^\s;{}\"'])?")
JSON_NAME = re.compile(r'[ !#-\[\]-~]+')   # printable ASCII but " and \, which the server updaters' readers rely on
# A section's or key's name, bare or quoted with spaces, as the mod writes it ("Portal Settings", "Enables random
# trivia"): the app and the server updater find a name exactly as written.
TOML_QUOTED = r"\"[A-Za-z0-9 _.,'()-]+\""
TOML_SECTION = re.compile(rf"(?:(?:[A-Za-z0-9_-]+|{TOML_QUOTED})(?:\.(?:[A-Za-z0-9_-]+|{TOML_QUOTED}))*)?")
TOML_KEY = re.compile(rf"[A-Za-z0-9_-]+|{TOML_QUOTED}")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def read_json(*parts):
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return json.load(f)


def repository(args):
    if "--repository" in args:
        return args[args.index("--repository") + 1]
    if os.environ.get("GITHUB_REPOSITORY"):
        return os.environ["GITHUB_REPOSITORY"]
    try:
        url = subprocess.run(["git", "-C", ROOT, "remote", "get-url", "origin"], capture_output=True, text=True,
                             check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        url = ""
    m = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?$", url)
    if not m:
        sys.exit("Can't tell the GitHub repository: pass --repository OWNER/NAME.")
    return m.group(1)


def changelog_top(dev=False):
    """The newest dated section of CHANGELOG.md: (its version, its text for the release page). Its heading must be
    "## [x.y.z] - YYYY-MM-DD", and the file must end with its link reference, as CONTRIBUTING.md describes. Only a dev
    build may have an "## [Unreleased]" section above it. The version must have its section in docs/changes.md."""
    with open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8") as f:
        text = f.read()
    heads = list(re.finditer(r"^## .*$", text, re.M))
    unreleased = bool(heads) and heads[0].group(0).rstrip() == "## [Unreleased]"
    if unreleased and not dev:
        sys.exit("CHANGELOG.md starts with '## [Unreleased]': rename it '## [x.y.z] - YYYY-MM-DD' for this release, and "
                 "add its link reference at the end.")
    if unreleased:
        heads = heads[1:]
    if not heads:
        sys.exit("CHANGELOG.md has no '## [x.y.z] - YYYY-MM-DD' sections.")
    m = re.fullmatch(r"## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})", heads[0].group(0).rstrip())
    try:
        if not m:
            raise ValueError
        datetime.date.fromisoformat(m.group(2))
    except ValueError:
        sys.exit(f"CHANGELOG.md's newest section starts {heads[0].group(0)!r}; it must look like "
                 f"'## [1.2.0] - 2026-12-31'.")
    version = m.group(1)
    link = re.search(rf"^\[{re.escape(version)}\]: (\S*)[ \t]*$", text, re.M)
    want = rf"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/releases/tag/v{re.escape(version)}"
    if not link or not re.fullmatch(want, link.group(1)):
        sys.exit(f"CHANGELOG.md needs the link reference '[{version}]: https://github.com/OWNER/NAME/releases/tag/"
                 f"v{version}' at the end, next to the others.")
    short = load_module("changes", "changes.py")
    with open(os.path.join(ROOT, *short.FILE.split("/")), encoding="utf-8") as f:
        if not short.has_section(f.read(), "pack", version, m.group(2)):
            sys.exit(f"{short.FILE} needs the section '{short.heading('pack', version, m.group(2))}', with one line "
                     f"for each change of this release (tools/changes.py has the form).")
    end = heads[1].start() if len(heads) > 1 else len(text)
    body = text[heads[0].end():end].strip()
    return version, re.sub(r"(\n\[[^\]]+\]: \S+[ \t]*)+$", "", body).strip() + "\n"


# ---------------------------------------------------------------- checks

def wiki_problems(m):
    """
    What is wrong with an entry's 'wiki', the address of the mod's own wiki or documentation. The app's Pack Guide
    and docs/mods.md link it beside the mod's page, and the app opens it in the player's browser, on any site: so it
    is a plain https address, without a name, password or port, and not the mod's page again.
    """
    wiki = m.get("wiki")
    if not isinstance(wiki, str) or not wiki.startswith("https://") or any(c.isspace() for c in wiki):
        return ["'wiki' isn't an https address"]
    try:
        parts = urlsplit(wiki)
        plain = "." in (parts.hostname or "") and not (parts.username or parts.password or parts.port)
    except ValueError:
        plain = False
    if not plain:
        return ["'wiki' isn't a plain https address (a site's name, and no user name, password or port)"]
    if wiki.rstrip("/") == str(m.get("page", "")).rstrip("/"):
        return ["'wiki' is the mod's page again; leave it out when the mod has no wiki"]
    return []


def check_pack(manifest, keybinds, settings):
    check_mods = load_module("check_mods", "check-mods.py")   # its rules for urls, file names and the loader
    problems = []
    mods = manifest["mods"]
    for field in ("name", "minecraft"):
        if field not in manifest:
            problems.append(f"mods.json has no '{field}'")
    problems += [f"mods.json: {p}" for p in check_mods.loader_problems(manifest)]
    slugs, projects = {}, {}
    for m in mods:
        where = f"mods.json: {m.get('slug', '?')}"
        for field in ("name", "slug", "filename", "url", "sha512", "size", "side", "status"):
            if field not in m:
                problems.append(f"{where}: no '{field}'")
        if m.get("slug") in slugs:
            problems.append(f"{where}: slug used twice")
        slugs[m.get("slug")] = m
        if m.get("status") not in STATUSES:
            problems.append(f"{where}: status '{m.get('status')}' isn't one of {', '.join(sorted(STATUSES))}")
        if m.get("side") not in SIDES:
            problems.append(f"{where}: side '{m.get('side')}' isn't one of {', '.join(sorted(SIDES))}")
        if not re.fullmatch(r"[0-9a-f]{128}", str(m.get("sha512", ""))):
            problems.append(f"{where}: sha512 isn't 128 lowercase hex digits")
        if not isinstance(m.get("size"), int) or m["size"] <= 0:
            problems.append(f"{where}: size isn't a positive whole number")
        if any(c in str(m.get(f, "")) for f in ("name", "filename", "url") for c in "\t\r\n"):
            problems.append(f"{where}: a tab or line break in name, filename or url")
        if "wiki" in m:
            problems += [f"{where}: {p}" for p in wiki_problems(m)]
        kind = check_mods.file_type(m)
        rule = TYPE_RULES.get(kind)
        if kind not in check_mods.TYPES and m.get("status") not in ("included", "optional"):
            # (source_problems says so for the entries the pack ships)
            problems.append(f"{where}: type '{kind}' isn't one of {', '.join(check_mods.TYPES)}")
        elif rule and m.get("status") in ("included", "optional"):
            if m.get("side") != rule["side"]:
                problems.append(f"{where}: {rule['what']} must be side {rule['side']}, not {m.get('side')}")
            if m.get("status") == "optional":
                problems.append(f"{where}: {rule['what']} can't be an optional extra of its own; make it included")
            if rule["requires"] not in m.get("requires", []):
                problems.append(f"{where}: {rule['what']} must list {rule['requires']} in 'requires'")
            if m.get("library") is True:
                problems.append(f"{where}: {rule['what']} can't be a library")
        if m.get("status") in ("included", "optional"):
            # What the app, the server updaters and check-mods.py accept: https on an allowed site, *.jar for a mod
            # and *.zip for a shader pack or gun pack
            problems += [f"{where}: {p}" for p in check_mods.source_problems(m)]
            if m.get("project_id") in projects:
                problems.append(f"{where}: the same project ({m['project_id']}) as {projects[m['project_id']]}")
            elif m.get("project_id"):
                projects[m["project_id"]] = m.get("slug")
            # The app's Pack Guide shows each mod players get with a line on what it adds, or marks it a library
            if "library" in m and not isinstance(m["library"], bool):
                problems.append(f"{where}: 'library' isn't true or false")
            if m.get("side") in ("client", "both") and m.get("library") is not True:
                for field in ("about", "about_es"):
                    text = m.get(field)
                    if not isinstance(text, str) or not text.strip():
                        problems.append(f"{where}: no '{field}' (a line on what it adds) and not a library")
                    elif any(c in text for c in "\t\r\n"):
                        problems.append(f"{where}: a tab or line break in '{field}'")
        elif m.get("filename") and os.path.basename(m["filename"]) != m["filename"]:
            problems.append(f"{where}: filename must be a plain file name")
    for m in mods:
        if m.get("status") not in ("included", "optional"):
            continue
        players = m.get("side") in ("client", "both")
        extras = set(check_mods.comes_with(m, slugs))
        if extras and m.get("side") != "client":
            # The server has no extras: an entry that comes with one is in players' games only.
            problems.append(f"mods.json: {m['slug']} ({m['status']}, {m.get('side')}) requires the optional extra "
                            f"{', '.join(sorted(extras))}, so it comes with it in players' games; make it side client")
        for dep in m.get("requires", []):
            d = slugs.get(dep)
            if not d:
                problems.append(f"mods.json: {m['slug']} requires {dep}, which has no entry")
            elif dep in extras:
                # Comes with that extra (Iris's shader packs and Colorwheel come with Iris): the app installs it
                # exactly when the player chooses the extra, and removes it with the extra.
                if d.get("side") not in ("client", "both"):
                    problems.append(f"mods.json: {m['slug']} requires {dep}, which is optional and {d.get('side')}: "
                                    f"players' games only get client and both extras")
            elif m["status"] == "optional" or players:
                # Players' games get the included client and both mods, and the extras they pick with whatever
                # comes with them, so whatever those need has to be among them.
                if d.get("status") != "included" or d.get("side") not in ("client", "both"):
                    problems.append(f"mods.json: {m['slug']} ({m['status']}, {m.get('side')}) requires {dep}, which "
                                    f"is {d.get('status')} and {d.get('side')}: players' games only get included "
                                    f"client and both mods with it")
                elif not set(check_mods.comes_with(d, slugs)) <= extras:
                    need = sorted(set(check_mods.comes_with(d, slugs)) - extras)
                    problems.append(f"mods.json: {m['slug']} requires {dep}, which comes with {', '.join(need)}: "
                                    f"{m['slug']} must require {', '.join(need)} too, so it comes with it as well")
            elif d.get("status") != "included":
                problems.append(f"mods.json: {m['slug']} ({m['status']}) requires {dep}, which is {d.get('status')}")
    for side in ("client", "server"):
        # One folder can't hold two files of one name; mods, shader packs and gun packs each have their own folder.
        files = [(check_mods.TYPES.get(check_mods.file_type(m), ("?",))[0], m["filename"]) for m in mods
                 if m.get("status") in ("included", "optional") and m.get("side") in (side, "both")]
        dupes = {f"{folder}/{name}" for folder, name in files if files.count((folder, name)) > 1}
        if dupes:
            problems.append(f"mods.json: the same filename twice for the {side}: {', '.join(sorted(dupes))}")
    names = [k.get("name") for k in keybinds.get("keys", [])]
    if len(names) != len(set(names)):
        problems.append("keybinds.json: a key name is listed twice")
    if not isinstance(keybinds.get("options_version"), int):
        problems.append("keybinds.json: options_version must be a number")
    # The app's Controls page shows each group, key name and note in Spanish when the app is in Spanish: groups_es
    # names each group (by its English name, its id) in Spanish, and each key has label_es, and note_es for a note.
    groups_es = keybinds.get("groups_es")
    if not isinstance(groups_es, dict):
        problems.append("keybinds.json: no 'groups_es' (each group's name in Spanish)")
    for k in keybinds.get("keys", []):
        if not str(k.get("key", "")).startswith(("key.keyboard.", "key.mouse.")):
            problems.append(f"keybinds.json: {k.get('name')}: key must start with key.keyboard. or key.mouse.")
        if k.get("modifier") not in ("", "ALT", "CONTROL", "SHIFT"):
            problems.append(f"keybinds.json: {k.get('name')}: modifier must be '', ALT, CONTROL or SHIFT")
        for field in ("group", "label", "note"):
            if field not in k:
                problems.append(f"keybinds.json: {k.get('name')}: no '{field}'")
        if not str(k.get("label_es", "")).strip():
            problems.append(f"keybinds.json: {k.get('name')}: no 'label_es' (its label in Spanish)")
        if str(k.get("note", "")).strip() and not str(k.get("note_es", "")).strip():
            problems.append(f"keybinds.json: {k.get('name')}: no 'note_es' (its note in Spanish)")
        # What the key does, for the app's Controls page: one plain sentence in English and in Spanish.
        for field in ("about", "about_es"):
            if not str(k.get(field, "")).strip():
                problems.append(f"keybinds.json: {k.get('name')}: no '{field}' (what the key does)")
        if str(k.get("key", "")).startswith("key.keyboard.unknown") and not str(k.get("note", "")).strip():
            problems.append(f"keybinds.json: {k.get('name')}: left unbound, so its note must say why")
    if isinstance(groups_es, dict):
        for group in sorted({str(k["group"]) for k in keybinds.get("keys", []) if "group" in k}):
            name = groups_es.get(group)
            if not isinstance(name, str) or not name.strip():
                problems.append(f"keybinds.json: group '{group}' has no Spanish name in 'groups_es'")
    problems += key_languages(keybinds)
    problems += key_clashes(keybinds)
    problems += settings_problems(settings)
    return problems


def key_languages(keybinds):
    """The other languages' texts (label_de, about_pt-BR, note_ja, groups_fr...), which the app reads by its own
    language codes and shows in place of the English: a code it doesn't know would never show, so it is a problem, as
    is a text that isn't plain (the crash rules' rule: no exclamation marks, dashes, ellipses or line breaks)."""
    crash = load_module("check_crash_rules", "check-crash-rules.py")
    known = set(crash.languages()) - {"en"}
    problems = []

    def check(where, field, value):
        code = field.split("_", 1)[1]
        if code not in known:
            problems.append(f"keybinds.json: {where}: '{field}' isn't one of the app's languages")
        elif not isinstance(value, str):
            problems.append(f"keybinds.json: {where}: '{field}' must be text")
        elif crash.BAD_TEXT.search(value):
            problems.append(f"keybinds.json: {where}: '{field}' has an exclamation mark, a dash, an ellipsis or a line break")

    for k in keybinds.get("keys", []):
        for field, value in k.items():
            if re.fullmatch(r"(label|about|note)_.+", field):
                check(k.get("name"), field, value)
    for field, value in keybinds.items():
        if re.fullmatch(r"groups_.+", field):
            code = field.split("_", 1)[1]
            if code not in known:
                problems.append(f"keybinds.json: '{field}' isn't one of the app's languages")
            elif not isinstance(value, dict):
                problems.append(f"keybinds.json: '{field}' must name each group, by its English name")
            else:
                for group, name in value.items():
                    check(f"group '{group}'", field, name)
    return problems


def key_clashes(keybinds):
    """Two in-game actions on the same key (and modifier), with keybinds.json's exemptions, which the app also uses
    when it lists clashes in a player's own keys: "not_clashes" (a pattern for keys that only work in their own
    screens) and "shared_keys" (keys shared on purpose)."""
    pattern, shared = keybinds.get("not_clashes"), keybinds.get("shared_keys")
    if not isinstance(pattern, str) or not isinstance(shared, list) or not all(isinstance(s, str) for s in shared):
        return ["keybinds.json: \"not_clashes\" must be a pattern (text) and \"shared_keys\" a list of keys"]
    try:
        not_clashes = re.compile(pattern, re.IGNORECASE)
    except re.error as e:
        return [f"keybinds.json: \"not_clashes\" isn't a valid pattern ({e})"]
    shared = {s.lower() for s in shared}
    by_key = {}
    for k in keybinds.get("keys", []):
        name, key = str(k.get("name", "")), str(k.get("key", ""))
        if not_clashes.search(name) or key.startswith("key.keyboard.unknown"):
            continue
        value = key + (":" + str(k["modifier"]) if k.get("modifier") else "")
        by_key.setdefault(value.lower(), (value, []))[1].append(name)
    return [f"keybinds.json: {', '.join(names)} are all on {value}; give each its own key (or, if sharing it is "
            f"meant, add the key to \"shared_keys\")"
            for lower, (value, names) in sorted(by_key.items()) if len(names) > 1 and lower not in shared]


def inside_folder(path):
    """A relative path with / between its parts that can't leave the folder it is read from."""
    return bool(path) and not any(c in path for c in "\\:") and \
        all(part not in ("", ".", "..") for part in path.split("/"))


def settings_problems(settings):
    """settings.json: "client" (players' games) and "server" (the server folder), each a list of settings, each one
    key in one [section] of a TOML file, written there as `key = value`."""
    problems = []
    for side in ("client", "server"):
        entries = settings.get(side, [])
        if not isinstance(entries, list):
            problems.append(f"settings.json: \"{side}\" must be a list")
            continue
        seen = set()
        for s in entries:
            if not isinstance(s, dict):
                problems.append(f"settings.json: {side}: every entry must be an object")
                continue
            where = f"settings.json: {side}: {s.get('file')} [{s.get('section')}] {s.get('key')}"
            bad = [f for f in SETTING_FIELDS if not isinstance(s.get(f), str)]
            if bad:
                problems.append(f"{where}: {', '.join(bad)} must be text (a JSON string)")
                continue
            if any(c in s[f] for f in SETTING_FIELDS for c in "\t\r\n"):
                problems.append(f"{where}: a tab or line break in {', '.join(SETTING_FIELDS)}")
            if not inside_folder(s["file"]):
                problems.append(f"{where}: file must be a path inside the {'game' if side == 'client' else 'server'} "
                                f"folder, like config/mod.toml")
            if not TOML_SECTION.fullmatch(s["section"]):
                problems.append(f"{where}: section must be names joined by dots, like client.visual_options, or \"\"; "
                                f"a name with spaces in its own double quotes")
            if not TOML_KEY.fullmatch(s["key"]):
                problems.append(f"{where}: key must be letters, digits, _ and -, or in double quotes with spaces and "
                                f". , ' ( ) as well")
            try:
                tomllib.loads(f"k = {s['value']}\n")
            except tomllib.TOMLDecodeError:
                problems.append(f"{where}: value {s['value']!r} isn't a TOML value (text needs its own quotes: "
                                f"\"\\\"fancy\\\"\")")
            if not s["why"].strip():
                problems.append(f"{where}: why must say why")
            if (s["file"], s["section"], s["key"]) in seen:
                problems.append(f"{where}: listed twice")
            seen.add((s["file"], s["section"], s["key"]))
    for side in ("client_other", "server_other"):
        problems += other_settings_problems(side, settings.get(side, []))
    if "client_low" in settings:
        problems += low_settings_problems(settings)
    return problems


def low_settings_problems(settings):
    """settings.json's "client_low": settings of the Low graphics level, TOML ones as in "client" and the others as in
    "client_other", each with "normal", the value at the other levels. None may be in those two lists as well."""
    entries = settings["client_low"]
    if not isinstance(entries, list) or not all(isinstance(s, dict) for s in entries):
        return ['settings.json: "client_low" must be a list of objects']
    problems = []
    toml, other = [s for s in entries if "format" not in s], [s for s in entries if "format" in s]
    problems += [f"settings.json: client_low: {s.get('pack')}: resource packs don't change with the graphics level"
                 for s in other if s.get("format") == "resource_pack"]
    # The normal value is written the same way, so it goes through the same checks.
    for values in (entries, [dict(s, value=s.get("normal")) for s in entries]):
        problems += settings_problems({"client": settings.get("client", []) + [s for s in values if "format" not in s],
                                       "client_other": settings.get("client_other", [])
                                       + [s for s in values if "format" in s]})
    problems += [f"settings.json: client_low: {s.get('file')} {s.get('key') or s.get('path')}: value and normal are "
                 f"the same" for s in toml + other if s.get("value") == s.get("normal")]
    return list(dict.fromkeys(problems))


def other_settings_problems(side, entries):
    """settings.json's "client_other" or "server_other": each entry a JSON setting (format json: file, path, value,
    why), a plain-file one (format lines: file, key, separator, value, why) or, in "client_other", one key in one
    section of an INI file or of a style-sheet file (format ini or css: file, section, key, value, why) or a built-in
    resource pack turned on or off (format resource_pack: file options.txt, pack, value on or off, why)."""
    if not isinstance(entries, list):
        return [f"settings.json: \"{side}\" must be a list"]
    problems, seen = [], set()
    folder = "game" if side == "client_other" else "server"
    for s in entries:
        if not isinstance(s, dict):
            problems.append(f"settings.json: {side}: every entry must be an object")
            continue
        kind = s.get("format")
        target = s.get("path") if kind == "json" else s.get("pack") if kind == "resource_pack" else s.get("key")
        where = f"settings.json: {side}: {s.get('file')} {target}"
        if kind not in OTHER_FORMATS:
            problems.append(f"{where}: format must be one of {', '.join(OTHER_FORMATS)}")
            continue
        if kind == "resource_pack" and side != "client_other":
            problems.append(f"{where}: resource packs are turned on or off in players' games only (client_other)")
            continue
        if kind in CLIENT_FORMATS and side != "client_other":
            problems.append(f"{where}: {CLIENT_FORMATS[kind]} setting is for players' games only (client_other): the "
                            f"server updaters don't know the format")
            continue
        fields = ("file", "value", "why") + (("key", "separator") if kind == "lines" else
                                             ("section", "key") if kind in CLIENT_FORMATS else
                                             ("pack",) if kind == "resource_pack" else ())
        bad = [f for f in fields if not isinstance(s.get(f), str)]
        if bad:
            problems.append(f"{where}: {', '.join(bad)} must be text (a JSON string)")
            continue
        if any(c in s[f] for f in fields for c in "\t\r\n"):
            problems.append(f"{where}: a tab or line break in {', '.join(fields)}")
            continue
        if not inside_folder(s["file"]):
            problems.append(f"{where}: file must be a path inside the {folder} folder")
        elif side == "server_other" and s["file"] == "server.properties":
            problems.append(f"{where}: the pack's server.properties values go in pack/server.properties")
        if kind == "json":
            path = s.get("path")
            if not isinstance(path, list) or not path or \
                    not all(isinstance(n, str) and JSON_NAME.fullmatch(n) for n in path):
                problems.append(f"{where}: path must be a list of member names in plain ASCII without \" or \\, like "
                                f"[\"client\", \"allow\"]")
                continue
            if not s["file"].lower().endswith(".json"):
                problems.append(f"{where}: a json setting's file ends in .json (JSON5 files with comments can't be read)")
            try:
                json.loads(s["value"])
            except ValueError:
                problems.append(f"{where}: value {s['value']!r} isn't JSON (text needs its own quotes: \"\\\"on\\\"\")")
            key = (s["file"], tuple(path))
        elif kind == "resource_pack":
            if s["file"] != "options.txt":
                problems.append(f"{where}: a resource_pack setting's file is options.txt")
            if not RESOURCE_PACK_ID.fullmatch(s["pack"]):
                problems.append(f"{where}: pack must be a built-in pack's id as options.txt lists it, without spaces, "
                                f"\" or \\, and not one of the player's own (file/...)")
            if s["value"] not in ("on", "off"):
                problems.append(f"{where}: value must be on or off")
            key = (s["file"], "resourcePacks", s["pack"])
        elif kind == "ini":
            if not s["file"].lower().endswith(".ini"):
                problems.append(f"{where}: an ini setting's file ends in .ini")
            if not INI_NAME.fullmatch(s["section"]) or not INI_NAME.fullmatch(s["key"]):
                problems.append(f"{where}: section and key must be letters, digits, _ . and -")
            if not INI_VALUE.fullmatch(s["value"]):
                problems.append(f"{where}: value must be one line without # or ;, with no spaces around it")
            key = (s["file"], s["section"], s["key"])
        elif kind == "css":
            if not s["file"].lower().endswith(".css"):
                problems.append(f"{where}: a css setting's file ends in .css")
            if not CSS_BLOCK.fullmatch(s["section"]) or not INI_NAME.fullmatch(s["key"]):
                problems.append(f"{where}: section must be letters, digits and _ (the block's name without its #), "
                                f"and key letters, digits, _ . and -")
            if not CSS_VALUE.fullmatch(s["value"]) or "/*" in s["value"]:
                problems.append(f"{where}: value must be one line without ; {{ }} or a comment, with no spaces "
                                f"around it; a text keeps its double quotes")
            key = (s["file"], s["section"], s["key"])
        else:
            if not LINES_FILE.fullmatch(s["file"]):
                problems.append(f"{where}: a lines setting's file ends in .txt, .properties, .cfg or .ini")
            if not LINES_KEY.fullmatch(s["key"]):
                problems.append(f"{where}: key must have no spaces, \":\" or \"=\", and not start with # or !")
            if not LINES_SEPARATOR.fullmatch(s["separator"]):
                problems.append(f"{where}: separator must be \"=\" or \":\" with any spaces around it, like \": \"")
            if s["value"] != s["value"].strip():
                problems.append(f"{where}: value can't start or end with spaces")
            key = (s["file"], s["key"])
        if not s["why"].strip():
            problems.append(f"{where}: why must say why")
        if key in seen:
            problems.append(f"{where}: listed twice")
        seen.add(key)
    return problems


def other_settings_tsv(entries):
    """server-other-settings.tsv: format, file, path (JSON list) or key, separator, value, why, one line each.
    other_settings_problems refused tabs and line breaks."""
    rows = []
    for s in entries:
        target = json.dumps(s["path"], ensure_ascii=True) if s["format"] == "json" else s["key"]
        rows.append("\t".join((s["format"], s["file"], target, s.get("separator", ""), s["value"], s["why"])) + "\n")
    return "".join(rows)


# ---------------------------------------------------------------- the release folder

def crlf(data):
    return data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")


def build_folder(version, repo, manifest, keybinds, settings, stage):
    quests = load_module("build_quests", "build-quests.py")
    dashboard = load_module("build_dashboard", "build-dashboard.py")
    name = manifest["name"]
    files = {}   # path inside the release folder -> bytes

    def add_file(rel, src):
        with open(os.path.join(ROOT, src), "rb") as f:
            files[rel] = f.read()

    add_file("LICENSE.txt", "LICENSE")
    for f in sorted(os.listdir(os.path.join(ROOT, "server"))):
        if f.endswith((".ps1", ".sh")):
            add_file(f"server/{f}", os.path.join("server", f))
    for f in ("mods.json", "keybinds.json", "settings.json", "server.properties"):
        add_file(f"pack/{f}", os.path.join("pack", f))
    jar = dashboard.build(required=version != "dev")
    if jar:
        files["server/dashboard.jar"] = jar

    made, release, server_mods = made_files(version, repo, manifest, settings)
    files.update(made)
    files["README.txt"] = readme_text(release, repo).encode("ascii")

    book, problems = quests.load_book(os.path.join(ROOT, "pack", "quests"))
    if problems:
        sys.exit("pack/quests/ has problems (run tools/build-quests.py --check):\n  " + "\n  ".join(problems))
    keys = quests.book_keys(book)
    released, removed = quests.read_released()
    lost = quests.lost_keys(keys, released, removed)
    if lost:
        sys.exit("pack/quests/ has lost keys that a release had:\n  " + "\n  ".join(lost))
    unkept = quests.unkept_keys(keys, released)
    if version != "dev" and unkept:
        sys.exit(f"pack/quests/released-keys.toml lacks {len(unkept)} of the book's keys, such as {unkept[0]}. Run "
                 f"tools/build-quests.py --keep-keys and commit the file first.")
    qdir = os.path.join(stage, "quests")
    quests.write_book(book, qdir)
    for dirpath, _, names in os.walk(qdir):
        for n in names:
            p = os.path.join(dirpath, n)
            rel = os.path.relpath(p, qdir).replace(os.sep, "/")
            with open(p, "rb") as f:
                files[f"pack/server-files/{MIRRORS[0]}/{rel}"] = f.read()
    shutil.rmtree(qdir)

    for rel, data in files.items():
        if rel.endswith(CRLF) or rel == "LICENSE.txt":
            data = crlf(data)
        elif rel.endswith(".sh"):
            data = data.replace(b"\r\n", b"\n")
        if rel.endswith((".ps1", ".txt", ".sh")):
            try:
                data.decode("ascii")
            except UnicodeDecodeError:
                sys.exit(f"{rel} isn't plain ASCII (Windows PowerShell 5.1 misreads anything else)")
        files[rel] = data
    return name, files, server_mods


def made_files(version, repo, manifest, settings):
    """The files of a release's pack/ folder that are made from mods.json and settings.json: release.json, which the
    app and the server updater read, and release.env and the server's lists for the server scripts and the updater.
    Returns them by their path in the release, release.json's content, and the number of the server's mods.
    tools/release-samples/ holds what this makes of a small made-up pack, for every reader's tests."""
    name, loader, files = manifest["name"], manifest["loader"], {}
    release_format, app_min = format_for(manifest)
    release = {
        "name": name, "version": version, "repository": repo, "minecraft": manifest["minecraft"],
        "neoforge": {"version": loader["version"], "installer_url": loader["installer_url"],
                     "installer_sha256": loader["installer_sha256"]},
        "client_java": manifest["java"]["client"], "server_java": manifest["java"]["server"],
        "format": release_format, "app_min": app_min,
    }
    files["pack/release.json"] = (json.dumps(release, indent=2) + "\n").encode()
    env = {"NAME": name, "VERSION": version, "REPOSITORY": repo, "MINECRAFT": manifest["minecraft"],
           "NEOFORGE_VERSION": loader["version"], "NEOFORGE_INSTALLER_URL": loader["installer_url"],
           "NEOFORGE_INSTALLER_SHA256": loader["installer_sha256"], "SERVER_JAVA": manifest["java"]["server"]}
    files["pack/release.env"] = "".join(f"{k}={v}\n" for k, v in env.items()).encode()
    server, mods_tsv, packs_tsv = server_lists(manifest)
    files["pack/server-mods.tsv"] = mods_tsv.encode()
    files["pack/server-packs.tsv"] = packs_tsv.encode()
    # For the server updater, like server-mods.tsv: check_pack refused tabs and line breaks, and paths out of the folder.
    files["pack/server-settings.tsv"] = "".join(
        "\t".join(s[f] for f in SETTING_FIELDS) + "\n" for s in settings.get("server", [])).encode()
    files["pack/server-other-settings.tsv"] = other_settings_tsv(settings.get("server_other", [])).encode()
    files["pack/server-mirror.txt"] = "".join(p + "\n" for p in MIRRORS).encode()
    return files, release, len(server)


def format_for(manifest):
    """release.json's "format" and "app_min" for this mods.json. Apps before format 3 read every entry as a mod jar,
    and would put what comes with an extra in every game."""
    check_mods = load_module("check_mods", "check-mods.py")
    by_slug = {m["slug"]: m for m in manifest["mods"]}
    release_format, needs = RELEASE_FORMAT, [APP_MIN]
    if any(check_mods.file_type(m) != "mod" or check_mods.comes_with(m, by_slug) for m in manifest["mods"]):
        release_format = TYPES_FORMAT
        needs.append(TYPES_APP_MIN)
    for m in manifest["mods"]:
        if m["status"] in ("included", "optional") and m["side"] != "server":
            host = re.match(r"https://([^/]+)/", m["url"])
            if host and host[1] in HOST_APP_MIN:
                needs.append(HOST_APP_MIN[host[1]])
    return release_format, max(needs, key=lambda v: tuple(int(n) for n in v.split(".")))


def server_lists(manifest):
    """The server's mods, and the text of server-mods.tsv (file, SHA-512, size, URL, name) and of server-packs.tsv
    (the server's other files, gun packs in tacz: folder, file, SHA-512, size, URL, name). check_pack refused tabs
    and line breaks, and file names that aren't plain *.jar or *.zip names."""
    check_mods = load_module("check_mods", "check-mods.py")
    on_server = sorted((m for m in manifest["mods"] if m["status"] == "included" and m["side"] in ("server", "both")),
                       key=lambda m: m["filename"].lower())
    server = [m for m in on_server if check_mods.file_type(m) == "mod"]
    mods_tsv = "".join(f"{m['filename']}\t{m['sha512']}\t{m['size']}\t{m['url']}\t{m['name']}\n" for m in server)
    packs_tsv = "".join(f"{check_mods.TYPES[check_mods.file_type(m)][0]}\t{m['filename']}\t{m['sha512']}\t{m['size']}\t"
                        f"{m['url']}\t{m['name']}\n" for m in on_server if check_mods.file_type(m) != "mod")
    return server, mods_tsv, packs_tsv


def readme_text(release, repo):
    name, v = release["name"], release["version"]
    return f"""{name} {v}: Minecraft {release['minecraft']} with NeoForge {release['neoforge']['version']}
https://github.com/{repo}

PLAYERS
  Players don't need this archive. The CosmioCraft app installs and updates the pack: download it
  (CosmioCraft-Setup.exe for Windows, a .dmg for a Mac, the AppImage for Linux) from the newest
  "CosmioCraft app" release on
  https://github.com/{repo}/releases

SERVERS (Java {release['server_java']} or newer)
  Linux and macOS: bash server/install.sh
  Windows:         powershell -ExecutionPolicy Bypass -File server\\update.ps1 -Install
  Then keep it up to date with update.sh (update.bat on Windows) in the server folder or, if the
  installer set up a system service, with <service>-update as root. To remove it, run
  cosmiocraft/release/server/uninstall.sh (uninstall.ps1 on Windows) from the server folder or,
  with a system service, <service>-uninstall as root. As root, the installer runs only from a
  folder of root's: unzip this archive as root.

Players' guide: https://github.com/{repo}/blob/main/docs/players.md
Server guide:   https://github.com/{repo}/blob/main/docs/server.md
""".replace("\r\n", "\n")


# ---------------------------------------------------------------- archives

def write_archives(name, version, files, mtime):
    base = f"{name}-{version}"
    paths = sorted(files)
    zpath = os.path.join(DIST, base + ".zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        stamp = time.gmtime(mtime)[:6]
        for rel in paths:
            info = zipfile.ZipInfo(f"{name}/{rel}", date_time=stamp)
            info.compress_type = zipfile.ZIP_DEFLATED
            # Made on Unix wherever it is built, so unzip keeps the modes and the bytes don't depend on the OS
            info.create_system = 3
            info.external_attr = (0o755 if rel.endswith(".sh") else 0o644) << 16
            z.writestr(info, files[rel], compresslevel=9)   # a ZipInfo doesn't take the ZipFile's level
    tpath = os.path.join(DIST, base + ".tar.gz")
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.PAX_FORMAT) as t:
        dirs = sorted({f"{name}/" + "/".join(rel.split("/")[:i]) for rel in paths for i in range(len(rel.split("/")))})
        for d in dirs:
            info = tarfile.TarInfo(d.rstrip("/"))
            info.type, info.mode, info.mtime = tarfile.DIRTYPE, 0o755, mtime
            t.addfile(info)
        for rel in paths:
            info = tarfile.TarInfo(f"{name}/{rel}")
            info.size, info.mtime = len(files[rel]), mtime
            info.mode = 0o755 if rel.endswith(".sh") else 0o644
            t.addfile(info, io.BytesIO(files[rel]))
    with open(tpath, "wb") as f, gzip.GzipFile(filename="", mode="wb", fileobj=f, mtime=mtime) as g:
        g.write(raw.getvalue())
    sums = []
    for p in (zpath, tpath):
        with open(p, "rb") as f:
            sums.append(f"{hashlib.sha256(f.read()).hexdigest()}  {os.path.basename(p)}\n")
    with open(os.path.join(DIST, "SHA256SUMS"), "w", encoding="ascii", newline="\n") as f:
        f.writelines(sums)
    return zpath, tpath


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("-") or len(args) not in (1, 3) or (len(args) == 3 and args[1] != "--repository"):
        sys.exit("usage: tools/build-release.py VERSION [--repository OWNER/NAME]")
    version = args[0]
    if version != "dev" and not re.fullmatch(r"\d+\.\d+\.\d+", version):
        sys.exit("VERSION must look like 1.2.0 (or be 'dev' for a test build)")
    repo = repository(args)
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        sys.exit(f"'{repo}' doesn't look like OWNER/NAME")
    newest, notes = changelog_top(dev=version == "dev")
    if version == "dev":
        notes = "A test build.\n"
    elif newest != version:
        sys.exit(f"CHANGELOG.md's newest section is {newest}, not {version}. Add a '## [{version}] - YYYY-MM-DD' "
                 f"section at the top first.")

    manifest = read_json("pack", "mods.json")
    keybinds = read_json("pack", "keybinds.json")
    settings = read_json("pack", "settings.json")
    problems = check_pack(manifest, keybinds, settings)
    crash_rules, rule_problems = load_module("check_crash_rules", "check-crash-rules.py").check()
    problems += rule_problems
    if problems:
        sys.exit("Not building; pack/ has problems:\n  " + "\n  ".join(problems))

    if os.path.isdir(DIST):
        for n in os.listdir(DIST):
            p = os.path.join(DIST, n)
            if n.startswith(manifest["name"] + "-") or n in ("SHA256SUMS", "release-notes.md", "stage"):
                shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    stage = os.path.join(DIST, "stage")
    os.makedirs(stage)
    try:
        name, files, server_mods = build_folder(version, repo, manifest, keybinds, settings, stage)
        rules = load_module("check_crash_rules", "check-crash-rules.py").release_json(crash_rules)
        files["pack/crash-rules.json"] = (json.dumps(rules, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        mtime = int(os.environ.get("SOURCE_DATE_EPOCH", time.time()))
        zpath, tpath = write_archives(name, version, files, mtime)
    finally:
        shutil.rmtree(stage, ignore_errors=True)
    with open(os.path.join(DIST, "release-notes.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write(notes)
    check_mods = load_module("check_mods", "check-mods.py")
    by_slug = {m["slug"]: m for m in manifest["mods"]}
    players = [m for m in manifest["mods"] if m["status"] == "included" and m["side"] in ("client", "both")
               and check_mods.file_type(m) == "mod" and not check_mods.comes_with(m, by_slug)]
    print(f"{name} {version} for {repo}: {len(players)} mods for players, {server_mods} for the server, {len(files)} files")
    for p in (zpath, tpath, os.path.join(DIST, "SHA256SUMS")):
        print(f"  {os.path.relpath(p, ROOT)}  ({os.path.getsize(p):,} bytes)")


if __name__ == "__main__":
    main()
