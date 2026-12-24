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
  - a quest asks for an item that no recipe in the server's set makes and no loot table or loot modifier in it
    gives, and that pack/quests/item-sources.toml doesn't name with where players get it; or that file names an
    item that has a recipe or loot, or that no quest asks for. The check knows what the data files say, so it is
    lenient: a recipe a config turns off still counts. A mod update that takes away a quest item's recipe fails it;
  - a quest asks for an item players get only with a certain tool in hand (every loot table and loot modifier that
    gives it has a tool condition: a knife, shears, Silk Touch), or one that can only be made from such a drop, and
    pack/quests/tool-drops.toml doesn't name the quest; or that file names a quest that asks for no such item. A
    quest is named there once its text says which tool, so no player kills a squid with a sword for nothing;
  - pack/quests/ itself is broken (see build-quests.py), a language file included.

It also lists, for information, how many texts each language in pack/quests/lang/ still lacks (they show in English),
and how many recipes, advancements and loot tables the server's jars hold (the files; a mod's conditions and the
CosmioCraft mod leave some out when the server loads them).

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
# The pack's own mods repair other mods' data inside those mods' namespaces (a parent advancement that is missing, loot
# tables that a structure names and no mod has), which doesn't make such a namespace one that two mods share.
REPAIRING = {"cosmiocraft", "cosmiocraft-server"}
KINDS = ("item", "block", "entity", "advancement", "loot_table", "structure", "structure_tag", "biome", "biome_tag",
         "dimension", "stat", "item_tag", "entity_tag")


# Where a recipe names what it gives, and where a loot modifier names what it adds: the member names the mods of
# the server's set use. A string, a stack ({"id": ...} or {"item": ...}) or a list of them.
RESULT_KEYS = ("result", "results", "output", "outputs")
MODIFIER_KEYS = ("item", "id", "added_item", "addition", "slice", "drop")


def parsed(raw):
    try:
        return json.loads(raw.decode("utf-8-sig", "replace"))
    except ValueError:
        return None


def as_dict(value):
    return value if isinstance(value, dict) else {}


def as_list(value):
    return value if isinstance(value, list) else []


def collect(value, keys, out):
    """Adds to `out` the ids under the members named `keys`, anywhere in a JSON value."""
    def take(found):
        if isinstance(found, str):
            out.add(found)
        elif isinstance(found, dict):
            for key in ("id", "item", "name"):
                if isinstance(found.get(key), str):
                    out.add(found[key])
            if isinstance(found.get("item"), dict):
                take(found["item"])
        elif isinstance(found, list):
            for inner in found:
                take(inner)

    if isinstance(value, dict):
        for key, inner in value.items():
            if key in keys:
                take(inner)
            collect(inner, keys, out)
    elif isinstance(value, list):
        for inner in value:
            collect(inner, keys, out)


# The members of a recipe that hold a list of slots, each to be filled; a list anywhere else is a choice.
SLOT_LISTS = ("ingredients", "inputs")


def recipe_slots(value, key=None):
    """What a recipe takes, slot by slot: each a set of items and "#tags" of which one fills it. Members that name
    what the recipe gives are left out."""
    def option(found):
        if isinstance(found, dict):
            if isinstance(found.get("item"), str):
                return found["item"]
            if isinstance(found.get("tag"), str):
                return "#" + found["tag"]
        return None

    if isinstance(value, dict):
        if option(value):
            yield {option(value)}
        else:
            for name, inner in value.items():
                if name not in RESULT_KEYS:
                    yield from recipe_slots(inner, name)
    elif isinstance(value, list):
        if key not in SLOT_LISTS and value and all(option(inner) for inner in value):
            yield {option(inner) for inner in value}
        else:
            for inner in value:
                if isinstance(inner, list) and inner and all(option(o) for o in inner):
                    yield {option(o) for o in inner}
                else:
                    yield from recipe_slots(inner, key if isinstance(inner, list) else None)


