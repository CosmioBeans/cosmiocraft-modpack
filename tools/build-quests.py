#!/usr/bin/env python3
"""Builds FTB Quests' files from the quest book's readable source in pack/quests/.

    tools/build-quests.py            write dist/quests/ (data.snbt, chapter_groups.snbt, chapters/, lang/*.snbt)
    tools/build-quests.py --check    only read pack/quests/ and report problems in its shape, and each language's
                                     missing texts (after the self-test below)
    tools/build-quests.py --test     only the self-test: builds a small book with every feature, and breaks it
    tools/build-quests.py --keep-keys    add the book's keys to pack/quests/released-keys.toml, as part of a release

tools/build-release.py builds it into the release, and the server updater installs it in config/ftbquests/quests/;
the server sends the book to every player. Run tools/check-quests.py too: it also checks every id against the
jars.

Every object gets a fixed 64-bit id made from its keys (chapter key, quest key, what a task asks), so building again
gives the same ids, and a team's progress, which FTB Quests keeps by id in the world, carries over. Renaming a
chapter or quest key, or changing what a task asks, makes a new quest or task (progress on it starts over).
pack/quests/released-keys.toml has every key a release had: --check fails for one that the book no longer has, and
tools/build-release.py refuses a version whose keys are not all in it.

Languages
---------
English is the chapter files themselves (pack/quests/book.toml and chapters/*.toml). Every other language is one file,
pack/quests/lang/<code>.toml, with the codes of the dashboard's and the app's languages (LANGUAGES below: de, es, fr,
it, ja, ko, pl, pt-br, ru, tr, zh-hans). Each file holds that language's texts by chapter key and quest key:

    title = "CosmioCraft"                       # the book's title

    [group]                                     # chapter group titles, by their key in book.toml
    start = "Primeros pasos"

    [chapter.welcome]                           # a chapter: title and subtitle
    title = "Bienvenida"
    subtitle = "Para empezar: cómo funcionan el libro, los grupos y las ayudas del pack"

    [quest.welcome.party]                       # a quest, by chapter key and quest key
    title = "Unirse a un grupo"
    subtitle = "..."                            # only where the English quest has one
    text = [                                    # a string or a list of lines, as in the chapter
      "En la pantalla de grupos, Alt+' (o /ftbteams), se puede crear un grupo o unirse a uno.",
      "Un grupo comparte el progreso de las misiones, y sus terrenos reclamados protegen las construcciones de todos.",
    ]
    check = "En un grupo (o jugando en solitario)"   # check tasks: a string, or a list in the chapter's order
    loot_title = "Botín de la fortaleza"        # the title of the quest's loot rolls
    command = ["..."]                           # the titles of its [[quest.command]] rewards, in order
    stage = ["..."]                             # the titles of its [[quest.stage]] rewards, in order

Any text can be left out: FTB Quests shows the English one instead (fallback_locale en_us). A text the English book
doesn't have (a quest key that doesn't exist, a subtitle the English quest lacks, more checks than it has) is a
problem. So is what the pack's wording rules leave out: exclamation marks and em dashes in every language, and in
English "you", "your", "yours" and "yourself" (the book never addresses the reader). A check task's text is part of
its id, so an English check text that breaks the rules stays, listed in ENGLISH_CHECKS_KEPT, until its progress may
start over. The build writes each language for every Minecraft locale of it (es for es_es, es_mx, es_ar and the
rest): FTB Quests looks a player's texts up by the game's own language code, with no family fallback of its own.

Command rewards, stages and party rewards
-----------------------------------------
    [[quest]]
    key = "andesite_casings"
    title = "Casings for the Common Works"
    item = "create:andesite_casing*32"
    consume = true
    repeat = true
    has_stage = "works_open"          # task: the player has the stage (a list for several)
    team_stage = true                 #   ... or, with this, the party has it (FTB Teams' party stages)

    [[quest.command]]                 # a command reward; any number of them, after the quest's own settings
    run = "/scoreboard players add #casings cc_works 32"
    title = "32 casings for the common works"   # required: what it does, in words (translated like any text)
    team = true                       # one claim for the whole party (default: each player claims their own)
    elevate_perms = true              # run with permission level 2, which /scoreboard, /function, /give and most
                                      #   commands need (players have 0; without it the command fails)
    silent = true                     # hide the command's own chat output

    [[quest.stage]]                   # a stage reward
    add = "works_casings"             # or remove = "..."
    title = "The casing crew"         # required
    team = true                       # a party stage (FTB Teams); without it, a player stage (a vanilla /tag)

The command runs as the player who claims the reward. FTB Quests fills in {p} (that player's name), {team} (the
party's name, which may have spaces), {team_id} (the party's short name, no spaces), {long_team_id} (its UUID),
{member_count}, {online_member_count}, {x}, {y}, {z}, {chapter} and {quest}; any other {word} is a problem. A
command that adds to a shared score wants team = true, or every member's claim runs it again.
"""
import hashlib, json, os, re, shutil, sys, textwrap, tomllib

from titles import problems as name_problems, title_case   # tools/titles.py: the form of the English names

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
FILE_VERSION = 13          # FTB Quests 2101.1.x writes data.snbt version 13; any other number makes it rewrite files
KEY = re.compile(r"^[a-z0-9_]+$")   # chapter and quest keys (a chapter's key is also its file name)
RID = re.compile(r"^#?[a-z0-9_.-]+:[a-z0-9_./-]+$")
COUNTED = re.compile(r"^(#?[a-z0-9_.-]+:[a-z0-9_./-]+)(?:\*(\d+))?$")
DURATION = re.compile(r"^(\d+)\s*(s|m|h|d)$")
SHAPES = {"circle", "square", "rsquare", "diamond", "pentagon", "hexagon", "octagon", "heart", "gear"}
STAGE = re.compile(r"^[a-z0-9_.-]+$")   # stage names: a vanilla /tag takes letters, digits and _ . - +

# Quest keys in chapter files, and what they become. Anything else is a typo and is reported.
TASK_KEYS = {"item", "items", "count", "consume", "kill", "kills", "kill_title", "advancement", "structure", "biome",
             "dimension", "check", "stat", "value", "has_stage", "team_stage", "points"}
REWARD_KEYS = {"xp", "xp_levels", "give", "loot", "loot_title", "reward", "command", "stage"}
OTHER_KEYS = {"key", "title", "subtitle", "text", "needs", "needs_any", "icon", "shape", "size", "optional",
              "repeat", "cooldown", "mods", "x", "y"}
CHAPTER_KEYS = {"title", "subtitle", "icon", "mods", "xp", "quest", "shape"}
COMMAND_KEYS = {"run", "title", "team", "elevate_perms", "silent"}
STAGE_KEYS = {"add", "remove", "title", "team"}

