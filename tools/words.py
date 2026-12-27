"""One word for one thing: the words the app, the dashboard and the pack's mods use for a thing, and the other
words for it that their English texts leave alone.

A reader who has learned that the button is Retry looks for Retry: the same thing under a second word (Try Again
on another page, Latest Release beside Newest Release) reads as a second thing. tools/test-tools.py holds every
English text of the app, the dashboard and the mods to this list. The list is short on purpose: it has the pairs
that were found in use, and a new pair is added when one is found.

A text of another language is not read: its translator chooses its words.
"""
import re

# (the word, the other words for it as one regular expression, whether capitals count). An expression is matched as
# whole words. Where capitals count, a label in other letters than the button's (Sign out) is found while the verb
# in a sentence (to sign out) is not.
ONE_WORD = (
    ("newest", r"latest", False),
    ("Retry", r"try again", False),
    ("Check Again", r"refresh|recheck", False),
    ("Sign Out", r"Sign out", True),
    ("Sign Out", r"log ?out", False),
    ("Check and Repair", r"Check and repair", True),
    ("the server is stopped", r"the server is (?:not running|offline|down)", False),
)
RULES = tuple((word, re.compile(r"(?<![\w-])(?:" + others + r")(?![\w-])", 0 if capitals else re.IGNORECASE))
              for word, others, capitals in ONE_WORD)

# The name of a chooser of a page's views, by its key in a text file of the app or the dashboard.
VIEW_KEY = re.compile(r"(^|\.)(view|views\.label)$")
VIEW = "View"


def second_words(text):
    """[(the second word as written, the word to use)] for one English text."""
    return [(found.group(0), word) for word, others in RULES for found in others.finditer(text)]


def problems(texts):
    """What [(line, key, text)] says with a second word, or names a chooser of views otherwise: one line each."""
    found = []
    for line, key, text in texts:
        found += [f"{line} {key}: {second!r} is {word!r} everywhere else" for second, word in second_words(text)]
        if VIEW_KEY.search(key) and text != VIEW:
            found.append(f"{line} {key}: a chooser of views is named {VIEW!r}, not {text!r}")
    return found
