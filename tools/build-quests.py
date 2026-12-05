#!/usr/bin/env python3
"""Builds FTB Quests' files from the quest book's readable source in pack/quests/.

    tools/build-quests.py            write dist/quests/ (data.snbt, chapter_groups.snbt, chapters/, lang/en_us.snbt)
    tools/build-quests.py --check    only read pack/quests/ and report problems in its shape

tools/build-release.py builds it into the release, and the server updater installs it in config/ftbquests/quests/;
the server sends the book to every player. docs/quests.md explains the source format. Run tools/check-quests.py
too: it also checks every id against the jars.

Every object gets a fixed 64-bit id made from its keys (chapter key, quest key, what a task asks), so building again
gives the same ids, and a team's progress, which FTB Quests keeps by id in the world, carries over. Renaming a
chapter or quest key, or changing what a task asks, makes a new quest or task (progress on it starts over).
"""
import hashlib, os, re, shutil, sys, tomllib

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
FILE_VERSION = 13          # FTB Quests 2101.1.x writes data.snbt version 13; any other number makes it rewrite files
KEY = re.compile(r"^[a-z0-9_]+$")   # chapter and quest keys (a chapter's key is also its file name)
RID = re.compile(r"^#?[a-z0-9_.-]+:[a-z0-9_./-]+$")
COUNTED = re.compile(r"^(#?[a-z0-9_.-]+:[a-z0-9_./-]+)(?:\*(\d+))?$")
DURATION = re.compile(r"^(\d+)\s*(s|m|h|d)$")
SHAPES = {"circle", "square", "rsquare", "diamond", "pentagon", "hexagon", "octagon", "heart", "gear"}

# Quest keys in chapter files, and what they become. Anything else is a typo and is reported.
TASK_KEYS = {"item", "items", "count", "consume", "kill", "kills", "advancement", "structure", "biome", "dimension",
             "check", "stat", "value"}
REWARD_KEYS = {"xp", "xp_levels", "give", "loot", "loot_title", "reward"}
OTHER_KEYS = {"key", "title", "subtitle", "text", "needs", "needs_any", "icon", "shape", "size", "optional",
              "repeat", "cooldown", "mods", "x", "y"}
CHAPTER_KEYS = {"title", "subtitle", "icon", "mods", "xp", "quest", "shape"}


class Problems(list):
    def add(self, where, text):
        self.append(f"{where}: {text}")


def stable_id(*parts):
    """A fixed id for an object, from its keys. Never 0 or 1 (1 is the quest file itself); top bit clear."""
    digest = hashlib.sha256("cosmiocraft-quests|".encode() + "|".join(parts).encode()).digest()
    value = int.from_bytes(digest[:8], "big") & 0x7FFF_FFFF_FFFF_FFFF
    return value if value > 1 else value + 2


def hexid(value):
    return "%016X" % value


def as_list(value):
    if value is None:
        return []
    return list(value) if isinstance(value, list) else [value]


def seconds(text):
    m = DURATION.match(str(text).strip())
    if not m:
        return None
    return int(m.group(1)) * {"s": 1, "m": 60, "h": 3600, "d": 86400}[m.group(2)]


class Task:
    def __init__(self, kind, value, count=1, title=None, consume=False):
        self.kind, self.value, self.count, self.title, self.consume = kind, value, count, title, consume

    def signature(self):
        return f"{self.kind}:{self.value}:{self.count}"


class Reward:
    def __init__(self, kind, value, count=1, title=None):
        self.kind, self.value, self.count, self.title = kind, value, count, title

    def signature(self):
        return f"{self.kind}:{self.value}:{self.count}"


class Quest:
    def __init__(self, chapter, key):
        self.chapter, self.key = chapter, key
        self.title = self.subtitle = self.icon = self.shape = None
        self.text, self.needs, self.tasks, self.rewards, self.mods = [], [], [], [], []
        self.needs_any = self.optional = self.repeat = False
        self.cooldown = 0
        self.size = None
        self.x = self.y = None
        self.id = stable_id("quest", chapter.key, key)

    @property
    def where(self):
        return f"quests/chapters/{self.chapter.key}.toml quest {self.key}"


class Chapter:
    def __init__(self, key, group):
        self.key, self.group = key, group
        self.title, self.subtitle, self.icon, self.mods, self.quests = key, [], None, [], []
        self.shape = None
        self.id = stable_id("chapter", key)