# What FTB Quests 2101.1.39 fills into a command reward (CommandReward.claim); it leaves any other {word} as it is.
PLACEHOLDERS = {"p", "x", "y", "z", "chapter", "quest", "team", "team_id", "long_team_id", "member_count",
                "online_member_count"}
PLACEHOLDER = re.compile(r"[{](\w+)}")
# Vanilla commands a player (permission level 0) can't run: a reward that runs one needs elevate_perms = true.
OP_COMMANDS = {"advancement", "attribute", "bossbar", "clear", "clone", "damage", "data", "datapack",
               "defaultgamemode", "difficulty", "effect", "enchant", "execute", "experience", "fill", "fillbiome",
               "forceload", "function", "gamemode", "gamerule", "give", "item", "kill", "locate", "loot", "particle",
               "place", "playsound", "recipe", "return", "ride", "say", "schedule", "scoreboard", "setblock",
               "setworldspawn", "spawnpoint", "spectate", "spreadplayers", "stopsound", "summon", "tag", "team",
               "teleport", "tellraw", "time", "title", "tp", "weather", "worldborder", "xp"}

# The book's languages: the dashboard's and the app's codes (pack/quests/lang/<code>.toml), each with the Minecraft
# locales it serves. FTB Quests picks a player's texts by the game's language code alone, so a language is written
# once per locale. English is the chapter files (en_us, FTB Quests' fallback_locale); any locale not listed here
# (en_gb, zh_tw, ...) shows English. German and French serve their regional locales, Portuguese both Portugal and
# Brazil; Simplified Chinese serves zh_cn only (zh_tw and zh_hk are Traditional script).
FALLBACK_LOCALE = "en_us"
LANGUAGES = {
    "de": ["de_de", "de_at", "de_ch"],
    "es": ["es_es", "es_mx", "es_ar", "es_cl", "es_uy", "es_ve", "es_ec"],
    "fr": ["fr_fr", "fr_ca", "fr_ch"],
    "it": ["it_it"],
    "ja": ["ja_jp"],
    "ko": ["ko_kr"],
    "pl": ["pl_pl"],
    "pt-br": ["pt_br", "pt_pt"],
    "ru": ["ru_ru"],
    "tr": ["tr_tr"],
    "zh-hans": ["zh_cn"],
}
# The pack's wording rules: no exclamation marks and no em dashes in any language (translated_text checks the
# translations, check_english the English book), and the English never addresses the reader.
FORBIDDEN = {"!": "an exclamation mark", "¡": "an exclamation mark", "！": "an exclamation mark",
             "—": "an em dash"}
SECOND_PERSON = re.compile(r"\b(?:you|your|yours|yourself|yourselves)\b", re.IGNORECASE)
# English check texts that break the wording rules but can't change yet: a check task's text is part of its id
# (Task.signature), so new wording starts every party's progress on that task over. Each entry is (chapter key,
# quest key, check text). An entry that matches no check in the book is a problem: once a text is reworded, its
# entry goes too.
ENGLISH_CHECKS_KEPT = set()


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


# A repeatable quest may need one of the CosmioCraft mod's own advancements: when such a quest completes, the mod
# revokes the advancement from the party's members online, so the next time counts again (an advancement task only
# asks whether the advancement is done, and any other advancement would complete the quest again at once).
OWN_ADVANCEMENTS = "cosmiocraft:"


def own_advancement(task):
    return task.kind == "advancement" and str(task.value).startswith(OWN_ADVANCEMENTS)


class Task:
    def __init__(self, kind, value, count=1, title=None, consume=False, team=False):
        self.kind, self.value, self.count, self.title, self.consume = kind, value, count, title, consume
        self.team = team    # a stage task: the party's stage rather than the player's

    def signature(self):
        return f"{self.kind}:{self.value}:{self.count}" + (":team" if self.team else "")


class Reward:
    def __init__(self, kind, value, count=1, title=None, team=False, elevate=False, silent=False, remove=False):
        self.kind, self.value, self.count, self.title = kind, value, count, title
        self.team = team            # one claim for the whole party
        self.elevate = elevate      # a command run with permission level 2
        self.silent = silent        # a command whose own output is hidden
        self.remove = remove        # a stage taken away rather than given

    def signature(self):
        sig = f"{self.kind}:{self.value}:{self.count}"
        if self.kind == "stage":
            sig += ":remove" if self.remove else ":add"
        return sig + (":team" if self.team else "")


class Quest:
    def __init__(self, chapter, key):
        self.chapter, self.key = chapter, key
        self.title = self.subtitle = self.icon = self.shape = None
        self.text, self.needs, self.tasks, self.rewards, self.mods = [], [], [], [], []
        self.needs_any = self.optional = self.repeat = False
        self.cooldown = 0
        self.size = None
        self.x = self.y = None
        self.target = None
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
        self.translations = {}      # language code -> {text path: text}, from pack/quests/lang/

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

    def texts(self):
        """(path, FTB Quests' lang key, English) for every text the book shows, in the book's order. The path is where
        a translation file keeps the text: ("title",), ("group", key), ("chapter", chapter, field) or
        ("quest", chapter, quest, field), with the entry's number added for check, command and stage. One path can
        stand for several lang keys: loot_title titles all of a quest's loot rolls, and a step that points to a quest
        shows that quest's title and its chapter's, in every language that has them."""
        yield ("title",), "file.0000000000000001.title", self.title
        for g in self.groups:
            yield ("group", g.key), f"chapter_group.{hexid(g.id)}.title", g.title
        for chapter in self.chapters:
            cid = hexid(chapter.id)
            yield ("chapter", chapter.key, "title"), f"chapter.{cid}.title", chapter.title
            if chapter.subtitle:
                yield ("chapter", chapter.key, "subtitle"), f"chapter.{cid}.chapter_subtitle", chapter.subtitle
            for q in chapter.quests:
                qid, base = hexid(q.id), ("quest", chapter.key, q.key)
                yield base + ("title",), f"quest.{qid}.title", q.title
                if q.target and not q.subtitle:
                    taught = q.target.chapter
                    yield ("chapter", taught.key, "title"), f"quest.{qid}.quest_subtitle", taught.title
                if q.subtitle:
                    yield base + ("subtitle",), f"quest.{qid}.quest_subtitle", q.subtitle
                if q.text:
                    yield base + ("text",), f"quest.{qid}.quest_desc", q.text
                checks = 0
                for t, tid in zip(q.tasks, q.task_ids):
                    if t.kind == "points" and q.target:
                        yield (("quest", q.target.chapter.key, q.target.key, "title"), f"task.{hexid(tid)}.title",
                               q.target.title)
                    elif t.title and t.kind == "kill":
                        yield base + ("kill_title",), f"task.{hexid(tid)}.title", t.title
                    elif t.title:
                        yield base + ("check", checks), f"task.{hexid(tid)}.title", t.title
                        checks += 1
                numbers = {}
                for r, rid in zip(q.rewards, q.reward_ids):
                    if not r.title:
                        continue
                    if r.kind == "loot":
                        path = base + ("loot_title",)
                    else:
                        numbers[r.kind] = numbers.get(r.kind, -1) + 1
                        path = base + (r.kind, numbers[r.kind])
                    yield path, f"reward.{hexid(rid)}.title", r.title

    def english(self):
        """{path: English} for every translatable text (see texts)."""
        out = {}
        for path, _, text in self.texts():
            out.setdefault(path, text)
        return out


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


