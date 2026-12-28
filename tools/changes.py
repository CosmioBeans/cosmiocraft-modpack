#!/usr/bin/env python3
"""The short changelog, docs/changes.md: one line for each change of a release.

    tools/changes.py             check docs/changes.md against CHANGELOG.md and app/CHANGELOG.md

The changelogs hold a release's notes in full. docs/changes.md holds the same changes for a reader who wants to
look them over: every release has a section there, newest first, the pack's under "## The Pack" and the app's
under "## The App",

    ### Pack 1.12.4 (2026-12-28)
    ### App 0.7.17 (2026-12-28)

and every change is one line of one form:

    - **Fixed** (Players): The chat no longer covers the armor. [1.12.4]

A mark (Added, Changed, Fixed, Removed), who the change is for (Players, Servers, Contributors, App), one or two
plain sentences, and the release's link reference, which the end of the file resolves to the release's page. A line
may run on over indented lines.

The lines are written by hand with the release's notes. This module holds them to the form and to the changelogs:
every dated section of CHANGELOG.md and app/CHANGELOG.md from the list's first release on has its section with the
same date. tools/check-docs.py reports what it finds, tools/make-docs.py copies the newest release of the pack and
of the app into README.md, and tools/build-release.py refuses a version without its section.
"""
import datetime, os, re, sys, textwrap

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = "docs/changes.md"
MARKS = ("Added", "Changed", "Fixed", "Removed")
AUDIENCES = ("Players", "Servers", "Contributors", "App")
# kind: (the heading's word, the part's heading, the changelog, a release's tag, a link reference's label)
KINDS = {
    "pack": ("Pack", "## The Pack", "CHANGELOG.md", "v{}", "{}"),
    "app": ("App", "## The App", "app/CHANGELOG.md", "app-v{}", "app {}"),
}
SECTION = re.compile(r"### (Pack|App) (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)")
LINE = re.compile(r"\*\*([A-Za-z]+)\*\* \(([A-Za-z]+)\): (.+) \[([^\]]+)\]")
DATED = re.compile(r"^## \[?(\d+\.\d+\.\d+)\]? - (\d{4}-\d{2}-\d{2})[ \t]*$", re.M)
REFERENCE = re.compile(r"^\[([^\]]+)\]: (\S+)[ \t]*$", re.M)
RELEASE_PAGE = r"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/releases/tag/"
BLOCK_START = "<!-- changes:start (tools/make-docs.py writes this block from docs/changes.md) -->"
BLOCK_END = "<!-- changes:end -->"
WIDTH = 120


def heading(kind, version, date):
    return f"### {KINDS[kind][0]} {version} ({date})"


def label(kind, version):
    return KINDS[kind][4].format(version)


def number(version):
    return tuple(int(part) for part in version.split("."))


def parse(text):
    """The sections of docs/changes.md in the file's order, and what is wrong with its form. A section is a dict:
    kind, version, date, note (the lines of prose under the heading) and lines, each (mark, audience, text)."""
    sections, problems = [], []
    part = current = None
    item = None

    def close():
        nonlocal item
        if item is None:
            return
        number_, words = item
        item = None
        found = LINE.fullmatch(words)
        where = f"{FILE}:{number_}"
        if not found:
            problems.append(f"{where}: a line is '- **Mark** (For): One sentence. [reference]', not {words[:60]!r}")
            return
        mark, audience, sentence, reference = found.groups()
        if mark not in MARKS:
            problems.append(f"{where}: the mark is one of {', '.join(MARKS)}, not {mark!r}")
        if audience not in AUDIENCES:
            problems.append(f"{where}: a change is for one of {', '.join(AUDIENCES)}, not {audience!r}")
        if not sentence.endswith((".", '."', ".)")):
            problems.append(f"{where}: the line's text ends with a full stop")
        if current is None:
            problems.append(f"{where}: the line stands under no release's heading")
            return
        if reference != label(current["kind"], current["version"]):
            problems.append(f"{where}: the line ends with its release's reference, "
                            f"[{label(current['kind'], current['version'])}], not [{reference}]")
        if (audience == "App") != (current["kind"] == "app"):
            problems.append(f"{where}: App is for the app's releases, and only for them")
        current["lines"].append((mark, audience, sentence))

    for index, raw in enumerate(text.split("\n"), 1):
        line = raw.rstrip()
        if line.startswith("## "):
            close()
            part = next((kind for kind, facts in KINDS.items() if facts[1] == line), None)
            current = None
        elif line.startswith("### "):
            close()
            found = SECTION.fullmatch(line)
            current = None
            if not found:
                problems.append(f"{FILE}:{index}: a release's heading is '### Pack 1.2.3 (2026-12-31)' or "
                                f"'### App 1.2.3 (2026-12-31)', not {line!r}")
                continue
            kind = "pack" if found.group(1) == "Pack" else "app"
            if part != kind:
                problems.append(f"{FILE}:{index}: {line[4:]} stands under '{KINDS[kind][1]}'")
            current = {"kind": kind, "version": found.group(2), "date": found.group(3), "note": [], "lines": []}
            sections.append(current)
        elif line.startswith("- "):
            close()
            # The lines above the two parts explain the list and are not changes.
            if part is not None:
                item = (index, line[2:])
        elif line.startswith("  ") and item is not None:
            item = (item[0], item[1] + " " + line.strip())
        elif line.startswith("["):
            close()
            current = None
        elif line.strip():
            close()
            if current is not None:
                current["note"].append(line)
        else:
            close()
    close()
    return sections, problems


