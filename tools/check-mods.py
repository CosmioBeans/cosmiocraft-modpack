#!/usr/bin/env python3
"""Checks the mod files themselves, not just Modrinth's data, before a release is built.

    tools/check-mods.py            check the server set and the players' set
    tools/check-mods.py server     server set only:  side server/both, status included
    tools/check-mods.py client     players' set only: side client/both, status included, checked twice:
                                   with every optional extra and with none (what players can pick, at both ends)

Every jar is downloaded into downloads/ (in the repo root, SHA-512 checked) and its META-INF/neoforge.mods.toml read, including
the jars nested inside it. Fails (exit 1) when a mod declares another one in the set incompatible, or needs a mod
or version the set doesn't have. Modrinth's metadata missed such a conflict once (Reese's Sodium Options vs
Sodium Options API), which only showed up when the game refused to start.
"""
import hashlib, io, json, os, re, sys, tomllib, urllib.request, zipfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
CACHE = os.path.join(ROOT, "downloads")
# Not checked: the game and loader themselves. Their version ranges in mod files are often stale, and NeoForge
# 21.1.267 doesn't enforce them: five jars here declare minecraft "[1.21,1.21.1)" (Alternate Current, When Dungeons
# Arise, JEI, More Culling, Iris), and the server and players' games loaded them without a word (2026-12-04).
BUILTIN = {"minecraft", "neoforge", "forge", "java", "fml", "javafml", "lowcodefml", "mixinextras"}
INVALID = []   # files NeoForge refuses outright (filled by read_jar, reported by check)


def jar(m):
    path = os.path.join(CACHE, m["filename"])
    if os.path.exists(path) and hashlib.sha512(open(path, "rb").read()).hexdigest() == m["sha512"]:
        return path
    req = urllib.request.Request(m["url"], headers={"User-Agent": "cosmiocraft-modpack-check/1.0"})
    data = urllib.request.urlopen(req, timeout=300).read()
    if hashlib.sha512(data).hexdigest() != m["sha512"]:
        sys.exit(f"CHECKSUM MISMATCH for {m['name']} ({m['filename']})")
    os.makedirs(CACHE, exist_ok=True)
    open(path, "wb").write(data)
    return path


def read_jar(zf, label, mods, deps):
    names = set(zf.namelist())
    manifest_version = None
    if "META-INF/MANIFEST.MF" in names:
        found = re.search(r"Implementation-Version:\s*(\S+)", zf.read("META-INF/MANIFEST.MF").decode("utf-8", "replace"))
        manifest_version = found.group(1) if found else None
    for toml_name in ("META-INF/neoforge.mods.toml", "META-INF/mods.toml"):
        if toml_name in names:
            data = tomllib.loads(zf.read(toml_name).decode("utf-8", "replace"))
            if not data.get("modLoader"):
                # NeoForge stops at startup: "Missing ModLoader in file" (Structory: Towers 1.0.17, 2026-12-04)
                INVALID.append(f"{label}: {toml_name} has no modLoader line, so NeoForge refuses the file")
            for mod in data.get("mods", []):
                version = str(mod.get("version", "0"))
                if "${file.jarVersion}" in version:
                    version = manifest_version or "0"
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
            break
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
            read_jar(inner, label, mods, deps)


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


def check(label, entries, side):
    mods, deps = {}, []
    INVALID.clear()
    for m in entries:
        with zipfile.ZipFile(jar(m)) as zf:
            read_jar(zf, m["filename"], mods, deps)
    errors, warnings = list(INVALID), []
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
    print(f"{label}: {len(entries)} files, {len(mods)} mod ids, {len(errors)} problems, {len(warnings)} warnings")
    for e in errors:
        print("  PROBLEM:", e)
    for w in warnings:
        print("  warning:", w)
    return not errors


def main():
    which = sys.argv[1] if len(sys.argv) > 1 else "all"
    if which not in ("all", "server", "client") or len(sys.argv) > 2:
        sys.exit("usage: tools/check-mods.py [all|server|client]")
    mods = json.load(open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8"))["mods"]
    ok = True
    if which in ("all", "server"):
        ok &= check("server set", [m for m in mods if m["side"] in ("server", "both") and m["status"] == "included"], "SERVER")
    if which in ("all", "client"):
        ok &= check("players' set (every optional extra included)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] in ("included", "optional")], "CLIENT")
        ok &= check("players' set (no optional extras)",
                    [m for m in mods if m["side"] in ("client", "both") and m["status"] == "included"], "CLIENT")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
