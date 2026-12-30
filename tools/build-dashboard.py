#!/usr/bin/env python3
"""Builds the server's web dashboard (server/dashboard/) into one file, dashboard.jar.

    tools/build-dashboard.py [--out FILE]    compile, test and pack it (default: dist/dashboard.jar)
    tools/build-dashboard.py --prepare       only copy the fonts and the shared styles into server/dashboard/web,
                                             to run the dashboard from the source: java ... Main --web server/dashboard/web
    tools/build-dashboard.py --texts         only check the page's language files, and list the texts each language
                                             still has in English
    tools/build-dashboard.py --live FOLDER   compile it and try it on the running server in FOLDER: LiveRun.java in the
                                             tests, for the local test server (mods/scripts/testserver.ps1 -Dashboard)

It compiles server/dashboard/src for Java 21 with javac (from a JDK 21 or newer, on PATH or in JAVA_HOME), runs the
tests in server/dashboard/test, and downloads the fonts pinned in server/dashboard/fonts.json into downloads/
(SHA-512 and size checked). The dashboard shares the app's design tokens, base styles, panels and controls: they are
copied from app/src/renderer/design into web/shared/. The jar holds the classes, the page (server/dashboard/web), the
shared styles, the fonts and the keys that releases are signed with (pack/release-keys.json), and runs with
"java -jar dashboard.jar". tools/build-release.py calls build() for every
release.

Before it compiles anything it checks the page's texts (server/dashboard/web/js/texts/): every language file must be
readable, and every text in it must be one en.js has, of the same kind (a text, a function or a group). A text a
language lacks is not a problem: the page shows the English one (i18n.js), and the build lists how many each language
lacks. Every text the page's scripts name must be in en.js, and with Node on PATH the scripts' syntax is checked too.
The errors are compared as well: every code the Java code gives a Problem needs its text under "problems" in en.js
(without one the page shows the dashboard's English sentence in every language) or a line in NO_PAGE_TEXT below, and
every text there needs a code that the Java code still uses.

The page's styles are checked too (check_styles): a rule for a bare class that takes its part out of the flow, with
position absolute or fixed, fails when two of the page's scripts give that class to their elements, since the rule
then draws both. It names its part's place in the selector (.track .session), or the class is listed in ANY_PART below.

A documentation comment in the Java code that another one follows fails as well (check_comments): it has lost the
method it describes, and a JDK 23 or newer stops at it, where JDK 21 says nothing.
"""
import base64, hashlib, io, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, zipfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
HERE = os.path.join(ROOT, "server", "dashboard")
CACHE = os.path.join(ROOT, "downloads")
JAVA_RELEASE = 21
MAIN_CLASS = "cosmiocraft.dashboard.Main"
# Services the jar registers (META-INF/services): Java's HTTPS server looks up every visitor's address by name before
# the handshake, which hangs where DNS leaves those lookups unanswered; NoReverseLookups turns them off.
SERVICES = {"java.net.spi.InetAddressResolverProvider": "cosmiocraft.dashboard.NoReverseLookups"}
WEB_NAME = re.compile(r"[a-z0-9-]+(/[a-z0-9-]+)*\.[a-z0-9]+")   # what the dashboard serves (Web.java)
DESIGN = os.path.join(ROOT, "app", "src", "renderer", "design")
SHARED = {name: os.path.join(DESIGN, name) for name in ("tokens.css", "base.css", "panel.css", "controls.css")}
COPIED = ("fonts", "shared")   # folders in web/ that --prepare fills; the jar takes them from their sources
SCRIPTS = os.path.join(HERE, "web", "js")
TEXTS = os.path.join(SCRIPTS, "texts")
# The classes whose first argument is a problem's code, and the codes the page never words, each with the reason.
PROBLEM_CLASSES = ("Problem", "RequestError", "RconException")
NO_PAGE_TEXT = {
    "certificate.own": "answers the certificate's download link, which shows no text",
    "icon.missing": "answers the server icon's picture, which shows no text",
    "control.nothing": "answers the server tools mod, which has its own texts",
    "request.unknown": "answers the server tools mod, which has its own texts",
}
# The page's own style sheet and the app's it shares, by the name the page loads each under.
SHEETS = {"style.css": os.path.join(HERE, "web", "style.css"),
          **{f"shared/{name}": path for name, path in SHARED.items()}}
