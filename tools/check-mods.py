#!/usr/bin/env python3
"""Checks the mod files themselves, not just Modrinth's data, before a release is built.

    tools/check-mods.py            check the server set and the players' set
    tools/check-mods.py server     server set only:  side server/both, status included
    tools/check-mods.py client     players' set only: side client/both, status included, checked twice:
                                   with every optional extra and with none (what players can pick, at both ends).
                                   An included entry that requires an optional extra comes with that extra, so it
                                   is only in the first of the two.
    tools/check-mods.py old        list the jars and zips in downloads/ that nothing reads any more: files of
                                   earlier versions and of mods that were tried and left out. Checks nothing.
    tools/check-mods.py old --delete   the same, and deletes them. Each can be downloaded again from its source.

Every file is downloaded into downloads/ (in the repo root, SHA-512 checked). Each mod's META-INF/neoforge.mods.toml
is read, including the jars nested inside it; so is NeoForge's installer (SHA-256 checked). Shader packs and gun packs
("type" in mods.json) have no mod metadata: they are only checked to be zips that Iris or TaCZ can read. Fails (exit 1)
when:

  - a mod declares another one in the set incompatible, or needs a mod or version the set doesn't have. Modrinth's
    metadata missed such a conflict once (Reese's Sodium Options vs Sodium Options API), which only showed up when
    the game refused to start. A demand that pack/settings.json takes away with NeoForge's dependencyOverrides in
    config/fml.toml ("-jei" for polymorph) is left out and printed; an override that takes away a demand the set
    meets anyway, or one no mod makes, fails, so the list stays as short as it must be;
  - a file isn't one NeoForge loads: it has no META-INF/neoforge.mods.toml and no FMLModType line in its manifest
    (a Forge build with only the old META-INF/mods.toml, or a Fabric build);
  - two files in a set are the same mod (NeoForge refuses to start; copies nested inside other jars are fine);
  - a file has classes for a newer Java than its side runs ("java" in mods.json: client, server);
  - an entry's url or filename breaks the pack's rules (https on an allowed site, a plain name ending in .jar for a
    mod and .zip for a shader pack or gun pack), or the loader's entry in mods.json does;
  - a shader pack has no shaders/ folder, or a gun pack no gunpack.meta.json at its top;
  - pack/settings.json makes a config file that its mod reads only whole (WHOLE_FILES) without every key of the
    mod's own template, or with a key the template doesn't have;
  - a setting in pack/settings.json whose value is one of the pack's file names (NAMED_FILES: the shader pack Iris
    starts with) names a file the pack doesn't have;
  - pack/settings.json sets a value on servers that players' games don't get, or get differently: a world a player
    opens alone would then play unlike the server (SERVER_ONLY lists the settings that mean nothing in a game);
  - a mod for players' games only (side client) ships tags with entries, and CLIENT_TAGS doesn't list it; or that list
    names a mod that no longer does. A server sends its own tags to every game that joins, so on a server without
    the mod its tags are empty (rain on copper without its sound), and nothing says so: such a mod goes on both
    sides, or is listed with the reason its tags aren't missed;
  - two crafting recipes of the server's set (the game's own included) take the same ingredients and give different
    items, and pack/recipe-clashes.toml doesn't list those items; or that file lists items that no longer clash.
    Polymorph lets players choose between such recipes, so a clash blocks nobody, but a new one is looked at before
    a release. Only exact matches count (a tag and an item of that tag are different ingredients), and the check
    goes by the jars' files: a recipe a mod's own setting turns off still counts;
  - two mods of the server's set (the game's own files included) ship a data file under one name with different
    content, and pack/data-overrides.toml doesn't list them for that namespace; or that file lists mods that no
    longer do. The game keeps the later mod's copy and says nothing, so a recipe, a loot table or a piece of world
    generation can change without a line in any log. Tags don't count: they merge;
  - a mod's copy of one of the game's loot tables no longer gives an item the game's own table gives (a squid
    without its ink sac), or a mod's own kind of one of the game's mobs, which it adds where its biome modifiers
    take the game's mob out, doesn't drop what that mob drops (a snowy creeper without gunpowder); no "add_table"
    loot modifier of the set gives the item back to that table, and pack/data-overrides.toml doesn't list the
    table and the item under [[lost_drop]]; or that file lists one that is no longer lost;
  - a mod's biome modifier takes a mob of the game out of biomes' spawns and the mod adds no kind of that mob in
    its place (Naturalist's forests without pigs); the CosmioCraft mod doesn't cancel the modifier with a file of
    the same name, or doesn't load after that mod, and pack/data-overrides.toml doesn't list the modifier and the
    mob under [[lost_spawn]]; or that file lists one that is no longer lost;
  - a mod ships another recipe under the name of one of the game's, and nothing makes that recipe's item in the
    same place any more, the crafting grid for a crafting recipe (mushroom stew, which Cultural Delights leaves to
    the cooking pot), and pack/data-overrides.toml doesn't list the recipe under [[lost_recipe]]; or that file
    lists one that is no longer lost. For both, the pack's own mod is read as its source is, so what it gives
    back counts before its release;
  - a recipe of the set has an ingredient in a form the game can't read, without an "item" or a "tag" (Create Deco's
    way back from a colored placard to a plain one). The game leaves the recipe out and says so only in its log. The
    CosmioCraft mod ships such a recipe again, corrected, under the same name, and loads after that mod;
  - a structure piece of the server's set names a loot table that no mod has, and pack/missing-loot.toml doesn't
    list it; or that file lists one that is no longer missing. The game fills such a chest with nothing and logs
    nothing, so a renamed table shows only when a player opens the chest. A trial spawner's rewards and what it
    drops on players while ominous are read the same way;
  - a mod of the server's set ships a data file under a folder name the game read before 1.21 and no longer reads
    (loot_tables, structures, recipes, advancements, tags/items and the like), the set has it nowhere under the name
    the game reads now, and pack/unread-data.toml doesn't list it; or that file lists one that is no longer lost.
    The game skips such a file and logs nothing, so a block that drops nothing or a tag without its entries shows
    only in play;
  - a block that is named or tagged as an ore is outside the block tag c:ores, which Veinmine's ore group works on;
  - Carry On would lift the machines of an add-on of Create, whose data names their old place: an add-on whose id
    doesn't begin with "create", so that Carry On's own list doesn't cover it, is missing in CarriedBlocks.java of
    the CosmioCraft mod;
  - a mod of the server's set adds a dimension that no cosmiocraft:own_spawns biome modifier of the CosmioCraft mod
    covers (other mods' mobs would spawn there), or such a modifier names biomes or mobs the set doesn't have;
  - a mod of the players' set reads or writes the text of the recipe viewer's search bar (through EMI's own
    interface, or JEI's, which TooManyRecipeViewers answers for) and pack/search-bars.toml doesn't list it, or
    lists a setting for it that pack/settings.json doesn't set in players' games; or that file lists a mod that no
    longer does. Such a mod copies a search typed in its own window into EMI's bar as well (an ME terminal's, with
    Applied Energistics 2's setting as it comes);
  - a layout file of a mod of the players' set (assets/<namespace>/screens/, the kind Applied Energistics 2 and its
    add-ons draw their windows from) places a part more than 320 units from an edge of its window, and
    pack/window-parts.toml doesn't list it; or that file lists a part that is no longer far, or names a class of
    the CosmioCraft mod that doesn't set the part back. The game's interface can be as narrow as 320 units, so such
    a part is off the screen in most windows and alone far from its window in a very wide one (the view cell slots
    of an ME terminal, 605 units to its left);
  - the Java code of the CosmioCraft mods names a class of another mod in its text (a mixin's target, a class it looks
    up or knows a window by) that no jar of the pack has. Such code does nothing once the other mod renames the
    class, without an error: a mixin into a class that is gone is left out, and a window known by its name is not
    recognized.
"""
import contextlib, glob, gzip, hashlib, importlib.util, io, json, os, re, struct, sys, time, tomllib, urllib.request
import zipfile
from urllib.parse import urlparse

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
CACHE = os.path.join(ROOT, "downloads")


def read_facts(path=os.path.join(ROOT, "pack", "facts.conf")):
    """pack/facts.conf as a dict: the facts that programs in other languages hold copies of, name=value a line.
    tools/test-tools.py compares the copies with it."""
    facts = {}
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#"):
                name, _, value = line.partition("=")
                facts[name.strip()] = value.strip()
    return facts


FACTS = read_facts()
# Where the pack's files may come from, and what a mod file may be called. tools/build-release.py checks mods.json
# against these same rules, and the app and the server updaters refuse anything else too: they hold copies of the
# list in pack/facts.conf (ALLOWED_HOSTS in app/src/core/http.ts, MOD_HOSTS in server/dashboard's
# UpdateRelease.java), which tools/test-tools.py compares with it.
MOD_HOSTS = set(FACTS["mod_hosts"].split())
# The pack's own mods (the CosmioCraft mods) come from pre-releases in the pack's repository: a file there, and nothing
# else on GitHub. The updaters allow the same path, of the repository their release names.
PACK_REPOSITORY = "CosmioBeans/cosmiocraft-modpack"
PACK_RELEASE_FILE = re.compile(r"/" + re.escape(PACK_REPOSITORY) + r"/releases/download/[^/]+/[^/]+")
LOADER_HOST = FACTS["loader_host"]
PLAIN_NAME = re.compile(r'[^\\/:*?"<>|\x00-\x1f]+')
# The kinds of file mods.json pins ("type"; an entry without one is a mod): the folder each goes in, in players' games
# and on the server, and the ending its file name has. Iris lists the zips in shaderpacks; Timeless and Classics Zero
# (TaCZ) loads gun packs from the tacz folder of the game or server folder. The app (app/src/core/pack/data.ts) and
# the server updaters (pack/server-packs.tsv, made by tools/build-release.py) put them in the same folders.
TYPES = {"mod": ("mods", ".jar"), "shaderpack": ("shaderpacks", ".zip"), "gunpack": ("tacz", ".zip")}
# Not checked: the game and loader themselves. Their version ranges in mod files are often stale, and NeoForge
# 21.1.267 doesn't enforce them: seven jars here declare minecraft "[1.21,1.21.1)" (Alternate Current, When Dungeons
# Arise, JEI, More Culling, Iris, Explorer's Compass, Nature's Compass), and the server and players' games loaded them
# without a word (2026-12-04).
BUILTIN = {"minecraft", "neoforge", "forge", "java", "fml", "javafml", "lowcodefml", "mixinextras"}
# The text of a recipe viewer's search bar, as a mod's classes reach it: the class that owns it, and the methods of
# that class that read or write the text. A jar that has the class itself is the viewer, or a mod that answers for it.
SEARCH_BARS = {
    "EMI": ("dev/emi/emi/api/EmiApi", (b"setSearchText", b"getSearchText")),
    "JEI": ("mezz/jei/api/runtime/IIngredientFilter", (b"setFilterText", b"getFilterText")),
    "REI": ("me/shedaniel/rei/api/client/REIRuntime", (b"getSearchTextField",)),
}
SEARCH_SETTING = ("file", "section", "key", "value")
INVALID = []      # files NeoForge refuses outright (filled by read_jar, reported by check)
JAVA_LEVEL = {}   # filename -> (newest class-file version in it, a class of that version); each file is read once
SCAN_SECONDS = [0.0]


# Config files a mod reads only when every key is in them: with one missing, BadOptimizations ignores the whole file,
# uses its defaults and says in the chat that the file has errors. The app makes a missing file from settings.json's
# "client_other" values alone, so the pack lists every key of the mod's template in its jar, each at the template's
# default unless the pack changes it. (file, mod's slug, template in its jar)
WHOLE_FILES = [("config/badoptimizations.txt", "badoptimizations", "bo-config-template.txt")]
TEMPLATE_LINE = re.compile(r"([A-Za-z0-9_.-]+)\s*[:=]\s*(\{?)([^{}]*)\}?")


def whole_file_problems(mods, settings):
    """The WHOLE_FILES the pack sets values in, against their mods' templates (keys in {} take any value)."""
    problems, by_slug = [], {m["slug"]: m for m in mods}
    for file, slug, template in WHOLE_FILES:
        listed = {s["key"]: s["value"] for s in settings.get("client_other", [])
                  if s.get("format") == "lines" and s.get("file") == file}
        if not listed:
            continue
        m = by_slug.get(slug)
        if m is None or m["status"] == "rejected":
            problems.append(f"settings.json sets {file}, but {slug} isn't in the pack")
            continue
        with zipfile.ZipFile(jar(m)) as zf:
            if template not in zf.namelist():
                problems.append(f"{m['filename']} has no {template}: check how it makes {file} now")
                continue
            text = zf.read(template).decode("utf-8")
        keys = {}
        for line in text.splitlines():
            found = TEMPLATE_LINE.fullmatch(line.strip())
            if found and not line.lstrip().startswith(("#", "!")):
                keys[found.group(1)] = None if found.group(2) else found.group(3)
        for key, fixed in keys.items():
            if key not in listed:
                problems.append(f"settings.json: client_other: {file} {key} is missing ({m['filename']} reads the "
                                f"file only with every key of {template})")
            elif fixed is not None and listed[key] != fixed:
                problems.append(f"settings.json: client_other: {file} {key} must be {fixed}, as in {template}")
        problems += [f"settings.json: client_other: {file} {key} isn't in {m['filename']}'s {template}"
                     for key in listed if key not in keys]
    return problems