def counted(value, where, problems, what, tags=False):
    """"ns:path" or "ns:path*N" -> (id, N). Tags (#...) only where tags is true: FTB Quests wants one item here, and
    a mob or a mob tag."""
    m = COUNTED.match(str(value))
    if not m or (m.group(1).startswith("#") and not tags):
        problems.add(where, f"{what} {value!r} is not an id like mod:name (or mod:name*count)")
        return None
    return m.group(1), int(m.group(2) or 1)


def positive_int(value, where, problems, what):
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        problems.add(where, f"{what} must be a whole number of 1 or more, not {value!r}")
        return 1
    return value


def reward_tables(data, name, where, problems):
    """The [[quest.<name>]] tables of a quest (a list of tables in TOML)."""
    raw = data.get(name)
    if raw is None:
        return []
    if not isinstance(raw, list) or not all(isinstance(t, dict) for t in raw):
        problems.add(where, f"{name} must be [[quest.{name}]] tables (see tools/build-quests.py), not {raw!r}")
        return []
    return raw


def flag(table, key, where, problems):
    value = table.get(key, False)
    if not isinstance(value, bool):
        problems.add(where, f"{key} must be true or false, not {value!r}")
        return False
    return value


def reward_title(table, where, problems):
    title = table.get("title")
    if not isinstance(title, str) or not title.strip():
        problems.add(where, "needs a title: what the reward does, in words (players see it in the book)")
        return None
    return title.strip()


def read_command(table, where, problems):
    """A [[quest.command]] table -> a command Reward, or None."""
    unknown = set(table) - COMMAND_KEYS
    if unknown:
        problems.add(where, f"unknown setting(s) {', '.join(sorted(unknown))}")
    run = table.get("run")
    title = reward_title(table, where, problems)
    team, elevate = flag(table, "team", where, problems), flag(table, "elevate_perms", where, problems)
    silent = flag(table, "silent", where, problems)
    if not isinstance(run, str) or not run.strip() or "\n" in run:
        problems.add(where, "run must be the command, on one line, like \"/scoreboard players add ...\"")
        return None
    run = run.strip()
    for name in PLACEHOLDER.findall(run):
        if name not in PLACEHOLDERS:
            problems.add(where, f"{{{name}}} is not a placeholder FTB Quests fills in "
                         f"(it has {', '.join('{' + p + '}' for p in sorted(PLACEHOLDERS))})")
    root = run.lstrip("/").split(" ", 1)[0]
    if root in OP_COMMANDS and not elevate:
        problems.add(where, f"/{root} needs permission level 2, which players don't have: add elevate_perms = true")
    if title is None:
        return None
    return Reward("command", run, title=title, team=team, elevate=elevate, silent=silent)


def read_stage(table, where, problems):
    """A [[quest.stage]] table -> a stage Reward, or None."""
    unknown = set(table) - STAGE_KEYS
    if unknown:
        problems.add(where, f"unknown setting(s) {', '.join(sorted(unknown))}")
    title = reward_title(table, where, problems)
    team = flag(table, "team", where, problems)
    if ("add" in table) == ("remove" in table):
        problems.add(where, "give either add = \"stage\" or remove = \"stage\"")
        return None
    name = table.get("add", table.get("remove"))
    if not isinstance(name, str) or not STAGE.match(name):
        problems.add(where, f"stage {name!r} is not a stage name of lowercase letters, digits and _ . -")
        return None
    if title is None:
        return None
    return Reward("stage", name, title=title, team=team, remove="remove" in table)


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
    kill_title = data.get("kill_title")
    if kill_title is not None and (not isinstance(kill_title, str) or not kill_title.strip()):
        problems.add(w, "kill_title must be a text")
        kill_title = None
    tagged = False
    for raw in as_list(data.get("kill")):
        c = counted(raw, w, problems, "mob", tags=True)
        if c:
            # A mob tag counts every mob in it; FTB Quests would title the task with the tag's id, so it gets a
            # title of its own (kill_title).
            tag = c[0].startswith("#")
            tagged = tagged or tag
            q.tasks.append(Task("kill", c[0], c[1] if c[1] > 1 else kills, title=kill_title if tag else None))
    if tagged and kill_title is None:
        problems.add(w, "a kill of a mob tag (#...) needs kill_title, the task's name in the book")
    elif kill_title is not None and not tagged:
        problems.add(w, "kill_title names a kill of a mob tag (#...), and this quest has none")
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
    team_stage = data.get("team_stage", False)
    if not isinstance(team_stage, bool):
        problems.add(w, "team_stage must be true or false")
        team_stage = False
    for raw in as_list(data.get("has_stage")):
        if not isinstance(raw, str) or not STAGE.match(raw):
            problems.add(w, f"has_stage {raw!r} is not a stage name of lowercase letters, digits and _ . -")
            continue
        q.tasks.append(Task("gamestage", raw, team=team_stage))
    if "team_stage" in data and "has_stage" not in data:
        problems.add(w, "team_stage without has_stage")
    if "points" in data:
        # A step of a main line: done with the quest it names, however long ago that was. It needs that quest, and its
        # one task counts from the first moment on, so nothing is left to do or to tick.
        target = data["points"]
        if not isinstance(target, str) or not re.fullmatch(r"[a-z0-9_]+:[a-z0-9_]+", target):
            problems.add(w, f"points {target!r} must be another chapter's quest, like \"space:moon\"")
        elif q.tasks:
            problems.add(w, "points to a quest, so it can't have tasks of its own")
        elif q.needs_any:
            problems.add(w, "points to a quest, which needs_any would leave out")
        else:
            q.needs = q.needs + [target]
            q.tasks.append(Task("points", target))
    if not q.tasks:
        problems.add(w, "has no task (item, kill, advancement, structure, biome, dimension, check, stat, has_stage or "
                        "points)")
    elif q.tasks[0].kind == "checkmark" and not q.icon:
        # The game draws the first task's picture, and a check mark on an open quest reads as a quest that is done.
        problems.add(w, 'begins with a check, so it needs icon = "mod:item", its picture in the chapter')
    if q.repeat and not any(t.kind in ("item", "kill", "checkmark", "stat") or own_advancement(t) for t in q.tasks):
        problems.add(w, "a repeatable quest needs a task that can be done again (item, kill, check, stat or one of "
                        "the CosmioCraft mod's advancements)")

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
    for i, raw in enumerate(reward_tables(data, "command", w, problems)):
        r = read_command(raw, f"{w} command {i + 1}", problems)
        if r:
            q.rewards.append(r)
    for i, raw in enumerate(reward_tables(data, "stage", w, problems)):
        r = read_stage(raw, f"{w} stage {i + 1}", problems)
        if r:
            q.rewards.append(r)
    if data.get("reward", True) is False:
        if q.rewards:
            problems.add(w, "reward = false, but it also names rewards")
    elif not q.rewards and "points" not in data:
        q.rewards.append(Reward("xp", None, chapter.xp))
    return q