class Group:
    def __init__(self, key, title):
        self.key, self.title = key, title
        self.id = stable_id("group", key)


class Book:
    def __init__(self):
        self.title = "Quests"
        self.progression = "flexible"
        self.default_xp = 50
        self.groups, self.chapters, self.no_quests = [], [], {}

    def quests(self):
        for chapter in self.chapters:
            yield from chapter.quests

    def references(self):
        """(where, kind, id) for every id the book names; check-quests.py checks each against the jars."""
        for chapter in self.chapters:
            if chapter.icon:
                yield f"quests/chapters/{chapter.key}.toml icon", "icon", chapter.icon
            for q in chapter.quests:
                if q.icon:
                    yield q.where + " icon", "icon", q.icon
                for t in q.tasks:
                    if t.kind in ("item", "kill", "advancement", "structure", "biome", "dimension", "stat"):
                        yield q.where, t.kind, t.value
                for r in q.rewards:
                    if r.kind == "item":
                        yield q.where + " reward", "item", r.value
                    elif r.kind == "loot":
                        yield q.where + " reward", "loot", r.value

    def mod_claims(self):
        for chapter in self.chapters:
            for slug in chapter.mods:
                yield f"quests/chapters/{chapter.key}.toml", slug
            for q in chapter.quests:
                for slug in q.mods:
                    yield q.where, slug


def read_toml(path, problems):
    try:
        with open(path, "rb") as f:
            return tomllib.load(f)
    except (OSError, tomllib.TOMLDecodeError) as e:
        problems.add(os.path.relpath(path, ROOT).replace(os.sep, "/"), f"can't read: {e}")
        return None


def text_lines(value, where, problems, what="text"):
    if value is None:
        return []
    if isinstance(value, str):
        return value.split("\n")
    if isinstance(value, list) and all(isinstance(v, str) for v in value):
        return list(value)
    problems.add(where, f"{what} must be a string or a list of strings")
    return []


def is_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def counted(value, where, problems, what):
    """"ns:path" or "ns:path*N" -> (id, N). Tags (#...) aren't taken: FTB Quests wants one item or mob here."""
    m = COUNTED.match(str(value))
    if not m or m.group(1).startswith("#"):
        problems.add(where, f"{what} {value!r} is not an id like mod:name (or mod:name*count)")
        return None
    return m.group(1), int(m.group(2) or 1)


def positive_int(value, where, problems, what):
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        problems.add(where, f"{what} must be a whole number of 1 or more, not {value!r}")
        return 1
    return value


