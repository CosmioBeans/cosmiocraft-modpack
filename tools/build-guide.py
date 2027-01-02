#!/usr/bin/env python3
"""Writes what the Guide in the game knows from the pack itself.

The Guide (F7) searches everything the pack says in one place. Most of it is read in the running game: the quest book,
the names of items and mobs, Create's scenes, Applied Energistics' manual. Four things are not in the game, and this
tool puts them into the CosmioCraft mod, one file for each language:

    mods/cosmiocraft/src/main/resources/assets/cosmiocraft/guide/<language>.json

  - the Guide's own notes, pack/guide/notes/*.toml: answers to questions no quest, item or manual answers;
  - its words, pack/guide/words.toml: which words say nothing in a question, and which stand for each other;
  - the keys, pack/keybinds.json: what each key does;
  - the mods, pack/mods.json: what each mod is for, and where its own wiki is.

    tools/build-guide.py           write the files
    tools/build-guide.py --check   only report what is out of date or wrong (exit 1 if so); needs no downloads
    tools/build-guide.py --ids     check as well that every item and mob a note names is in the pack (reads the jars)

A note, in a file of pack/guide/notes:

    [[note]]
    key = "barrel_lock"                 its name in the files, never shown; unique among all notes
    title = "Keeping One Item in a Barrel Slot"     in Title Case
    words = ["memory", "filter"]        optional: words people ask with that the note does not use
    items = ["sophisticatedstorage:barrel"]         optional: shown beside the text, the first one large
    mob = "minecraft:wolf"              optional: shown large instead of the first item
    quest = "storage_travel.sorter"     optional: the quest its button opens (chapter.key, as in pack/quests)
    text = ["One paragraph.", "And another."]

{key:<the key's id in pack/keybinds.json>} in a text shows as the key the player has it on.
The Spanish texts are in pack/guide/lang/es.toml, a table for each note: [note.barrel_lock] with title, text and words.
A note without one shows in English; so do all notes in the other ten languages. Notes keep to the quest book's rules:
neutral, in the present tense, no "you", no exclamation marks and no dashes between clauses.
"""
import importlib.util, json, os, re, sys, tomllib

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
sys.path.insert(0, TOOLS)
from titles import problems as name_problems, title_case  # noqa: E402

GUIDE = os.path.join(ROOT, "pack", "guide")
OUT = os.path.join(ROOT, "mods", "cosmiocraft", "src", "main", "resources", "assets", "cosmiocraft", "guide")
# The languages as the game's codes begin, each with the ending its texts have in pack/keybinds.json.
LANGUAGES = {"en": "", "es": "_es", "de": "_de", "fr": "_fr", "it": "_it", "pl": "_pl", "pt": "_pt-BR", "tr": "_tr",
             "ru": "_ru", "ja": "_ja", "ko": "_ko", "zh": "_zh-Hans"}
NOTE_MEMBERS = {"key", "title", "words", "items", "mob", "quest", "text"}
LANG_MEMBERS = {"title", "words", "text"}
KINDS = {"note", "quest", "manual", "mob", "scene", "item", "effect", "mod", "key"}
ID = re.compile(r"[a-z0-9_.-]+:[a-z0-9_./-]+")
KEY_IN_TEXT = re.compile(r"\{key:([^{}]+)\}")
MOST_ITEMS = 6
MOST_LETTERS = 900
TITLE_LETTERS = 44


def load_tool(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


QUESTS = load_tool("build_quests", "build-quests.py")


def read_toml(path):
    with open(path, "rb") as f:
        return tomllib.load(f)


def strings(value):
    return isinstance(value, list) and all(isinstance(entry, str) and entry.strip() for entry in value)


def wording(where, text, english, problems):
    """The quest book's wording rules, for one text."""
    for mark, what in QUESTS.FORBIDDEN.items():
        if mark in text:
            problems.append(f"{where}: has {what}")
    if "–" in text or "..." in text or "…" in text:
        problems.append(f"{where}: has a dash between clauses or three dots")
    word = QUESTS.SECOND_PERSON.search(text) if english else None
    if word:
        problems.append(f"{where}: says {word.group(0)!r}: the Guide never addresses the reader")


def read_notes(folder, keys, quests, problems):
    """The notes in the order of their files: [(note, file)]."""
    notes, seen = [], {}
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".toml"):
            continue
        for number, note in enumerate(read_toml(os.path.join(folder, name)).get("note", []), 1):
            key = note.get("key", "")
            where = f"pack/guide/notes/{name}, note {number} ({key})"
            check_note(where, note, keys, quests, problems)
            if key in seen:
                problems.append(f"{where}: {seen[key]} has a note of that key")
            seen[key] = name
            notes.append(note)
    return notes