# Classes that are meant for any part of any page, each with the reason: a rule for the bare class is their purpose.
ANY_PART = {
    "visually-hidden": "hides a label from sight and leaves it to screen readers, on every page",
}


class NoJdk(Exception):
    pass


# ---- the page's texts ------------------------------------------------------------------------------------------------

class TextsError(Exception):
    pass


class _Scanner:
    """Walks the object after "export default" in a texts file, which is plain JavaScript: keys, strings, template
    strings, arrow functions and nested objects. Comments and strings are skipped whole, so braces inside them don't
    count."""

    def __init__(self, source):
        self.s = source
        self.i = 0

    def fail(self, what):
        line = self.s.count("\n", 0, self.i) + 1
        raise TextsError(f"line {line}: {what}")

    def space(self):
        s = self.s
        while self.i < len(s):
            if s[self.i].isspace():
                self.i += 1
            elif s.startswith("//", self.i):
                end = s.find("\n", self.i)
                self.i = len(s) if end < 0 else end
            elif s.startswith("/*", self.i):
                end = s.find("*/", self.i + 2)
                if end < 0:
                    self.fail("unclosed comment")
                self.i = end + 2
            else:
                return

    def string(self):
        s, quote = self.s, self.s[self.i]
        self.i += 1
        while self.i < len(s):
            c = s[self.i]
            if c == "\\":
                self.i += 2
            elif c == quote:
                self.i += 1
                return
            elif c == "\n" and quote != "`":
                self.fail("unclosed string")
            elif quote == "`" and s.startswith("${", self.i):
                self.i += 2
                self.expression("}")
                self.i += 1
            else:
                self.i += 1
        self.fail("unclosed string")

    def expression(self, *ends):
        """Skips to the first of ends outside brackets and strings; returns whether "=>" came up at the top."""
        s, arrow, depth = self.s, False, []
        while True:
            self.space()
            if self.i >= len(s):
                self.fail("unexpected end of file")
            c = s[self.i]
            if not depth and c in ends:
                return arrow
            if c in "'\"`":
                self.string()
                continue
            if c in "([{":
                depth.append(")]}"["([{".index(c)])
            elif c in ")]}":
                if not depth or depth.pop() != c:
                    self.fail(f"unexpected {c}")
            elif not depth and s.startswith("=>", self.i):
                arrow = True
                self.i += 1
            self.i += 1

    KEY = re.compile(r"[A-Za-z_$][\w$]*|\d+")

    def object(self, prefix, out):
        """Reads an object from its "{"; adds {dotted key: kind} for every key in it and its groups."""
        self.i += 1
        while True:
            self.space()
            if self.i >= len(self.s):
                self.fail("unexpected end of file")
            c = self.s[self.i]
            if c == "}":
                self.i += 1
                return
            if c in "'\"":
                start = self.i
                self.string()
                key = self.s[start + 1:self.i - 1]
            else:
                m = self.KEY.match(self.s, self.i)
                if not m:
                    self.fail(f"a key expected, found {c!r}")
                key = m.group(0)
                self.i = m.end()
            name = f"{prefix}{key}"
            if name in out:
                self.fail(f"{name} appears twice")
            self.space()
            if self.s.startswith(",", self.i) or self.s.startswith("}", self.i):
                out[name] = "other"   # shorthand, such as "list,"
            elif self.s.startswith(":", self.i):
                self.i += 1
                self.space()
                first = self.s[self.i:self.i + 1]
                if first == "{":
                    out[name] = "group"
                    self.object(name + ".", out)
                else:
                    arrow = self.expression(",", "}")
                    if arrow or self.s.startswith("function", self.i):
                        out[name] = "function"
                    elif first in ("'", '"', "`"):
                        out[name] = "text"
                    else:
                        out[name] = "other"
            else:
                self.fail(f"':' expected after {name}")
            self.space()
            if self.s.startswith(",", self.i):
                self.i += 1


def text_keys(source):
    """{dotted key: kind} of a texts file's "export default {...}": kind is text, function, group or other."""
    at = source.find("export default {")
    if at < 0:
        raise TextsError("no 'export default {'")
    scanner = _Scanner(source)
    scanner.i = at + len("export default ")
    out = {}
    scanner.object("", out)
    return out