def read_quest(chapter, data, problems):
    key = data.get("key")
    if not isinstance(key, str) or not KEY.match(key):
        problems.add(f"quests/chapters/{chapter.key}.toml", f"a quest has no key, or a key that isn't lowercase "
                     f"letters, digits and _ ({key!r}; title {data.get('title')!r})")
        return None
    q = Quest(chapter, key)
    w = q.where
    unknown = set(data) - TASK_KEYS - REWARD_KEYS - OTHER_KEYS
    if unknown:
        problems.add(w, f"unknown setting(s) {', '.join(sorted(unknown))}")
    q.title = data.get("title")
    if not isinstance(q.title, str) or not q.title.strip():
        problems.add(w, "needs a title")
    q.subtitle = data.get("subtitle")
    if q.subtitle is not None and not isinstance(q.subtitle, str) and \
            not (isinstance(q.subtitle, list) and all(isinstance(v, str) for v in q.subtitle)):
        problems.add(w, "subtitle must be a string or a list of strings")
        q.subtitle = None
    q.text = text_lines(data.get("text"), w, problems)
    q.needs = as_list(data.get("needs"))
    q.needs_any = bool(data.get("needs_any", False))
    q.icon = data.get("icon")
    q.shape = data.get("shape")
    if q.shape is not None and q.shape not in SHAPES:
        problems.add(w, f"shape must be one of {', '.join(sorted(SHAPES))}")
    q.size = data.get("size")
    if q.size is not None and (not is_number(q.size) or q.size <= 0):
        problems.add(w, f"size must be a number above 0, like 1.25, not {q.size!r}")
        q.size = None
    q.optional = bool(data.get("optional", False))
    q.repeat = bool(data.get("repeat", False))
    q.mods = as_list(data.get("mods"))
    q.x, q.y = data.get("x"), data.get("y")
    if (q.x is None) != (q.y is None):
        problems.add(w, "give both x and y, or neither")
    elif q.x is not None and not (is_number(q.x) and is_number(q.y)):
        problems.add(w, "x and y must be numbers")
        q.x = q.y = None
    if "cooldown" in data:
        q.cooldown = seconds(data["cooldown"])
        if q.cooldown is None:
            problems.add(w, f"cooldown {data['cooldown']!r} must look like 30m, 6h or 2d")
            q.cooldown = 0
        if not q.repeat:
            problems.add(w, "cooldown without repeat = true")

    # Tasks
    count = positive_int(data.get("count", 1), w, problems, "count")
    consume = bool(data.get("consume", False))
    for raw in as_list(data.get("item")):
        c = counted(raw, w, problems, "item")
        if c:
            q.tasks.append(Task("item", c[0], c[1] if c[1] > 1 else count, consume=consume))
    for raw in as_list(data.get("items")):
        c = counted(raw, w, problems, "item")
        if c:
            q.tasks.append(Task("item", c[0], c[1], consume=consume))
    kills = positive_int(data.get("kills", 1), w, problems, "kills")
    for raw in as_list(data.get("kill")):
        c = counted(raw, w, problems, "mob")
        if c:
            q.tasks.append(Task("kill", c[0], c[1] if c[1] > 1 else kills))
    for kind in ("advancement", "structure", "biome", "dimension"):
        for raw in as_list(data.get(kind)):
            if not RID.match(str(raw)) or (raw.startswith("#") and kind not in ("structure", "biome")):
                problems.add(w, f"{kind} {raw!r} is not an id like mod:name")
                continue
            q.tasks.append(Task(kind, raw))
    for raw in as_list(data.get("check")):
        if not isinstance(raw, str) or not raw.strip():
            problems.add(w, "check must be the text of what to tick off")
            continue
        q.tasks.append(Task("checkmark", raw.strip(), title=raw.strip()))
    if "stat" in data:
        if not RID.match(str(data["stat"])) or str(data["stat"]).startswith("#"):
            problems.add(w, f"stat {data['stat']!r} is not an id like minecraft:animals_bred")
        else:
            q.tasks.append(Task("stat", data["stat"], positive_int(data.get("value", 1), w, problems, "value")))
    elif "value" in data:
        problems.add(w, "value without stat")
    if not q.tasks:
        problems.add(w, "has no task (item, kill, advancement, structure, biome, dimension, check or stat)")
    if q.repeat and not any(t.kind in ("item", "kill", "checkmark", "stat") for t in q.tasks):
        problems.add(w, "a repeatable quest needs a task that can be done again (item, kill, check or stat)")

    # Rewards
    if "xp" in data:
        q.rewards.append(Reward("xp", None, positive_int(data["xp"], w, problems, "xp")))
    if "xp_levels" in data:
        q.rewards.append(Reward("xp_levels", None, positive_int(data["xp_levels"], w, problems, "xp_levels")))
    for raw in as_list(data.get("give")):
        c = counted(raw, w, problems, "give")
        if c:
            q.rewards.append(Reward("item", c[0], c[1]))
    loot_title = data.get("loot_title")
    for raw in as_list(data.get("loot")):
        if not RID.match(str(raw)) or str(raw).startswith("#") or not str(raw).split(":", 1)[1].startswith("chests/"):
            # /loot give ... loot <table> rolls a table as a chest would; other kinds of table need other context
            problems.add(w, f"loot {raw!r} is not a chest loot table id like minecraft:chests/simple_dungeon")
            continue
        q.rewards.append(Reward("loot", raw, title=loot_title or "A bag of loot"))
    if loot_title and "loot" not in data:
        problems.add(w, "loot_title without loot")
    if data.get("reward", True) is False:
        if q.rewards:
            problems.add(w, "reward = false, but it also names rewards")
    elif not q.rewards:
        q.rewards.append(Reward("xp", None, chapter.xp))
    return q


