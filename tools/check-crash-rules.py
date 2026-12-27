#!/usr/bin/env python3
"""Checks pack/crash-rules.toml, the known game failures the CosmioCraft app recognizes on its Help page.

    tools/check-crash-rules.py

The file's own header says what a rule holds. This fails (exit 1) when:
  - the file can't be read, its format isn't FORMAT, or it has no rules;
  - a rule has an unknown field, a bad or repeated id, no condition, or a fix the app doesn't know;
  - a pattern isn't a regular expression both Python and JavaScript read the same way (no inline flags, no
    Python-only groups or anchors);
  - a title or advice lacks English or Spanish, or has a language the app doesn't speak (LANGUAGES in
    app/src/shared/types.ts), or a text is empty, runs over one line, or has an exclamation mark, an em or en dash,
    or "...".

The other app languages are optional (the app shows English in their place); it lists, for information, how many
texts each one still lacks.

tools/build-release.py runs the same checks, and uses release_json() to ship the file as pack/crash-rules.json.
"""
import os, re, sys, tomllib

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
RULES_FILE = os.path.join(ROOT, "pack", "crash-rules.toml")
TYPES_FILE = os.path.join(ROOT, "app", "src", "shared", "types.ts")
# The format this file is written in, and the one the app reads (CRASH_RULES_FORMAT in app/src/core/help/crash-rules.ts).
FORMAT = 1
FIXES = ("move-added-jars", "restore-pinned", "raise-memory", "shaders-off")
FIELDS = {"id", "text", "added_jar", "named_added_jar", "missing_pinned_jar", "fix", "title", "advice", "server_advice"}
ID = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
# Group openers other than (?: (?= (?! (?<= (?<! differ between Python and JavaScript, or are Python's only.
ODD_GROUP = re.compile(r"\(\?(?![:=!]|<[=!])")
PYTHON_ONLY = re.compile(r"\\[AZ]")
# The languages every text must have; the others fall back to English in the app.
REQUIRED = ("en", "es")
BAD_TEXT = re.compile(r"[!—–…\n\r]|\.\.\.")


def languages():
    """The app's languages, from LANGUAGES in app/src/shared/types.ts."""
    with open(TYPES_FILE, encoding="utf-8") as f:
        source = f.read()
    found = re.search(r"export const LANGUAGES: readonly Language\[\] = \[(.*?)\];", source, re.S)
    if found is None:
        sys.exit(f"{os.path.relpath(TYPES_FILE, ROOT)}: no LANGUAGES list")
    return re.findall(r"'([A-Za-z-]+)'", found.group(1))


def pattern_problems(where, pattern):
    if not isinstance(pattern, str) or pattern == "":
        return [f"{where}: a pattern must be text"]
    if ODD_GROUP.search(pattern) or PYTHON_ONLY.search(pattern):
        return [f"{where}: '{pattern}' uses syntax JavaScript reads differently (inline flags, (?P...), \\A or \\Z)"]
    try:
        re.compile(pattern, re.IGNORECASE)
    except re.error as e:
        return [f"{where}: '{pattern}' isn't a valid pattern ({e})"]
    return []


def words_problems(where, words, langs):
    if not isinstance(words, dict):
        return [f"{where}: must be a table of languages"]
    problems = []
    missing = [l for l in REQUIRED if l not in words]
    extra = [l for l in words if l not in langs]
    if missing:
        problems.append(f"{where}: no {', '.join(missing)}")
    if extra:
        problems.append(f"{where}: {', '.join(extra)} isn't a language the app speaks")
    for lang, text in words.items():
        if not isinstance(text, str) or text.strip() == "":
            problems.append(f"{where}.{lang}: empty")
        elif BAD_TEXT.search(text):
            problems.append(f"{where}.{lang}: one line, without exclamation marks, em or en dashes or '...'")
    return problems


