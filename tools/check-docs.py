#!/usr/bin/env python3
"""Checks that the guides name things that exist: a guide that points at a file, a heading or a command that is gone
sends its reader nowhere, and nothing else notices.

    tools/check-docs.py

Reads every Markdown file that git tracks. This fails (exit 1) when:
  - a link leads to a file or folder the repository doesn't have, or to a heading its target doesn't have;
  - a path in a code span (`tools/check-mods.py`) starts in one of the repository's folders and leads nowhere. A
    path with a placeholder or a wildcard (`pack/quests/chapters/<chapter>.toml`, `server/*.sh`) is not checked,
    a path git ignores is a file of a working copy (`downloads/`, `dist/`), and the files a release is built
    with are named in ONLY_IN_A_RELEASE;
  - a command names a script of tools/ that doesn't exist, or gives it an option the script doesn't read;
  - `npm run <name>` names a script that app/package.json doesn't have;
  - a heading or a table's header cell is not in Title Case (tools/titles.py has the rule). Code spans, file names
    and the small words inside a name stay as written;
  - a name in bold is a label of the app or of the dashboard written in other letters than the screen has it
    (**Open the launcher** for the button Open the Launcher): a reader looks for the name as the guide gives it;
  - the short changelog, docs/changes.md, lacks a release of a changelog, gives one another date, or has a line
    that is not of its one form (tools/changes.py has the rule).

Changelogs are history: their links and headings are checked, and their paths and commands are not, since a past
entry names files that were there then.

What the guides say is not checked, only that what they name is there. tools/make-docs.py keeps the two generated
documents (docs/keys.md, docs/mods.md) in step with the pack's data.
"""
import json, os, re, subprocess, sys

import changes   # tools/changes.py
from titles import problems as name_problems, title_case   # tools/titles.py

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
# Files a release is built with and the repository doesn't hold (tools/build-release.py writes them).
ONLY_IN_A_RELEASE = {"pack/crash-rules.json"}
LINK = re.compile(r"\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+\"[^\"]*\")?\s*\)")
# A link that leaves the repository: another site, or mail.
EXTERNAL = re.compile(r"[a-zA-Z][a-zA-Z0-9+.\-]*:")
# A link whose address the end of a line cuts, as a tool that wraps text at hyphens leaves it: it is no link then.
CUT_LINK = re.compile(r"\]\([^)\s]*$")
SPAN = re.compile(r"`([^`\n]+)`")
PYTHON = re.compile(r"python3? +((?:\.\./)*tools/[\w\-]+\.py)((?: +[^ |;&#`]+)*)")
NPM = re.compile(r"npm run ([\w:\-]+)")
# What makes a span a pattern or an example, not one path: a placeholder, a wildcard, a choice, an ellipsis.
NOT_ONE_PATH = re.compile(r"[*<>{}\[\]|$%]|\.\.\.")


def anchor(heading):
    """The address GitHub gives a heading: small letters, punctuation gone, hyphens for spaces."""
    text = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", heading.strip())
    text = re.sub(r"[`*]", "", text).lower()
    return re.sub(r"[^\w\- ]", "", text).replace(" ", "-")


def anchors(text):
    """Every heading's address in a document; a repeated heading gets -1, -2 and so on, as on GitHub."""
    found, seen = set(), {}
    fenced = False
    for line in text.split("\n"):
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        heading = None if fenced else re.match(r"#{1,6}\s+(.*?)\s*#*\s*$", line)
        if heading:
            name = anchor(heading.group(1))
            count = seen.get(name, 0)
            seen[name] = count + 1
            found.add(name if count == 0 else f"{name}-{count}")
    return found


def folders(files):
    """Every folder that holds a tracked file."""
    found = set()
    for name in files:
        parts = name.split("/")
        for depth in range(1, len(parts)):
            found.add("/".join(parts[:depth]))
    return found


def resolve(doc, target):
    """A path as written in a document, from the repository's top folder; None when it leaves the repository."""
    joined = os.path.normpath(os.path.join(os.path.dirname(doc), target)).replace("\\", "/")
    return None if joined.startswith("..") else joined.rstrip("/") or "."