def check_note(where, note, keys, quests, problems):
    for member in sorted(set(note) - NOTE_MEMBERS):
        problems.append(f"{where}: nothing reads {member!r}")
    if not re.fullmatch(r"[a-z0-9_]+", note.get("key", "")):
        problems.append(f"{where}: key is a name of small letters, figures and _")
    title = note.get("title", "")
    if not title or len(title) > TITLE_LETTERS:
        problems.append(f"{where}: title has 1 to {TITLE_LETTERS} letters, not {len(title)}")
    if name_problems(title):
        problems.append(f"{where}: title is not in Title Case: {title_case(title)!r}")
    check_texts(where, note, keys, True, problems)
    items = note.get("items", [])
    if items and not strings(items) or len(items) > MOST_ITEMS:
        problems.append(f"{where}: items is a list of at most {MOST_ITEMS} ids")
    for rid in [*(items if strings(items) else []), *([note["mob"]] if "mob" in note else [])]:
        if not ID.fullmatch(rid):
            problems.append(f"{where}: {rid!r} is no id")
    if "quest" in note and note["quest"] not in quests:
        problems.append(f"{where}: the quest book has no quest {note['quest']!r} (chapter.key)")


def check_texts(where, note, keys, english, problems):
    """A note's texts, or those of its translation."""
    text = note.get("text")
    if not strings(text):
        problems.append(f"{where}: text is a list of paragraphs")
        text = []
    if sum(map(len, text)) > MOST_LETTERS:
        problems.append(f"{where}: text has {sum(map(len, text))} letters; {MOST_LETTERS} fit beside a picture")
    if "words" in note and not strings(note["words"]):
        problems.append(f"{where}: words is a list of words")
    for part in [note.get("title", ""), *text]:
        wording(where, part, english, problems)
        for key in KEY_IN_TEXT.findall(part):
            if key not in keys:
                problems.append(f"{where}: pack/keybinds.json has no key {key!r}")
    for part in text:
        if not part.rstrip().endswith((".", "?", ":")):
            problems.append(f"{where}: a paragraph ends with a full stop: {part[-40:]!r}")


def read_translation(path, notes, keys, problems):
    """Note key -> its texts in another language."""
    if not os.path.exists(path):
        return {}
    name = "pack/guide/lang/" + os.path.basename(path)
    texts = read_toml(path).get("note", {})
    english = {note.get("key"): note for note in notes}
    for key, note in texts.items():
        where = f"{name}, note {key}"
        if key not in english:
            problems.append(f"{where}: no note has that key")
            continue
        for member in sorted(set(note) - LANG_MEMBERS):
            problems.append(f"{where}: nothing reads {member!r}")
        if not note.get("title"):
            problems.append(f"{where}: has no title")
        check_texts(where, note, keys, False, problems)
        for part in zip_keys(english[key], note):
            problems.append(f"{where}: {part}")
    for key in english:
        if key not in texts:
            problems.append(f"{name}: note {key} has no texts")
    return texts


def zip_keys(english, other):
    """What a translation's texts name otherwise than the English ones: the keys they show."""
    of = lambda note: sorted(KEY_IN_TEXT.findall(" ".join(note.get("text") or [])))
    return [] if of(english) == of(other) else [f"names the keys {of(other)}, the English text {of(english)}"]


def read_words(path, problems):
    words = read_toml(path)
    for language, lists in words.items():
        where = f"pack/guide/words.toml, {language}"
        if language not in LANGUAGES or set(lists) - {"empty", "same", "asks"}:
            problems.append(f"{where}: a language has the lists empty, same and asks")
        if not strings(lists.get("empty", [])) and lists.get("empty"):
            problems.append(f"{where}: empty is a list of words")
        for word, others in lists.get("same", {}).items():
            if not strings(others):
                problems.append(f"{where}: same.{word} is a list of words")
        for word, kind in lists.get("asks", {}).items():
            if kind not in KINDS:
                problems.append(f"{where}: asks.{word} is one of {', '.join(sorted(KINDS))}")
    return words


def quest_ids():
    """chapter.key -> the quest's id in the book, as a number."""
    book, _ = QUESTS.load_book(os.path.join(ROOT, "pack", "quests"))
    return {f"{chapter.key}.{quest.key}": quest.id for chapter in book.chapters for quest in chapter.quests}


def key_rows(keys, ending):
    """Every key with a place in the layout: [id, its name, what it does]."""
    rows = []
    for key in keys:
        label = key.get("label" + ending) or key.get("label")
        if label:
            rows.append([key["name"], label, key.get("about" + ending) or key.get("about", "")])
    return rows