def load_book(folder, kept_checks=None):
    """Reads quests/ into a Book. Returns (book or None, problems). kept_checks: the English check texts the wording
    rules leave alone (ENGLISH_CHECKS_KEPT unless given)."""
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
    check_chapter_list(book, problems)
    check_english(book, problems, ENGLISH_CHECKS_KEPT if kept_checks is None else kept_checks)
    load_translations(folder, book, problems)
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
        # The quest a step points to; its title names the step's task, and its chapter's title is the subtitle.
        q.target = by_key.get(next((t.value for t in q.tasks if t.kind == "points"), None))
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
    # A stage some quest checks for, and some quest gives, must be given the same way (a party's or a player's).
    given = {}
    for q in book.quests():
        for r in q.rewards:
            if r.kind == "stage" and not r.remove:
                given.setdefault(r.value, set()).add(r.team)
    for q in book.quests():
        for t in q.tasks:
            if t.kind == "gamestage" and t.value in given and t.team not in given[t.value]:
                problems.add(q.where, f"checks the {'party' if t.team else 'player'} stage {t.value}, but the book "
                             f"only gives it as a {'player' if t.team else 'party'} stage (team = "
                             f"{'false' if t.team else 'true'} on its [[quest.stage]])")


def check_chapter_list(book, problems):
    """The chapter list reads as one list: every chapter has a picture of its own, an item as the game draws it, and
    inside a group the chapters stand in the order a player reaches them, so no quest needs one of a chapter listed
    below its own in the same group. Between groups there is no such order: a group is a subject, not a step."""
    pictures = {}
    for chapter in book.chapters:
        w = f"quests/chapters/{chapter.key}.toml"
        if not isinstance(chapter.icon, str) or not RID.match(chapter.icon) or chapter.icon.startswith("#"):
            problems.add(w, 'needs icon = "mod:item", the item that is its picture in the chapter list')
        elif chapter.icon in pictures:
            problems.add(w, f"has the picture of chapter {pictures[chapter.icon]}, {chapter.icon}: every chapter "
                         f"has one of its own")
        else:
            pictures[chapter.icon] = chapter.key
    place = {chapter.key: at for at, chapter in enumerate(book.chapters)}
    for q in book.quests():
        for d in getattr(q, "deps", []):
            if d.chapter.group is q.chapter.group and place[d.chapter.key] > place[q.chapter.key]:
                problems.add(q.where, f"needs {d.chapter.key}:{d.key}, a quest of a chapter listed below this one "
                             f"in the group {q.chapter.group.key}: inside a group the chapters stand in the order "
                             f"a player reaches them")


def english_where(path):
    """Where a text of the English book (a path as in Book.texts) is written."""
    if path[0] == "title":
        return "quests/book.toml title"
    if path[0] == "group":
        return f"quests/book.toml group {path[1]}"
    if path[0] == "chapter":
        return f"quests/chapters/{path[1]}.toml {path[2]}"
    return f"quests/chapters/{path[1]}.toml quest {path[2]} {path[3]}" + (f" {path[4] + 1}" if len(path) > 4 else "")


def is_name(path):
    """Whether a text of the English book (a path as in Book.texts) is a name, written in Title Case: the book's
    title, a group's or a chapter's, a quest's, and the names of a quest's kill task and loot reward. Subtitles,
    texts, check texts and the lines on what a command or stage reward does are sentences."""
    return (path[0] in ("title", "group") or (path[0] == "chapter" and path[2] == "title")
            or (path[0] == "quest" and len(path) == 4 and path[3] in ("title", "kill_title", "loot_title")))


def check_english(book, problems, kept_checks):
    """Every English title and text against the wording rules: no exclamation marks, no em dashes (FORBIDDEN) and
    no "you" or "your" (SECOND_PERSON), and every name in Title Case (is_name, tools/titles.py). Check texts in
    kept_checks are left alone (see ENGLISH_CHECKS_KEPT)."""
    matched = set()
    for path, text in book.english().items():
        joined = "\n".join(text) if isinstance(text, list) else text
        if path[0] == "quest" and path[3] == "check":
            entry = (path[1], path[2], joined)
            if entry in kept_checks:
                matched.add(entry)
                continue
        where = english_where(path)
        for mark, what in FORBIDDEN.items():
            if mark in joined:
                problems.add(where, f"has {what} ({mark}), which the pack's wording rules leave out")
        word = SECOND_PERSON.search(joined)
        if word:
            problems.add(where, f"says {word.group(0)!r}: the book never addresses the reader (the pack's wording "
                         f"rules)")
        if is_name(path) and name_problems(joined):
            problems.add(where, f"is a name and not in Title Case: {title_case(joined)!r} (tools/titles.py has "
                         f"the rule; lowercase now: {', '.join(name_problems(joined))})")
    for chapter, quest, text in sorted(set(kept_checks) - matched):
        problems.add("tools/build-quests.py ENGLISH_CHECKS_KEPT", f"({chapter!r}, {quest!r}, {text!r}) matches no "
                     f"check text in the book: take it out of the list")


# --- Translations (pack/quests/lang/<code>.toml) --------------------------------------------------------------------

CHAPTER_TEXTS = {"title", "subtitle"}
QUEST_TEXTS = {"title", "subtitle", "text", "check", "kill_title", "loot_title", "command", "stage"}
NUMBERED = {"check", "command", "stage"}     # one text per check task, command reward or stage reward, in order


def load_translations(folder, book, problems):
    """Reads every pack/quests/lang/<code>.toml into book.translations[code] = {path: text} (paths as in
    Book.texts). Texts the English book doesn't have are problems; missing ones aren't (English shows instead)."""
    lang_dir = os.path.join(folder, "lang")
    if not os.path.isdir(lang_dir):
        return
    english = book.english()
    for name in sorted(os.listdir(lang_dir)):
        where = f"quests/lang/{name}"
        code = name[:-5] if name.endswith(".toml") else None
        if code not in LANGUAGES:
            problems.add(where, f"is not a language file: name it <code>.toml, with a code of "
                         f"{', '.join(sorted(LANGUAGES))} (English is the chapter files themselves)")
            continue
        data = read_toml(os.path.join(lang_dir, name), problems)
        if data is not None:
            book.translations[code] = read_translation(data, english, book, where, problems)


