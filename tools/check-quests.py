#!/usr/bin/env python3
"""Checks the quest book in pack/quests/ against the real game files, before a release is built.

    tools/check-quests.py                check everything (CI runs it on every push and before every release)
    tools/check-quests.py --ids SLUG     list the ids a mod really has, to write its quests with: items, blocks, mobs,
                                         advancements, structures, biomes, dimensions and chest loot tables
                                         (SLUG is the mod's slug in mods.json, or "minecraft")
    --with-jar SLUG=PATH                 (with either form, repeatable) also read a local jar as mod SLUG, for a mod
                                         that isn't pinned yet, such as a CosmioCraft mod before its release

What it reads:
  - pack/quests/ (book.toml, chapters/*.toml, no-quests.toml, lang/*.toml), through build-quests.py, which also checks
    the book's own shape: unknown or looping dependencies, duplicate keys, quests without tasks, bad rewards (command
    rewards with unknown placeholders, or a command players can't run without elevate_perms; stage rewards and tasks
    that disagree on party or player), and texts in the language files that the English book doesn't have.
  - every jar of the server's set in mods.json (mods on side server/both, status included), downloaded and SHA-512
    checked by check-mods.py's own code, with the jars nested inside them and the gun packs inside them (a folder
    with a gunpack.meta.json, such as TaCZ's default pack, whose data/ folder holds advancements TaCZ loads like a
    data pack). Gun pack zips ("type": "gunpack") are not read: their guns are TaCZ's own items, which TaCZ's jar
    names;
  - vanilla Minecraft's server.jar (pinned below by Mojang's SHA-1), for vanilla ids.

It fails (exit 1) when:
  - a quest names an item, block, mob, advancement, structure, biome, dimension, statistic or loot table that no jar
    in the server's set has (the server would show a broken quest);
  - a mod or gun pack in the pack (status included or optional) has no quests and is not in
    pack/quests/no-quests.toml with a reason, or a mod in no-quests.toml adds items, blocks, mobs, structures or biomes
    of its own (content mods get quests). Shader packs need neither: they only change how the game looks;
  - a quest's `mods` or no-quests.toml names a mod that isn't in the pack (not in mods.json, or proposed or rejected);
  - pack/quests/ itself is broken (see build-quests.py), a language file included.

It also lists, for information, how many texts each language in pack/quests/lang/ still lacks (they show in English).

A quest covers a mod when it names one of that mod's own ids, or lists the mod's slug in `mods` (for mods that add a
mechanic but no ids, like Better Combat or FallingTree, and for gun packs).
"""
import hashlib, importlib.util, io, json, os, re, sys, tomllib, urllib.request, zipfile
from collections import defaultdict

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
CACHE = os.path.join(ROOT, "downloads")
VANILLA = {  # Minecraft 1.21.1 dedicated server, from Mojang's version manifest (piston-meta.mojang.com)
    "filename": "minecraft-server-1.21.1.jar",
    "url": "https://piston-data.mojang.com/v1/objects/59353fb40c36d304f2035d51e7d6e6baa98dc05c/server.jar",
    "sha1": "59353fb40c36d304f2035d51e7d6e6baa98dc05c",
    "size": 51627615,
}
# Built into the game rather than shipped as data files.
VANILLA_DIMENSIONS = {"minecraft:overworld", "minecraft:the_nether", "minecraft:the_end"}
# Namespaces shared by many jars: a jar's files there don't make them its own content.
SHARED_NS = {"minecraft", "c", "neoforge", "forge", "fabric", "common", "curios", "accessories", "jei", "patchouli"}
KINDS = ("item", "block", "entity", "advancement", "loot_table", "structure", "structure_tag", "biome", "biome_tag",
         "dimension", "stat", "item_tag", "entity_tag")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def vanilla_jar():
    path = os.path.join(CACHE, VANILLA["filename"])
    if os.path.exists(path) and hashlib.sha1(open(path, "rb").read()).hexdigest() == VANILLA["sha1"]:
        return path
    print(f"downloading {VANILLA['url']} ({VANILLA['size'] // 1000000} MB, once)")
    req = urllib.request.Request(VANILLA["url"], headers={"User-Agent": "cosmiocraft-modpack-check/1.0"})
    data = urllib.request.urlopen(req, timeout=600).read()
    if hashlib.sha1(data).hexdigest() != VANILLA["sha1"]:
        sys.exit("CHECKSUM MISMATCH for Minecraft's server.jar")
    os.makedirs(CACHE, exist_ok=True)
    open(path, "wb").write(data)
    return path