def check_texts(folder=TEXTS):
    """(problems, {language: [keys it shows in English]}) for every language file against en.js."""
    problems, missing = [], {}
    try:
        with open(os.path.join(folder, "en.js"), encoding="utf-8") as f:
            english = text_keys(f.read())
    except (OSError, TextsError) as e:
        return [f"en.js: {e}"], missing
    for name in sorted(os.listdir(folder)):
        if not name.endswith(".js") or name == "en.js":
            continue
        code = name[:-3]
        try:
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                keys = text_keys(f.read())
        except (OSError, UnicodeDecodeError, TextsError) as e:
            problems.append(f"{name}: {e}")
            continue
        for key, kind in keys.items():
            if key not in english:
                problems.append(f"{name}: {key} is not in en.js")
            elif kind != english[key] and "other" not in (kind, english[key]):
                problems.append(f"{name}: {key} is a {kind} here and a {english[key]} in en.js")
        missing[code] = [k for k, kind in english.items() if k not in keys and kind != "group"]
    return problems, missing


def scripts(folder=SCRIPTS):
    """The page's scripts, without the texts: {name: source}."""
    out = {}
    for dirpath, dirs, names in os.walk(folder):
        if dirpath == folder:
            dirs[:] = [d for d in dirs if d != "texts"]
        for n in sorted(names):
            if n.endswith(".js"):
                path = os.path.join(dirpath, n)
                with open(path, encoding="utf-8") as f:
                    out[os.path.relpath(path, folder).replace(os.sep, "/")] = f.read()
    return out


def used_texts(source):
    """The dotted names of the texts a script reads: t.world.title, or W.title after "const W = t.world;"."""
    groups = {"t": ""}
    for name, base, rest in re.findall(r"\bconst (\w+) = (\w+)((?:\.\w+)+);", source):
        if base in groups:
            groups[name] = groups[base] + rest[1:] + "."
    names = "|".join(map(re.escape, groups))
    return {groups[m.group(1)] + m.group(2)
            for m in re.finditer(rf"(?<![\w.$'])({names})\.(\w+(?:\.\w+)*)", source)}


ALIAS = r"\bconst (\w+) = (\w+)((?:\.\w+)+);"


def shown_texts(source):
    """The texts and groups of texts a script puts to use, by their dotted names: as used_texts, but a line that
    only gives a group a short name ("const W = t.world;") shows nothing, and a short name handed on or indexed
    whole ("texts: C", "F[status]") shows its whole group."""
    groups = {"t": ""}
    for name, base, rest in re.findall(ALIAS, source):
        if base in groups:
            groups[name] = groups[base] + rest[1:] + "."
    body = re.sub(ALIAS, lambda m: "" if m.group(2) in groups else m.group(0), source)
    names = "|".join(map(re.escape, groups))
    shown = {groups[m.group(1)] + m.group(2)
             for m in re.finditer(rf"(?<![\w.$'])({names})\.(\w+(?:\.\w+)*)", body)}
    shown |= {groups[m.group(1)][:-1]
              for m in re.finditer(rf"(?<![\w.$'])({names})(?![\w.$'])", body) if groups[m.group(1)]}
    return shown


def check_unused(folder=TEXTS, pages=SCRIPTS):
    """The texts in en.js that no page script puts to use: nobody reads them, and every language carries them."""
    with open(os.path.join(folder, "en.js"), encoding="utf-8") as f:
        english = text_keys(f.read())
    shown = set()
    for source in scripts(pages).values():
        shown |= shown_texts(source)
    # A text is in use by its own name, as part of a group in use, or as the start of a longer name (.length).
    in_use = lambda key: any(s == key or key.startswith(s + ".") or s.startswith(key + ".") for s in shown)
    return [f"en.js: {key} is a text no page shows; it goes out of every language file"
            for key, kind in sorted(english.items()) if kind != "group" and not in_use(key)]


def check_used(folder=TEXTS):
    """The texts the page's scripts name that en.js lacks."""
    with open(os.path.join(folder, "en.js"), encoding="utf-8") as f:
        english = text_keys(f.read())
    problems = []
    for script, source in scripts().items():
        for name in sorted(used_texts(source)):
            parts, key = name.split("."), ""
            for part in parts:
                key = f"{key}.{part}" if key else part
                if key not in english:
                    problems.append(f"{script}: {name} is not in en.js")
                    break
                if english[key] != "group":   # a text, then what the script does with it, such as .length
                    break
    return problems