# Settings whose value is the name of one of the pack's files: (file, key, type of file). When the pack moves to a new
# version of that file, the setting has to follow, or the game looks for a file that is gone (Iris then starts with
# no shader pack).
NAMED_FILES = [("config/iris.properties", "shaderPack", "shaderpack")]


def named_file_problems(mods, settings):
    """The NAMED_FILES settings, against the file names of that type the pack has (included or optional)."""
    problems = []
    for file, key, kind in NAMED_FILES:
        names = {m["filename"] for m in mods if file_type(m) == kind and m["status"] in ("included", "optional")}
        for s in settings.get("client_other", []):
            if s.get("format") == "lines" and s.get("file") == file and s.get("key") == key \
                    and s["value"] not in names:
                problems.append(f"settings.json: client_other: {file} {key} is {s['value']}, which isn't a {kind} "
                                f"in the pack ({', '.join(sorted(names)) or 'it has none'})")
    return problems


# Server settings that mean nothing in a player's game: every other one is set there too, for worlds played alone.
# (file, the key or the path's names joined with "/")
SERVER_ONLY = [("config/neoforge-server.toml", "advertiseDedicatedServerToLan")]


def setting_id(s):
    """What one settings.json entry sets: its file, its [section] and its key (or its path's names)."""
    return s["file"], s.get("section", ""), s.get("key") or "/".join(str(name) for name in s.get("path", []))


def server_only_problems(settings):
    """The server's settings that players' games lack or have with another value."""
    games = {setting_id(s): s["value"] for part in ("client", "client_other") for s in settings.get(part, [])}
    problems = []
    for part in ("server", "server_other"):
        for s in settings.get(part, []):
            file, section, key = setting_id(s)
            if (file, key) in SERVER_ONLY:
                continue
            where = f"{file} {('[' + section + '] ') if section else ''}{key}"
            if (file, section, key) not in games:
                problems.append(f"settings.json: {part} sets {where}, and players' games don't: a world played "
                                f"alone would differ from the server (add it to the client lists, or to SERVER_ONLY "
                                f"in this script if it means nothing in a game)")
            elif games[(file, section, key)] != s["value"]:
                problems.append(f"settings.json: {where} is {s['value']} on servers and "
                                f"{games[(file, section, key)]} in players' games")
    return problems


# Mods for players' games only whose tags aren't missed on a server without them, and why.
CLIENT_TAGS = {
    "bookshelf-lib": "one tag of damage types, for the damage of its own fake player, which nothing in the pack deals",
    "distanthorizons": "the common c tags of the Fabric interface it carries, which NeoForge's own stand in for",
    "ok-zoomer": "read only when zooming is set to need a spyglass, which the pack leaves off",
}


def tags_with_entries(zf):
    """The tag files of a jar that name something, nested jars included."""
    found = []
    for info in zf.infolist():
        name = info.filename
        if name.endswith(".jar"):
            try:
                with zipfile.ZipFile(io.BytesIO(zf.read(info))) as inner:
                    found += tags_with_entries(inner)
            except zipfile.BadZipFile:
                pass
        elif re.fullmatch(r"data/[^/]+/tags/.+\.json", name):
            try:
                if json.loads(zf.read(info).decode("utf-8-sig")).get("values"):
                    found.append(name)
            except (ValueError, AttributeError):
                continue
    return found


def client_tag_problems(tags, accepted):
    """tags: {slug: its tag files with entries}, for the mods with the side "client"."""
    problems = [f"{slug} is for players' games only and ships tags ({', '.join(files[:3])}"
                f"{', ...' if len(files) > 3 else ''}), which a server without it leaves empty: give it the side "
                f"\"both\", or list it in CLIENT_TAGS in this script with the reason nobody misses them"
                for slug, files in sorted(tags.items()) if files and slug not in accepted]
    problems += [f"CLIENT_TAGS in this script lists {slug}, which ships no tags as a mod for players' games only: "
                 f"remove it" for slug in sorted(accepted) if not tags.get(slug)]
    return problems


def check_client_tags(entries):
    """No mod for players' games only counts on tags that a server doesn't send."""
    tags = {}
    for m in entries:
        if file_type(m) == "mod" and m["side"] == "client":
            with zipfile.ZipFile(jar(m)) as zf:
                tags[m["slug"]] = tags_with_entries(zf)
    problems = client_tag_problems(tags, CLIENT_TAGS)
    for p in problems:
        print(f"  PROBLEM: {p}")
    print(f"tags of mods for players' games only: {len(tags)} mods read, {len(problems)} problems")
    return not problems


def file_type(m):
    """The entry's kind of file: "mod" unless mods.json says otherwise."""
    return m.get("type", "mod")


def comes_with(m, by_slug):
    """The optional extras an included entry comes with: those it requires. It is installed exactly when the player
    chooses them (Iris's shader packs and Colorwheel come with Iris). None for every other entry."""
    if m.get("status") != "included":
        return []
    return [r for r in m.get("requires", []) if by_slug.get(r, {}).get("status") == "optional"]


def source_problems(m):
    """What's wrong with a mods.json entry's type, url and filename, by the rules the app and the updaters apply."""
    problems = []
    kind = file_type(m)
    if kind not in TYPES:
        return [f"type {kind!r} isn't one of {', '.join(TYPES)}"]
    url = urlparse(str(m.get("url", "")))
    own = url.hostname == "github.com" and PACK_RELEASE_FILE.fullmatch(url.path) and not url.query
    if url.scheme != "https" or not (url.hostname in MOD_HOSTS or own):
        problems.append(f"url must be https on {' or '.join(sorted(MOD_HOSTS))}, or a file of a release in "
                        f"github.com/{PACK_REPOSITORY}")
    name, ending = str(m.get("filename", "")), TYPES[kind][1]
    if not PLAIN_NAME.fullmatch(name) or not name.lower().endswith(ending):
        problems.append(f'filename must be a plain file name ending in {ending}, without \\ / : * ? " < > | or control '
                        f'characters')
    return problems


def loader_problems(manifest):
    """What's wrong with mods.json's "loader" (the NeoForge installer players and servers run) and "java"."""
    problems = []
    loader = manifest.get("loader") if isinstance(manifest.get("loader"), dict) else {}
    java = manifest.get("java") if isinstance(manifest.get("java"), dict) else {}
    if loader.get("name") != "neoforge":
        problems.append("loader.name must be neoforge")
    version = str(loader.get("version", ""))
    if not re.fullmatch(r"[0-9][0-9A-Za-z.+-]*", version):
        problems.append(f"loader.version {version!r} isn't a NeoForge version like 21.1.267")
    url = urlparse(str(loader.get("installer_url", "")))
    if url.scheme != "https" or url.hostname != LOADER_HOST or \
            not url.path.endswith(f"/{version}/neoforge-{version}-installer.jar"):
        problems.append(f"loader.installer_url must be https on {LOADER_HOST}, ending in "
                        f"/{version}/neoforge-{version}-installer.jar")
    if not re.fullmatch(r"[0-9a-f]{64}", str(loader.get("installer_sha256", ""))):
        problems.append("loader.installer_sha256 isn't 64 lowercase hex digits")
    for side in ("client", "server"):
        if not re.fullmatch(r"[0-9]+", str(java.get(side, ""))):
            problems.append(f"java.{side} must be a Java version number, like \"21\"")
    return problems