class Index:
    """Every id the jars really have, by kind, and which mod (slug) each namespace and id comes from."""

    def __init__(self):
        self.ids = {k: set() for k in KINDS}
        self.source = {}                 # (kind, id) -> slug of the jar it came from
        self.ns_owner = {}               # namespace -> slug that declares it as a mod id
        self.own_ns = defaultdict(set)   # slug -> namespaces it declares (mods.toml modId) or alone ships data for
        self.jar_ns = defaultdict(set)   # slug -> namespaces of the data/ and assets/ folders in its own jar
        # (ns, path) -> {"item_lang", "block_lang", "item_model", "blockstate", "data_ref"}
        self._evidence = defaultdict(set)

    def add(self, kind, rid, slug):
        self.ids[kind].add(rid)
        self.source.setdefault((kind, rid), slug)

    def read_jar(self, zf, slug, top=True):
        names = zf.namelist()
        if top:
            for toml_name in ("META-INF/neoforge.mods.toml", "META-INF/mods.toml"):
                if toml_name in names:
                    try:
                        data = tomllib.loads(zf.read(toml_name).decode("utf-8", "replace"))
                    except tomllib.TOMLDecodeError:
                        data = {}
                    for mod in data.get("mods", []):
                        if mod.get("modId"):
                            self.own_ns[slug].add(mod["modId"])
                            self.ns_owner.setdefault(mod["modId"], slug)
                    break
        # Gun packs inside the jar: TaCZ loads a pack's data/ folder (and the data/ folder of each overlay in it, such
        # as compat_1_21_1/) like a data pack, so its advancements are real.
        gun_packs = [n[:-len("gunpack.meta.json")] for n in names if n.endswith("/gunpack.meta.json")]
        for name in names:
            if name.endswith("/"):
                continue
            pack = next((p for p in gun_packs if name.startswith(p)), None)
            if pack is not None:
                inside = name[len(pack):].split("/")
                if len(inside) > 1 and inside[0] not in ("assets", "data"):
                    inside = inside[1:]         # an overlay folder
                if len(inside) > 3 and inside[0] == "data":
                    self.read_data(zf, name, inside[1], "/".join(inside[2:]), slug)
                continue
            parts = name.split("/")
            if len(parts) < 3:
                continue
            if name.startswith("META-INF/jarjar/") and name.endswith(".jar"):
                with zipfile.ZipFile(io.BytesIO(zf.read(name))) as inner:
                    self.read_jar(inner, slug, top=False)
                continue
            root, ns = parts[0], parts[1]
            rest = "/".join(parts[2:])
            if top and root in ("assets", "data"):
                self.jar_ns[slug].add(ns)
            if root == "assets":
                if rest == "lang/en_us.json":
                    self.read_lang(zf.read(name), slug)
                elif rest.startswith("models/item/") and rest.endswith(".json"):
                    self._evidence[(ns, rest[12:-5])].add("item_model")
                elif rest.startswith("blockstates/") and rest.endswith(".json"):
                    self.add("block", f"{ns}:{rest[12:-5]}", slug)
                    self._evidence[(ns, rest[12:-5])].add("blockstate")
            elif root == "data":
                self.read_data(zf, name, ns, rest, slug)

    def read_data(self, zf, name, ns, rest, slug):
        """One file of a data folder: data/<ns>/<rest>."""
        if not rest.endswith(".json"):
            return
        path = rest[:-5]
        for folder, kind in (("advancement/", "advancement"), ("loot_table/", "loot_table"),
                             ("worldgen/structure/", "structure"), ("worldgen/biome/", "biome"),
                             ("dimension/", "dimension"), ("tags/worldgen/structure/", "structure_tag"),
                             ("tags/worldgen/biome/", "biome_tag"), ("tags/item/", "item_tag"),
                             ("tags/entity_type/", "entity_tag")):
            if path.startswith(folder):
                rid = f"{ns}:{path[len(folder):]}"
                self.add(kind, rid, slug)
                if kind == "loot_table" and path.startswith("loot_table/entities/"):
                    self.add("entity", f"{ns}:{path[len('loot_table/entities/'):]}", slug)
                if kind in ("loot_table", "item_tag") or folder == "advancement/":
                    self.read_refs(zf.read(name))
                break
        else:
            if path.startswith(("recipe/", "recipes/")):
                self.read_refs(zf.read(name))

    LANG = re.compile(r'"(item|block|entity|biome|stat)\.([a-z0-9_.-]+?)\.([a-z0-9_./-]+)"\s*:')

    def read_lang(self, raw, slug):
        text = raw.decode("utf-8-sig", "replace")
        for kind, ns, path in self.LANG.findall(text):
            if "." in path:          # "item.minecraft.crossbow.projectile": a line of text, not a name
                continue
            if kind == "item":
                self._evidence[(ns, path)].add("item_lang")
            elif kind == "block":
                self._evidence[(ns, path)].add("block_lang")
                self.add("block", f"{ns}:{path}", slug)
            elif kind == "entity":
                self.add("entity", f"{ns}:{path}", slug)
            elif kind == "biome":
                self.add("biome", f"{ns}:{path}", slug)
            elif kind == "stat":
                self.add("stat", f"{ns}:{path}", slug)
            self.source.setdefault(("lang", f"{ns}:{path}"), slug)

    REF = re.compile(r'"(?:item|id|name|result|base|addition|template)"\s*:\s*"([a-z0-9_.-]+):([a-z0-9_./-]+)"')
    TAG_VALUE = re.compile(r'"([a-z0-9_.-]+):([a-z0-9_./-]+)"')

    def read_refs(self, raw):
        text = raw.decode("utf-8", "replace")
        for ns, path in self.REF.findall(text):
            self._evidence[(ns, path)].add("data_ref")
        if '"values"' in text:
            for ns, path in self.TAG_VALUE.findall(text.split('"values"', 1)[1]):
                self._evidence[(ns, path)].add("data_ref")

    def finish(self):
        """Decide which names are real items: a translated item name; a translated block name or item model that
        some recipe, tag or loot table uses as an item (blocks with no item, like wall torches or crops, have none); or
        a translated block name with an item model and the block's own blockstate.
        A namespace that no mod declares and only one jar ships files for belongs to that jar: Dungeons and Taverns
        keeps its structures in nova_structures, Towns and Towers in towns_and_towers."""
        users = defaultdict(set)
        for slug, namespaces in self.jar_ns.items():
            for ns in namespaces - SHARED_NS:
                users[ns].add(slug)
        for ns, slugs in users.items():
            if len(slugs) == 1 and ns not in self.ns_owner:
                slug = next(iter(slugs))
                self.ns_owner[ns] = slug
                self.own_ns[slug].add(ns)
        for (ns, path), ev in self._evidence.items():
            rid = f"{ns}:{path}"
            named = "item_lang" in ev or "block_lang" in ev
            # A translated block name with an item model counts only if the block has its blockstate: mods leave
            # unused blocks' names and models behind (Another Furniture 4.0.3's awnings, under blockstates/unused/).
            if "item_lang" in ev or ("data_ref" in ev and (named or "item_model" in ev)) or \
                    ("block_lang" in ev and "item_model" in ev and "blockstate" in ev):
                self.ids["item"].add(rid)
                self.source.setdefault(("item", rid), self.source.get(("lang", rid)) or self.ns_owner.get(ns, "?"))
        self.ids["item"] -= {"minecraft:air", "minecraft:water", "minecraft:lava", "minecraft:cave_air",
                             "minecraft:void_air"}
        for rid in list(self.ids["item"]):
            if rid.endswith("_spawn_egg"):
                self.add("entity", rid[:-len("_spawn_egg")], self.source.get(("item", rid), "?"))

    def owner(self, rid):
        """The slug a namespaced id belongs to (by the mod that declares its namespace)."""
        ns = rid.lstrip("#").split(":", 1)[0]
        return "minecraft" if ns == "minecraft" else self.ns_owner.get(ns)

    def content_of(self, slug):
        """Counts of the content a mod adds in its own namespaces."""
        own = {ns for ns in self.own_ns.get(slug, ()) if ns not in SHARED_NS}
        counts = {}
        for kind in ("item", "entity", "structure", "biome", "dimension", "advancement"):
            n = sum(1 for rid in self.ids[kind] if rid.split(":", 1)[0] in own)
            if n:
                counts[kind] = n
        return counts