def read_translation(data, english, book, where, problems):
    table = {}

    def put(path, value, label):
        text = translated_text(value, english[path], f"{where} {label}", problems)
        if text is not None:
            table[path] = text

    def section(value, label):
        if not isinstance(value, dict):
            problems.add(where, f"{label} must be a table ([{label}]), not {value!r}")
            return {}
        return value

    chapters = {c.key: c for c in book.chapters}
    for key, value in data.items():
        if key == "title":
            put(("title",), value, "title")
        elif key == "group":
            for gkey, text in section(value, "group").items():
                if ("group", gkey) not in english:
                    problems.add(where, f"group.{gkey}: no group {gkey} in quests/book.toml")
                else:
                    put(("group", gkey), text, f"group.{gkey}")
        elif key == "chapter":
            for ckey, fields in section(value, "chapter").items():
                if ckey not in chapters:
                    problems.add(where, f"chapter.{ckey}: no chapter {ckey} in the book")
                    continue
                for field, text in section(fields, f"chapter.{ckey}").items():
                    label = f"chapter.{ckey}.{field}"
                    if field not in CHAPTER_TEXTS:
                        problems.add(where, f"{label}: a chapter's texts are {', '.join(sorted(CHAPTER_TEXTS))}")
                    elif ("chapter", ckey, field) not in english:
                        problems.add(where, f"{label}: the English chapter has no {field}")
                    else:
                        put(("chapter", ckey, field), text, label)
        elif key == "quest":
            for ckey, quests in section(value, "quest").items():
                if ckey not in chapters:
                    problems.add(where, f"quest.{ckey}: no chapter {ckey} in the book")
                    continue
                keys = {q.key for q in chapters[ckey].quests}
                for qkey, fields in section(quests, f"quest.{ckey}").items():
                    if qkey not in keys:
                        problems.add(where, f"quest.{ckey}.{qkey}: no quest {qkey} in chapter {ckey}")
                        continue
                    base = ("quest", ckey, qkey)
                    for field, text in section(fields, f"quest.{ckey}.{qkey}").items():
                        label = f"quest.{ckey}.{qkey}.{field}"
                        if field not in QUEST_TEXTS:
                            problems.add(where, f"{label}: a quest's texts are {', '.join(sorted(QUEST_TEXTS))}")
                        elif field in NUMBERED:
                            have = sum(1 for p in english if p[:4] == base + (field,))
                            entries = [text] if isinstance(text, str) else text
                            if not isinstance(entries, list):
                                problems.add(where, f"{label} must be a string or a list of strings")
                            elif len(entries) != have:
                                problems.add(where, f"{label}: {len(entries)} given, but the English quest has "
                                             f"{have} {field} {'text' if have == 1 else 'texts'}")
                            else:
                                for i, entry in enumerate(entries):
                                    put(base + (field, i), entry, f"{label}[{i}]" if have > 1 else label)
                        elif base + (field,) not in english:
                            problems.add(where, f"{label}: the English quest has no {field}")
                        else:
                            put(base + (field,), text, label)
        else:
            problems.add(where, f"unknown setting {key} (a language file has title, [group], [chapter.<key>] "
                         f"and [quest.<chapter>.<quest>])")
    return table


def translated_text(value, english, where, problems):
    """A translation in the English text's shape: a list of lines where the English is one, else one string."""
    if isinstance(english, list):
        lines = text_lines(value, where, problems)
        text = "\n".join(lines)
    elif isinstance(value, str):
        lines, text = [value], value
    else:
        problems.add(where, "must be a string")
        return None
    if not text.strip():
        problems.add(where, "is empty (leave a text out to show the English one)")
        return None
    for mark, what in FORBIDDEN.items():
        if mark in text:
            problems.add(where, f"has {what} ({mark}), which the pack's wording rules leave out")
            return None
    return lines if isinstance(english, list) else value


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
        if t.value.startswith("#"):
            n["entity"] = "minecraft:zombie"    # FTB Quests' own default; a tag task matches by the tag alone
            n["entityTypeTag"] = t.value[1:]
        else:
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
    elif t.kind == "points":
        # Every player has played for a tick, so FTB Quests counts it done as soon as the quest's needs are (write_book).
        n["type"] = "stat"
        n["stat"] = "minecraft:play_time"
        n["value"] = 1
    elif t.kind == "gamestage":
        n["stage"] = t.value
        if t.team:
            n["team_stage"] = True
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
    if r.kind == "command":
        # FTB Quests passes the command through Java's String.format (after turning {p} and the rest into %s),
        # so a literal % must be doubled.
        n = {"id": hexid(rid), "type": "command", "command": r.value.replace("%", "%%"),
             "permission_level": 2 if r.elevate else 0, "silent": r.silent}
    elif r.kind == "stage":
        n = {"id": hexid(rid), "type": "gamestage", "stage": r.value}
        if r.remove:
            n["remove"] = True
    else:
        raise ValueError(r.kind)
    if r.team:
        n["team_reward"] = True
    return n


def write_book(book, out):
    """Writes FTB Quests' folder. out is replaced completely."""
    if os.path.isdir(out):
        shutil.rmtree(out)
    os.makedirs(os.path.join(out, "chapters"))
    os.makedirs(os.path.join(out, "lang"))
    data = {
        "version": FILE_VERSION, "default_reward_team": False, "default_consume_items": False,
        "default_autoclaim_rewards": "disabled", "default_quest_shape": "circle", "default_quest_disable_jei": False,
        "emergency_items_cooldown": 300, "drop_loot_crates": False, "disable_gui": False, "grid_scale": D(0.5),
        "pause_game": False, "lock_message": "", "progression_mode": book.progression, "detection_delay": 20,
        "show_lock_icons": True, "drop_book_on_death": False, "hide_excluded_quests": False,
        "fallback_locale": FALLBACK_LOCALE, "icon": {"id": "ftbquests:book"},
    }
    write(out, "data.snbt", data)
    groups = []
    for g in book.groups:
        groups.append({"id": hexid(g.id)})
    write(out, "chapter_groups.snbt", {"chapter_groups": groups})
    order = {}
    for chapter in book.chapters:
        order[chapter.group.key] = order.get(chapter.group.key, -1) + 1
        pos = layout(chapter)
        cid = hexid(chapter.id)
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
            if q.target:
                # Strict where the book is flexible: else the task counts before the needs are done, and the book draws
                # a gray check on every step.
                n["progression_mode"] = "linear"
                if q.icon:
                    n["tasks"][0]["icon"] = {"id": q.icon}
            n["rewards"] = [reward_nbt(r, rid) for r, rid in zip(q.rewards, q.reward_ids)]
            quests.append(n)
        c = {"id": cid, "group": hexid(chapter.group.id), "order_index": order[chapter.group.key],
             "filename": chapter.key, "default_quest_shape": chapter.shape or "",
             "default_hide_dependency_lines": False, "quests": quests, "quest_links": [], "images": []}
        if chapter.icon:
            c["icon"] = {"id": chapter.icon}
        write(os.path.join(out, "chapters"), chapter.key + ".snbt", c)
    for locale, lang in lang_files(book).items():
        write(os.path.join(out, "lang"), locale + ".snbt", lang)