def check(path=RULES_FILE):
    """The rules file and its problems; an empty list means it's fine."""
    try:
        rel = os.path.relpath(path, ROOT).replace(os.sep, "/")
    except ValueError:  # Windows: a file on another drive than the repository
        rel = path
    try:
        with open(path, "rb") as f:
            data = tomllib.load(f)
    except (OSError, tomllib.TOMLDecodeError) as e:
        return None, [f"{rel}: can't be read ({e})"]
    problems = []
    if data.get("format") != FORMAT:
        problems.append(f"{rel}: format must be {FORMAT}")
    unknown = sorted(set(data) - {"format", "rule"})
    if unknown:
        problems.append(f"{rel}: unknown fields {', '.join(unknown)}")
    rules = data.get("rule")
    if not isinstance(rules, list) or not rules:
        return data, problems + [f"{rel}: no [[rule]]"]
    langs = languages()
    seen = set()
    for i, rule in enumerate(rules):
        rid = rule.get("id")
        where = f"{rel}: rule {rid if isinstance(rid, str) else i + 1}"
        if not isinstance(rid, str) or not ID.fullmatch(rid):
            problems.append(f"{where}: id must be lowercase words joined by '-'")
        elif rid in seen:
            problems.append(f"{where}: id is used twice")
        seen.add(rid)
        unknown = sorted(set(rule) - FIELDS)
        if unknown:
            problems.append(f"{where}: unknown fields {', '.join(unknown)}")
        text = rule.get("text", [])
        if not isinstance(text, list):
            problems.append(f"{where}: text must be a list of patterns")
            text = []
        for pattern in text:
            problems += pattern_problems(f"{where}: text", pattern)
        if "added_jar" in rule:
            problems += pattern_problems(f"{where}: added_jar", rule["added_jar"])
        for flag in ("named_added_jar", "missing_pinned_jar"):
            if not isinstance(rule.get(flag, False), bool):
                problems.append(f"{where}: {flag} must be true or false")
        if not text and "added_jar" not in rule and not rule.get("named_added_jar") and not rule.get(
                "missing_pinned_jar"):
            problems.append(f"{where}: no condition (text, added_jar, named_added_jar or missing_pinned_jar)")
        fix = rule.get("fix", "")
        if fix != "" and fix not in FIXES:
            problems.append(f"{where}: fix must be one of {', '.join(FIXES)}, or \"\"")
        if fix == "move-added-jars" and "added_jar" not in rule and not rule.get("named_added_jar"):
            problems.append(f"{where}: move-added-jars needs added_jar or named_added_jar, to know which jars")
        problems += words_problems(f"{where}: title", rule.get("title"), langs)
        problems += words_problems(f"{where}: advice", rule.get("advice"), langs)
        # The dashboard's advice for a server's owner: only on the rules that can happen on a server.
        if "server_advice" in rule:
            problems += words_problems(f"{where}: server_advice", rule["server_advice"], langs)
    return data, problems


def release_json(data):
    """The rules as the app and the dashboard read them, in pack/crash-rules.json."""
    return {
        "format": data["format"],
        "rules": [{
            "id": r["id"],
            "text": list(r.get("text", [])),
            "added_jar": r.get("added_jar"),
            "named_added_jar": r.get("named_added_jar", False),
            "missing_pinned_jar": r.get("missing_pinned_jar", False),
            "fix": r.get("fix") or None,
            "title": r["title"],
            "advice": r["advice"],
            # Only where a rule has it: the app reads the fields above and passes over this one.
            **({"server_advice": r["server_advice"]} if "server_advice" in r else {}),
        } for r in data["rule"]],
    }


def main():
    data, problems = check()
    if problems:
        print("pack/crash-rules.toml has problems:\n  " + "\n  ".join(problems))
        sys.exit(1)
    print(f"pack/crash-rules.toml: {len(data['rule'])} rules, all right")
    texts = [r[part] for r in data["rule"] for part in ("title", "advice")]
    lacking = {l: sum(l not in t for t in texts) for l in languages() if l not in REQUIRED}
    lacking = {l: n for l, n in lacking.items() if n}
    if lacking:
        print("  texts still in English only (the app shows English): " +
              ", ".join(f"{l} {n}" for l, n in lacking.items()))


if __name__ == "__main__":
    main()