def build_index(mods_entries, extra_jars=(), verbose=False):
    check_mods = load_module("check_mods", "check-mods.py")
    index = Index()
    with zipfile.ZipFile(vanilla_jar()) as outer:
        inner_name = next(n for n in outer.namelist() if n.startswith("META-INF/versions/") and n.endswith(".jar"))
        with zipfile.ZipFile(io.BytesIO(outer.read(inner_name))) as zf:
            index.read_jar(zf, "minecraft", top=False)
    index.own_ns["minecraft"].add("minecraft")
    index.ns_owner["minecraft"] = "minecraft"
    for rid in VANILLA_DIMENSIONS:
        index.add("dimension", rid, "minecraft")
    for m in mods_entries:
        with zipfile.ZipFile(check_mods.jar(m)) as zf:
            index.read_jar(zf, m["slug"])
    for slug, path in extra_jars:
        with zipfile.ZipFile(path) as zf:
            index.read_jar(zf, slug)
    index.finish()
    return index


def server_set(mods):
    """The server's mods: the jars whose ids a quest can name."""
    return [m for m in mods if m["side"] in ("server", "both") and m["status"] == "included"
            and m.get("type", "mod") == "mod"]


def list_ids(index, slug):
    own = {"minecraft"} if slug == "minecraft" else {ns for ns in index.own_ns.get(slug, ()) if ns not in SHARED_NS}
    if not own:
        sys.exit(f"{slug}: no such slug in the server's set, or it declares no namespace of its own")
    print(f"{slug}: namespaces {', '.join(sorted(own))}")
    for kind in KINDS:
        ids = sorted(r for r in index.ids[kind] if r.split(":", 1)[0] in own)
        if kind == "loot_table":
            ids = [r for r in ids if "/chests/" in r or r.split(":", 1)[1].startswith("chests/")]
            label = "chest loot tables"
        else:
            label = kind.replace("_", " ") + "s"
        if ids:
            print(f"\n{label} ({len(ids)}):")
            print("  " + "\n  ".join(ids))