def tools_needed(condition):
    """The tools of which one must be in the hand for a loot condition, or a list of them, to hold: the items, tags
    or enchantments it names. Empty when it holds without one."""
    if isinstance(condition, list):
        return frozenset().union(*[tools_needed(c) for c in condition])
    if not isinstance(condition, dict):
        return frozenset()
    kind = condition.get("condition")
    predicate = as_dict(condition.get("predicate"))
    if kind == "minecraft:entity_properties" and condition.get("entity") != "this":
        # A kill: loot has no tool there, so the mod asks for what the attacker holds.
        predicate, kind = as_dict(as_dict(predicate.get("equipment")).get("mainhand")), "minecraft:match_tool"
        if not predicate:
            return frozenset()
    if kind == "minecraft:match_tool":
        def several(found):
            return found if isinstance(found, list) else [found]

        names = several(predicate.get("items")) + [predicate.get("tag") and "#" + str(predicate["tag"])]
        for found in as_list(as_dict(predicate.get("predicates")).get("minecraft:enchantments")):
            names += several(as_dict(found).get("enchantments"))
        return frozenset(n for n in names if isinstance(n, str) and n) or frozenset({"a certain tool"})
    if kind == "minecraft:all_of":
        return tools_needed(as_list(condition.get("terms")))
    if kind == "minecraft:any_of":
        terms = [tools_needed(c) for c in as_list(condition.get("terms"))]
        return frozenset().union(*terms) if terms and all(terms) else frozenset()
    return frozenset()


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
        self.recipes = set()             # ids of the recipes the game loads (not a gun pack's own)
        self.made = set()                # items some recipe gives
        self.dropped = set()             # items, and "#tags" of items, that a loot table or a loot modifier gives
        self.free = set()                # those of them that some drop gives whatever the player holds
        self.bound = defaultdict(set)    # those that a drop gives only with a tool in hand -> the tools it names
        self.ways = defaultdict(list)    # item -> its recipes, each a list of slots (the items and "#tags" one takes)
        self.tag_items = defaultdict(set)   # item tag -> its values (items, and "#tags")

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
                    raw = zf.read(name)
                    self.read_refs(raw)
                    if kind == "loot_table":
                        self.read_loot(parsed(raw))
                    elif kind == "item_tag":
                        self.tag_items[rid].update(v if isinstance(v, str) else str(v.get("id", ""))
                                                   for v in as_list(as_dict(parsed(raw)).get("values"))
                                                   if isinstance(v, (str, dict)))
                break
        else:
            if path.startswith(("recipe/", "recipes/")):
                raw = zf.read(name)
                self.read_refs(raw)
                # The game loads recipes from recipe/ only (a file in recipes/ is a leftover of an older version);
                # TaCZ reads a gun pack's recipes, for its gun smith table, from either folder.
                in_gun_pack = not name.startswith("data/")
                if in_gun_pack or path.startswith("recipe/"):
                    recipe, results = parsed(raw), set()
                    collect(recipe, RESULT_KEYS, results)
                    self.made |= results
                    slots = list(recipe_slots(recipe))
                    for item in results:
                        self.ways[item].append(slots)
                    if not in_gun_pack:
                        self.recipes.add(f"{ns}:{path[len('recipe/'):]}")
            elif path.startswith(("loot_modifiers/", "loot_modifier/")):
                modifier, given = parsed(zf.read(name)), set()
                collect(modifier, MODIFIER_KEYS, given)
                tools = tools_needed(as_dict(modifier).get("conditions"))
                for item in given:
                    self.drop(item, tools)

    def drop(self, name, tools):
        """Notes an item, or a "#tag" of items, that loot gives: only with one of `tools` in hand, or freely."""
        self.dropped.add(name)
        if tools:
            self.bound[name] |= tools
        else:
            self.free.add(name)

    def read_loot(self, value, tools=frozenset()):
        """The items and item tags a loot table's entries name. A tool condition on a pool or an entry holds for
        everything under it."""
        if isinstance(value, dict):
            tools = tools | tools_needed(value.get("conditions"))
            kind, name = value.get("type"), value.get("name")
            if isinstance(kind, str) and isinstance(name, str):
                if kind.endswith("item"):
                    self.drop(name, tools)
                elif kind.endswith("tag"):
                    self.drop("#" + name, tools)
            for inner in value.values():
                self.read_loot(inner, tools)
        elif isinstance(value, list):
            for inner in value:
                self.read_loot(inner, tools)

    def tag_members(self, tag, seen=()):
        """An item tag's items, through the tags it holds."""
        out = set()
        for value in self.tag_items.get(tag, ()):
            if not value.startswith("#"):
                out.add(value)
            elif value[1:] not in seen:
                out |= self.tag_members(value[1:], seen + (tag,))
        return out

    def obtainable(self):
        """Every item with a recipe or with loot, as far as the data files say."""
        out = set(self.made)
        for name in self.dropped:
            out |= self.tag_members(name[1:]) if name.startswith("#") else {name}
        return out

    def tool_bound(self, named=()):
        """The items players get only with a certain tool in hand, as far as the data files say: an item that every
        drop gives under a tool condition and no recipe makes, and what can only be made from such items. Returns
        item -> the drops it goes back to, each with its tools. `named` are items with a source of another kind.

        Lenient where the files don't say: an item without a recipe and without loot counts as there (a bucket of
        milk), and so does a recipe whose ingredients this can't read."""
        members = {}

        def items_of(name):
            if not name.startswith("#"):
                return {name}
            if name not in members:
                members[name] = self.tag_members(name[1:])
            return members[name]

        def remaining(held):
            # What stays out of reach: an item leaves once one of its recipes has every slot filled from outside.
            changed = True
            while changed:
                changed = False
                for item in list(held):
                    for slots in self.ways.get(item, ()):
                        if all(any(not items_of(o) or items_of(o) - held for o in slot) for slot in slots):
                            held.discard(item)
                            changed = True
                            break
            return held

        free = set(named)
        for name in self.free:
            free |= items_of(name)
        drops = {}
        for name, tools in self.bound.items():
            for item in items_of(name) - free:
                drops.setdefault(item, set()).update(tools)
        # Recipes that only lead to each other (a honey block and its bottles) have a source the files don't
        # show: with the tool drops counted as there, what still can't be made is that, and is left alone.
        free |= remaining(set(self.ways) - free - set(drops))
        held = remaining((set(self.ways) | set(drops)) - free)
        found = {}
        for item in held:
            back, seen, todo = {}, set(), [item]
            while todo:
                one = todo.pop()
                if one in seen:
                    continue
                seen.add(one)
                if one in drops:
                    # Its own drop is the way to it: a recipe it has as well only leads back here.
                    back[one] = drops[one]
                    continue
                for slots in self.ways.get(one, ()):
                    for slot in slots:
                        if not any(not items_of(o) or items_of(o) - held for o in slot):
                            todo += [i for o in slot for i in items_of(o)]
            found[item] = back
        return found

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
        keeps its structures in nova_structures, Towns and Towers in towns_and_towers. The pack's own mods don't
        count beside another jar (REPAIRING)."""
        users = defaultdict(set)
        for slug, namespaces in self.jar_ns.items():
            for ns in namespaces - SHARED_NS:
                users[ns].add(slug)
        for ns, slugs in users.items():
            if len(slugs) > 1:
                slugs = slugs - REPAIRING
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
    sources, source_problems = item_sources()
    asked, found = check_obtainable(book, index, sources)
    problems += source_problems + found
    read, read_problems = tool_drop_quests()
    problems += read_problems + check_tool_drops(book, index, sources, read)
    quests = sum(len(c.quests) for c in book.chapters) if book else 0
    print(f"quest book: {len(book.chapters) if book else 0} chapters, {quests} quests, {len(problems)} problems")
    for p in problems:
        print("  PROBLEM:", p)
    print(f"quest items: {asked} asked for, {len(sources)} of them without a recipe or loot and named in "
          f"pack/quests/item-sources.toml")
    print(f"quests for an item that needs a tool in hand: {len(read)}, named in pack/quests/tool-drops.toml")
    print(f"the server's jars hold {len(index.recipes)} recipes, {len(index.ids['advancement'])} advancements and "
          f"{len(index.ids['loot_table'])} loot tables")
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


def item_sources(path=os.path.join(ROOT, "pack", "quests", "item-sources.toml")):
    """pack/quests/item-sources.toml: the quest items that have no recipe and no loot, each with where players get
    it. Returns the items with their sources, and what is wrong with the file."""
    try:
        with open(path, "rb") as f:
            items = tomllib.load(f).get("items", {})
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/quests/item-sources.toml: {e}"]
    problems = [f"pack/quests/item-sources.toml: {item}: say where players get it"
                for item, source in items.items() if not isinstance(source, str) or not source.strip()]
    return dict(items), problems


def check_obtainable(book, index, sources):
    """Every item a quest asks for has a recipe, loot, or a source named in item-sources.toml; and the file names
    nothing else. Returns the number of different items asked for, and the problems."""
    if book is None:
        return 0, []
    asked = defaultdict(list)
    for chapter in book.chapters:
        for quest in chapter.quests:
            for task in quest.tasks:
                if task.kind == "item" and not task.value.startswith("#"):
                    asked[task.value].append(f"{chapter.key}.{quest.key}")
    have, problems = index.obtainable(), []
    for item, quests in sorted(asked.items()):
        if item not in have and item not in sources and item in index.ids["item"]:
            problems.append(f"{quests[0]}: no recipe makes {item} and no loot gives it in the server's set: name where "
                            f"players get it in pack/quests/item-sources.toml, or change the quest")
    for item in sorted(sources):
        if item not in asked:
            problems.append(f"pack/quests/item-sources.toml: no quest asks for {item}")
        elif item in have:
            problems.append(f"pack/quests/item-sources.toml: {item} has a recipe or loot now: the entry is out of "
                            f"date")
    return len(asked), problems


def tool_drop_quests(path=os.path.join(ROOT, "pack", "quests", "tool-drops.toml")):
    """pack/quests/tool-drops.toml: the quests that ask for an item players get only with a certain tool in hand,
    each with what its text says about the tool. Returns the quests, and what is wrong with the file."""
    try:
        with open(path, "rb") as f:
            quests = tomllib.load(f).get("quests", {})
    except (OSError, tomllib.TOMLDecodeError) as e:
        return {}, [f"pack/quests/tool-drops.toml: {e}"]
    problems = [f"pack/quests/tool-drops.toml: {quest}: say what the quest's text tells about the tool"
                for quest, about in quests.items() if not isinstance(about, str) or not about.strip()]
    return dict(quests), problems


def check_tool_drops(book, index, sources, read):
    """Every quest that asks for an item players get only with a certain tool in hand is named in tool-drops.toml,
    and the file names no other quest. A task that takes a tag counts when every item of the tag is such an item."""
    if book is None:
        return []
    bound, needing = index.tool_bound(sources), {}
    for chapter in book.chapters:
        for quest in chapter.quests:
            for task in quest.tasks:
                if task.kind == "item":
                    items = index.tag_members(task.value[1:]) if task.value.startswith("#") else {task.value}
                    if items and all(item in bound for item in items):
                        needing.setdefault(f"{chapter.key}.{quest.key}", (task.value, bound[min(items)]))
    def drops(tools):
        return f"drops only with {' or '.join(sorted(tools))} in hand"

    problems = []
    for quest, (item, back) in sorted(needing.items()):
        if quest not in read:
            what = f"{item} {drops(back[item])}" if list(back) == [item] else (
                f"{item} is made only from "
                + " and ".join(f"{drop}, which {drops(tools)}" for drop, tools in sorted(back.items())))
            problems.append(f"{quest}: {what}: say so in the quest's text, then name the quest in "
                            f"pack/quests/tool-drops.toml")
    for quest in sorted(read):
        if quest not in needing:
            problems.append(f"pack/quests/tool-drops.toml: {quest} asks for no item that needs a tool in hand: the "
                            f"entry is out of date")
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