def problem_codes(source):
    """The problem codes a Java source names: the text literals in the first argument of each new Problem(...),
    RequestError(...) and RconException(...), which is one code or a choice between codes."""
    codes = set()
    for found in re.finditer(r"\bnew\s+(?:%s)\(" % "|".join(PROBLEM_CLASSES), source):
        start = i = found.end()
        depth, in_text = 0, False
        while i < len(source):
            c = source[i]
            if in_text:
                if c == "\\":
                    i += 1
                elif c == '"':
                    in_text = False
            elif c == '"':
                in_text = True
            elif c in "([{":
                depth += 1
            elif c in ")]}" and depth:
                depth -= 1
            elif c in "),":
                break
            i += 1
        codes.update(re.findall(r'"([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)*)"', source[start:i]))
    return codes


def check_problem_codes(java=os.path.join(HERE, "src"), folder=TEXTS, no_text=None):
    """The Java code's problem codes against the texts under "problems" in en.js."""
    no_text = NO_PAGE_TEXT if no_text is None else no_text
    codes = {}
    for path in sources(java):
        with open(path, encoding="utf-8") as f:
            for code in problem_codes(f.read()):
                codes.setdefault(code, os.path.basename(path))
    with open(os.path.join(folder, "en.js"), encoding="utf-8") as f:
        texts = {key[len("problems."):] for key in text_keys(f.read()) if key.startswith("problems.")}
    problems = [f"{name}: the problem {code} has no text under problems in en.js, so the page shows it in English in "
                f"every language (a code the page never words goes in NO_PAGE_TEXT in tools/build-dashboard.py)"
                for code, name in sorted(codes.items()) if code not in texts and code not in no_text]
    problems += [f"en.js: problems.{code} is the text of a problem the Java code doesn't have"
                 for code in sorted(texts - set(codes))]
    problems += [f"tools/build-dashboard.py: NO_PAGE_TEXT names {code}, which "
                 + ("has a text in en.js" if code in texts else "the Java code doesn't have")
                 for code in sorted(no_text) if code in texts or code not in codes]
    return problems


def page_routes(source):
    """The routes a page script asks for with the api's get, post, getText and postFile, as (method, first part):
    the dashboard chooses its answer by the method and the part before the first slash."""
    calls = re.finditer(r"(?<![.\w])(get|getText|post|postFile)\(\s*['\"`]([A-Za-z0-9-]*)", source)
    return {("GET" if call.group(1).startswith("get") else "POST", call.group(2)) for call in calls}


def answered_routes(source):
    """The routes the dashboard's Web class answers, as (method, route): the cases of its choice, and those it
    answers before it for a visitor who is not signed in."""
    routes = set(re.findall(r'case "(GET|POST) ([^"]*)"', source))
    for early in re.finditer(r'route\.equals\("([^"]*)"\) && method\.equals\("(GET|POST)"\)', source):
        routes.add((early.group(2), early.group(1)))
    return routes


def check_routes(web=None, folder=None):
    """The routes the pages ask for against the routes the dashboard answers. The choice is by the first part of
    a route, so a case with a slash in it is never reached."""
    web = os.path.join(HERE, "src", "cosmiocraft", "dashboard", "Web.java") if web is None else web
    with open(web, encoding="utf-8") as f:
        answered = answered_routes(f.read())
    problems = [f"Web.java: the case \"{method} {route}\" is never reached, since the choice is by the part of a "
                f"route before its first slash"
                for method, route in sorted(answered) if "/" in route]
    asked = {}
    for name, source in sorted(scripts(SCRIPTS if folder is None else folder).items()):
        for route in page_routes(source):
            asked.setdefault(route, name)
    problems += [f"{name}: the page asks for \"{method} {route}\", which Web.java doesn't answer"
                 for (method, route), name in sorted(asked.items()) if (method, route) not in answered]
    return problems


OUT_OF_FLOW = re.compile(r"\bposition\s*:\s*(absolute|fixed)\b")
GIVES_CLASS = re.compile(r"(?<![\w.$'\"-])class\s*:|\.className\s*\+?=(?!=)|\.classList\.(?:add|remove|toggle)\(")


