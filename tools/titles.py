"""Title Case, the form of every English name and label in the project: quest, chapter and group names, the names
the pack's own mods show in the game, the key layout's groups and keys, the headings of the guides, and in the app,
the dashboard and the mods every text that is not a sentence: a heading, a button, a link, a label, a column, an
option and a status.

Every word starts with a capital, as the game writes its own names ("We Need to Go Deeper"), but the small words
inside a name: the articles, the short conjunctions and the short prepositions in SMALL. The first and the last
word, a word after a colon or a full stop, and a word that opens a quotation or a bracket always take one. A word
with a capital of its own (JEI, TaCZ, CosmioCraft), a word that starts with a digit (2x2), a file name or an id
(state.json, cc_works), a unit after a slash (Chunks/s) or after a figure (12 s, 3 h 20 min), the short "and"
between apostrophes (Steam 'n' Rails) and, in a guide, a code span stay as written. Both halves of a hyphenated word take a capital ("Deep-Sea Treasure").

    problems(text)      what a name has wrong, as a list of words to capitalize: the check the tools run
    title_case(text)    the name rewritten: for a first pass over new names, to be read afterwards
    is_label(text)      whether a text of a screen is a label and not a sentence or a piece of one
    script_texts(src)   the texts of a JavaScript or TypeScript text file, for the check of the screens' labels

A small word may be written either way inside a name: "Hang In There" (an adverb) and "A Friend in Me" (a
preposition) are both right, and only a reader can tell them apart. The check holds the rest: a lowercase first or
last word, and a lowercase word that is not one of the small ones.

Sentences are not names: quest texts, subtitles, descriptions and messages stay in sentence case, and on a screen
a sentence ends with a full stop, a question mark or an exclamation mark, or leads to a list with a colon. A piece
of a sentence, which another text is put around, starts with a small letter or a figure. Other languages keep
their own conventions.
"""
import re

SMALL = {"a", "an", "the", "and", "but", "or", "nor", "for", "as", "at", "by", "in", "of", "on", "to", "with",
         "from", "into", "onto", "per", "via", "vs", "vs."}
# A word: what stands between spaces, a code span (which may hold spaces) counting as part of it.
WORD = re.compile(r"(?:`[^`]*`|[^\s`])+|`")
UNIT = re.compile(r"/[a-z]{1,2}$")     # "per second" and the like, written as a unit: Chunks/s, m/s
UNITS = {"s", "ms", "min", "h"}        # after a figure: 12 s, 3 h 20 min
AND = {"'n'", "’n’", "‘n’"}   # "and" cut short, with a word on each side: Steam 'n' Rails
OPENERS = "\"'([“‘"
EDGES = "\"'()[]:;,.!?“”‘’"


def bare(word):
    return word.strip(EDGES).lower()


def capital(part):
    """The part with its first letter capitalized; a part with a capital of its own, or a digit first, as it is."""
    if any(c.isupper() for c in part) or "_" in part or "." in part.strip(EDGES) or "`" in part:
        return part
    for i, c in enumerate(part):
        if c.isdigit():
            return part
        if c.isalpha():
            return part[:i] + c.upper() + part[i + 1:]
    return part


def unit_apart(word):
    """(the word, its unit): "(chunks/s)" is "(chunks" and "/s)". A word without a unit comes back whole."""
    unit = UNIT.search(word.rstrip(EDGES))
    return (word[:unit.start()], word[unit.start():]) if unit else (word, "")


def words(text):
    """[(word, must)]: each word of the name, and whether it takes a capital whatever word it is; None for a unit
    after a figure and for the short "and", which stay as written."""
    found = WORD.findall(text)
    out, restart = [], True
    for n, word in enumerate(found):
        must = restart or n == len(found) - 1 or word[0] in OPENERS
        if n and word.strip(EDGES) in UNITS and any(c.isdigit() for c in found[n - 1]):
            must = None
        if word in AND and 0 < n < len(found) - 1:
            must = None
        out.append((word, must))
        restart = word.endswith((":", ".", "?")) and bare(word) != "vs"
    return out


def title_case(text):
    musts = iter(words(text))

    def rewrite(match):
        word, must = next(musts)
        if must is None or (bare(word) in SMALL and not must) or "`" in word:
            return word         # a small word is right either way; a unit and a code span are never changed
        named, unit = unit_apart(word)
        parts = [capital(p) if i == 0 or p.lower() not in SMALL else p for i, p in enumerate(named.split("-"))]
        return "/".join(capital(p) for p in "-".join(parts).split("/")) + unit

    return WORD.sub(rewrite, text)


def problems(text):
    """The words of a name that need a capital and have none, as written."""
    wrong = []
    for word, must in words(text):
        if must is None or (bare(word) in SMALL and not must) or "`" in word:
            continue
        for part in re.split(r"[-/]", unit_apart(word)[0]):
            if part and capital(part) != part and (must or part.lower() not in SMALL):
                wrong.append(word)
                break
    return wrong


def is_label(text):
    """Whether a text of a screen is a label, held to Title Case: it starts with a capital, and it neither ends as a
    sentence does, nor holds the end of one, nor leads to what follows it with a colon or a space."""
    return (text[:1].isupper() and text == text.strip() and not text.endswith((".", "?", "!", ":"))
            and not re.search(r"[.?!] ", text))


def keys_above(lines, n):
    """The keys line n of a formatted script stands under, its own included: "logbook.facts"."""
    keys, indent = [], len(lines[n]) - len(lines[n].lstrip()) + 1
    for line in reversed(lines[:n + 1]):
        here = len(line) - len(line.lstrip())
        if line.strip() and here < indent:
            key = re.match(r"""\s*["']?([\w$-]+)["']?\s*:""", line)
            keys += [key.group(1)] if key else []
            indent = here
    return ".".join(reversed(keys))


def script_texts(source):
    """[(line, path, text)]: the string literals of a JavaScript or TypeScript text file that are texts of their own,
    in order, each with the keys it stands under ("logbook.facts"), read from the indentation. What a template puts
    in (${...}) reads as the figure 0, and a literal inside one, a key in quotes and the comments are left out."""
    out = []
    lines = source.split("\n")

    def scan(i, until):
        """Reads on from i to the closing brace of a ${...}, or to the end; the place after it."""
        while i < len(source):
            c = source[i]
            if c == until:
                return i + 1
            if source.startswith("//", i):
                i = source.find("\n", i) % (len(source) + 1)
            elif source.startswith("/*", i):
                i = source.find("*/", i) % (len(source) + 1) + 2
            elif c in "'\"`":
                i = literal(i, top=until is None)
            elif c == "{" and until:
                i = scan(i + 1, "}")
            else:
                i += 1
        return i

    def literal(i, top):
        quote, j, text = source[i], i + 1, []
        while j < len(source) and source[j] != quote:
            if source[j] == "\\":
                text.append(source[j + 1])
                j += 2
            elif quote == "`" and source.startswith("${", j):
                j = scan(j + 2, "}")
                text.append("0")
            else:
                text.append(source[j])
                j += 1
        key = quote != "`" and re.match(r"\s*:", source[j + 1:j + 4]) and source[:i].rstrip()[-1:] in ("{", ",")
        if top and not key:
            line = source.count("\n", 0, i)
            out.append((line + 1, keys_above(lines, line), "".join(text)))
        return j + 1

    scan(0, None)
    return out