def mod_rows(mods, ending):
    """Every mod a player has: [its slug, its name, what it is for, its wiki or its page]."""
    rows = []
    for mod in sorted(mods, key=lambda mod: mod["name"].lower()):
        about = mod.get("about" + ending) or mod.get("about")
        if mod.get("status") == "included" and about:
            rows.append([mod["slug"], mod["name"], about, mod.get("wiki") or mod.get("page", "")])
    return rows


def note_row(note, texts, quests):
    texts = {**note, **texts}
    row = {"id": note["key"], "title": texts["title"], "text": "\n".join(texts["text"])}
    words = texts.get("words", [])
    if words:
        row["words"] = words
    for member in ("items", "mob"):
        if member in note:
            row[member] = note[member]
    if "quest" in note:
        row["quest"] = QUESTS.hexid(quests[note["quest"]])
    return row


def build(problems):
    """Language -> its file."""
    with open(os.path.join(ROOT, "pack", "keybinds.json"), encoding="utf-8") as f:
        keys = json.load(f)["keys"]
    with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
        mods = json.load(f)["mods"]
    quests = quest_ids()
    names = {key["name"] for key in keys}
    notes = read_notes(os.path.join(GUIDE, "notes"), names, quests, problems)
    words = read_words(os.path.join(GUIDE, "words.toml"), problems)
    translations = {"es": read_translation(os.path.join(GUIDE, "lang", "es.toml"), notes, names, problems)}
    if problems:
        return {}, notes
    files = {}
    for language, ending in LANGUAGES.items():
        content = {"words": words.get(language, {})}
        # A language without notes of its own says so by having none: the game then reads the English file's.
        own = notes if language == "en" else [note for note in notes if note["key"] in translations.get(language, {})]
        content["notes"] = [note_row(note, translations.get(language, {}).get(note["key"], {}), quests) for note in own]
        content["keys"] = key_rows(keys, ending)
        content["mods"] = mod_rows(mods, ending)
        files[language] = content
    return files, notes


def text(content):
    """A file's text: one entry a line, so that a change shows as the lines it touches."""
    line = lambda value: json.dumps(value, ensure_ascii=False, separators=(", ", ": "))
    parts = ['  "about": "Made by tools/build-guide.py. Run the tool; do not edit this file."',
             '  "words": ' + line(content["words"])]
    for name in ("notes", "keys", "mods"):
        rows = ",\n".join("    " + line(row) for row in content[name])
        parts.append(f'  "{name}": [\n{rows}\n  ]' if rows else f'  "{name}": []')
    return "{\n" + ",\n".join(parts) + "\n}\n"


def unknown_ids(notes):
    """The items and mobs notes name that no jar of the pack has."""
    checks = load_tool("check_quests", "check-quests.py")
    with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
        index = checks.build_index(checks.server_set(json.load(f)["mods"]))
    found = []
    for note in notes:
        found += [f"note {note['key']}: no item {rid} in the pack" for rid in note.get("items", [])
                  if rid not in index.ids["item"]]
        if "mob" in note and note["mob"] not in index.ids["entity"]:
            found.append(f"note {note['key']}: no mob {note['mob']} in the pack")
    return found


def main():
    args = sys.argv[1:]
    if set(args) - {"--check", "--ids"}:
        sys.exit("usage: tools/build-guide.py [--check] [--ids]")
    problems = []
    files, notes = build(problems)
    if "--ids" in args:
        problems += unknown_ids(notes)
    if problems:
        print(f"the Guide: {len(problems)} problems")
        for problem in problems:
            print("  PROBLEM:", problem)
        return 1
    stale = []
    for language, content in files.items():
        path = os.path.join(OUT, language + ".json")
        old = None
        if os.path.exists(path):
            with open(path, encoding="utf-8", newline="") as f:
                old = f.read().replace("\r\n", "\n")
        if old != text(content):
            stale.append(language)
            if "--check" not in args and "--ids" not in args:
                os.makedirs(OUT, exist_ok=True)
                with open(path, "w", encoding="utf-8", newline="\n") as f:
                    f.write(text(content))
    summary = f"{len(notes)} notes, {len(files['en']['keys'])} keys, {len(files['en']['mods'])} mods"
    where = os.path.relpath(OUT, ROOT).replace(os.sep, "/")
    if stale and ("--check" in args or "--ids" in args):
        print(f"{where} is out of date ({', '.join(stale)}): run tools/build-guide.py")
        return 1
    print(f"{where} {'written' if stale else 'is up to date'}: {summary}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