def link_problems(doc, text, files, dirs, anchors_of):
    """Links to files, folders and headings. anchors_of(path) gives a Markdown file's heading addresses."""
    problems = []
    for number, line in enumerate(text.split("\n"), 1):
        if CUT_LINK.search(line):
            problems.append(f"{doc}:{number}: the end of the line cuts a link's address")
        for found in LINK.finditer(line):
            target = found.group(1)
            if EXTERNAL.match(target):
                continue
            path, _, fragment = target.partition("#")
            full = resolve(doc, path) if path else doc
            if full is None or (full != "." and full not in files and full not in dirs):
                problems.append(f"{doc}:{number}: the link to {target} leads to no file of the repository")
            elif fragment and full.endswith(".md") and full in files and fragment.lower() not in anchors_of(full):
                problems.append(f"{doc}:{number}: the link to {target} leads to a heading {full} doesn't have")
    return problems


def path_spans(doc, text, files, dirs):
    """The code spans that read as one path of the repository: (line, span, the places it may mean)."""
    top = {name.split("/")[0] for name in files}
    here = os.path.dirname(doc)
    found = []
    fenced = False
    for number, line in enumerate(text.split("\n"), 1):
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        if fenced:
            continue
        for span in SPAN.findall(line):
            path = span.replace("\\", "/")
            if " " in path or "/" not in path.strip("/") or NOT_ONE_PATH.search(path) or "://" in path:
                continue
            if path.startswith(("/", "-", "~", "#", "@")):
                continue
            path = re.sub(r":\d+$", "", path.rstrip(".,;:"))
            while path.startswith("./"):
                path = path[2:]
            first = path.split("/")[0]
            beside = resolve(doc, first)
            # A path counts when it starts in a folder of the repository, or in one beside the document.
            if first in top or (here and beside in dirs):
                places = [path.rstrip("/")]
                if here and resolve(doc, path):
                    places.append(resolve(doc, path))
                found.append((number, span, places))
    return found


def path_problems(doc, text, files, dirs, ignored):
    """Paths in code spans that lead nowhere. ignored(paths) gives the ones git ignores."""
    missing = []
    for number, span, places in path_spans(doc, text, files, dirs):
        if not any(place in files or place in dirs or place in ONLY_IN_A_RELEASE for place in places):
            missing.append((number, span, places))
    local = ignored(sorted({place for _, _, places in missing for place in places}))
    return [f"{doc}:{number}: `{span}` is no file or folder of the repository"
            for number, span, places in missing if not any(place in local for place in places)]


def command_problems(doc, text, files, source_of, npm_scripts):
    """Commands in code spans and code blocks. source_of(path) gives a script's text."""
    problems = []
    for number, line in enumerate(text.split("\n"), 1):
        for found in PYTHON.finditer(line):
            script = re.sub(r"^(\.\./)+", "", found.group(1))
            if script not in files:
                problems.append(f"{doc}:{number}: {script} doesn't exist")
                continue
            source = source_of(script)
            for option in re.findall(r"(?<![\w\-])(--[a-z][\w\-]*)", found.group(2)):
                if f'"{option}"' not in source and f"'{option}'" not in source:
                    problems.append(f"{doc}:{number}: {script} reads no option {option}")
        for found in NPM.finditer(line):
            if found.group(1) not in npm_scripts:
                problems.append(f"{doc}:{number}: app/package.json has no script '{found.group(1)}'")
    return problems


def is_changelog(doc):
    return os.path.basename(doc) == "CHANGELOG.md"


def tracked():
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, capture_output=True, check=True).stdout
    return {name for name in out.decode("utf-8").split("\0") if name}


def git_ignored(paths):
    """
    The paths git ignores, whether or not they exist. Each is asked about as a folder too: a rule for a folder
    (`app/release/`) covers a path that isn't there only when the path ends in a slash, and a fresh checkout has
    none of the folders that builds make.
    """
    if not paths:
        return set()
    asked = [form for path in paths for form in (path, path + "/")]
    out = subprocess.run(["git", "check-ignore", "--stdin", "-z"], cwd=ROOT, capture_output=True,
                         input="\0".join(asked).encode("utf-8")).stdout
    return {name.rstrip("/") for name in out.decode("utf-8").split("\0") if name}