def style_rules(css):
    """[(selector, declarations)] of a style sheet's rules, those inside @media and the like included."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out, at = [], 0
    while True:
        start = css.find("{", at)
        if start < 0:
            return out
        depth, end = 1, start + 1
        while depth and end < len(css):
            depth += {"{": 1, "}": -1}.get(css[end], 0)
            end += 1
        selector, body = css[at:start].strip(), css[start + 1:end - 1]
        if selector.startswith("@"):
            out += style_rules(body) if "{" in body else []
        else:
            out.append((selector, body))
        at = end


def _text_end(source, at):
    """Where the text that opens at source[at] closes: the index of its closing quote."""
    quote, i, depth = source[at], at + 1, 0
    while i < len(source):
        if source[i] == "\\":
            i += 1
        elif quote == "`" and source.startswith("${", i):
            depth, i = depth + 1, i + 1
        elif depth and source[i] == "}":
            depth -= 1
        elif not depth and source[i] == quote:
            return i
        i += 1
    return len(source)


def _class_words(text, quote):
    """The class names in a text. A name with a ${value} in it is not one the script spells out; the texts inside a
    value are read for names of their own."""
    words = set()
    if quote == "`":
        outside, i = [], 0
        while i < len(text):
            if text.startswith("${", i):
                depth, j = 1, i + 2
                while j < len(text) and depth:
                    if text[j] in "'\"`":
                        end = _text_end(text, j)
                        words |= _class_words(text[j + 1:end], text[j])
                        j = end
                    else:
                        depth += {"{": 1, "}": -1}.get(text[j], 0)
                    j += 1
                outside.append("\0")
                i = j
            else:
                outside.append(text[i])
                i += 1
        text = "".join(outside)
    return words | {w for w in text.split() if re.fullmatch(r"[A-Za-z_][\w-]*", w)}


def given_classes(source):
    """The class names a script gives its elements: the words of the texts in the value after "class:" or
    "className =", up to that value's end, and in a classList call."""
    out = set()
    for match in GIVES_CLASS.finditer(source):
        call = match.group().endswith("(")
        i, depth = match.end(), 1 if call else 0
        while i < len(source):
            c = source[i]
            if c in "'\"`":
                end = _text_end(source, i)
                out |= _class_words(source[i + 1:end], c)
                i = end
            elif c in "([{":
                depth += 1
            elif c in ")]}":
                depth -= 1
                if depth < 0 or (call and not depth):
                    break
            elif c in ",;" and not depth:
                break
            i += 1
    return out


def check_styles(sheets=None, pages=None):
    """Rules of the page's style sheets that reach more parts than the one they were written for. A rule for a bare
    class that takes its part out of the flow (position absolute or fixed) applies to every part of that name on
    every page: where two scripts give the name to their elements, the rule written for one draws the other out of
    its place too (the week's bars of the Activity page and the time played in the Logbook's list of who is online
    were both called session). Such a rule names its part's place in its selector, or its class is in ANY_PART."""
    if sheets is None:
        sheets = {}
        for name, path in SHEETS.items():
            with open(path, encoding="utf-8") as f:
                sheets[name] = f.read()
    given = {}
    for name, source in sorted((scripts() if pages is None else pages).items()):
        for cls in given_classes(source):
            given.setdefault(cls, []).append(name)
    problems, bare = [], set()
    for sheet, css in sorted(sheets.items()):
        for selector, body in style_rules(css):
            kind = OUT_OF_FLOW.search(body)
            for one in (part.strip() for part in selector.split(",")) if kind else ():
                if not re.fullmatch(r"\.[\w-]+", one):
                    continue
                cls = one[1:]
                bare.add(cls)
                if cls not in ANY_PART and len(given.get(cls, [])) > 1:
                    problems.append(
                        f"{sheet}: the rule for .{cls} takes a part out of the flow (position: {kind.group(1)}) and "
                        f"names no place, so it reaches every part called {cls}: {' and '.join(given[cls])} give "
                        f"that name. Name the part's place in the selector, or list the class in ANY_PART "
                        f"(tools/build-dashboard.py)")
    problems += [f"tools/build-dashboard.py: ANY_PART names {cls}, which no style sheet takes out of the flow by its "
                 f"bare class any more, or which one script alone gives"
                 for cls in sorted(ANY_PART) if cls not in bare or len(given.get(cls, [])) < 2]
    return problems


def check_comments(folders=None):
    """The problems with the Java code's documentation comments: one that another follows describes nothing."""
    problems = []
    for folder in folders or [os.path.join(HERE, "src"), os.path.join(HERE, "test")]:
        for path in sources(folder):
            with open(path, encoding="utf-8") as f:
                text = f.read()
            for m in re.finditer(r"/\*\*(?:(?!\*/).)*\*/(?=\s*/\*\*)", text, re.S):
                line = text.count("\n", 0, m.start()) + 1
                problems.append(f"{os.path.basename(path)}, line {line}: a documentation comment stands before another "
                                "one, so it describes nothing; it belongs right above its method.")
    return problems