USAGE = "usage: tools/check-quests.py [--ids SLUG] [--with-jar SLUG=PATH ...]"


def main():
    args = sys.argv[1:]
    extra_jars = []
    while "--with-jar" in args:
        i = args.index("--with-jar")
        value = args[i + 1] if i + 1 < len(args) else ""
        slug, _, path = value.partition("=")
        if not slug or not os.path.isfile(path):
            sys.exit(f"--with-jar needs SLUG=PATH of a jar file\n{USAGE}")
        extra_jars.append((slug, path))
        del args[i:i + 2]
    mods = json.load(open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8"))["mods"]
    if args[:1] == ["--ids"] and len(args) == 2:
        list_ids(build_index(server_set(mods), extra_jars), args[1])
        return
    if args:
        sys.exit(USAGE)
    build = load_module("build_quests", "build-quests.py")
    book, problems = build.load_book(os.path.join(ROOT, "pack", "quests"))
    index = build_index(server_set(mods), extra_jars)
    problems += check_ids(book, index)
    problems += check_coverage(book, index, mods)
    quests = sum(len(c.quests) for c in book.chapters) if book else 0
    print(f"quest book: {len(book.chapters) if book else 0} chapters, {quests} quests, {len(problems)} problems")
    for p in problems:
        print("  PROBLEM:", p)
    if book:
        for line in build.translation_report(book):
            print(line)
    sys.exit(1 if problems else 0)


# What each reference must be, by the kind build-quests.py gives it.
CHECK_KIND = {"item": "item", "icon": "item", "kill": "entity", "advancement": "advancement", "loot": "loot_table",
              "structure": "structure", "biome": "biome", "dimension": "dimension", "stat": "stat",
              "observe_block": "block", "observe_entity": "entity", "item_tag": "item_tag"}


def check_ids(book, index):
    problems = []
    if book is None:
        return problems
    for where, kind, rid in book.references():
        want = CHECK_KIND[kind]
        if rid.startswith("#"):
            tag_kind = {"structure": "structure_tag", "biome": "biome_tag", "item": "item_tag",
                        "kill": "entity_tag", "observe_entity": "entity_tag"}.get(kind)
            if tag_kind is None or rid[1:] not in index.ids[tag_kind]:
                problems.append(f"{where}: no {want} tag {rid} in any jar of the server's set")
            continue
        if rid not in index.ids[want]:
            owner = index.owner(rid)
            hint = f" (mod {owner} is in the set; check the spelling with tools/check-quests.py --ids {owner})" if owner \
                else " (no mod in the server's set has that namespace)"
            problems.append(f"{where}: no {want} {rid}{hint}")
    return problems


def check_coverage(book, index, mods):
    problems = []
    if book is None:
        return problems
    covered = defaultdict(list)
    for where, kind, rid in book.references():
        if kind in ("icon",):
            continue
        slug = index.owner(rid)
        if slug:
            covered[slug].append(where)
    for where, slug in book.mod_claims():
        covered[slug].append(where)
    # Only mods in the pack count: a quest or a no-quests reason for a proposed or rejected mod covers nothing.
    status = {m["slug"]: m["status"] for m in mods}
    in_pack = {slug for slug, s in status.items() if s in ("included", "optional")}

    def not_in_pack(slug):
        return "not in mods.json" if slug not in status else f"{status[slug]}, not in the pack"

    for where, slug in book.mod_claims():
        if slug not in in_pack:
            problems.append(f"{where}: `mods` names {slug}, which is {not_in_pack(slug)}")
    exempt = book.no_quests
    for slug in exempt:
        if slug not in in_pack:
            problems.append(f"pack/quests/no-quests.toml: {slug} is {not_in_pack(slug)} (remove it)")
    for m in mods:
        if m["slug"] not in in_pack or m.get("type", "mod") == "shaderpack":
            continue
        slug = m["slug"]
        if slug in exempt:
            content = index.content_of(slug)
            if slug in covered:
                problems.append(f"pack/quests/no-quests.toml: {slug} has quests now; take it out of no-quests.toml")
            elif {k: v for k, v in content.items() if k != "advancement"}:
                what = ", ".join(f"{v} {k}{'s' if v > 1 else ''}" for k, v in content.items())
                problems.append(f"pack/quests/no-quests.toml: {slug} adds content ({what}); content mods get quests")
            continue
        if slug not in covered:
            content = index.content_of(slug)
            what = (" It adds " + ", ".join(f"{v} {k}s" for k, v in content.items()) + ".") if content else ""
            problems.append(f"{m['name']} ({slug}) has no quests.{what} Add quests that name its ids "
                            f"(tools/check-quests.py --ids {slug}), or, if it adds no content, list it in "
                            f"pack/quests/no-quests.toml with the reason")
    return problems


if __name__ == "__main__":
    main()