def released(text):
    """The dated sections of a changelog, newest first: [(version, date)]."""
    return [(found.group(1), found.group(2)) for found in DATED.finditer(text)]


def problems(read):
    """What is wrong with docs/changes.md; read(path) gives a file's text."""
    text = read(FILE)
    sections, found = parse(text)
    references = dict(REFERENCE.findall(text))
    for kind, (word, _, changelog, tag, _) in KINDS.items():
        mine = [section for section in sections if section["kind"] == kind]
        if not mine:
            found.append(f"{FILE}: no release under '{KINDS[kind][1]}'")
            continue
        versions = [section["version"] for section in mine]
        if versions != sorted(set(versions), key=number, reverse=True):
            found.append(f"{FILE}: the releases under '{KINDS[kind][1]}' stand newest first, each once")
        dates = dict(released(read(changelog)))
        first = min(versions, key=number)
        for version, date in dates.items():
            if number(version) >= number(first) and version not in versions:
                found.append(f"{FILE}: {changelog} has {version} of {date}, which has no section "
                             f"'{heading(kind, version, date)}'")
        for section in mine:
            version, name = section["version"], f"{word} {section['version']}"
            if version not in dates:
                found.append(f"{FILE}: {name} is no dated section of {changelog}")
            elif dates[version] != section["date"]:
                found.append(f"{FILE}: {name} is of {dates[version]} in {changelog}, not of {section['date']}")
            if not section["lines"]:
                found.append(f"{FILE}: {name} has no line")
            page = references.get(label(kind, version))
            if page is None or not re.fullmatch(RELEASE_PAGE + re.escape(tag.format(version)), page):
                found.append(f"{FILE}: {name} needs the link reference '[{label(kind, version)}]: "
                             f"https://github.com/OWNER/NAME/releases/tag/{tag.format(version)}' at the end")
    return found


def has_section(text, kind, version, date):
    return any(line.rstrip() == heading(kind, version, date) for line in text.split("\n"))


def bullet(mark, audience, sentence, reference):
    return textwrap.fill(f"**{mark}** ({audience}): {sentence} [{reference}]", WIDTH, initial_indent="- ",
                         subsequent_indent="  ", break_on_hyphens=False, break_long_words=False)


def readme_block(text):
    """The newest release of the pack and of the app as README.md shows them, between the block's two marks."""
    sections, _ = parse(text)
    references = dict(REFERENCE.findall(text))
    out, links = [BLOCK_START, ""], []
    for kind in KINDS:
        newest = next(section for section in sections if section["kind"] == kind)
        reference = label(kind, newest["version"])
        out += [heading(kind, newest["version"], newest["date"]), ""]
        if newest["note"]:
            out += newest["note"] + [""]
        out += [bullet(mark, audience, sentence, reference) for mark, audience, sentence in newest["lines"]]
        out.append("")
        links.append(f"[{reference}]: {references.get(reference, '')}")
    return "\n".join(out + links + ["", BLOCK_END])


def with_block(readme, block):
    """README.md with the block between its marks replaced; None when the marks are not there."""
    start, end = readme.find(BLOCK_START), readme.find(BLOCK_END)
    if start < 0 or end < start:
        return None
    return readme[:start] + block + readme[end + len(BLOCK_END):]


def main():
    def read(path):
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return f.read()

    found = problems(read)
    for problem in found:
        print(problem)
    sections, _ = parse(read(FILE))
    for section in sections:
        datetime.date.fromisoformat(section["date"])
    print(f"{FILE}: {len(sections)} releases, {sum(len(section['lines']) for section in sections)} lines, "
          f"{len(found)} problems")
    return 1 if found else 0


if __name__ == "__main__":
    sys.exit(main())