def check_syntax():
    """Syntax errors in the page's scripts and texts, by Node; nothing without Node."""
    node = shutil.which("node")
    if not node:
        return []
    problems = []
    with tempfile.TemporaryDirectory() as work:
        copy = os.path.join(work, "js")
        shutil.copytree(SCRIPTS, copy)
        with open(os.path.join(copy, "package.json"), "w", encoding="utf-8") as f:
            f.write('{"type": "module"}')
        for dirpath, _, names in os.walk(copy):
            for n in sorted(names):
                if n.endswith(".js"):
                    path = os.path.join(dirpath, n)
                    r = subprocess.run([node, "--check", path], capture_output=True, text=True, encoding="utf-8")
                    if r.returncode != 0:
                        problems.append(r.stderr.strip().replace(copy + os.sep, "").split("\n    at ")[0])
    return problems


# What a browser gives a page script without an import.
BROWSER_NAMES = (
    "document", "window", "location", "history", "navigator", "localStorage", "fetch", "EventSource",
    "URLSearchParams", "Node", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame",
    "matchMedia", "getComputedStyle", "ResizeObserver", "MutationObserver",
)


def check_names(folder=SCRIPTS, eslint=None):
    """Names a page script uses and neither defines nor imports, which fail only when their line runs: by the
    app's ESLint (app/node_modules, after npm ci in app/); nothing without it or without Node."""
    node = shutil.which("node")
    eslint = os.path.join(ROOT, "app", "node_modules", "eslint", "bin", "eslint.js") if eslint is None else eslint
    if not node or not os.path.isfile(eslint):
        return []
    base = os.path.dirname(os.path.abspath(folder))
    r = subprocess.run([node, eslint, "--no-config-lookup", "--rule", "no-undef: error", "--format", "json",
                        "--global", ",".join(BROWSER_NAMES), os.path.basename(folder)],
                       cwd=base, capture_output=True, text=True, encoding="utf-8")
    try:
        files = json.loads(r.stdout)
    except ValueError:
        return [f"The app's ESLint did not read the page's scripts: {(r.stderr or r.stdout).strip()[:300]}"]
    problems = []
    for file in files:
        name = os.path.relpath(file["filePath"], os.path.abspath(folder)).replace(os.sep, "/")
        for m in file["messages"]:
            if m.get("ruleId") == "no-undef" or m.get("fatal"):
                problems.append(f"{name}:{m.get('line', 0)}: {m['message']} (a name the browser gives goes in "
                                f"BROWSER_NAMES in tools/build-dashboard.py)")
    return problems


def texts_or_exit(verbose=False):
    problems, missing = check_texts()
    problems += check_syntax()
    problems += check_names()
    # Which texts the pages use can only be read from files that load.
    problems = problems or check_used() + check_unused() + check_problem_codes() + check_routes() + check_styles()
    problems += check_comments()
    if problems:
        sys.exit("The dashboard's page has problems:\n  " + "\n  ".join(problems))
    lacking = {code: keys for code, keys in missing.items() if keys}
    if lacking:
        print("dashboard texts shown in English until translated: "
              + ", ".join(f"{code} {len(keys)}" for code, keys in sorted(lacking.items())), file=sys.stderr)
        if verbose:
            for code, keys in sorted(lacking.items()):
                print(f"  {code}: {', '.join(keys)}")


def find_jdk():
    """javac and java from the same JDK: JAVA_HOME first, then PATH."""
    exe = ".exe" if os.name == "nt" else ""
    candidates = []
    if os.environ.get("JAVA_HOME"):
        candidates.append(os.path.join(os.environ["JAVA_HOME"], "bin"))
    javac = shutil.which("javac")
    if javac:
        candidates.append(os.path.dirname(os.path.realpath(javac)))
    for folder in candidates:
        javac, java = os.path.join(folder, "javac" + exe), os.path.join(folder, "java" + exe)
        if not (os.path.isfile(javac) and os.path.isfile(java)):
            continue
        out = subprocess.run([javac, "-version"], capture_output=True, text=True)
        m = re.search(r"javac (\d+)", out.stdout + out.stderr)
        if m and int(m.group(1)) >= JAVA_RELEASE:
            return javac, java
    raise NoJdk(f"the dashboard needs a JDK {JAVA_RELEASE} or newer (javac), on PATH or in JAVA_HOME")


