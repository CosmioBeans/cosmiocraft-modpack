#!/usr/bin/env python3
"""Checks the mod files themselves, not just Modrinth's data, before a release is built.

    tools/check-mods.py            check the server set and the players' set
    tools/check-mods.py server     server set only:  side server/both, status included
    tools/check-mods.py client     players' set only: side client/both, status included, checked twice:
                                   with every optional extra and with none (what players can pick, at both ends).
                                   An included entry that requires an optional extra comes with that extra, so it
                                   is only in the first of the two.

Every file is downloaded into downloads/ (in the repo root, SHA-512 checked). Each mod's META-INF/neoforge.mods.toml
is read, including the jars nested inside it; so is NeoForge's installer (SHA-256 checked). Shader packs and gun packs
("type" in mods.json) have no mod metadata: they are only checked to be zips that Iris or TaCZ can read. Fails (exit 1)
when:

  - a mod declares another one in the set incompatible, or needs a mod or version the set doesn't have. Modrinth's
    metadata missed such a conflict once (Reese's Sodium Options vs Sodium Options API), which only showed up when
    the game refused to start;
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
    starts with) names a file the pack doesn't have.
"""
import hashlib, io, json, os, re, sys, time, tomllib, urllib.request, zipfile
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


def check(label, entries, side, java, runs):
    """side: CLIENT or SERVER (for dependencies that apply to one side only); java: the Java version that side runs,
    described by runs ("players' games run"). Shader packs and gun packs are downloaded and their zips checked; only
    mods are read as jars."""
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
        if kind in ("incompatible", "discouraged") and have and in_range(have[0], spec):
            (errors if kind == "incompatible" else warnings).append(
                f"{owner} ({source}) is {kind} with {dep} {spec or 'any'}; the set has {have[0]} from {have[1]}{why}")
        if kind == "required" and not have:
            errors.append(f"{owner} ({source}) needs {dep} {spec}, which no mod in the set provides")
        elif kind in ("required", "optional") and have and not in_range(have[0], spec):
            # NeoForge also refuses an optional dependency that is present in the wrong version.
            errors.append(f"{owner} ({source}) needs {dep} {spec}; the set has {have[0]} from {have[1]}")
    more = f", {len(packs)} shader or gun packs" if packs else ""
    print(f"{label}: {len(entries)} mod files{more}, {len(mods)} mod ids, {len(errors)} problems, {len(warnings)} "
          f"warnings")
    for e in errors:
        print("  PROBLEM:", e)
    for w in warnings:
        print("  warning:", w)
    return not errors


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    if which not in ("all", "server", "client") or len(sys.argv) > 2:
        sys.exit("usage: tools/check-mods.py [all|server|client]")
    with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
        manifest = json.load(f)
    mods = manifest["mods"]
    installer(manifest)
    print(f"NeoForge {manifest['loader']['version']} installer: SHA-256 matches")
    client_java, server_java = int(manifest["java"]["client"]), int(manifest["java"]["server"])
    ok = True
    if which in ("all", "server"):
        ok &= check("server set", [m for m in mods if m["side"] in ("server", "both") and m["status"] == "included"],
                    "SERVER", server_java, "the server runs")
    if which in ("all", "client"):
        by_slug = {m["slug"]: m for m in mods}
        ok &= check("players' set (every optional extra included)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] in ("included", "optional")],
                    "CLIENT", client_java, "players' games run")
        # What comes with an extra (Iris's shader packs) isn't in a game without extras.
        ok &= check("players' set (no optional extras)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] == "included"
                     and not comes_with(m, by_slug)],
                    "CLIENT", client_java, "players' games run")
    if which in ("all", "client"):
        with open(os.path.join(ROOT, "pack", "settings.json"), encoding="utf-8") as f:
            settings = json.load(f)
        problems = whole_file_problems(mods, settings)
        for p in problems:
            print(f"  PROBLEM: {p}")
        print(f"config files read only whole: {len(WHOLE_FILES)} checked, {len(problems)} problems")
        named = named_file_problems(mods, settings)
        for p in named:
            print(f"  PROBLEM: {p}")
        print(f"settings that name pack files: {len(NAMED_FILES)} checked, {len(named)} problems")
        ok &= not problems and not named
    print(f"Java versions: read the classes of {len(JAVA_LEVEL)} files in {SCAN_SECONDS[0]:.1f} s")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
