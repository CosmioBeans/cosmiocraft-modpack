"""Title Case, the form of every English name in the project: quest, chapter and group names, the names the pack's
own mods show in the game, the key layout's groups, and the headings of the guides, the app and the dashboard.

Every word starts with a capital, as the game writes its own names ("We Need to Go Deeper"), but the small words
inside a name: the articles, the short conjunctions and the short prepositions in SMALL. The first and the last
word, a word after a colon or a full stop, and a word that opens a quotation or a bracket always take one. A word
with a capital of its own (JEI, TaCZ, CosmioCraft), a word that starts with a digit (2x2), a file name or an id
(state.json, cc_works), a unit after a slash (Chunks/s) and, in a guide, a code span stay as written. Both halves
of a hyphenated word take a capital ("Deep-Sea Treasure").

    problems(text)      what a name has wrong, as a list of words to capitalize: the check the tools run
    title_case(text)    the name rewritten: for a first pass over new names, to be read afterwards

A small word may be written either way inside a name: "Hang In There" (an adverb) and "A Friend in Me" (a
preposition) are both right, and only a reader can tell them apart. The check holds the rest: a lowercase first or
last word, and a lowercase word that is not one of the small ones.

Sentences are not names: quest texts, subtitles, descriptions, messages and the labels of single keys and buttons
stay in sentence case. Other languages keep their own conventions.
"""
import re

SMALL = {"a", "an", "the", "and", "but", "or", "nor", "for", "as", "at", "by", "in", "of", "on", "to", "with",
         "from", "into", "onto", "per", "via", "vs", "vs."}
# A word: what stands between spaces, a code span (which may hold spaces) counting as part of it.
WORD = re.compile(r"(?:`[^`]*`|[^\s`])+|`")
UNIT = re.compile(r"/[a-z]{1,2}$")     # "per second" and the like, written as a unit: Chunks/s, m/s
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
    """[(word, must)]: each word of the name, and whether it takes a capital whatever word it is."""
    found = WORD.findall(text)
    out, restart = [], True
    for n, word in enumerate(found):
        must = restart or n == len(found) - 1 or word[0] in OPENERS
        out.append((word, must))
        restart = word.endswith((":", ".", "?")) and bare(word) != "vs"
    return out


def title_case(text):
    musts = iter(words(text))

    def rewrite(match):
        word, must = next(musts)
        if (bare(word) in SMALL and not must) or "`" in word:
            return word         # a small word is right either way, and a code span is never changed
        named, unit = unit_apart(word)
        parts = [capital(p) if i == 0 or p.lower() not in SMALL else p for i, p in enumerate(named.split("-"))]
        return "/".join(capital(p) for p in "-".join(parts).split("/")) + unit

    return WORD.sub(rewrite, text)


def problems(text):
    """The words of a name that need a capital and have none, as written."""
    wrong = []
    for word, must in words(text):
        if (bare(word) in SMALL and not must) or "`" in word:
            continue
        for part in re.split(r"[-/]", unit_apart(word)[0]):
            if part and capital(part) != part and (must or part.lower() not in SMALL):
                wrong.append(word)
                break
    return wrong