def sources(folder):
    out = []
    for dirpath, _, names in os.walk(folder):
        out += [os.path.join(dirpath, n) for n in names if n.endswith(".java")]
    return sorted(out)


def compile_all(javac, work):
    classes, tests = os.path.join(work, "classes"), os.path.join(work, "tests")
    flags = ["--release", str(JAVA_RELEASE), "-Xlint:all,-serial", "-Werror", "-encoding", "UTF-8"]
    run([javac, *flags, "-d", classes, *sources(os.path.join(HERE, "src"))], "compiling the dashboard")
    run([javac, *flags, "-cp", classes, "-d", tests, *sources(os.path.join(HERE, "test"))], "compiling its tests")
    return classes, tests


def compile_and_test(javac, java, work):
    classes, tests = compile_all(javac, work)
    run([java, "-cp", os.pathsep.join([classes, tests]), "cosmiocraft.dashboard.Tests"], "its tests", show=True)
    return classes


def run(cmd, what, show=False):
    r = subprocess.run(cmd, capture_output=not show, text=True)
    if r.returncode != 0:
        detail = "" if show else "\n" + (r.stdout + r.stderr).strip()
        sys.exit(f"The dashboard didn't build: {what} failed.{detail}")


def fonts():
    """The pinned fonts, from downloads/ or downloaded there: {file name: bytes}."""
    with open(os.path.join(HERE, "fonts.json"), encoding="utf-8") as f:
        pinned = json.load(f)["fonts"]
    os.makedirs(CACHE, exist_ok=True)
    out = {}
    for font in pinned:
        name = font["file"]
        if not WEB_NAME.fullmatch(name) or not font["url"].startswith("https://cdn.jsdelivr.net/npm/@fontsource/"):
            sys.exit(f"fonts.json: {name} has an unexpected name or address")
        path = os.path.join(CACHE, name)
        data = None
        if os.path.isfile(path):
            with open(path, "rb") as f:
                data = f.read()
            if not good(data, font):
                data = None
        if data is None:
            req = urllib.request.Request(font["url"], headers={"User-Agent": "cosmiocraft-modpack-build/1.0"})
            data = urllib.request.urlopen(req, timeout=120).read()
            if not good(data, font):
                sys.exit(f"{name} from {font['url']} doesn't match its SHA-512 and size in fonts.json")
            with open(path + ".part", "wb") as f:
                f.write(data)
            os.replace(path + ".part", path)
        out[name] = data
    return out


def good(data, font):
    return len(data) == font["size"] and hashlib.sha512(data).hexdigest() == font["sha512"]


def shared():
    """The app's design files the dashboard uses: {file name: bytes}."""
    out = {}
    for name, path in SHARED.items():
        with open(path, "rb") as f:
            out[name] = f.read()
    return out


def release_keys_problem(data):
    """What is wrong with these bytes as pack/release-keys.json, or None: {"keys": [the base64 of a 32-byte Ed25519
    public key, ...], "unsigned": {pack version: the SHA-256 of its SHA256SUMS in lowercase hex, ...}}."""
    try:
        file = json.loads(data)
        if not isinstance(file, dict) or set(file) != {"keys", "unsigned"}:
            return "it holds \"keys\" and \"unsigned\", and nothing else"
        keys, unsigned = file["keys"], file["unsigned"]
        if not isinstance(keys, list) or not isinstance(unsigned, dict):
            return "\"keys\" is a list and \"unsigned\" an object"
        for k in keys:
            if not isinstance(k, str) or len(base64.b64decode(k, validate=True)) != 32:
                return f"{k!r} is not the base64 of a 32-byte key"
        if len(set(keys)) != len(keys):
            return "a key is listed twice"
        for version, digest in unsigned.items():
            if not isinstance(digest, str) or not re.fullmatch(r"[0-9a-f]{64}", digest):
                return f"unsigned.{version} is not a SHA-256 in lowercase hex"
        if unsigned and not keys:
            return "\"unsigned\" lists releases, and there is no key"
    except ValueError as e:   # not JSON, or not base64
        return str(e)
    return None


def release_keys():
    """pack/release-keys.json as the jar carries it: the keys a release must be signed with (ReleaseKeys.java).
    Stops on a file that isn't in its form, since an updater that can't read it trusts no release."""
    with open(os.path.join(ROOT, "pack", "release-keys.json"), "rb") as f:
        data = f.read()
    problem = release_keys_problem(data)
    if problem:
        sys.exit(f"pack/release-keys.json: {problem}")
    return data