HEADING = re.compile(r"^#{1,6} (.+?)\s*$")
TABLE_RULE = re.compile(r"^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$")
LINKED = re.compile(r"\[([^\]]*)\]\([^)]*\)")
# Guides not held to Title Case yet, each by the start of its path. None now.
TITLES_LATER = ()


def title_problems(doc, text):
    """Headings and table header cells that are not in Title Case, outside code blocks."""
    if doc.startswith(TITLES_LATER):
        return []
    found, fenced = [], False
    lines = text.split("\n")
    for number, line in enumerate(lines, 1):
        if line.lstrip().startswith("```"):
            fenced = not fenced
            continue
        if fenced:
            continue
        heading = HEADING.match(line)
        if heading:
            names = [heading.group(1)]
        elif line.lstrip().startswith("|") and number < len(lines) and TABLE_RULE.match(lines[number]):
            names = [cell.strip() for cell in line.strip().strip("|").split("|")]
        else:
            continue
        for name in names:
            plain = LINKED.sub(r"\1", name)
            if name_problems(plain):
                found.append(f"{doc}:{number}: {name!r} is a heading and not in Title Case: {title_case(plain)!r} "
                             f"(tools/titles.py has the rule)")
    return found


# The English texts of the app and of the dashboard: a guide names a button, a page or a field as they do.
LABEL_SOURCES = ("app/src/renderer/texts/en.ts", "server/dashboard/web/js/texts/en.js")
QUOTED = re.compile(r"""(?<![\w$])'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)\"""")
BOLD = re.compile(r"\*\*([^*]+?)\*\*")
FENCED = re.compile(r"^[ \t]*```.*?^[ \t]*```[ \t]*$", re.S | re.M)


def labels(sources):
    """The short texts of the screens, by their small letters: a sentence or a text with a value in it is no label."""
    found = {}
    for source in sources:
        for single, double in QUOTED.findall(source):
            text = (single or double).replace("\\'", "'")
            if not text or text.endswith(".") or "${" in text or len(text.split()) > 6:
                continue
            found.setdefault(text.lower(), set()).add(text)
    return found


def label_problems(doc, text, known):
    """Names in bold that are a screen's label in other letters, outside code blocks. A name may break over lines."""
    if doc.startswith(TITLES_LATER):
        return []
    found = []
    plain = FENCED.sub(lambda block: "\n" * block.group(0).count("\n"), text)
    for bold in BOLD.finditer(plain):
        name = " ".join(bold.group(1).split()).rstrip(":")
        screen = known.get(name.lower())
        if screen and name not in screen:
            number = plain.count("\n", 0, bold.start()) + 1
            found.append(f"{doc}:{number}: **{name}** is on the screen as {' or '.join(sorted(screen))}")
    return found


def read(path):
    with open(os.path.join(ROOT, path), encoding="utf-8") as f:
        return f.read()


def main():
    files = tracked()
    dirs = folders(files)
    docs = sorted(name for name in files if name.endswith(".md"))
    npm_scripts = set(json.loads(read("app/package.json")).get("scripts", {}))
    known = labels(read(source) for source in LABEL_SOURCES)
    cache = {}

    def anchors_of(path):
        if path not in cache:
            cache[path] = anchors(read(path))
        return cache[path]

    problems = []
    links = paths = commands = 0
    for doc in docs:
        text = read(doc)
        links += sum(1 for found in LINK.finditer(text) if not EXTERNAL.match(found.group(1)))
        problems += link_problems(doc, text, files, dirs, anchors_of)
        problems += title_problems(doc, text)
        if not is_changelog(doc):
            paths += len(path_spans(doc, text, files, dirs))
            commands += len(PYTHON.findall(text)) + len(NPM.findall(text))
            problems += path_problems(doc, text, files, dirs, git_ignored)
            problems += command_problems(doc, text, files, read, npm_scripts)
            problems += label_problems(doc, text, known)
    problems += changes.problems(read)
    for problem in problems:
        print(problem)
    print(f"guides: {len(docs)} documents, {links} links, {paths} paths and {commands} commands checked, "
          f"{len(problems)} problems")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