def lang_files(book):
    """{Minecraft locale: {lang key: text}}: the English book as en_us, and each language's translated texts once
    for every locale it serves. A language file holds only what is translated; FTB Quests shows the English for
    the rest (fallback_locale)."""
    texts = list(book.texts())
    files = {FALLBACK_LOCALE: {key: text for _, key, text in texts}}
    for code in sorted(book.translations):
        table = book.translations[code]
        lang = {key: table[path] for path, key, _ in texts if path in table}
        if lang:
            for locale in LANGUAGES[code]:
                files[locale] = lang
    return files


def write(folder, name, value):
    with open(os.path.join(folder, name), "w", encoding="utf-8", newline="\n") as f:
        f.write(snbt(value) + "\n")


def word_count(text):
    return len(" ".join(text if isinstance(text, list) else [text]).split())


def translation_report(book):
    """Lines on the book's texts and each language's missing translations (information, not problems)."""
    english = book.english()
    words = sum(word_count(t) for t in english.values())
    lines = [f"texts to translate: {len(english)} ({words} words of English)"]
    for code in sorted(LANGUAGES):
        table = book.translations.get(code)
        if table is None:
            lines.append(f"  {code}: no pack/quests/lang/{code}.toml yet (every text shows in English)")
            continue
        missing = [p for p in english if p not in table]
        left = sum(word_count(english[p]) for p in missing)
        lines.append(f"  {code}: {len(missing)} of {len(english)} texts missing ({left} words)" if missing
                     else f"  {code}: complete")
    return lines


# --- Self-test: a small book in a temporary folder, through every feature above -------------------------------------

TEST_BOOK = '''title = "Test"
[[group]]
key = "g"
title = "Group"
chapters = ["c"]
'''
TEST_CHAPTER = '''title = "Chapter"
subtitle = "Sub"
icon = "minecraft:stone"

[[quest]]
key = "works"
title = "Works"
icon = "minecraft:paper"
text = ["One.", "Two."]
check = ["First", "Second"]

[[quest.command]]
run = "/scoreboard players add {team_id} works 100%"
title = "Adds to the works"
team = true
elevate_perms = true
silent = true

[[quest.stage]]
add = "works_open"
title = "Opens the works"
team = true

[[quest]]
key = "after"
title = "After"
needs = "works"
has_stage = "works_open"
team_stage = true
loot = "minecraft:chests/simple_dungeon"
loot_title = "Spoils"

[[quest]]
key = "hunt"
title = "Hunt"
needs = "after"
repeat = true
cooldown = "6h"
kill = "#minecraft:raiders*10"
kill_title = "Raiders of Any Kind"
'''
TEST_LANG = '''title = "Prueba"
[group]
g = "Grupo"
[chapter.c]
title = "Capítulo"
[quest.c.works]
title = "Obras"
text = "Uno.\\nDos."
check = ["Primero", "Segundo"]
command = "Suma a las obras"
stage = ["Abre las obras"]
[quest.c.after]
loot_title = "Botín"
[quest.c.hunt]
kill_title = "Asaltantes de cualquier tipo"
'''
# Each broken piece, and a part of the problem it must cause.
TEST_BROKEN = [
    ("chapter", 'run = "/scoreboard', 'run = "/say {player}', "{player} is not a placeholder"),
    ("chapter", "elevate_perms = true\n", "", "/scoreboard needs permission level 2"),
    ("chapter", 'title = "Adds to the works"\n', "", "needs a title"),
    ("chapter", 'add = "works_open"', 'add = "works_open"\nremove = "x"', "either add"),
    ("chapter", "team_stage = true", "team_stage = false", "only gives it as a party stage"),
    ("chapter", 'has_stage = "works_open"', 'has_stage = "Works Open"', "is not a stage name"),
    ("chapter", 'has_stage = "works_open"\nteam_stage = true',
     'advancement = "minecraft:story/mine_stone"\nrepeat = true', "needs a task that can be done again"),
    ("chapter", "[[quest.command]]", "command = \"/say hi\"\n[[quest.x]]", "must be [[quest.command]] tables"),
    ("lang", "[quest.c.after]", "[quest.c.nope]", "no quest nope in chapter c"),
    ("lang", "[chapter.c]", "[chapter.nope]", "no chapter nope in the book"),
    ("lang", 'check = ["Primero", "Segundo"]', 'check = "Primero"', "1 given, but the English quest has 2"),
    ("lang", 'loot_title = "Botín"', 'subtitle = "Sub"', "the English quest has no subtitle"),
    ("lang", 'g = "Grupo"', 'g = "¡Grupo!"', "an exclamation mark"),
    ("lang", 'title = "Obras"', 'title = "Obras — más"', "an em dash"),
    ("lang", 'title = "Obras"', 'title = " "', "is empty"),
    ("lang", "[group]", "[groups]", "unknown setting groups"),
    ("chapter", 'title = "Works"', 'title = "Your Works"', "never addresses the reader"),
    ("chapter", 'title = "Works"', 'title = "The common works"', "not in Title Case: 'The Common Works'"),
    ("chapter", 'title = "After"', 'title = "After the works"', "not in Title Case"),
    ("chapter", 'loot_title = "Spoils"', 'loot_title = "Spoils of war"', "lowercase now: war"),
    ("chapter", 'kill_title = "Raiders of Any Kind"', 'kill_title = "Raiders of any Kind"', "lowercase now: any"),
    ("book", 'title = "Group"', 'title = "A group"', "not in Title Case"),
    ("chapter", 'text = ["One.", "Two."]', 'text = ["One.", "Two!"]', "an exclamation mark"),
    ("chapter", 'subtitle = "Sub"', 'subtitle = "Sub — more"', "an em dash"),
    ("chapter", 'icon = "minecraft:paper"\n', "", "begins with a check"),
    ("chapter", 'check = ["First", "Second"]', 'check = ["First", "You next"]', "never addresses the reader"),
    ("chapter", 'loot_title = "Spoils"', 'loot_title = "Spoils!"', "an exclamation mark"),
    ("chapter", 'kill_title = "Raiders of Any Kind"\n', "", "needs kill_title"),
    ("chapter", 'kill = "#minecraft:raiders*10"', 'kill = "minecraft:pillager*10"', "this quest has none"),
    ("chapter", 'kill_title = "Raiders of Any Kind"', 'kill_title = "Your raiders"', "never addresses the reader"),
    ("lang", 'kill_title = "Asaltantes de cualquier tipo"', 'kill_title = ["A", "B"]', "must be a string"),
    ("chapter", 'icon = "minecraft:stone"\n', "", 'needs icon = "mod:item"'),
    ("chapter", 'icon = "minecraft:stone"', 'icon = "textures/gui/stone.png"', 'needs icon = "mod:item"'),
]
# A second chapter of the test book's group, for the rules of the chapter list.
TEST_SECOND = '''title = "Second"
icon = "minecraft:dirt"

[[quest]]
key = "start"
title = "Start"
icon = "minecraft:paper"
check = ["Seen"]

[[quest]]
key = "step"
title = "Step"
points = "c:hunt"
'''