def load_book(folder):
    """Reads quests/ into a Book. Returns (book or None, problems)."""
    problems = Problems()
    book = Book()
    data = read_toml(os.path.join(folder, "book.toml"), problems)
    if data is None:
        return None, problems
    book.title = data.get("title", book.title)
    book.progression = data.get("progression", book.progression)
    if book.progression not in ("flexible", "linear"):
        problems.add("quests/book.toml", "progression must be flexible or linear")
    book.default_xp = positive_int(data.get("xp", book.default_xp), "quests/book.toml", problems, "xp")
    listed = []
    for g in data.get("group", []):
        if not g.get("key") or not g.get("title"):
            problems.add("quests/book.toml", "every [[group]] needs a key and a title")
            continue
        group = Group(g["key"], g["title"])
        book.groups.append(group)
        for ckey in g.get("chapters", []):
            if not isinstance(ckey, str) or not KEY.match(ckey):
                problems.add("quests/book.toml", f"group {g['key']}: chapter {ckey!r} isn't a key of lowercase letters, "
                             f"digits and _ (the name of its file in chapters/, without .toml)")
                continue
            listed.append(ckey)
            cdata = read_toml(os.path.join(folder, "chapters", ckey + ".toml"), problems)
            if cdata is None:
                continue
            chapter = Chapter(ckey, group)
            w = f"quests/chapters/{ckey}.toml"
            unknown = set(cdata) - CHAPTER_KEYS
            if unknown:
                problems.add(w, f"unknown setting(s) {', '.join(sorted(unknown))}")
            chapter.title = cdata.get("title", ckey)
            chapter.subtitle = text_lines(cdata.get("subtitle"), w, problems, "subtitle")
            chapter.icon = cdata.get("icon")
            chapter.mods = as_list(cdata.get("mods"))
            chapter.xp = positive_int(cdata.get("xp", book.default_xp), w, problems, "xp")
            chapter.shape = cdata.get("shape")
            if chapter.shape is not None and chapter.shape not in SHAPES:
                problems.add(w, f"shape must be one of {', '.join(sorted(SHAPES))}")
                chapter.shape = None
            for qdata in cdata.get("quest", []):
                q = read_quest(chapter, qdata, problems)
                if q:
                    chapter.quests.append(q)
            if not chapter.quests:
                problems.add(w, "has no quests")
            book.chapters.append(chapter)
    if len(set(listed)) != len(listed):
        problems.add("quests/book.toml", "a chapter is listed twice")
    on_disk = {f[:-5] for f in os.listdir(os.path.join(folder, "chapters")) if f.endswith(".toml")} \
        if os.path.isdir(os.path.join(folder, "chapters")) else set()
    for extra in sorted(on_disk - set(listed)):
        problems.add(f"quests/chapters/{extra}.toml", "is not listed in any [[group]] of quests/book.toml")
    nq = read_toml(os.path.join(folder, "no-quests.toml"), problems) or {}
    for slug, reason in nq.get("mods", {}).items():
        if not isinstance(reason, str) or len(reason.strip()) < 8:
            problems.add("quests/no-quests.toml", f"{slug} needs a reason")
        book.no_quests[slug] = reason
    resolve(book, problems)
    return book, problems


def resolve(book, problems):
    """Dependencies by key ("key" in the same chapter, "chapter:key" elsewhere); duplicate keys; loops; ids."""
    by_key = {}
    for chapter in book.chapters:
        for q in chapter.quests:
            k = f"{chapter.key}:{q.key}"
            if k in by_key:
                problems.add(q.where, "the key is used twice in this chapter")
            by_key[k] = q
    for q in book.quests():
        resolved = []
        for need in q.needs:
            full = need if ":" in str(need) else f"{q.chapter.key}:{need}"
            if full not in by_key:
                problems.add(q.where, f"needs {need!r}, which is no quest key")
            elif by_key[full] is q:
                problems.add(q.where, "needs itself")
            else:
                resolved.append(by_key[full])
        q.deps = resolved
    state = {}

    def visit(q, path):
        if state.get(q) == 1:
            problems.add(q.where, "dependency loop: " + " -> ".join(p.key for p in path + [q]))
            return
        if state.get(q) == 2:
            return
        state[q] = 1
        for d in q.deps:
            visit(d, path + [q])
        state[q] = 2

    for q in book.quests():
        visit(q, [])
    seen = {1: "the quest file"}
    for obj, label in [(g, f"group {g.key}") for g in book.groups] + \
                      [(c, f"chapter {c.key}") for c in book.chapters] + [(q, q.where) for q in book.quests()]:
        if obj.id in seen:
            problems.add(label, f"id clash with {seen[obj.id]}; change the key")
        seen[obj.id] = label
    for q in book.quests():
        used = {}
        q.task_ids = []
        for t in q.tasks:
            n = used.get(t.signature(), 0)
            used[t.signature()] = n + 1
            q.task_ids.append(stable_id("task", q.chapter.key, q.key, t.signature(), str(n)))
        used = {}
        q.reward_ids = []
        for r in q.rewards:
            n = used.get(r.signature(), 0)
            used[r.signature()] = n + 1
            q.reward_ids.append(stable_id("reward", q.chapter.key, q.key, r.signature(), str(n)))