def fetch(url, path, algorithm, digest, label):
    """path, downloaded from url unless it is already there with the right checksum."""
    if os.path.exists(path):
        with open(path, "rb") as f:
            if hashlib.new(algorithm, f.read()).hexdigest() == digest:
                return path
    req = urllib.request.Request(url, headers={"User-Agent": "cosmiocraft-modpack-check/1.0"})
    data = urllib.request.urlopen(req, timeout=300).read()
    if hashlib.new(algorithm, data).hexdigest() != digest:
        sys.exit(f"CHECKSUM MISMATCH for {label} ({os.path.basename(path)})")
    os.makedirs(CACHE, exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
    return path


def jar(m):
    """The entry's file in downloads/. Its url and filename are checked before anything is downloaded or written."""
    problems = source_problems(m)
    if problems:
        sys.exit(f"mods.json: {m.get('slug', m.get('name', '?'))}: " + "; ".join(problems))
    return fetch(m["url"], os.path.join(CACHE, m["filename"]), "sha512", m["sha512"], m["name"])


def installer_filename(manifest):
    return os.path.basename(urlparse(manifest["loader"]["installer_url"]).path)


def old_files(manifest, folder=CACHE):
    """
    The jars and zips in downloads/ that nothing reads any more, by name. A file stays when an included or optional
    entry pins it, and when a tool fetches it under a fixed name: NeoForge's installer and its universal jar (here)
    and Minecraft's own server jar (tools/check-quests.py). Fonts, license texts and language files are other
    tools' and are not jars or zips.
    """
    kept = {m["filename"] for m in manifest["mods"] if m["status"] in ("included", "optional")}
    kept.add(installer_filename(manifest))
    kept.add(f"neoforge-{manifest['loader']['version']}-universal.jar")
    kept.add(os.path.basename(vanilla_jar_name()))
    if not os.path.isdir(folder):
        return []
    return sorted(name for name in os.listdir(folder) if name.endswith((".jar", ".zip")) and name not in kept
                  and os.path.isfile(os.path.join(folder, name)))


def list_old_files(manifest, delete):
    names = old_files(manifest)
    total = 0
    for name in names:
        path = os.path.join(CACHE, name)
        size = os.path.getsize(path)
        total += size
        print(f"  {size / 1e6:7.1f} MB  {name}")
        if delete:
            os.remove(path)
    if not names:
        print("downloads/: every jar and zip is pinned by the pack or kept by a tool")
    else:
        print(f"downloads/: {len(names)} files that nothing reads, {total / 1e6:.0f} MB"
              + (", deleted" if delete else "; tools/check-mods.py old --delete removes them"))


def installer(manifest):
    """NeoForge's installer in downloads/, SHA-256 checked as the app and the updaters check it."""
    problems = loader_problems(manifest)
    if problems:
        sys.exit("mods.json: " + "; ".join(problems))
    loader = manifest["loader"]
    return fetch(loader["installer_url"], os.path.join(CACHE, installer_filename(manifest)), "sha256",
                 loader["installer_sha256"], f"NeoForge {loader['version']} installer")


def pack_problems(m, path):
    """What's wrong with a shader pack's or gun pack's zip: Iris lists a zip with a shaders folder in it (at its top,
    or in a folder inside), and TaCZ loads a zip with gunpack.meta.json at its top (NeoForge 1.21.1 builds)."""
    try:
        with zipfile.ZipFile(path) as zf:
            names = zf.namelist()
    except zipfile.BadZipFile:
        return [f"{m['filename']} isn't a zip"]
    if file_type(m) == "shaderpack" and not any(re.search(r"(^|/)shaders/", n) for n in names):
        return [f"{m['filename']} has no shaders/ folder, so Iris doesn't list it as a shader pack"]
    if file_type(m) == "gunpack" and "gunpack.meta.json" not in names:
        return [f"{m['filename']} has no gunpack.meta.json at its top, so TaCZ doesn't load it as a gun pack"]
    return []


def read_jar(zf, label, mods, deps, info, top=True):
    names = set(zf.namelist())
    manifest = zf.read("META-INF/MANIFEST.MF").decode("utf-8", "replace") if "META-INF/MANIFEST.MF" in names else ""
    found = re.search(r"Implementation-Version:\s*(\S+)", manifest)
    manifest_version = found.group(1) if found else None
    # NeoForge 1.21.1 reads META-INF/neoforge.mods.toml only; the old META-INF/mods.toml is Forge's.
    if "META-INF/neoforge.mods.toml" in names:
        data = tomllib.loads(zf.read("META-INF/neoforge.mods.toml").decode("utf-8", "replace"))
        if not data.get("modLoader"):
            # NeoForge stops at startup: "Missing ModLoader in file" (Structory: Towers 1.0.17, 2026-12-04)
            INVALID.append(f"{label}: its neoforge.mods.toml has no modLoader line, so NeoForge refuses the file")
        for mod in data.get("mods", []):
            version = str(mod.get("version", "0"))
            if "${file.jarVersion}" in version:
                version = manifest_version or "0"
            if top:
                info["ids"].add(mod.get("modId"))
            # The same mod can come in more than one jar (nested copies); NeoForge keeps the newest.
            old = mods.get(mod.get("modId"))
            if old is None or vkey(version) > vkey(old[0]):
                mods[mod.get("modId")] = (version, label)
        for owner, entries in (data.get("dependencies") or {}).items():
            for dep in entries if isinstance(entries, list) else []:
                # NeoForge 1.21.1 (FML 4) reads only "type", default "required". The old "mandatory" flag is
                # ignored, so "mandatory = false" without a type still means required.
                kind = dep.get("type") or "required"
                deps.append((label, owner, dep.get("modId"), str(kind).lower(),
                             str(dep.get("versionRange", "")), str(dep.get("side", "BOTH")).upper(), dep.get("reason", "")))
    elif top and not re.search(r"(?m)^FMLModType:\s*\S", manifest):
        # Libraries say what they are in their manifest instead (Kotlin for Forge: LIBRARY, mezz_config: GAMELIBRARY).
        has = ("only the old META-INF/mods.toml: a Forge build" if "META-INF/mods.toml" in names else
               "a fabric.mod.json: a Fabric build" if "fabric.mod.json" in names else "no mod metadata at all")
        INVALID.append(f"{label}: no META-INF/neoforge.mods.toml and no FMLModType in its manifest, so NeoForge won't "
                       f"load it as a mod (it has {has})")
    if info["scan"]:
        # The newest class-file version decides the oldest Java that can load the jar. META-INF/versions/ holds
        # classes that only newer Javas load, next to ones for older Javas.
        start = time.perf_counter()
        for name in names:
            if name.endswith(".class") and not name.startswith("META-INF/versions/"):
                with zf.open(name) as f:
                    head = f.read(8)
                if head[:4] == b"\xca\xfe\xba\xbe":
                    major = int.from_bytes(head[6:8], "big")
                    if major > info["java"][0]:
                        info["java"] = (major, name)
        SCAN_SECONDS[0] += time.perf_counter() - start
    # NeoForge loads the nested jars that META-INF/jarjar/metadata.json lists, wherever their "path" is: many
    # builds keep them in META-INF/jars/ (Let's Do Vinery's Foundation library, 2026-12-04).
    nested = set()
    if "META-INF/jarjar/metadata.json" in names:
        meta = json.loads(zf.read("META-INF/jarjar/metadata.json").decode("utf-8", "replace"))
        for entry in meta.get("jars", []):
            if entry.get("path") in names:
                nested.add(entry["path"])
            else:
                INVALID.append(f"{label}: its jar-in-jar list names {entry.get('path')}, which isn't in the file")
    for name in sorted(nested):
        with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
            read_jar(inner, label, mods, deps, info, top=False)


# ---- Crafting recipes that take the same ingredients ----

def condition_holds(condition, mod_ids):
    """Whether a NeoForge condition on a data file holds in a set with these mod ids: True or False where the mod
    ids decide it, None for any other kind of condition (a mod's own setting, an empty tag)."""
    kind = condition.get("type") if isinstance(condition, dict) else None
    if kind == "neoforge:mod_loaded":
        return condition.get("modid") in mod_ids
    if kind in ("neoforge:true", "neoforge:false"):
        return kind == "neoforge:true"
    if kind == "neoforge:not":
        inner = condition_holds(condition.get("value"), mod_ids)
        return None if inner is None else not inner
    if kind in ("neoforge:and", "neoforge:or"):
        values = condition.get("values")
        inner = [condition_holds(c, mod_ids) for c in (values if isinstance(values, list) else [])]
        decides = kind == "neoforge:or"       # one True settles an "or", one False an "and"
        return decides if decides in inner else (None if None in inner else not decides)
    return None


def ingredient(value):
    """One ingredient as text, the same however its recipe file writes it."""
    if isinstance(value, list):
        return "|".join(sorted(ingredient(v) for v in value))
    if isinstance(value, dict):
        if list(value) == ["item"]:
            return str(value["item"])
        if list(value) == ["tag"]:
            return "#" + str(value["tag"])
        return json.dumps(value, sort_keys=True)
    return str(value)


def crafting_keys(recipe):
    """What a crafting recipe takes, as the keys two recipes share when the crafting grid can't tell them apart:
    a shaped recipe's grid (trimmed, and the same mirrored) and its ingredients in any order, which is all a
    shapeless recipe has. Empty for any other kind of recipe."""
    kind = str(recipe.get("type", "")).removeprefix("minecraft:")
    if kind == "crafting_shapeless" and isinstance(recipe.get("ingredients"), list):
        return [("any order", tuple(sorted(ingredient(v) for v in recipe["ingredients"])))]
    if kind != "crafting_shaped" or not isinstance(recipe.get("pattern"), list) \
            or not isinstance(recipe.get("key"), dict):
        return []
    rows = [str(row) for row in recipe["pattern"]]
    width = max(map(len, rows), default=0)
    rows = [row.ljust(width) for row in rows if width]
    while rows and not rows[0].strip():
        rows.pop(0)
    while rows and not rows[-1].strip():
        rows.pop()
    while rows and rows[0] and all(row[0] == " " for row in rows):
        rows = [row[1:] for row in rows]
    while rows and rows[0] and all(row[-1] == " " for row in rows):
        rows = [row[:-1] for row in rows]
    if not rows or not rows[0]:
        return []
    grid = tuple(tuple("" if c == " " else ingredient(recipe["key"].get(c)) for c in row) for row in rows)
    mirrored = tuple(tuple(reversed(row)) for row in grid)
    return [("grid", min(grid, mirrored)), ("any order", tuple(sorted(c for row in grid for c in row if c)))]


def recipe_result(recipe):
    result = recipe.get("result")
    if isinstance(result, dict):
        result = result.get("id") or result.get("item")
    return result if isinstance(result, str) else None


def mod_ids_of(text):
    """The mod ids in a neoforge.mods.toml, however it is written: a data pack published as a mod lists its mods in
    one line, with single quotes."""
    try:
        mods = tomllib.loads(text).get("mods", [])
        return {str(mod["modId"]) for mod in mods if isinstance(mod, dict) and mod.get("modId")}
    except (tomllib.TOMLDecodeError, AttributeError):
        return set(re.findall(r"""modId\s*=\s*["']([^"']+)["']""", text))


def read_recipes(zf, label, recipes, mod_ids):
    """Adds a jar's recipes (id -> (label, recipe)) and its mod ids, with the jars nested inside it. A recipe with
    an id that is already there replaces it, as a later data pack does."""
    for name in zf.namelist():
        if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                read_recipes(inner, label, recipes, mod_ids)
        elif name == "META-INF/neoforge.mods.toml":
            mod_ids.update(mod_ids_of(zf.read(name).decode("utf-8", "replace")))
        else:
            found = re.fullmatch(r"data/([^/]+)/recipe/(.+)\.json", name)
            if found:
                try:
                    recipe = json.loads(zf.read(name).decode("utf-8-sig", "replace"))
                except ValueError:
                    continue
                if isinstance(recipe, dict):
                    recipes[f"{found.group(1)}:{found.group(2)}"] = (label, recipe)


def recipe_clashes(recipes, mod_ids):
    """The groups of crafting recipes that take the same ingredients and give different items:
    {the items, sorted: [(recipe id, label, item)]}. A shapeless recipe clashes with a shaped one of the same
    ingredients; two shaped ones only with the same grid."""
    groups = {}
    for rid, (label, recipe) in sorted(recipes.items()):
        conditions = recipe.get("neoforge:conditions")
        if any(condition_holds(c, mod_ids) is False for c in (conditions if isinstance(conditions, list) else [])):
            continue
        item = recipe_result(recipe)
        keys = crafting_keys(recipe)
        if item is None or not keys:
            continue
        shaped = len(keys) > 1
        for key in keys:
            groups.setdefault(key, []).append((rid, label, item, shaped))
    clashes = {}
    for (kind, _), found in groups.items():
        if kind == "any order":
            # Two shaped recipes with other grids don't clash; each does with a shapeless one of its ingredients.
            if all(shaped for _, _, _, shaped in found):
                continue
        items = tuple(sorted({item for _, _, item, _ in found}))
        if len(items) > 1:
            clashes.setdefault(items, [])
            for rid, label, item, _ in found:
                if (rid, label, item) not in clashes[items]:
                    clashes[items].append((rid, label, item))
    return clashes


def accepted_clashes(path=os.path.join(ROOT, "pack", "recipe-clashes.toml")):
    """pack/recipe-clashes.toml: the clashes that were looked at. Returns the sets of items, and what is wrong with
    the file."""
    try:
        with open(path, "rb") as f:
            groups = tomllib.load(f).get("accepted", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return set(), [f"pack/recipe-clashes.toml: {e}"]
    accepted, problems = set(), []
    for group in groups:
        about, items = group.get("about"), group.get("items")
        if not isinstance(about, str) or not about.strip() or not isinstance(items, list) or not items:
            problems.append(f"pack/recipe-clashes.toml: a group needs 'about' and 'items' ({str(about)[:40]})")
            continue
        for entry in items:
            if not isinstance(entry, list) or len(entry) < 2 or not all(isinstance(i, str) for i in entry):
                problems.append(f"pack/recipe-clashes.toml: {entry!r} isn't a list of two or more items")
            elif tuple(sorted(entry)) in accepted:
                problems.append(f"pack/recipe-clashes.toml: {' and '.join(sorted(entry))} are listed twice")
            else:
                accepted.add(tuple(sorted(entry)))
    return accepted, problems


def clash_problems(clashes, accepted):
    problems = []
    for items, found in sorted(clashes.items()):
        if items not in accepted:
            recipes = ", ".join(f"{rid} ({label}) gives {item}" for rid, label, item in found)
            problems.append(f"crafting recipes take the same ingredients and give different items: {recipes}. Turn one "
                            f"off where its mod has a setting for it, or list {json.dumps(list(items))} in "
                            f"pack/recipe-clashes.toml with a word about it")
    for items in sorted(accepted - set(clashes)):
        problems.append(f"pack/recipe-clashes.toml: {' and '.join(items)} no longer clash: the entry is out of date")
    return problems


def quests_tool():
    spec = importlib.util.spec_from_file_location("check_quests", os.path.join(TOOLS, "check-quests.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def vanilla_jar():
    """Minecraft's own server jar, which tools/check-quests.py pins and downloads."""
    return quests_tool().vanilla_jar()


def vanilla_jar_name():
    """That jar's file name in downloads/, without downloading it."""
    return quests_tool().VANILLA["filename"]


@contextlib.contextmanager
def vanilla_files():
    """The game's own files: the jar inside Minecraft's server jar, open for reading."""
    with zipfile.ZipFile(vanilla_jar()) as outer:
        inner_name = next(n for n in outer.namelist() if n.startswith("META-INF/versions/") and n.endswith(".jar"))
        with zipfile.ZipFile(io.BytesIO(outer.read(inner_name))) as zf:
            yield zf


def check_recipes(entries):
    """The server set's crafting recipes against pack/recipe-clashes.toml."""
    recipes, mod_ids = {}, set(BUILTIN)
    with vanilla_files() as zf:
        read_recipes(zf, "minecraft", recipes, mod_ids)
    game = {rid: recipe for rid, (_, recipe) in recipes.items()}
    for m in entries:
        if file_type(m) == "mod":
            with zipfile.ZipFile(jar(m)) as zf:
                read_recipes(zf, m["slug"], recipes, mod_ids)
    clashes = recipe_clashes(recipes, mod_ids)
    accepted, problems = accepted_clashes()
    problems += clash_problems(clashes, accepted)
    for p in problems:
        print("  PROBLEM:", p)
    print(f"crafting recipes that take the same ingredients: {len(clashes)} clashes among {len(recipes)} recipes, "
          f"{len(problems)} problems")
    return check_lost_recipes(game, recipes, mod_ids) and not problems


# ---- Recipes of the game that a mod's copy takes away ----

OWN_DATA = os.path.join(ROOT, "mods", "cosmiocraft", "src", "main", "resources", "data")
# The recipe types that are one place to a player: both are made in the crafting grid.
STATIONS = {"minecraft:crafting_shaped": "minecraft:crafting", "minecraft:crafting_shapeless": "minecraft:crafting"}
STATION_NAMES = {"minecraft:crafting": "the crafting grid"}


def station(recipe):
    """Where a recipe is made: its type, and the crafting grid for both kinds of crafting recipe."""
    kind = str(recipe.get("type", ""))
    kind = kind if ":" in kind else "minecraft:" + kind
    return STATIONS.get(kind, kind)


def read_own_recipes(recipes, folder=OWN_DATA, label="cosmiocraft"):
    """Adds the recipes of the pack's own mod as its source has them (id -> (label, recipe)), over those of its
    released jar: what it gives back counts before its release."""
    for base, _, names in os.walk(folder):
        for name in names:
            path = os.path.join(base, name)
            found = re.fullmatch(r"([^/]+)/recipe/(.+)\.json", os.path.relpath(path, folder).replace(os.sep, "/"))
            if found:
                try:
                    with open(path, encoding="utf-8-sig") as f:
                        recipe = json.load(f)
                except (OSError, ValueError):
                    continue
                if isinstance(recipe, dict):
                    recipes[f"{found.group(1)}:{found.group(2)}"] = (label, recipe)


def unreadable_ingredients(recipe):
    """The ingredients of a recipe of the game's own kinds that the game can't read, as the file has them: an
    ingredient names an "item", a "tag" or, for one of NeoForge's kinds, its "type". The game leaves out a recipe
    with any other, with a line in the log that no player sees."""
    kind = str(recipe.get("type", ""))
    if kind.partition(":")[0] != "minecraft" and ":" in kind:
        return []
    key = recipe.get("key")
    values = list(key.values()) if isinstance(key, dict) else []
    for name in ("ingredient", "ingredients", "template", "base", "addition"):
        if name in recipe:
            values.append(recipe[name])
    bad = []
    while values:
        value = values.pop(0)
        if isinstance(value, list):
            values += value
        elif not isinstance(value, dict) or not any(isinstance(value.get(n), str) for n in ("item", "tag", "type")):
            bad.append(value)
    return bad


def unreadable_recipe_problems(recipes, mod_ids):
    """A problem for each recipe that loads with these mods and has an ingredient the game can't read."""
    problems = []
    for rid, (mod, recipe) in sorted(recipes.items()):
        conditions = recipe.get("neoforge:conditions")
        if any(condition_holds(c, mod_ids) is False for c in (conditions if isinstance(conditions, list) else [])):
            continue
        for value in unreadable_ingredients(recipe):
            problems.append(f"{mod}'s recipe {rid} has the ingredient {json.dumps(value)[:80]}, which the game can't "
                            f"read, so it leaves the recipe out. Ship it corrected under the same name in the "
                            f"CosmioCraft mod, which then loads after {mod} (neoforge.mods.toml)")
    return problems


def lost_recipes(game, recipes, mod_ids):
    """The game's recipes that a mod's copy takes away: [(recipe id, mod, item, where)] for every recipe of the
    game ("game": id -> recipe) under whose id a mod ships another ("recipes": id -> (label, recipe), the copies
    the game keeps), when no recipe that loads makes its item in the same place any more."""
    def loads(recipe):
        conditions = recipe.get("neoforge:conditions")
        return not any(condition_holds(c, mod_ids) is False
                       for c in (conditions if isinstance(conditions, list) else []))
    made = {(station(recipe), recipe_result(recipe)) for _, recipe in recipes.values() if loads(recipe)}
    return [(rid, recipes[rid][0], recipe_result(own), station(own)) for rid, own in sorted(game.items())
            if recipes[rid][0] != "minecraft" and recipe_result(own)
            and (station(own), recipe_result(own)) not in made]


def accepted_losses(name, keys, path=os.path.join(ROOT, "pack", "data-overrides.toml")):
    """The entries of one list of pack/data-overrides.toml for what a mod takes away and that stays lost
    ("lost_drop": a table and an item; "lost_recipe": a recipe). Returns the set of each entry's values for "keys",
    and what is wrong with the entries."""
    try:
        with open(path, "rb") as f:
            entries = tomllib.load(f).get(name, [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return set(), [f"pack/data-overrides.toml: {e}"]
    accepted, problems = set(), []
    needs = " and ".join(f"'{key}'" for key in keys + ("about",))
    for entry in entries:
        values = tuple(entry.get(key) for key in keys)
        if not all(isinstance(value, str) and value.strip() for value in values + (entry.get("about"),)):
            problems.append(f"pack/data-overrides.toml: a [[{name}]] entry needs {needs} ({str(values[0])[:40]})")
        elif values in accepted:
            problems.append(f"pack/data-overrides.toml: {' of '.join(reversed(values))} is listed twice under "
                            f"[[{name}]]")
        else:
            accepted.add(values)
    return accepted, problems


def lost_recipe_problems(lost, accepted):
    problems = [f"{mod} ships another recipe under the name of the game's {rid}, and nothing makes {item} in "
                f"{STATION_NAMES.get(where, 'a recipe of the type ' + where)} any more. Ship the game's recipe "
                f"again in the CosmioCraft mod under a name of its own, or list recipe {json.dumps(rid)} under "
                f"[[lost_recipe]] in pack/data-overrides.toml with a word about it"
                for rid, mod, item, where in lost if (rid,) not in accepted]
    still = {(rid,) for rid, _, _, _ in lost}
    problems += [f"pack/data-overrides.toml: {rid} is no longer a lost recipe: the entry is out of date"
                 for (rid,) in sorted(accepted - still)]
    return problems


def check_lost_recipes(game, recipes, mod_ids):
    """The game's recipes ("game": id -> recipe) against the copies the set keeps, with the pack's own mod as its
    source is."""
    recipes = dict(recipes)
    read_own_recipes(recipes)
    replaced = sum(1 for rid in game if recipes[rid][0] != "minecraft")
    lost = lost_recipes(game, recipes, mod_ids)
    accepted, problems = accepted_losses("lost_recipe", ("recipe",))
    problems += lost_recipe_problems(lost, accepted)
    unreadable = unreadable_recipe_problems(recipes, mod_ids)
    for p in problems + unreadable:
        print("  PROBLEM:", p)
    print(f"recipes of the game that mods' copies take away: {len(lost)} lost among {replaced} copies, "
          f"{len(problems)} problems")
    print(f"recipes with an ingredient the game can't read: {len(unreadable)} problems")
    return not problems and not unreadable


# Data files the game merges where several mods ship them: NeoForge's data maps and its list of loot modifiers. A
# copy that says "replace": true replaces the others all the same. (Tags merge too and are left out as a whole.)
MERGED = re.compile(r"data/[^/]+/data_maps/.+\.json|data/neoforge/loot_modifiers/global_loot_modifiers\.json")
GAME_TABLE = re.compile(r"data/minecraft/loot_table/(.+)\.json")


def read_data_files(zf, label, files, replacing, tables=None):
    """Adds a jar's data files (name -> {label: its checksum}), with the jars nested inside it, and to "replacing"
    the names in MERGED of which this jar's copy replaces the others. With "tables", the copies of the game's loot
    tables are kept too (name -> {label: the file's bytes})."""
    for info in zf.infolist():
        name = info.filename
        if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                read_data_files(inner, label, files, replacing, tables)
        elif name.startswith("data/") and not info.is_dir() and name.count("/") >= 3 and "/tags/" not in name:
            if MERGED.fullmatch(name):
                try:
                    content = json.loads(zf.read(name).decode("utf-8-sig", "replace"))
                except ValueError:
                    content = None
                if isinstance(content, dict) and content.get("replace") is True:
                    replacing.add(name)
            if tables is not None and GAME_TABLE.fullmatch(name):
                tables.setdefault(name, {})[label] = zf.read(name)
            files.setdefault(name, {})[label] = info.CRC


def replaced_files(files, replacing):
    """The data files of which the game keeps one mod's copy and drops another's: {(namespace, the mods that ship
    the file): [names]}, for every file that two or more ship with different content."""
    found = {}
    for name, copies in files.items():
        if len(set(copies.values())) < 2 or (MERGED.fullmatch(name) and name not in replacing):
            continue
        found.setdefault((name.split("/")[1], tuple(sorted(copies))), []).append(name)
    return found


def accepted_overrides(path=os.path.join(ROOT, "pack", "data-overrides.toml")):
    """pack/data-overrides.toml: the replaced files that were looked at. Returns a list of (namespace, the set of
    mods that may ship one file of it), and what is wrong with the file."""
    try:
        with open(path, "rb") as f:
            groups = tomllib.load(f).get("accepted", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return [], [f"pack/data-overrides.toml: {e}"]
    accepted, problems = [], []
    for group in groups:
        about, namespace, mods = group.get("about"), group.get("namespace"), group.get("mods")
        if (not isinstance(about, str) or not about.strip() or not isinstance(namespace, str) or not namespace
                or not isinstance(mods, list) or len(mods) < 2 or not all(isinstance(m, str) for m in mods)):
            problems.append(f"pack/data-overrides.toml: a group needs 'about', 'namespace' and two or more 'mods' "
                            f"({str(namespace)[:40]})")
        elif (namespace, set(mods)) in accepted:
            problems.append(f"pack/data-overrides.toml: {' and '.join(sorted(mods))} are listed twice for "
                            f"{namespace}")
        else:
            accepted.append((namespace, set(mods)))
    return accepted, problems


def override_problems(replaced, accepted):
    problems, used = [], set()
    for (namespace, mods), names in sorted(replaced.items()):
        entry = next((n for n, (space, allowed) in enumerate(accepted) if space == namespace and set(mods) <= allowed),
                     None)
        if entry is not None:
            used.add(entry)
            continue
        shown = ", ".join(name.split("/", 2)[2] for name in sorted(names)[:3])
        more = f" and {len(names) - 3} more" if len(names) > 3 else ""
        problems.append(f"{' and '.join(mods)} ship {len(names)} data file(s) of {namespace} under one name ({shown}"
                        f"{more}): the game keeps one copy and says nothing. Look at what each copy does, then list "
                        f"namespace {json.dumps(namespace)} with mods {json.dumps(list(mods))} in "
                        f"pack/data-overrides.toml with a word about it")
    for n, (space, allowed) in enumerate(accepted):
        if n not in used:
            problems.append(f"pack/data-overrides.toml: {' and '.join(sorted(allowed))} no longer ship a file of "
                            f"{space} under one name: the entry is out of date")
    return problems


def check_data_files(entries):
    """The server set's data files against pack/data-overrides.toml."""
    files, replacing, tables = {}, set(), {}
    with vanilla_files() as zf:
        read_data_files(zf, "minecraft", files, replacing, tables)
    for m in entries:
        if file_type(m) == "mod":
            with zipfile.ZipFile(jar(m)) as zf:
                read_data_files(zf, m["slug"], files, replacing, tables)
    replaced = replaced_files(files, replacing)
    accepted, problems = accepted_overrides()
    problems += override_problems(replaced, accepted)
    for p in problems:
        print("  PROBLEM:", p)
    print(f"data files that mods replace: {sum(len(names) for names in replaced.values())} files in "
          f"{len(replaced)} groups among {len(files)} files, {len(problems)} problems")
    kept = check_lost_drops(tables, entries)
    kept &= check_lost_spawns(entries)
    return kept and not problems


# ---- Drops a mod takes away: its copy of one of the game's loot tables, or its own kind of one of the game's mobs ----

BIOME_MODIFIER = re.compile(r"data/[^/]+/neoforge/biome_modifier/.+\.json")


def removed_spawns(modifier):
    """The mobs a biome modifier takes out of biomes' spawns: none for a modifier of another kind."""
    if not isinstance(modifier, dict) or modifier.get("type") != "neoforge:remove_spawns":
        return []
    mobs = modifier.get("entity_types")
    return [mob for mob in (mobs if isinstance(mobs, list) else [mobs]) if isinstance(mob, str)]


def spawn_changes(zf, removed, added, files=None):
    """Adds the mobs a jar's biome modifiers take out of biomes' spawns and those they put in, with the jars
    nested inside it; and to "files" each modifier that takes mobs out, its file's name -> the mobs."""
    def listed(value):
        return value if isinstance(value, list) else [] if value is None else [value]
    for name in zf.namelist():
        if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                spawn_changes(inner, removed, added, files)
        elif BIOME_MODIFIER.fullmatch(name):
            try:
                content = json.loads(zf.read(name).decode("utf-8-sig", "replace"))
            except ValueError:
                continue
            kind = content.get("type") if isinstance(content, dict) else None
            if kind == "neoforge:remove_spawns":
                removed.update(removed_spawns(content))
                if files is not None and removed_spawns(content):
                    files[name] = removed_spawns(content)
            elif kind == "neoforge:add_spawns":
                added.update(spawner["type"] for spawner in listed(content.get("spawners"))
                             if isinstance(spawner, dict) and isinstance(spawner.get("type"), str))


def kinds_of_game_mobs(removed, added):
    """{a mod's mob: the game's mob it is a kind of} for the mobs a mod adds to biomes' spawns that are named after
    a mob of the game its biome modifiers take out: "snowy_creeper" for "minecraft:creeper"."""
    return {mob: gone for gone in sorted(removed) if gone.startswith("minecraft:")
            for mob in sorted(added)
            if not mob.startswith("minecraft:") and mob.split(":", 1)[-1].endswith("_" + gone.split(":", 1)[1])}

def build_sources():
    """tools/build-sources.py, for how it reads loot tables and the loot modifiers that add to them."""
    spec = importlib.util.spec_from_file_location("build_sources", os.path.join(TOOLS, "build-sources.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def lost_drops(game, copies, added):
    """What mods' copies of the game's loot tables give no longer: [(table, mod, item)] for every item of the
    game's own table ("game": table id -> items) that a mod's copy lacks ("copies": table id -> {mod: items}) and
    that no loot modifier adds to the table ("added": table id -> items)."""
    return [(table, mod, item)
            for table, by_mod in sorted(copies.items()) for mod, items in sorted(by_mod.items())
            for item in sorted(game.get(table, set()) - items - added.get(table, set()))]


def lost_drop_problems(lost, accepted, kinds=None):
    """A problem for each lost drop that is not accepted, and for each accepted one that is no longer lost.
    "kinds": the tables that are a mod's own kind of one of the game's mobs, table id -> the game's mob."""
    def what(table, mod, item):
        gone = (kinds or {}).get(table)
        if gone:
            return (f"{mod}'s {table.replace(':entities/', ':', 1)} is a kind of the game's {gone}, which the mod's "
                    f"biome modifiers take out of biomes' spawns, and its loot table {table} does not give {item}, "
                    f"which the game's own mob drops")
        return (f"{mod} ships its own copy of the loot table {table}, and it no longer gives {item}, which the "
                f"game's own table gives")
    problems = [f"{what(table, mod, item)}. Give it back with an \"add_table\" loot modifier in the CosmioCraft "
                f"mod, or list table {json.dumps(table)} and item {json.dumps(item)} under [[lost_drop]] in "
                f"pack/data-overrides.toml with a word about it"
                for table, mod, item in lost if (table, item) not in accepted]
    still = {(table, item) for table, _, item in lost}
    problems += [f"pack/data-overrides.toml: {item} of {table} is no longer a lost drop: the entry is out of date"
                 for table, item in sorted(accepted - still)]
    return problems


def check_lost_drops(tables, entries):
    """The game's loot tables that a mod of the server's set ships a copy of ("tables": name -> {label: bytes}),
    and the mods' own kinds of the game's mobs, item by item."""
    tool = build_sources()
    data = tool.read_pack()
    added = {table: set().union(*(tool.table_items(data.tables[extra], data.tables, (extra,))
                                  for extra in extras if extra in data.tables))
             for table, extras in tool.added_tables(data).items()}
    game, copies = {}, {}
    for name, by_label in tables.items():
        if "minecraft" in by_label and len(by_label) > 1:
            table = "minecraft:" + GAME_TABLE.fullmatch(name).group(1)
            items = {label: tool.table_items(tool.parse(raw), data.tables, (table,))
                     for label, raw in by_label.items()}
            game[table] = items.pop("minecraft")
            copies[table] = items
    copied = sum(len(by_mod) for by_mod in copies.values())
    kinds = {}
    for m in entries:
        if file_type(m) == "mod":
            removed, put_in = set(), set()
            with zipfile.ZipFile(jar(m)) as zf:
                spawn_changes(zf, removed, put_in)
            for mob, gone in kinds_of_game_mobs(removed, put_in).items():
                table, own = (mob.replace(":", ":entities/", 1) for mob in (mob, gone))
                raw = tables.get(f"data/minecraft/loot_table/{own.split(':', 1)[1]}.json", {}).get("minecraft")
                if raw is not None:
                    game[table] = tool.table_items(tool.parse(raw), data.tables, (own,))
                    copies[table] = {m["slug"]: tool.table_items(data.tables.get(table), data.tables, (table,))}
                    kinds[table] = gone
    lost = lost_drops(game, copies, added)
    accepted, problems = accepted_losses("lost_drop", ("table", "item"))
    problems += lost_drop_problems(lost, accepted, kinds)
    for p in problems:
        print("  PROBLEM:", p)
    print(f"drops that mods take away: {len(lost)} lost among {copied} copies of the game's loot tables and "
          f"{len(kinds)} kinds of the game's mobs, {len(problems)} problems")
    return not problems


# ---- Mobs of the game that a mod takes out of biomes' spawns ----

OWN_TEMPLATE = os.path.join(ROOT, "mods", "cosmiocraft", "src", "main", "templates", "META-INF", "neoforge.mods.toml")


def own_data_file(name, folder=OWN_DATA):
    """The file of the pack's own mod with a jar's data file's name ("data/<namespace>/..."), as its source has it:
    its JSON, or None where the mod has no such file."""
    try:
        with open(os.path.join(folder, *name.split("/")[1:]), encoding="utf-8-sig") as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def loads_after(path=OWN_TEMPLATE):
    """The mod ids the pack's own mod loads after, by the dependencies of its neoforge.mods.toml."""
    try:
        with open(path, encoding="utf-8") as f:
            blocks = f.read().split("[[dependencies")[1:]
    except OSError:
        return set()
    return {found.group(1) for block in blocks if re.search(r'ordering\s*=\s*"AFTER"', block)
            for found in [re.search(r'modId\s*=\s*"([^"]+)"', block)] if found}


def lost_spawns(removals, cancelled, after):
    """What is left of the mobs of the game that mods' biome modifiers take out of biomes' spawns. "removals":
    [(modifier id, mod, the mod's ids, mob)], without the mobs the mod adds kinds of; "cancelled": the modifier
    ids that the pack's own mod ships a file for, each -> the mobs its file still takes out; "after": the mod ids
    the pack's own mod loads after. Returns the lost ones, [(modifier id, mod, mob)], and the modifiers that are
    cancelled only once the pack's own mod loads after their mod, [(modifier id, mod)]."""
    lost, unordered = [], []
    for modifier, mod, ids, mob in sorted(removals):
        if modifier not in cancelled or mob in cancelled[modifier]:
            lost.append((modifier, mod, mob))
        elif not set(ids) & after and (modifier, mod) not in unordered:
            unordered.append((modifier, mod))
    return lost, unordered


def lost_spawn_problems(lost, unordered, accepted):
    problems = [f"{mod}'s biome modifier {modifier} takes {mob} out of biomes' spawns, and the mod adds no kind of "
                f"that mob in its place. Cancel it in the CosmioCraft mod with a file of the same name of the type "
                f"\"neoforge:none\", loading after {mod}, or list modifier {json.dumps(modifier)} and mob "
                f"{json.dumps(mob)} under [[lost_spawn]] in pack/data-overrides.toml with a word about it"
                for modifier, mod, mob in lost if (modifier, mob) not in accepted]
    problems += [f"the CosmioCraft mod ships a file for {mod}'s biome modifier {modifier}, which the game keeps only "
                 f"if the mod loads after {mod}: add that mod with ordering=\"AFTER\" to the dependencies in "
                 f"mods/cosmiocraft/src/main/templates/META-INF/neoforge.mods.toml" for modifier, mod in unordered]
    still = {(modifier, mob) for modifier, _, mob in lost}
    problems += [f"pack/data-overrides.toml: {mob} of {modifier} is no longer a lost spawn: the entry is out of date"
                 for modifier, mob in sorted(accepted - still)]
    return problems


def check_lost_spawns(entries):
    """The biome modifiers of the server's set that take mobs of the game out of biomes' spawns, against the files
    of the pack's own mod, as its source has them, that cancel them."""
    removals, cancelled = [], {}
    for m in entries:
        if file_type(m) != "mod":
            continue
        removed, put_in, files = set(), set(), {}
        with zipfile.ZipFile(jar(m)) as zf:
            spawn_changes(zf, removed, put_in, files)
            ids = ()
            if files and "META-INF/neoforge.mods.toml" in zf.namelist():
                ids = tuple(sorted(mod_ids_of(zf.read("META-INF/neoforge.mods.toml").decode("utf-8", "replace"))))
        replaced = set(kinds_of_game_mobs(removed, put_in).values())
        for name, mobs in files.items():
            parts = name.split("/")
            modifier = f"{parts[1]}:{'/'.join(parts[4:])[:-len('.json')]}"
            own = own_data_file(name)
            if own is not None and m["slug"] != "cosmiocraft":
                cancelled[modifier] = removed_spawns(own)
            removals += [(modifier, m["slug"], ids, mob) for mob in mobs
                         if mob.startswith("minecraft:") and mob not in replaced]
    lost, unordered = lost_spawns(removals, cancelled, loads_after())
    accepted, problems = accepted_losses("lost_spawn", ("modifier", "mob"))
    problems += lost_spawn_problems(lost, unordered, accepted)
    for p in problems:
        print("  PROBLEM:", p)
    print(f"mobs of the game that mods take out of biomes' spawns without a kind of their own: {len(removals)}, "
          f"{len(removals) - len(lost)} that the CosmioCraft mod brings back, {len(problems)} problems")
    return not problems


# ---- Data under folder names the game no longer reads ----

# The data folders that got a new name in 1.21, old name -> the name the game reads. A file under the old name is
# skipped without a line in any log.
RENAMED_FOLDERS = {
    "loot_tables": "loot_table", "structures": "structure", "recipes": "recipe", "advancements": "advancement",
    "functions": "function", "predicates": "predicate", "item_modifiers": "item_modifier",
    "tags/items": "tags/item", "tags/blocks": "tags/block", "tags/entity_types": "tags/entity_type",
    "tags/fluids": "tags/fluid", "tags/game_events": "tags/game_event", "tags/functions": "tags/function",
}
DATA_FILE = re.compile(r"data/([^/]+)/(.+)")


def tag_entries(raw):
    """The entries of a tag file: ids and "#tags", whether written as text or as {"id": ..., "required": ...}."""
    try:
        values = json.loads(raw.decode("utf-8-sig", "replace")).get("values", [])
    except (ValueError, AttributeError):
        return set()
    return {v if isinstance(v, str) else str(v.get("id", "")) for v in values if isinstance(v, (str, dict))}


def read_renamed(zf, label, old, read):
    """Adds a jar's files under an old folder name to "old" ((label, name) -> its tag entries, or None for a file
    that is no tag), and to "read" what the game reads: name -> the entries of every copy of a tag, or an empty
    set for another file. Jars nested inside it count as its own."""
    for name in zf.namelist():
        if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                read_renamed(inner, label, old, read)
            continue
        found = DATA_FILE.fullmatch(name)
        if not found or name.endswith("/"):
            continue
        rest = found.group(2)
        for before, now in RENAMED_FOLDERS.items():
            tag = before.startswith("tags/") and name.endswith(".json")
            if rest.startswith(before + "/"):
                old[(label, name)] = tag_entries(zf.read(name)) if tag else None
            elif rest.startswith(now + "/"):
                read.setdefault(name, set()).update(tag_entries(zf.read(name)) if tag else ())


def unread_data(old, read):
    """The files under an old folder name that the game loses: {label: {name: what is lost}}. A tag is lost by the
    entries that no copy of it under the new name has, in any mod, since tags merge; another file is lost when no
    mod has it under the new name."""
    lost = {}
    for (label, name), entries in sorted(old.items()):
        found = DATA_FILE.fullmatch(name)
        before = next(b for b in RENAMED_FOLDERS if found.group(2).startswith(b + "/"))
        now = f"data/{found.group(1)}/{RENAMED_FOLDERS[before]}{found.group(2)[len(before):]}"
        if entries is None:
            if now not in read:
                lost.setdefault(label, {})[name] = "the game reads no file of that name"
        elif entries - read.get(now, set()):
            missing = sorted(entries - read.get(now, set()))
            more = f" and {len(missing) - 3} more" if len(missing) > 3 else ""
            lost.setdefault(label, {})[name] = f"the tag lacks {', '.join(missing[:3])}{more}"
    return lost


def accepted_unread(path=os.path.join(ROOT, "pack", "unread-data.toml")):
    """pack/unread-data.toml: the lost files that were looked at. Returns a dict of mod -> its files, and what is
    wrong with the file."""
    try:
        with open(path, "rb") as f:
            groups = tomllib.load(f).get("accepted", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/unread-data.toml: {e}"]
    accepted, problems = {}, []
    for group in groups:
        about, mod, files = group.get("about"), group.get("mod"), group.get("files")
        if (not isinstance(about, str) or not about.strip() or not isinstance(mod, str) or not mod
                or not isinstance(files, list) or not files or not all(isinstance(f, str) for f in files)):
            problems.append(f"pack/unread-data.toml: a group needs 'about', 'mod' and one or more 'files' "
                            f"({str(mod)[:40]})")
        else:
            accepted.setdefault(mod, set()).update(files)
    return accepted, problems


def unread_problems(lost, accepted):
    """The lost files against the accepted list."""
    problems = []
    for label, files in sorted(lost.items()):
        for name, what in sorted(files.items()):
            if name not in accepted.get(label, ()):
                problems.append(f"{label}: {name} is in a folder the game no longer reads ({what}). A copy under "
                                f"the name the game reads, in the CosmioCraft mod, restores it, or "
                                f"pack/unread-data.toml lists it")
    for label, files in sorted(accepted.items()):
        for name in sorted(files):
            if name not in lost.get(label, {}):
                problems.append(f"pack/unread-data.toml lists {name} for {label}, which is no longer lost: take it "
                                f"out")
    return problems


def check_unread_data(entries):
    """The server set's data files under old folder names against pack/unread-data.toml."""
    old, read = {}, {}
    with vanilla_files() as zf:
        read_renamed(zf, "minecraft", old, read)
    for m in entries:
        if file_type(m) == "mod":
            with zipfile.ZipFile(jar(m)) as zf:
                read_renamed(zf, m["slug"], old, read)
    lost = unread_data(old, read)
    accepted, problems = accepted_unread()
    problems += unread_problems(lost, accepted)
    for p in problems:
        print("  PROBLEM:", p)
    print(f"data files under folder names the game no longer reads: {len(old)} files, "
          f"{sum(len(files) for files in lost.values())} that the game loses, {len(problems)} problems")
    return not problems


# ---- The world's data: loot tables that structures name, ores, and the mobs of modded dimensions ----

LOOT_TABLE = re.compile(r"data/([^/]+)/loot_table/(.+)\.json")
STRUCTURE = re.compile(r"data/([^/]+)/structure/(.+)\.nbt")
BLOCK_TAG = re.compile(r"data/([^/]+)/tags/block/(.+)\.json")
BLOCK_STATE = re.compile(r"assets/([^/]+)/blockstates/([^/]+)\.json")
# A mod that makes its dimension in code ships no dimension file, only the dimension's type.
DIMENSION = re.compile(r"data/([^/]+)/dimension(?:_type)?/.+\.json")
BIOME = re.compile(r"data/([^/]+)/worldgen/biome/.+\.json")
BIOME_MODIFIER = re.compile(r"data/[^/]+/neoforge/biome_modifier/.+\.json")
# The block tag that Veinmine's ore group works on (the CosmioCraft mod adds to it what mods leave out).
ORES = "c:ores"
# Blocks that are named or tagged like an ore and are none: they stay outside the tag on purpose.
NOT_ORES = set()
# The CosmioCraft mod's biome modifier that keeps a dimension to the mobs of its own mods.
OWN_SPAWNS = "cosmiocraft:own_spawns"
# A text value in NBT: its tag (8), the length of its name and the name, then the length of the text and the text.
# These are the names under which a chest, a chest minecart and a vault keep their loot table, and a trial spawner
# the table of what it drops on players while it is ominous.
NAMED_TABLE = re.compile(rb"\x08\x00(?:\x09LootTable|\x0aloot_table|\x1aitems_to_drop_when_ominous)(..)", re.S)
# A trial spawner's rewards: a list (9) of compounds (10), its length, and in each compound the table as "data".
EJECTED = re.compile(rb"\x09\x00\x14loot_tables_to_eject\x0a(....)", re.S)
EJECTED_TABLE = re.compile(rb"\x08\x00\x04data(..)", re.S)
# How far past one reward the next is looked for: a reward is its table's name and a weight.
EJECTED_REACH = 400


def nbt_text(piece, found):
    """The text value whose length the match's group holds and which follows the match, and where it ends."""
    end = found.end() + struct.unpack(">H", found.group(1))[0]
    return piece[found.end():end].decode("utf-8", "replace"), end


def named_loot_tables(piece):
    """The loot tables a structure piece (unpacked NBT) names, wherever they sit in it. The bytes are searched, not
    read as a tree: the server set's pieces with loot are a gigabyte unpacked."""
    for found in NAMED_TABLE.finditer(piece):
        table = nbt_text(piece, found)[0]
        if table:
            yield table if ":" in table else "minecraft:" + table
    for rewards in EJECTED.finditer(piece):
        at = rewards.end()
        for _ in range(struct.unpack(">i", rewards.group(1))[0]):
            found = EJECTED_TABLE.search(piece, at, at + EJECTED_REACH)
            if not found:
                break
            table, at = nbt_text(piece, found)
            if table:
                yield table if ":" in table else "minecraft:" + table


def new_world():
    """What read_world gathers. tables: id -> the load conditions of each copy. named: table -> the (label, piece)
    pairs that name it. tags: block tag -> its entries. blocks: block -> the label of its jar. dimensions:
    namespace -> label. biomes: namespaces. own: the (file, biomes_of, mobs_of) of each OWN_SPAWNS modifier."""
    return {"tables": {}, "named": {}, "tags": {}, "blocks": {}, "dimensions": {}, "biomes": set(), "own": []}


def read_world(zf, label, world, mod_ids):
    """Adds what a jar says about the world, with the jars nested inside it."""
    for name in zf.namelist():
        if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
            with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                read_world(inner, label, world, mod_ids)
            continue
        if name == "META-INF/neoforge.mods.toml":
            mod_ids.update(mod_ids_of(zf.read(name).decode("utf-8", "replace")))
            continue
        found = BLOCK_STATE.fullmatch(name)
        if found:
            world["blocks"].setdefault(f"{found.group(1)}:{found.group(2)}", label)
            continue
        if not name.startswith("data/"):
            continue
        found = LOOT_TABLE.fullmatch(name)
        if found:
            raw, conditions = zf.read(name), []
            if b"neoforge:conditions" in raw:
                try:
                    conditions = json.loads(raw.decode("utf-8-sig", "replace")).get("neoforge:conditions") or []
                except (ValueError, AttributeError):
                    pass
            world["tables"].setdefault(f"{found.group(1)}:{found.group(2)}", []).append(conditions)
            continue
        found = STRUCTURE.fullmatch(name)
        if found:
            raw = zf.read(name)
            try:
                raw = gzip.decompress(raw)
            except OSError:
                pass
            for table in named_loot_tables(raw):
                world["named"].setdefault(table, set()).add((label, f"{found.group(1)}:{found.group(2)}"))
            continue
        found = BLOCK_TAG.fullmatch(name)
        if found:
            try:
                tag = json.loads(zf.read(name).decode("utf-8-sig", "replace"))
            except ValueError:
                continue
            entries = world["tags"].setdefault(f"{found.group(1)}:{found.group(2)}", [])
            if tag.get("replace") is True:
                entries.clear()
            entries += [v.get("id", "") if isinstance(v, dict) else v for v in tag.get("values", [])]
            continue
        found = DIMENSION.fullmatch(name)
        if found:
            world["dimensions"].setdefault(found.group(1), label)
            continue
        found = BIOME.fullmatch(name)
        if found:
            world["biomes"].add(found.group(1))
            continue
        if BIOME_MODIFIER.fullmatch(name):
            raw = zf.read(name)
            if OWN_SPAWNS.encode() in raw:
                try:
                    modifier = json.loads(raw.decode("utf-8-sig", "replace"))
                except ValueError:
                    continue
                if modifier.get("type") == OWN_SPAWNS:
                    world["own"].append((name, modifier.get("biomes_of") or [], modifier.get("mobs_of") or []))


def accepted_missing_loot(path=os.path.join(ROOT, "pack", "missing-loot.toml")):
    """pack/missing-loot.toml: the missing loot tables that were looked at. Returns a dict of mod -> its tables,
    and what is wrong with the file."""
    try:
        with open(path, "rb") as f:
            groups = tomllib.load(f).get("accepted", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/missing-loot.toml: {e}"]
    accepted, problems = {}, []
    for group in groups:
        about, mod, tables = group.get("about"), group.get("mod"), group.get("tables")
        if (not isinstance(about, str) or not about.strip() or not isinstance(mod, str) or not mod
                or not isinstance(tables, list) or not tables or not all(isinstance(t, str) for t in tables)):
            problems.append(f"pack/missing-loot.toml: a group needs 'about', 'mod' and one or more 'tables' "
                            f"({str(mod)[:40]})")
        else:
            accepted.setdefault(mod, set()).update(tables)
    return accepted, problems


def loot_problems(world, mod_ids, accepted):
    """The loot tables that structure pieces name and no mod has, against the accepted list. A table is there when
    one of its copies loads: a condition the mod ids don't decide counts as met."""
    have = {table for table, copies in world["tables"].items()
            if any(all(condition_holds(c, mod_ids) is not False for c in conditions) for conditions in copies)}
    problems, missing = [], {}
    for table, pieces in world["named"].items():
        if table not in have:
            for label, piece in pieces:
                missing.setdefault((label, table), []).append(piece)
    for (label, table), pieces in sorted(missing.items()):
        if table not in accepted.get(label, ()):
            more = f" and {len(pieces) - 1} more" if len(pieces) > 1 else ""
            problems.append(f"{label}: the structure piece {sorted(pieces)[0]}{more} names the loot table {table}, "
                            f"which no mod has: what rolls it gets nothing. A stand-in in the CosmioCraft mod fills it, or "
                            f"pack/missing-loot.toml lists it")
    for label, tables in sorted(accepted.items()):
        for table in sorted(tables):
            if (label, table) not in missing:
                problems.append(f"pack/missing-loot.toml lists {table} for {label}, which is no longer missing: "
                                f"take it out")
    return problems, len(missing)


def tag_blocks(tags, tag, seen=()):
    """The blocks of a block tag, through the tags it names."""
    found = set()
    for entry in tags.get(tag, ()):
        if entry.startswith("#"):
            if entry[1:] not in seen:
                found |= tag_blocks(tags, entry[1:], seen + (tag,))
        elif entry:
            found.add(entry)
    return found


def ore_problems(world):
    """The set's blocks that are named as an ore (..._ore, ore_...) or sit in a tag named for ores, and are outside
    the tag that Veinmine reads. Only blocks a jar of the set has: tags also name blocks of mods the pack lacks."""
    ores = tag_blocks(world["tags"], ORES)
    like = {b for b in world["blocks"] if re.search(r"(^|_)ore($|_)", b.split(":", 1)[1])}
    for tag in world["tags"]:
        if re.search(r"(^|/)ores(/|$)|_ores$", tag.split(":", 1)[1]):
            like |= tag_blocks(world["tags"], tag) & set(world["blocks"])
    outside = sorted(like - ores - NOT_ORES)
    return [f"{world['blocks'][block]}: {block} is named or tagged as an ore and is outside the block tag {ORES}, "
            f"so Veinmine takes it one block at a time. The CosmioCraft mod's data/c/tags/block/ores.json adds it, "
            f"or NOT_ORES in tools/check-mods.py lists it" for block in outside], len(ores & set(world["blocks"]))


def dimension_problems(world, mod_ids):
    """Every dimension a mod adds is kept to its own mobs by one of the CosmioCraft mod's OWN_SPAWNS modifiers, and
    each of those names biomes and mobs that the set has."""
    problems = []
    covered = {namespace for _, biomes_of, _ in world["own"] for namespace in biomes_of}
    for namespace, label in sorted(world["dimensions"].items()):
        if namespace != "minecraft" and namespace not in covered:
            problems.append(f"{label} adds a dimension under {namespace}, and no {OWN_SPAWNS} biome modifier of the "
                            f"CosmioCraft mod names it in biomes_of: other mods' mobs spawn there")
    for name, biomes_of, mobs_of in world["own"]:
        for namespace in biomes_of:
            if namespace not in world["biomes"]:
                problems.append(f"{name}: biomes_of names {namespace}, and the set has no biome of it")
        for namespace in mobs_of:
            if namespace not in mod_ids:
                problems.append(f"{name}: mobs_of names {namespace}, and the set has no mod of that id")
    return problems


def universal_jar(manifest):
    """NeoForge's own data (the tags mods share), from the library list in its installer, which has its checksum."""
    with zipfile.ZipFile(installer(manifest)) as zf:
        libraries = json.loads(zf.read("install_profile.json"))["libraries"]
    for library in libraries:
        if library["name"].endswith(":universal"):
            artifact = library["downloads"]["artifact"]
            return fetch(artifact["url"], os.path.join(CACHE, os.path.basename(artifact["path"])), "sha1",
                         artifact["sha1"], "NeoForge's data")
    sys.exit("NeoForge's installer lists no universal jar")


def check_world(entries, manifest):
    """The server set's world data: loot tables against pack/missing-loot.toml, ores, and modded dimensions."""
    world, mod_ids = new_world(), set(BUILTIN)
    with vanilla_files() as zf:
        read_world(zf, "minecraft", world, mod_ids)
    with zipfile.ZipFile(universal_jar(manifest)) as zf:
        read_world(zf, "neoforge", world, mod_ids)
    for m in entries:
        if file_type(m) == "mod":
            with zipfile.ZipFile(jar(m)) as zf:
                read_world(zf, m["slug"], world, mod_ids)
    accepted, problems = accepted_missing_loot()
    loot, missing = loot_problems(world, mod_ids, accepted)
    problems += loot
    ores, in_tag = ore_problems(world)
    dimensions = dimension_problems(world, mod_ids)
    for p in problems + ores + dimensions:
        print("  PROBLEM:", p)
    print(f"loot tables that structure pieces name: {len(world['named'])} tables, {missing} that no mod has, "
          f"{len(problems)} problems")
    print(f"ores: {in_tag} blocks of the set in {ORES}, {len(ores)} outside")
    print(f"dimensions that mods add: {len(world['dimensions']) - ('minecraft' in world['dimensions'])} namespaces, "
          f"{len(world['own'])} files of the CosmioCraft mod that keep one to its own mobs, {len(dimensions)} problems")
    return not problems and not ores and not dimensions


def vkey(v):
    """Sort key close to Maven's: 1.0 == 1, and 1.2-beta < 1.2 (pre-release qualifiers sort before the release)."""
    rel, _, qual = v.split("+")[0].lower().partition("-")
    nums = [int(p) if p.isdigit() else 0 for p in re.split(r"[._]", rel)]
    while nums and nums[-1] == 0:
        nums.pop()
    if qual in ("", "release", "final", "ga"):
        rank = 1
    elif re.match(r"(alpha|beta|a\d|b\d|rc|cr|pre|snapshot|m\d)", qual):
        rank = 0
    else:
        rank = 2
    return (nums, rank, [int(x) for x in re.findall(r"\d+", qual)])


def in_range(version, spec):
    """Maven version ranges as NeoForge uses them. A bare version or empty spec matches anything."""
    spec = spec.replace(" ", "")
    if spec in ("", "*") or not spec.startswith(("[", "(")):
        return True
    for low_inc, low, comma, high, high_inc in re.findall(r"([\[(])([^,\])]*)(,?)([^\])]*)([\])])", spec):
        if not comma:                                     # [1.2] = exactly 1.2
            if vkey(version) == vkey(low):
                return True
            continue
        low, high = ("" if low == "*" else low), ("" if high == "*" else high)
        ok = True
        if low:
            ok &= vkey(version) >= vkey(low) if low_inc == "[" else vkey(version) > vkey(low)
        if high:
            ok &= vkey(version) <= vkey(high) if high_inc == "]" else vkey(version) < vkey(high)
        if ok:
            return True
    return False


def search_bar_reach(zf, owns, reaches):
    """What the classes of a jar, nested jars included, have to do with recipe viewers' search bars (SEARCH_BARS):
    adds to "owns" each viewer whose own class the jar has, and to "reaches" each viewer whose search text a class
    reads or writes, with the name of one such class."""
    for info in zf.infolist():
        name = info.filename
        if name.endswith(".jar"):
            try:
                with zipfile.ZipFile(io.BytesIO(zf.read(info))) as inner:
                    search_bar_reach(inner, owns, reaches)
            except zipfile.BadZipFile:
                pass
        elif name.endswith(".class"):
            body = None
            for viewer, (owner, methods) in SEARCH_BARS.items():
                if name == owner + ".class":
                    owns.add(viewer)
                elif viewer not in reaches:
                    body = zf.read(info) if body is None else body
                    if owner.encode() in body and any(method in body for method in methods):
                        reaches[viewer] = name[:-len(".class")]


def search_ties(entries):
    """{slug: {viewer: class}}: the mods of a set that reach a search bar which a file of the set owns. A file that
    owns a search bar itself (EMI, and TooManyRecipeViewers for JEI's) is a viewer and not looked at further, and a
    viewer the set doesn't have (REI) has no search bar to reach."""
    owned, reached = set(), {}
    for m in entries:
        if file_type(m) != "mod":
            continue
        owns, reaches = set(), {}
        with zipfile.ZipFile(jar(m)) as zf:
            search_bar_reach(zf, owns, reaches)
        owned |= owns
        if reaches and not owns:
            reached[m["slug"]] = reaches
    ties = {slug: {viewer: name for viewer, name in reaches.items() if viewer in owned}
            for slug, reaches in reached.items()}
    return {slug: reaches for slug, reaches in ties.items() if reaches}


def accepted_search_ties(path=os.path.join(ROOT, "pack", "search-bars.toml")):
    """The entries of pack/search-bars.toml: {mod's slug: the setting that keeps its search to itself, as (file,
    section, key, value), or None for a mod that has none}, and what is wrong with the entries."""
    try:
        with open(path, "rb") as f:
            entries = tomllib.load(f).get("tie", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/search-bars.toml: {e}"]
    accepted, problems = {}, []
    for entry in entries:
        mod = entry.get("mod")
        setting = tuple(entry.get(key) for key in SEARCH_SETTING)
        if not all(isinstance(value, str) and value.strip() for value in (mod, entry.get("about"))):
            problems.append(f"pack/search-bars.toml: a [[tie]] entry needs 'mod' and 'about' ({str(mod)[:40]})")
        elif any(value is not None for value in setting) and not all(
                isinstance(value, str) and value.strip() for value in setting):
            problems.append(f"pack/search-bars.toml: {mod} names a setting in part; 'file', 'section', 'key' and "
                            f"'value' go together")
        elif mod in accepted:
            problems.append(f"pack/search-bars.toml: {mod} is listed twice under [[tie]]")
        else:
            accepted[mod] = setting if setting[0] is not None else None
    return accepted, problems


def search_tie_problems(ties, accepted, settings):
    problems = []
    for slug, reaches in sorted(ties.items()):
        if slug not in accepted:
            how = ", ".join(f"{viewer}'s in {name.rsplit('/', 1)[-1]}" for viewer, name in sorted(reaches.items()))
            problems.append(f"{slug} reads or writes the recipe viewer's search bar ({how}), so a search typed in its "
                            f"own window can show in EMI's bar as well. Find the setting that keeps its search to "
                            f"itself, set it in pack/settings.json, and list the mod under [[tie]] in "
                            f"pack/search-bars.toml")
    client = {tuple(s.get(key) for key in SEARCH_SETTING[:3]): s.get("value") for s in settings.get("client", [])}
    for slug, setting in sorted(accepted.items()):
        if slug not in ties:
            problems.append(f"pack/search-bars.toml: {slug} no longer reaches a recipe viewer's search bar: the "
                            f"entry is out of date")
        elif setting and client.get(setting[:3]) != setting[3]:
            has = client.get(setting[:3])
            problems.append(f"pack/search-bars.toml: {slug} keeps its search to itself with {setting[2]} = "
                            f"{setting[3]} under [{setting[1]}] of {setting[0]}, and pack/settings.json "
                            + (f"sets it to {has}" if has is not None else "doesn't set it") + " in players' games")
    return problems


def check_search_bars(entries, settings):
    """No mod of the players' set copies a search typed in its own window into EMI's search bar unseen."""
    ties = search_ties(entries)
    accepted, problems = accepted_search_ties()
    problems += search_tie_problems(ties, accepted, settings)
    for p in problems:
        print(f"  PROBLEM: {p}")
    print(f"search bars that reach the recipe viewer's: {len(ties)} mods, {len(problems)} problems")
    return not problems


# A layout file of the kind Applied Energistics 2 and its add-ons draw their windows from.
LAYOUT_FILE = re.compile(r"assets/[^/]+/screens/.+\.json")
EDGES = ("left", "right", "top", "bottom")
# The game's interface is never narrower than this many units, so a part that stands farther from an edge of its
# window is off the smallest screen whatever the window's size. The CosmioCraft mod's classes that set such a part
# back go by the same number (FAR in integration/Ae2ViewCells.java).
FAR = 320
OWN_JAVA = os.path.join(ROOT, "mods", "cosmiocraft", "src", "main", "java", "io", "github", "cosmiobeans",
                        "cosmiocraft")
OWN_CODE = tuple(os.path.join(ROOT, "mods", name, "src", "main", "java") for name in ("cosmiocraft", "cosmiocraft_server"))
# A class by its full name between quotes, as code writes it to find a class it doesn't compile against.
CLASS_IN_TEXT = re.compile(r'"([a-z]\w*(?:\.[a-z]\w*)+\.[A-Z][\w$]*)"')
GAME_PACKAGES = ("net.minecraft.", "net.neoforged.", "com.mojang.", "org.lwjgl.", "io.github.cosmiobeans.")


def far_places(document, path=()):
    """{a part's dotted name: (edge, distance)} for the parts of a layout file that stand more than FAR units from
    an edge of their window."""
    out = {}
    if isinstance(document, dict):
        for edge in EDGES:
            value = document.get(edge)
            if isinstance(value, (int, float)) and not isinstance(value, bool) and abs(value) > FAR:
                out.setdefault(".".join(path), (edge, value))
        for key, value in document.items():
            out.update(far_places(value, path + (str(key),)))
    elif isinstance(document, list):
        for i, value in enumerate(document):
            out.update(far_places(value, path + (str(i),)))
    return out


def far_parts(zf, found):
    """Adds {(file, part): (edge, distance)} to "found" for the layout files of a jar, nested jars included, and
    returns how many layout files it read."""
    files = 0
    for info in zf.infolist():
        name = info.filename
        if name.endswith(".jar"):
            try:
                with zipfile.ZipFile(io.BytesIO(zf.read(info))) as inner:
                    files += far_parts(inner, found)
            except zipfile.BadZipFile:
                pass
        elif LAYOUT_FILE.fullmatch(name):
            try:
                document = json.loads(zf.read(info).decode("utf-8-sig"))
            except (ValueError, UnicodeDecodeError):
                continue
            files += 1
            for part, place in far_places(document).items():
                found[(name, part)] = place
    return files


def accepted_window_parts(path=os.path.join(ROOT, "pack", "window-parts.toml")):
    """The entries of pack/window-parts.toml: {(mod's slug, file, part): the class of the CosmioCraft mod that sets
    the part back, as a path below its package, or None for a part that is left where it is}, and what is wrong
    with the entries."""
    try:
        with open(path, "rb") as f:
            entries = tomllib.load(f).get("part", [])
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/window-parts.toml: {e}"]
    accepted, problems = {}, []
    for entry in entries:
        key = tuple(entry.get(name) for name in ("mod", "file", "part"))
        fixed_by = entry.get("fixed_by")
        if not all(isinstance(value, str) and value.strip() for value in key + (entry.get("about"),)):
            problems.append(f"pack/window-parts.toml: a [[part]] entry needs 'mod', 'file', 'part' and 'about' "
                            f"({str(key[0])[:40]})")
        elif fixed_by is not None and not (isinstance(fixed_by, str) and fixed_by.endswith(".java")):
            problems.append(f"pack/window-parts.toml: {key[0]}'s {key[2]} needs a Java file of the CosmioCraft mod "
                            f"as 'fixed_by', or none")
        elif key in accepted:
            problems.append(f"pack/window-parts.toml: {key[0]}'s {key[2]} is listed twice under [[part]]")
        else:
            accepted[key] = fixed_by
    return accepted, problems


def window_part_problems(found, accepted, own_java=OWN_JAVA):
    problems = []
    for (slug, file, part), (edge, distance) in sorted(found.items()):
        if (slug, file, part) not in accepted:
            problems.append(f"{slug}: {file} places {part} {distance:g} units from the window's {edge} edge, and the "
                            f"game's interface can be as narrow as {FAR}: the part is off the screen in most windows "
                            f"and alone far from its window in a very wide one. Set it back by the window in the "
                            f"CosmioCraft mod, as integration/Ae2ViewCells.java does for an ME terminal's view cell "
                            f"slots, and list it under [[part]] in pack/window-parts.toml")
    for (slug, file, part), fixed_by in sorted(accepted.items()):
        if (slug, file, part) not in found:
            problems.append(f"pack/window-parts.toml: {slug} no longer places {part} of {file} far from its window: "
                            f"the entry is out of date" + (f", and so is {fixed_by}" if fixed_by else ""))
            continue
        if not fixed_by:
            continue
        try:
            with open(os.path.join(own_java, *fixed_by.split("/")), encoding="utf-8") as f:
                source = f.read()
        except OSError:
            problems.append(f"pack/window-parts.toml: {slug}'s {part} is set back by {fixed_by}, which the "
                            f"CosmioCraft mod doesn't have")
            continue
        below, name = file.split("/", 2)[-1], part.rsplit(".", 1)[-1]
        if f'"{below}"' not in source or f'"{name}"' not in source:
            problems.append(f"pack/window-parts.toml: {fixed_by} names no \"{below}\" with a \"{name}\", so it "
                            f"doesn't set {slug}'s {part} back")
        far = re.search(r"\bint FAR = (\d+);", source)
        if far and int(far.group(1)) != FAR:
            problems.append(f"{fixed_by}: FAR is {far.group(1)} and tools/check-mods.py goes by {FAR}; a part "
                            f"between the two would be found and not set back, or the other way round")
    return problems


def check_window_parts(entries):
    """No mod of the players' set places a part of a window where most screens don't show it, unseen."""
    found, files = {}, 0
    for m in entries:
        if file_type(m) != "mod":
            continue
        parts = {}
        with zipfile.ZipFile(jar(m)) as zf:
            files += far_parts(zf, parts)
        found.update({(m["slug"], file, part): place for (file, part), place in parts.items()})
    accepted, problems = accepted_window_parts()
    problems += window_part_problems(found, accepted)
    for p in problems:
        print(f"  PROBLEM: {p}")
    print(f"window parts far from their window: {files} layout files read, {len(found)} parts, "
          f"{len(problems)} problems")
    return not problems


def class_names_in_text(folders=OWN_CODE):
    """{class name: the files that name it}: the classes of other mods that the CosmioCraft mods' Java code names in
    its text ("appeng.menu.AEBaseMenu"). The game's own classes and its libraries' are the compiler's to check."""
    names = {}
    for folder in folders:
        for path in glob.glob(os.path.join(folder, "**", "*.java"), recursive=True):
            with open(path, encoding="utf-8") as f:
                for name in CLASS_IN_TEXT.findall(f.read()):
                    if not name.startswith(GAME_PACKAGES):
                        names.setdefault(name, set()).add(os.path.basename(path))
    return names


def without_class(names, jars):
    """The names that no jar has a class for, in the jars themselves or in the jars inside them."""
    left = {name.replace(".", "/") + ".class": name for name in names}
    nested = []
    for path in jars:
        with zipfile.ZipFile(path) as zf:
            for entry in zf.namelist():
                left.pop(entry, None)
                if entry.endswith(".jar"):
                    nested.append((path, entry))
    for path, entry in nested:
        if not left:
            break
        with zipfile.ZipFile(path) as zf, zipfile.ZipFile(io.BytesIO(zf.read(entry))) as inner:
            for name in inner.namelist():
                left.pop(name, None)
    return sorted(left.values())


def check_class_names(entries):
    """Every class of another mod that the CosmioCraft mods know by its name is still there."""
    names = class_names_in_text()
    gone = without_class(names, [jar(m) for m in entries if file_type(m) == "mod"])
    for name in gone:
        print(f"  PROBLEM: {', '.join(sorted(names[name]))} names the class {name}, which no mod of the pack has: "
              f"that part of the CosmioCraft mod does nothing. Find what the class is called now, or take the part out")
    print(f"classes of other mods that the CosmioCraft mods name: {len(names)} checked, {len(gone)} problems")
    return not gone


# Carry On lifts any block with data of its own, and a machine of Create set down elsewhere with its data still names
# its old place. Carry On's own list leaves out Create's blocks and those of every mod whose id begins with "create";
# the CosmioCraft mod names the other add-ons to it.
CARRY_ON_LIST = "tschipp/carryon/common/config/CarryConfig$Common$Blacklist.class"
CARRY_ON_SKIPS = (b"create:*", b"create*:*")
CARRIED_JAVA = os.path.join(OWN_JAVA, "integration", "CarriedBlocks.java")
CREATE_DATA_CLASSES = (b"com/simibubi/create/foundation/blockEntity/SmartBlockEntity",
                       b"com/simibubi/create/content/kinetics/base/KineticBlockEntity",
                       b"com/simibubi/create/foundation/block/IBE")


def create_add_ons(paths):
    """The ids of the mods in these jars that need Create and have blocks with data of Create's kind."""
    found = set()
    for path in paths:
        with zipfile.ZipFile(path) as zf:
            names = zf.namelist()
            if "META-INF/neoforge.mods.toml" not in names:
                continue
            data = tomllib.loads(zf.read("META-INF/neoforge.mods.toml").decode("utf-8", "replace"))
            needs = data.get("dependencies", {})
            ids = {m["modId"] for m in data.get("mods", []) if m.get("modId") != "create"
                   and any(d.get("modId") == "create" for d in needs.get(m.get("modId"), []))}
            ids = {i for i in ids if any(n.startswith(f"assets/{i}/blockstates/") for n in names)}
            if ids and any(n.endswith("BlockEntity.class") and any(c in zf.read(n) for c in CREATE_DATA_CLASSES)
                           for n in names):
                found |= ids
    return found


def carried_problems(add_ons, listed, skips_create=True):
    """What is wrong with the add-ons of Create that the CosmioCraft mod names to Carry On."""
    problems = [] if skips_create else [
        "Carry On's own list no longer leaves out create:* and create*:*: name Create and all its add-ons in "
        "integration/CarriedBlocks.java"]
    for mod in sorted(m for m in add_ons if not m.startswith("create") and m not in listed):
        problems.append(f"Carry On lifts the machines of {mod}, an add-on of Create, with the data of their old place. "
                        f"Name it in integration/CarriedBlocks.java of the CosmioCraft mod")
    for mod in sorted(set(listed) - set(add_ons)):
        problems.append(f"integration/CarriedBlocks.java names {mod}, which is no add-on of Create in the pack: take "
                        f"it out")
    return problems


def check_carried(entries):
    """Carry On leaves the machines of every add-on of Create alone."""
    paths = {m["slug"]: jar(m) for m in entries if file_type(m) == "mod"}
    if "carry-on" not in paths:
        return True
    with zipfile.ZipFile(paths["carry-on"]) as zf:
        own = zf.read(CARRY_ON_LIST) if CARRY_ON_LIST in zf.namelist() else b""
    with open(CARRIED_JAVA, encoding="utf-8") as f:
        listed = re.findall(r'"([a-z_0-9]+)"', re.search(r"ADD_ONS = List\.of\(([^)]*)\)", f.read()).group(1))
    add_ons = create_add_ons(paths.values())
    problems = carried_problems(add_ons, listed, all(s in own for s in CARRY_ON_SKIPS))
    for p in problems:
        print(f"  PROBLEM: {p}")
    print(f"add-ons of Create that Carry On leaves alone: {len(add_ons)} checked, {len(problems)} problems")
    return not problems


def dependency_overrides(settings, group):
    """{mod id: {the ids of the mods it no longer asks for}}: the demands that one side's settings take away with
    NeoForge's dependencyOverrides in config/fml.toml, where "-jei" under polymorph removes Polymorph's demand for
    jei. Raises ValueError for a value that is not a list of such removals: an added demand ("+mod") is something
    the pack has no use for."""
    removed = {}
    for s in settings.get(group, []):
        if s.get("file") != "config/fml.toml" or s.get("section") != "dependencyOverrides":
            continue
        try:
            value = json.loads(s.get("value", ""))
        except ValueError:
            value = None
        if (not isinstance(value, list) or not value
                or not all(isinstance(v, str) and re.fullmatch(r"-[a-z][a-z0-9_]*", v) for v in value)):
            raise ValueError(f"pack/settings.json: the dependency override of {s.get('key')} is {s.get('value')!r}; "
                             f"it must be a list of removals like [\"-jei\"]")
        removed.setdefault(s["key"], set()).update(v[1:] for v in value)
    return removed


def check(label, entries, side, java, runs, overrides=None):
    """side: CLIENT or SERVER (for dependencies that apply to one side only); java: the Java version that side runs,
    described by runs ("players' games run"). Shader packs and gun packs are downloaded and their zips checked; only
    mods are read as jars. overrides: the demands that side's config/fml.toml takes away (dependency_overrides)."""
    overrides = overrides or {}
    needed, notes = set(), []
    mods, deps, owners = {}, [], {}
    INVALID.clear()
    packs = [m for m in entries if file_type(m) != "mod"]
    for m in packs:
        INVALID.extend(pack_problems(m, jar(m)))
    entries = [m for m in entries if file_type(m) == "mod"]
    for m in entries:
        info = {"ids": set(), "java": (0, None), "scan": m["filename"] not in JAVA_LEVEL}
        with zipfile.ZipFile(jar(m)) as zf:
            read_jar(zf, m["filename"], mods, deps, info)
        if info["scan"]:
            JAVA_LEVEL[m["filename"]] = info["java"]
        for mod_id in info["ids"]:
            owners.setdefault(mod_id, []).append(m["filename"])
    errors, warnings = list(INVALID), []
    for mod_id, files in sorted(owners.items()):
        if len(files) > 1:
            errors.append(f"{mod_id} is in {len(files)} files ({', '.join(files)}); NeoForge refuses to start with "
                          f"the same mod twice")
    for m in entries:
        major, example = JAVA_LEVEL[m["filename"]]
        if major - 44 > java:
            errors.append(f"{m['filename']} needs Java {major - 44} ({example}), but {runs} Java {java} "
                          f"(\"java\" in mods.json)")
    for source, owner, dep, kind, spec, dep_side, reason in deps:
        if dep in BUILTIN or dep_side not in ("BOTH", side):
            continue
        have = mods.get(dep)
        why = f" ({reason})" if reason else ""
        if dep in overrides.get(owner, ()):
            # NeoForge drops the demand whole. The override is needed when the demand would stop the game.
            if (kind == "required" and not have) or (kind in ("required", "optional") and have
                                                      and not in_range(have[0], spec)):
                needed.add((owner, dep))
                notes.append(f"{owner} ({source}) needs {dep} {spec}; "
                             + (f"the set has {have[0]} from {have[1]}" if have else "no mod in the set provides it")
                             + ". config/fml.toml takes the demand away (pack/settings.json)")
            continue
        if kind in ("incompatible", "discouraged") and have and in_range(have[0], spec):
            (errors if kind == "incompatible" else warnings).append(
                f"{owner} ({source}) is {kind} with {dep} {spec or 'any'}; the set has {have[0]} from {have[1]}{why}")
        if kind == "required" and not have:
            errors.append(f"{owner} ({source}) needs {dep} {spec}, which no mod in the set provides")
        elif kind in ("required", "optional") and have and not in_range(have[0], spec):
            # NeoForge also refuses an optional dependency that is present in the wrong version.
            errors.append(f"{owner} ({source}) needs {dep} {spec}; the set has {have[0]} from {have[1]}")
    for owner, removed in sorted(overrides.items()):
        for dep in sorted(removed):
            if (owner, dep) not in needed:
                errors.append(f"pack/settings.json takes away {owner}'s demand for {dep} (dependencyOverrides in "
                              f"config/fml.toml), but this set starts without that: the override goes")
    more = f", {len(packs)} shader or gun packs" if packs else ""
    print(f"{label}: {len(entries)} mod files{more}, {len(mods)} mod ids, {len(errors)} problems, {len(warnings)} "
          f"warnings")
    for e in errors:
        print("  PROBLEM:", e)
    for n in notes:
        print("  overridden:", n)
    for w in warnings:
        print("  warning:", w)
    return not errors


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    rest = sys.argv[2:]
    if which not in ("all", "server", "client", "old") or rest not in ([], ["--delete"]) or (rest and which != "old"):
        sys.exit("usage: tools/check-mods.py [all|server|client|old [--delete]]")
    with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    if which == "old":
        list_old_files(manifest, delete=bool(rest))
        return
    mods = manifest["mods"]
    with open(os.path.join(ROOT, "pack", "settings.json"), encoding="utf-8") as f:
        settings = json.load(f)
    try:
        server_overrides, client_overrides = (dependency_overrides(settings, g) for g in ("server", "client"))
    except ValueError as e:
        sys.exit(str(e))
    installer(manifest)
    print(f"NeoForge {manifest['loader']['version']} installer: SHA-256 matches")
    client_java, server_java = int(manifest["java"]["client"]), int(manifest["java"]["server"])
    ok = True
    if which in ("all", "server"):
        server = [m for m in mods if m["side"] in ("server", "both") and m["status"] == "included"]
        ok &= check("server set", server, "SERVER", server_java, "the server runs", server_overrides)
        ok &= check_recipes(server)
        ok &= check_data_files(server)
        ok &= check_unread_data(server)
        ok &= check_world(server, manifest)
        ok &= check_carried(server)
    if which in ("all", "client"):
        by_slug = {m["slug"]: m for m in mods}
        ok &= check("players' set (every optional extra included)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] in ("included", "optional")],
                    "CLIENT", client_java, "players' games run", client_overrides)
        # What comes with an extra (Iris's shader packs) isn't in a game without extras.
        ok &= check("players' set (no optional extras)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] == "included"
                     and not comes_with(m, by_slug)],
                    "CLIENT", client_java, "players' games run", client_overrides)
    if which in ("all", "client"):
        problems = whole_file_problems(mods, settings)
        for p in problems:
            print(f"  PROBLEM: {p}")
        print(f"config files read only whole: {len(WHOLE_FILES)} checked, {len(problems)} problems")
        named = named_file_problems(mods, settings)
        for p in named:
            print(f"  PROBLEM: {p}")
        print(f"settings that name pack files: {len(NAMED_FILES)} checked, {len(named)} problems")
        alone = server_only_problems(settings)
        for p in alone:
            print(f"  PROBLEM: {p}")
        count = len(settings.get("server", [])) + len(settings.get("server_other", []))
        print(f"server settings in players' games too: {count} checked, {len(alone)} problems")
        ok &= not problems and not named and not alone
        players = [m for m in mods if m["side"] in ("client", "both") and m["status"] in ("included", "optional")]
        ok &= check_search_bars(players, settings)
        ok &= check_window_parts(players)
        ok &= check_client_tags(players)
    if which == "all":
        ok &= check_class_names([m for m in mods if m["status"] in ("included", "optional")])
    print(f"Java versions: read the classes of {len(JAVA_LEVEL)} files in {SCAN_SECONDS[0]:.1f} s")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
