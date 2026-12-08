#!/usr/bin/env python3
"""Builds the server's web dashboard (server/dashboard/) into one file, dashboard.jar.

    tools/build-dashboard.py [--out FILE]    compile, test and pack it (default: dist/dashboard.jar)
    tools/build-dashboard.py --prepare       only copy the fonts and the shared styles into server/dashboard/web,
                                             to run the dashboard from the source: java ... Main --web server/dashboard/web

It compiles server/dashboard/src for Java 21 with javac (from a JDK 21 or newer, on PATH or in JAVA_HOME), runs the
tests in server/dashboard/test, and downloads the fonts pinned in server/dashboard/fonts.json into downloads/
(SHA-512 and size checked). The dashboard shares the app's design tokens, base styles and panels: they are copied
from app/src/renderer/design into web/shared/. The jar holds the classes, the page (server/dashboard/web), the shared
styles and the fonts, and runs with "java -jar dashboard.jar". tools/build-release.py calls build() for every release.
"""
import hashlib, io, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, zipfile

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
SHARED = {name: os.path.join(DESIGN, name) for name in ("tokens.css", "base.css", "panel.css")}
COPIED = ("fonts", "shared")   # folders in web/ that --prepare fills; the jar takes them from their sources


class NoJdk(Exception):
    pass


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


def compile_and_test(javac, java, work):
    classes, tests = os.path.join(work, "classes"), os.path.join(work, "tests")
    flags = ["--release", str(JAVA_RELEASE), "-Xlint:all,-serial", "-Werror", "-encoding", "UTF-8"]
    run([javac, *flags, "-d", classes, *sources(os.path.join(HERE, "src"))], "compiling the dashboard")
    run([javac, *flags, "-cp", classes, "-d", tests, *sources(os.path.join(HERE, "test"))], "compiling its tests")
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


def pack(classes, font_files, mtime):
    """The jar: the manifest first, then the classes, the services they register, the page, the shared styles and
    the fonts, in a fixed order with fixed times."""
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