def self_test():
    """Builds the test book, checks what it writes, then breaks it piece by piece. Returns a list of failures."""
    import tempfile
    failures = []

    def build(chapter=TEST_CHAPTER, lang=TEST_LANG, lang_name="es.toml", kept=frozenset(), book=TEST_BOOK,
              second=None):
        folder = tempfile.mkdtemp(prefix="cosmiocraft-quests-test-")
        try:
            os.makedirs(os.path.join(folder, "chapters"))
            os.makedirs(os.path.join(folder, "lang"))
            if second is not None:
                book = book.replace('chapters = ["c"]', 'chapters = ["c", "d"]')
            for name, text in (("book.toml", book), ("chapters/c.toml", chapter),
                               ("lang/" + lang_name, lang), ("no-quests.toml", "")) \
                    + ((("chapters/d.toml", second),) if second is not None else ()):
                with open(os.path.join(folder, name), "w", encoding="utf-8") as f:
                    f.write(text)
            return load_book(folder, kept)
        finally:
            shutil.rmtree(folder, ignore_errors=True)

    def expect(ok, what):
        if not ok:
            failures.append(what)

    book, problems = build()
    expect(not problems, f"the test book has problems: {problems}")
    if problems:
        return failures
    works, after, hunt = book.chapters[0].quests
    nbt = [reward_nbt(r, rid) for r, rid in zip(works.rewards, works.reward_ids)]
    command = next(n for n in nbt if n["type"] == "command")
    expect(command["command"] == "/scoreboard players add {team_id} works 100%%", f"command written as {command}")
    expect(command["permission_level"] == 2 and command["silent"] is True and command.get("team_reward") is True,
           f"command settings written as {command}")
    stage = next(n for n in nbt if n["type"] == "gamestage")
    expect(stage["stage"] == "works_open" and stage.get("team_reward") is True and "remove" not in stage,
           f"stage reward written as {stage}")
    task = next(task_nbt(t, tid) for t, tid in zip(after.tasks, after.task_ids) if t.kind == "gamestage")
    expect(task == {"id": task["id"], "type": "gamestage", "stage": "works_open", "team_stage": True},
           f"stage task written as {task}")
    kill = task_nbt(hunt.tasks[0], hunt.task_ids[0])
    expect(kill == {"id": kill["id"], "type": "kill", "entity": "minecraft:zombie", "entityTypeTag": "minecraft:raiders",
                    "value": L(10)}, f"tag kill task written as {kill}")
    expect(Task("item", "minecraft:stone").signature() == "item:minecraft:stone:1" and
           Reward("xp", None, 50).signature() == "xp:None:50", "the ids of existing tasks and rewards changed")
    files = lang_files(book)
    expect(sorted(files) == sorted([FALLBACK_LOCALE] + LANGUAGES["es"]), f"lang files {sorted(files)}")
    en, es = files[FALLBACK_LOCALE], files["es_ar"]
    expect(all(files[loc] == es for loc in LANGUAGES["es"]), "the Spanish locales differ")
    expect(len(en) == 14 and set(es) <= set(en), f"{len(en)} English texts (14 wanted), or Spanish has others")
    qid, cid = hexid(works.id), hexid(book.chapters[0].id)
    expect(es.get(f"quest.{qid}.quest_desc") == ["Uno.", "Dos."], f"text: {es.get(f'quest.{qid}.quest_desc')}")
    expect(es.get(f"chapter.{cid}.title") == "Capítulo" and f"chapter.{cid}.chapter_subtitle" not in es,
           "chapter texts (a missing subtitle must be left to the English)")
    expect(f"quest.{hexid(after.id)}.title" not in es, "an untranslated title was written")
    titles = {es.get(f"reward.{hexid(rid)}.title") for rid in works.reward_ids + after.reward_ids}
    expect({"Suma a las obras", "Abre las obras", "Botín"} <= titles, f"reward titles {titles}")
    checks = [es.get(f"task.{hexid(tid)}.title") for tid in works.task_ids]
    expect(checks == ["Primero", "Segundo"], f"check titles {checks}")
    hunt_title = es.get(f"task.{hexid(hunt.task_ids[0])}.title")
    expect(hunt_title == "Asaltantes de cualquier tipo", f"tag kill title {hunt_title}")
    report = "\n".join(translation_report(book))
    expect("es: 3 of 14 texts missing" in report, f"report: {report}")
    for where, old, new, want in TEST_BROKEN:
        source = {"chapter": TEST_CHAPTER, "lang": TEST_LANG, "book": TEST_BOOK}[where]
        if old not in source:
            failures.append(f"test case {want!r}: {old!r} is not in the test {where}")
            continue
        broken = source.replace(old, new, 1)
        _, problems = build(**{where: broken})
        expect(any(want in p for p in problems), f"breaking the {where} with {new!r} should report {want!r}, "
               f"got {problems}")
    _, problems = build(lang_name="en.toml")
    expect(any("is not a language file" in p for p in problems), f"en.toml was taken: {problems}")
    # A check text that can't change yet is let through when it is listed, and a listed text the book no longer
    # has is reported.
    _, problems = build(chapter=TEST_CHAPTER.replace('"Second"', '"You next"', 1), kept={("c", "works", "You next")})
    expect(not problems, f"a listed check text was reported: {problems}")
    _, problems = build(kept={("c", "works", "You next")})
    expect(any("matches no check text" in p for p in problems), f"a stale listed check text was taken: {problems}")
    # The chapter list: a picture of its own for every chapter, and inside a group no quest that needs a chapter
    # listed below its own.
    book, problems = build(second=TEST_SECOND)
    expect(not problems, f"a second chapter was reported: {problems}")
    # A step that points to a quest needs it, is done at once by itself, gives nothing and shows that quest's names.
    if not problems:
        hunt, step = book.chapters[0].quests[2], book.chapters[1].quests[1]
        expect(step.deps == [hunt] and not step.rewards, f"a step needs {step.deps} and gives {step.rewards}")
        written = task_nbt(step.tasks[0], step.task_ids[0])
        expect(written == {"id": written["id"], "type": "stat", "stat": "minecraft:play_time", "value": 1},
               f"a step's task written as {written}")
        en, es = lang_files(book)[FALLBACK_LOCALE], lang_files(book)["es_es"]
        task, under = f"task.{hexid(step.task_ids[0])}.title", f"quest.{hexid(step.id)}.quest_subtitle"
        expect(en[task] == "Hunt" and en[under] == "Chapter" and es[under] == "Capítulo" and task not in es,
               f"a step's names: {en.get(task)}, {en.get(under)}, {es.get(under)}, {es.get(task)}")
    for old, new, want in (('points = "c:hunt"', 'points = "hunt"', "must be another chapter's quest"),
                           ('points = "c:hunt"', 'points = "c:gone"', "which is no quest key"),
                           ('points = "c:hunt"', 'points = "c:hunt"\ncheck = "Done"', "can't have tasks of its own"),
                           ('points = "c:hunt"', 'points = "c:hunt"\nneeds_any = true', "needs_any would leave out")):
        _, problems = build(second=TEST_SECOND.replace(old, new))
        expect(any(want in p for p in problems), f"{new!r} should report {want!r}, got {problems}")
    _, problems = build(second=TEST_SECOND.replace("minecraft:dirt", "minecraft:stone"))
    expect(any("has the picture of chapter c" in p for p in problems), f"a shared picture was taken: {problems}")
    _, problems = build(chapter=TEST_CHAPTER.replace('needs = "works"', 'needs = ["works", "d:start"]', 1),
                        second=TEST_SECOND)
    expect(any("a quest of a chapter listed below this one" in p for p in problems),
           f"a quest that needs a chapter below its own was taken: {problems}")
    return failures