MAX_ROWS = 8      # a column taller than this wraps into a second column beside it


def layout(chapter):
    """Columns by dependency depth (wrapping after MAX_ROWS), rows ordered by the parents' rows, centered.
    x/y in a quest override it."""
    depth = {}

    def d(q):
        if q not in depth:
            depth[q] = 0
            local = [p for p in q.deps if p.chapter is chapter]
            depth[q] = 1 + max((d(p) for p in local), default=-1)
        return depth[q]

    for q in chapter.quests:
        d(q)
    columns = {}
    for q in chapter.quests:
        columns.setdefault(depth[q], []).append(q)
    pos = {}
    x = 0.0
    for col in sorted(columns):
        quests = columns[col]

        def parent_row(q):
            rows = [pos[p][1] for p in q.deps if p in pos]
            return sum(rows) / len(rows) if rows else 0.0

        quests = sorted(quests, key=lambda q: (parent_row(q), chapter.quests.index(q)))
        for start in range(0, len(quests), MAX_ROWS):
            part = quests[start:start + MAX_ROWS]
            top = -(len(part) - 1) * 1.5 / 2
            for i, q in enumerate(part):
                pos[q] = (x, top + i * 1.5)
            x += 1.75
        x += 0.25
    for q in chapter.quests:
        if q.x is not None:
            pos[q] = (float(q.x), float(q.y))
    return pos


# --- SNBT, the way FTB Library reads it -------------------------------------------------------------------------

def snbt_str(s):
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"') + '"'


class L(int):
    """A long (written with an L)."""


class D(float):
    """A double (written with a d)."""


def snbt(value, indent=0):
    pad = "\t" * indent
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, L):
        return f"{int(value)}L"
    if isinstance(value, D):
        return f"{float(value)!r}d"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        return f"{value!r}d"
    if isinstance(value, str):
        return snbt_str(value)
    if isinstance(value, dict):
        if not value:
            return "{ }"
        lines = ["{"]
        for k, v in value.items():
            key = k if re.match(r"^[A-Za-z0-9_]+$", k) else snbt_str(k)
            lines.append(f"{pad}\t{key}: {snbt(v, indent + 1)}")
        lines.append(pad + "}")
        return "\n".join(lines)
    if isinstance(value, list):
        if not value:
            return "[ ]"
        if all(isinstance(v, str) for v in value):
            return "[" + ", ".join(snbt_str(v) for v in value) + "]" if len(value) <= 3 and \
                sum(len(v) for v in value) < 80 else \
                "[\n" + "\n".join(f"{pad}\t{snbt_str(v)}" for v in value) + f"\n{pad}]"
        return "[\n" + "\n".join(f"{pad}\t{snbt(v, indent + 1)}" for v in value) + f"\n{pad}]"
    raise TypeError(value)


def task_nbt(t, tid):
    n = {"id": hexid(tid), "type": t.kind}
    if t.kind == "item":
        n["item"] = {"id": t.value, "count": 1}
        n["count"] = L(t.count)
        if t.consume:
            n["consume_items"] = True
    elif t.kind == "kill":
        n["entity"] = t.value
        n["value"] = L(t.count)
    elif t.kind == "advancement":
        n["advancement"] = t.value
        n["criterion"] = ""
    elif t.kind in ("structure", "biome", "dimension"):
        n[t.kind] = t.value
    elif t.kind == "stat":
        n["stat"] = t.value
        n["value"] = t.count
    return n


def reward_nbt(r, rid):
    if r.kind == "xp":
        return {"id": hexid(rid), "type": "xp", "xp": r.count}
    if r.kind == "xp_levels":
        return {"id": hexid(rid), "type": "xp_levels", "xp_levels": r.count}
    if r.kind == "item":
        return {"id": hexid(rid), "type": "item", "item": {"id": r.value, "count": 1}, "count": r.count}
    if r.kind == "loot":
        return {"id": hexid(rid), "type": "command", "command": f"/loot give @s loot {r.value}",
                "permission_level": 2, "silent": True}
    raise ValueError(r.kind)