def pack(classes, font_files, mtime):
    """The jar: the manifest first, then the classes, the services they register, the keys releases are signed
    with, the page, the shared styles and the fonts, in a fixed order with fixed times."""
    stamp = time.gmtime(max(mtime, 315532800))[:6]
    entries = {}
    for dirpath, _, names in os.walk(classes):
        for n in names:
            p = os.path.join(dirpath, n)
            entries[os.path.relpath(p, classes).replace(os.sep, "/")] = p
    for service, name in SERVICES.items():
        if name.replace(".", "/") + ".class" not in entries:
            sys.exit(f"{service}: {name} isn't among the compiled classes")
        entries["META-INF/services/" + service] = (name + "\n").encode()
    entries["release-keys.json"] = release_keys()
    web = os.path.join(HERE, "web")
    for dirpath, dirs, names in os.walk(web):
        if dirpath == web:
            dirs[:] = [d for d in dirs if d not in COPIED]
        for n in names:
            p = os.path.join(dirpath, n)
            rel = os.path.relpath(p, web).replace(os.sep, "/")
            if rel != "index.html" and not WEB_NAME.fullmatch(rel):
                sys.exit(f"server/dashboard/web/{rel}: the dashboard only serves lowercase names like js/app.js")
            entries["web/" + rel] = p
    for name, data in font_files.items():
        entries["web/fonts/" + name] = data
    for name, data in shared().items():
        entries["web/shared/" + name] = data
    manifest = (f"Manifest-Version: 1.0\r\nMain-Class: {MAIN_CLASS}\r\n"
                "Created-By: tools/build-dashboard.py\r\n\r\n").encode()

    raw = io.BytesIO()
    with zipfile.ZipFile(raw, "w", zipfile.ZIP_DEFLATED) as z:
        def put(name, data):
            info = zipfile.ZipInfo(name, stamp)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data)
        put("META-INF/MANIFEST.MF", manifest)
        for name in sorted(entries):
            src = entries[name]
            if isinstance(src, bytes):
                put(name, src)
            else:
                with open(src, "rb") as f:
                    put(name, f.read())
    return raw.getvalue()


def build(required=True):
    """The jar's bytes. Without a JDK: an error when required, else a warning and None (a local test build)."""
    try:
        javac, java = find_jdk()
    except NoJdk as e:
        if required:
            sys.exit(f"Not building: {e}.")
        print(f"warning: no dashboard in this build: {e}.", file=sys.stderr)
        return None
    texts_or_exit()
    with tempfile.TemporaryDirectory(prefix="dashboard-") as work:
        classes = compile_and_test(javac, java, work)
        mtime = int(os.environ.get("SOURCE_DATE_EPOCH", time.time()))
        return pack(classes, fonts(), mtime)


def main():
    args = sys.argv[1:]
    if args == ["--prepare"]:
        for folder, files in (("fonts", fonts()), ("shared", shared())):
            target = os.path.join(HERE, "web", folder)
            os.makedirs(target, exist_ok=True)
            for name, data in files.items():
                with open(os.path.join(target, name), "wb") as f:
                    f.write(data)
        print("The fonts and the shared styles are in server/dashboard/web/fonts and web/shared.")
        return
    if args == ["--texts"]:
        texts_or_exit(verbose=True)
        print("The dashboard's texts are in order.")
        return
    if args[:1] == ["--live"] and len(args) == 2:
        try:
            javac, java = find_jdk()
        except NoJdk as e:
            sys.exit(f"Not building: {e}.")
        with tempfile.TemporaryDirectory(prefix="dashboard-") as work:
            # Not from the server folder: the dashboard refuses to run there (Main.java).
            r = subprocess.run([java, "-cp", os.pathsep.join(compile_all(javac, work)), "cosmiocraft.dashboard.LiveRun",
                                os.path.abspath(args[1])], cwd=work)
        sys.exit(r.returncode)
    out = os.path.join(ROOT, "dist", "dashboard.jar")
    if args[:1] == ["--out"] and len(args) == 2:
        out = os.path.abspath(args[1])
    elif args:
        sys.exit(__doc__.split("\n\n")[1])
    jar = build(required=True)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "wb") as f:
        f.write(jar)
    print(f"{os.path.relpath(out, ROOT)}  ({len(jar):,} bytes)")


if __name__ == "__main__":
    main()