RELEASED_KEYS = os.path.join(ROOT, "pack", "quests", "released-keys.toml")
RELEASED_HEAD = """\
# The key of every quest that a release of the pack has had, by chapter. Players' progress is kept by ids made from
# these keys, so a key that goes missing starts progress over: tools/build-quests.py --check fails for one that the
# book no longer has. `python tools/build-quests.py --keep-keys` adds the book's new keys as part of a release
# (CONTRIBUTING.md, "Releases"); nothing is taken out by hand.
"""
REMOVED_HEAD = """\
# Quests taken out of the book on purpose, each with the reason: "chapter:key" = "why".
"""


def read_released(path=RELEASED_KEYS):
    """The keys releases had, and the ones removed on purpose: ({chapter: [key]}, {"chapter:key": reason})."""
    with open(path, "rb") as f:
        data = tomllib.load(f)
    return data.get("released", {}), data.get("removed", {})


def book_keys(book):
    return {chapter.key: [q.key for q in chapter.quests] for chapter in book.chapters}


def lost_keys(keys, released, removed):
    """What is wrong with the book's keys ({chapter: [key]}) against the released ones, one line each."""
    lines = []
    for chapter, wanted in released.items():
        have = set(keys.get(chapter, ()))
        gone = [key for key in wanted if key not in have and f"{chapter}:{key}" not in removed]
        if gone and chapter not in keys:
            lines.append(f"chapter {chapter} is gone, and a release had it with {len(wanted)} quests: a renamed or "
                         f"removed chapter starts players' progress on all of them over")
            continue
        lines += [f"{chapter}:{key} is gone, and a release had it: a renamed key starts players' progress on the quest "
                  f"over. Give the quest its key back, or name it under [removed] in released-keys.toml with the reason"
                  for key in gone]
    for name, reason in removed.items():
        chapter, _, key = name.partition(":")
        if key in keys.get(chapter, ()):
            lines.append(f"{name} is under [removed] in released-keys.toml, and the book has it")
        elif key not in released.get(chapter, ()):
            lines.append(f"{name} is under [removed] in released-keys.toml, and no release had it")
        elif not isinstance(reason, str) or not reason.strip():
            lines.append(f"{name} is under [removed] in released-keys.toml without a reason")
    return lines


def unkept_keys(keys, released):
    """The book's keys that released-keys.toml doesn't have yet, as "chapter:key"."""
    return [f"{chapter}:{key}" for chapter, have in keys.items() for key in have
            if key not in set(released.get(chapter, ()))]


def released_text(keys, released, removed):
    """released-keys.toml with the book's new keys added at the end of their chapters."""
    lines = [RELEASED_HEAD + "[released]"]
    for chapter in [*released, *(c for c in keys if c not in released)]:
        kept = list(released.get(chapter, ()))
        kept += [key for key in keys.get(chapter, ()) if key not in set(kept)]
        lines.append(f"{chapter} = [")
        lines += textwrap.wrap(" ".join(f'"{key}",' for key in kept), 116, initial_indent="  ", subsequent_indent="  ",
                               break_long_words=False, break_on_hyphens=False)
        lines.append("]")
    lines.append("\n" + REMOVED_HEAD + "[removed]")
    lines += [f"{json.dumps(name)} = {json.dumps(reason, ensure_ascii=False)}" for name, reason in removed.items()]
    return "\n".join(lines) + "\n"


def main():
    args = sys.argv[1:]
    if args not in ([], ["--check"], ["--test"], ["--keep-keys"]):
        sys.exit("usage: tools/build-quests.py [--check | --test | --keep-keys]")
    if args and args != ["--keep-keys"]:
        failures = self_test()
        for f in failures:
            print("  TEST FAILED:", f)
        if failures:
            sys.exit(f"build-quests.py's self-test: {len(failures)} failures")
        print(f"build-quests.py's self-test: {len(TEST_BROKEN) + 8} broken books caught, the test book built right")
        if args == ["--test"]:
            return
    book, problems = load_book(os.path.join(ROOT, "pack", "quests"))
    if problems:
        for p in problems:
            print("  PROBLEM:", p)
        sys.exit(f"pack/quests/ has {len(problems)} problems; nothing written")
    quests = sum(len(c.quests) for c in book.chapters)
    released, removed = read_released()
    lost = lost_keys(book_keys(book), released, removed)
    if lost:
        for line in lost:
            print("  PROBLEM:", line)
        sys.exit(f"pack/quests/ has lost {len(lost)} keys that a release had; nothing written")
    if args == ["--keep-keys"]:
        new = unkept_keys(book_keys(book), released)
        with open(RELEASED_KEYS, "w", encoding="utf-8", newline="\n") as f:
            f.write(released_text(book_keys(book), released, removed))
        print(f"{os.path.relpath(RELEASED_KEYS, ROOT)}: {len(new)} new keys" + "".join(f"\n  {name}" for name in new))
        return
    if args == ["--check"]:
        print(f"pack/quests/: {len(book.chapters)} chapters, {quests} quests, 0 problems")
        for line in translation_report(book):
            print(line)
        return
    out = os.path.join(ROOT, "dist", "quests")
    write_book(book, out)
    written = sorted(set(lang_files(book)) - {FALLBACK_LOCALE})
    print(f"{os.path.relpath(out, ROOT)}/: {len(book.chapters)} chapters in {len(book.groups)} groups, "
          f"{quests} quests; lang/: en_us" + "".join(f", {locale}" for locale in written))


if __name__ == "__main__":
    main()