def write_book(book, out):
    """Writes FTB Quests' folder. out is replaced completely."""
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "chapters"))
    os.makedirs(os.path.join(out, "lang"))
    lang = {"file.0000000000000001.title": book.title}
    data = {
        "version": FILE_VERSION, "default_reward_team": False, "default_consume_items": False,
        "default_autoclaim_rewards": "disabled", "default_quest_shape": "circle", "default_quest_disable_jei": False,
        "emergency_items_cooldown": 300, "drop_loot_crates": False, "disable_gui": False, "grid_scale": D(0.5),
        "pause_game": False, "lock_message": "", "progression_mode": book.progression, "detection_delay": 20,
        "show_lock_icons": True, "drop_book_on_death": False, "hide_excluded_quests": False,
        "fallback_locale": "en_us", "icon": {"id": "ftbquests:book"},
    }
    write(out, "data.snbt", data)
    groups = []
    for g in book.groups:
        groups.append({"id": hexid(g.id)})
        lang[f"chapter_group.{hexid(g.id)}.title"] = g.title
    write(out, "chapter_groups.snbt", {"chapter_groups": groups})
    order = {}
    for chapter in book.chapters:
        order[chapter.group.key] = order.get(chapter.group.key, -1) + 1
        pos = layout(chapter)
        cid = hexid(chapter.id)
        lang[f"chapter.{cid}.title"] = chapter.title
        if chapter.subtitle:
            lang[f"chapter.{cid}.chapter_subtitle"] = chapter.subtitle
        quests = []
        for q in chapter.quests:
            qid = hexid(q.id)
            n = {"id": qid, "x": D(pos[q][0]), "y": D(pos[q][1])}
            if q.icon:
                n["icon"] = {"id": q.icon}
            if q.shape:
                n["shape"] = q.shape
            if q.size:
                n["size"] = D(q.size)
            if q.deps:
                n["dependencies"] = [hexid(p.id) for p in q.deps]
            if q.needs_any:
                n["dependency_requirement"] = "one_completed"
            if q.optional:
                n["optional"] = True
            if q.repeat:
                n["can_repeat"] = True
            if q.cooldown:
                n["repeat_cooldown"] = q.cooldown
            n["tasks"] = [task_nbt(t, tid) for t, tid in zip(q.tasks, q.task_ids)]
            n["rewards"] = [reward_nbt(r, rid) for r, rid in zip(q.rewards, q.reward_ids)]
            quests.append(n)
            lang[f"quest.{qid}.title"] = q.title
            if q.subtitle:
                lang[f"quest.{qid}.quest_subtitle"] = q.subtitle
            if q.text:
                lang[f"quest.{qid}.quest_desc"] = q.text
            for t, tid in zip(q.tasks, q.task_ids):
                if t.title:
                    lang[f"task.{hexid(tid)}.title"] = t.title
            for r, rid in zip(q.rewards, q.reward_ids):
                if r.title:
                    lang[f"reward.{hexid(rid)}.title"] = r.title
        c = {"id": cid, "group": hexid(chapter.group.id), "order_index": order[chapter.group.key],
             "filename": chapter.key, "default_quest_shape": chapter.shape or "",
             "default_hide_dependency_lines": False, "quests": quests, "quest_links": [], "images": []}
        if chapter.icon:
            c["icon"] = {"id": chapter.icon}
        write(os.path.join(out, "chapters"), chapter.key + ".snbt", c)
    write(os.path.join(out, "lang"), "en_us.snbt", lang)


def write(folder, name, value):
    with open(os.path.join(folder, name), "w", encoding="utf-8", newline="\n") as f:
        f.write(snbt(value) + "\n")


def main():
    args = sys.argv[1:]
    if args not in ([], ["--check"]):
        sys.exit("usage: tools/build-quests.py [--check]")
    book, problems = load_book(os.path.join(ROOT, "pack", "quests"))
    if problems:
        for p in problems:
            print("  PROBLEM:", p)
        sys.exit(f"pack/quests/ has {len(problems)} problems; nothing written")
    quests = sum(len(c.quests) for c in book.chapters)
    if args == ["--check"]:
        print(f"pack/quests/: {len(book.chapters)} chapters, {quests} quests, 0 problems")
        return
    out = os.path.join(ROOT, "dist", "quests")
    write_book(book, out)
    print(f"{os.path.relpath(out, ROOT)}/: {len(book.chapters)} chapters in {len(book.groups)} groups, {quests} quests")


if __name__ == "__main__":
    main()
