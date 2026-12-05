#!/usr/bin/env python3
"""Builds a release of the pack: what players and server owners download.

    tools/build-release.py VERSION [--repository OWNER/NAME]

VERSION is the release's version without the "v" (1.2.0), or "dev" for a local test build. For a real version the
top section of CHANGELOG.md must be "## [VERSION]". The repository (where the menu and the server updater look for
new releases) comes from --repository, else $GITHUB_REPOSITORY (set in GitHub Actions), else the git remote "origin".

It checks pack/ (mods.json, keybinds.json, settings.json), builds the quest book, and writes to dist/:

    <Name>-<VERSION>.zip       for Windows: players' menu (CosmioCraft.cmd) and the Windows server updater
    <Name>-<VERSION>.tar.gz    the same files, for Linux servers (scripts keep their execute bit)
    SHA256SUMS                 checksums of both; the menu and the updaters refuse a download that doesn't match
    release-notes.md           this version's section of CHANGELOG.md, for the GitHub release page

Both archives hold one folder, <Name>/:

    CosmioCraft.cmd, README.txt, KEYBINDS.txt, LICENSE.txt
    client/     the menu and its scripts (PowerShell 5.1)
    server/     install.sh, update.sh, lib.sh (Linux) and update.ps1 (Windows)
    pack/       mods.json, keybinds.json, settings.json, server.properties, and, made here:
                release.json / release.env   name, version, repository, Minecraft, NeoForge and Java versions
                server-mods.tsv              the server's mods: file, SHA-512, size, URL, name
                server-mirror.txt            folders the pack owns on the server (replaced as a whole)
                server-files/                their contents (the built quest book)

Run tools/check-mods.py and tools/check-quests.py first (the release workflow does): they read the mod files
themselves, which this script does not.
"""
import gzip, hashlib, importlib.util, io, json, os, re, shutil, subprocess, sys, tarfile, time, zipfile
from urllib.parse import urlparse

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
DIST = os.path.join(ROOT, "dist")
STATUSES = {"included", "optional", "proposed", "rejected"}
SIDES = {"client", "server", "both"}
# Where mods may come from. The menu and the updaters refuse any other host too (client/Common.ps1).
MOD_HOSTS = {"cdn.modrinth.com", "maven.ftb.dev"}
MIRRORS = ["config/ftbquests/quests"]
CRLF = (".ps1", ".cmd", ".txt")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def read_json(*parts):
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return json.load(f)


def repository(args):
    if "--repository" in args:
        return args[args.index("--repository") + 1]
    if os.environ.get("GITHUB_REPOSITORY"):
        return os.environ["GITHUB_REPOSITORY"]
    try:
        url = subprocess.run(["git", "-C", ROOT, "remote", "get-url", "origin"], capture_output=True, text=True,
                             check=True).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        url = ""
    m = re.search(r"github\.com[:/]([^/]+/[^/]+?)(?:\.git)?$", url)
    if not m:
        sys.exit("Can't tell the GitHub repository: pass --repository OWNER/NAME.")
    return m.group(1)


def changelog_section(version):
    text = open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8").read()
    heads = list(re.finditer(r"^## \[([^\]]+)\].*$", text, re.M))
    if not heads:
        sys.exit("CHANGELOG.md has no '## [version]' sections.")
    if heads[0].group(1) != version:
        sys.exit(f"CHANGELOG.md's newest section is {heads[0].group(1)}, not {version}. Add a '## [{version}]' "
                 f"section at the top first.")
    end = heads[1].start() if len(heads) > 1 else len(text)
    body = text[heads[0].end():end].strip()
    return re.sub(r"\n\[[^\]]+\]: \S+\s*$", "", body).strip() + "\n"


# ---------------------------------------------------------------- checks

def check_pack(manifest, keybinds, settings):
    problems = []
    mods = manifest["mods"]
    for field in ("name", "minecraft", "loader", "java"):
        if field not in manifest:
            problems.append(f"mods.json has no '{field}'")
    slugs = {}
    for m in mods:
        where = f"mods.json: {m.get('slug', '?')}"
        for field in ("name", "slug", "filename", "url", "sha512", "size", "side", "status"):
            if field not in m:
                problems.append(f"{where}: no '{field}'")
        if m.get("slug") in slugs:
            problems.append(f"{where}: slug used twice")
        slugs[m.get("slug")] = m
        if m.get("status") not in STATUSES:
            problems.append(f"{where}: status '{m.get('status')}' isn't one of {', '.join(sorted(STATUSES))}")
        if m.get("side") not in SIDES:
            problems.append(f"{where}: side '{m.get('side')}' isn't one of {', '.join(sorted(SIDES))}")
        if not re.fullmatch(r"[0-9a-f]{128}", str(m.get("sha512", ""))):
            problems.append(f"{where}: sha512 isn't 128 lowercase hex digits")
        if not isinstance(m.get("size"), int) or m["size"] <= 0:
            problems.append(f"{where}: size isn't a positive whole number")
        url = urlparse(str(m.get("url", "")))
        if m.get("status") in ("included", "optional") and (url.scheme != "https" or url.hostname not in MOD_HOSTS):
            problems.append(f"{where}: url must be https on {' or '.join(sorted(MOD_HOSTS))}")
        if any(c in str(m.get(f, "")) for f in ("name", "filename", "url") for c in "\t\r\n"):
            problems.append(f"{where}: a tab or line break in name, filename or url")
        if m.get("filename") and os.path.basename(m["filename"]) != m["filename"]:
            problems.append(f"{where}: filename must be a plain file name")
    for m in mods:
        if m.get("status") not in ("included", "optional"):
            continue
        for dep in m.get("requires", []):
            d = slugs.get(dep)
            if not d:
                problems.append(f"mods.json: {m['slug']} requires {dep}, which has no entry")
            elif d["status"] not in ("included", "optional") or (m["status"] == "included" and d["status"] != "included"):
                problems.append(f"mods.json: {m['slug']} ({m['status']}) requires {dep}, which is {d['status']}")
    for side in ("client", "server"):
        files = [m["filename"] for m in mods if m.get("status") in ("included", "optional") and m.get("side") in (side, "both")]
        dupes = {f for f in files if files.count(f) > 1}
        if dupes:
            problems.append(f"mods.json: the same filename twice for the {side}: {', '.join(sorted(dupes))}")
    names = [k.get("name") for k in keybinds.get("keys", [])]
    if len(names) != len(set(names)):
        problems.append("keybinds.json: a key name is listed twice")
    if not isinstance(keybinds.get("options_version"), int):
        problems.append("keybinds.json: options_version must be a number")
    for k in keybinds.get("keys", []):
        if not str(k.get("key", "")).startswith(("key.keyboard.", "key.mouse.")):
            problems.append(f"keybinds.json: {k.get('name')}: key must start with key.keyboard. or key.mouse.")
        if k.get("modifier") not in ("", "ALT", "CONTROL", "SHIFT"):
            problems.append(f"keybinds.json: {k.get('name')}: modifier must be '', ALT, CONTROL or SHIFT")
        for field in ("group", "label", "note"):
            if field not in k:
                problems.append(f"keybinds.json: {k.get('name')}: no '{field}'")
    for s in settings.get("client", []):
        for field in ("file", "section", "key", "value", "why"):
            if field not in s:
                problems.append(f"settings.json: an entry has no '{field}'")
        if s.get("file", "").startswith(("/", "\\")) or ".." in s.get("file", ""):
            problems.append(f"settings.json: {s.get('file')}: must be a path inside the game folder")
    return problems


# ---------------------------------------------------------------- the release folder

def crlf(data):
    return data.replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")


def build_folder(version, repo, manifest, keybinds, stage):
    docs = load_module("make_docs", "make-docs.py")
    quests = load_module("build_quests", "build-quests.py")
    name = manifest["name"]
    loader = manifest["loader"]
    files = {}   # path inside the release folder -> bytes

    def add_file(rel, src):
        with open(os.path.join(ROOT, src), "rb") as f:
            files[rel] = f.read()

    add_file("CosmioCraft.cmd", os.path.join("client", "CosmioCraft.cmd"))
    add_file("LICENSE.txt", "LICENSE")
    for folder in ("client", "server"):
        for f in sorted(os.listdir(os.path.join(ROOT, folder))):
            if f.endswith((".ps1", ".sh")):
                add_file(f"{folder}/{f}", os.path.join(folder, f))
    for f in ("mods.json", "keybinds.json", "settings.json", "server.properties"):
        add_file(f"pack/{f}", os.path.join("pack", f))

    release = {
        "name": name, "version": version, "repository": repo, "minecraft": manifest["minecraft"],
        "neoforge": {"version": loader["version"], "installer_url": loader["installer_url"],
                     "installer_sha256": loader["installer_sha256"]},
        "client_java": manifest["java"]["client"], "server_java": manifest["java"]["server"],
    }
    files["pack/release.json"] = (json.dumps(release, indent=2) + "\n").encode()
    env = {"NAME": name, "VERSION": version, "REPOSITORY": repo, "MINECRAFT": manifest["minecraft"],
           "NEOFORGE_VERSION": loader["version"], "NEOFORGE_INSTALLER_URL": loader["installer_url"],
           "NEOFORGE_INSTALLER_SHA256": loader["installer_sha256"], "SERVER_JAVA": manifest["java"]["server"]}
    files["pack/release.env"] = "".join(f"{k}={v}\n" for k, v in env.items()).encode()
    server = [m for m in manifest["mods"] if m["status"] == "included" and m["side"] in ("server", "both")]
    files["pack/server-mods.tsv"] = "".join(
        f"{m['filename']}\t{m['sha512']}\t{m['size']}\t{m['url']}\t{m['name']}\n"
        for m in sorted(server, key=lambda m: m["filename"].lower())).encode()
    files["pack/server-mirror.txt"] = "".join(p + "\n" for p in MIRRORS).encode()
    files["KEYBINDS.txt"] = docs.keybinds_text(keybinds, name).encode("ascii")
    files["README.txt"] = readme_text(release, repo).encode("ascii")

    book, problems = quests.load_book(os.path.join(ROOT, "pack", "quests"))
    if problems:
        sys.exit("pack/quests/ has problems (run tools/build-quests.py --check):\n  " + "\n  ".join(problems))
    qdir = os.path.join(stage, "quests")
    quests.write_book(book, qdir)
    for dirpath, _, names in os.walk(qdir):
        for n in names:
            p = os.path.join(dirpath, n)
            rel = os.path.relpath(p, qdir).replace(os.sep, "/")
            with open(p, "rb") as f:
                files[f"pack/server-files/{MIRRORS[0]}/{rel}"] = f.read()
    shutil.rmtree(qdir)

    for rel, data in files.items():
        if rel.endswith(CRLF) or rel == "LICENSE.txt":
            data = crlf(data)
        elif rel.endswith(".sh"):
            data = data.replace(b"\r\n", b"\n")
        if rel.endswith((".ps1", ".cmd", ".txt", ".sh")):
            try:
                data.decode("ascii")
            except UnicodeDecodeError:
                sys.exit(f"{rel} isn't plain ASCII (Windows PowerShell 5.1 misreads anything else)")
        files[rel] = data
    return name, files, len(server)


def readme_text(release, repo):
    name, v = release["name"], release["version"]
    return f"""{name} {v}: Minecraft {release['minecraft']} with NeoForge {release['neoforge']['version']}
https://github.com/{repo}

PLAYERS (Windows)
  Double-click CosmioCraft.cmd. The first time, it puts itself in the Start menu as "{name}"
  (this folder can be deleted afterwards). Choose 1 to install the pack. From then on, open
  {name} from the Start menu: it tells you when there is a new version, and updates the pack.

  The menu also has the optional extras (shaders, distant terrain), the pack's keys (listed in
  KEYBINDS.txt), lighter settings for low-end PCs, a problem report and a benchmark to send to
  whoever helps you, and Uninstall.

  Use a launcher with a Minecraft account you own (the Minecraft Launcher or SKlauncher; others
  work too, see the guide). The menu never asks for a password.

SERVERS
  Linux:   bash server/install.sh
  Windows: the menu's option 8 (Install a server), or
           powershell -ExecutionPolicy Bypass -File server\\update.ps1 -Install
  Then keep it up to date with the update script the installer leaves in the server folder.

Guides: https://github.com/{repo}/tree/main/docs
""".replace("\r\n", "\n")


# ---------------------------------------------------------------- archives

def write_archives(name, version, files, mtime):
    base = f"{name}-{version}"
    paths = sorted(files)
    zpath = os.path.join(DIST, base + ".zip")
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        stamp = time.gmtime(mtime)[:6]
        for rel in paths:
            info = zipfile.ZipInfo(f"{name}/{rel}", date_time=stamp)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o755 if rel.endswith(".sh") else 0o644) << 16
            z.writestr(info, files[rel])
    tpath = os.path.join(DIST, base + ".tar.gz")
    raw = io.BytesIO()
    with tarfile.open(fileobj=raw, mode="w", format=tarfile.PAX_FORMAT) as t:
        dirs = sorted({f"{name}/" + "/".join(rel.split("/")[:i]) for rel in paths for i in range(len(rel.split("/")))})
        for d in dirs:
            info = tarfile.TarInfo(d.rstrip("/"))
            info.type, info.mode, info.mtime = tarfile.DIRTYPE, 0o755, mtime
            t.addfile(info)
        for rel in paths:
            info = tarfile.TarInfo(f"{name}/{rel}")
            info.size, info.mtime = len(files[rel]), mtime
            info.mode = 0o755 if rel.endswith(".sh") else 0o644
            t.addfile(info, io.BytesIO(files[rel]))
    with open(tpath, "wb") as f, gzip.GzipFile(filename="", mode="wb", fileobj=f, mtime=mtime) as g:
        g.write(raw.getvalue())
    sums = []
    for p in (zpath, tpath):
        with open(p, "rb") as f:
            sums.append(f"{hashlib.sha256(f.read()).hexdigest()}  {os.path.basename(p)}\n")
    with open(os.path.join(DIST, "SHA256SUMS"), "w", encoding="ascii", newline="\n") as f:
        f.writelines(sums)
    return zpath, tpath


def main():
    args = sys.argv[1:]
    if not args or args[0].startswith("-") or len(args) not in (1, 3) or (len(args) == 3 and args[1] != "--repository"):
        sys.exit("usage: tools/build-release.py VERSION [--repository OWNER/NAME]")
    version = args[0]
    if version != "dev" and not re.fullmatch(r"\d+\.\d+\.\d+", version):
        sys.exit("VERSION must look like 1.2.0 (or be 'dev' for a test build)")
    repo = repository(args)
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        sys.exit(f"'{repo}' doesn't look like OWNER/NAME")
    notes = changelog_section(version) if version != "dev" else "A test build.\n"

    manifest = read_json("pack", "mods.json")
    keybinds = read_json("pack", "keybinds.json")
    settings = read_json("pack", "settings.json")
    problems = check_pack(manifest, keybinds, settings)
    if problems:
        sys.exit("Not building; pack/ has problems:\n  " + "\n  ".join(problems))

    if os.path.isdir(DIST):
        for n in os.listdir(DIST):
            p = os.path.join(DIST, n)
            if n.startswith(manifest["name"] + "-") or n in ("SHA256SUMS", "release-notes.md", "stage"):
                shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    stage = os.path.join(DIST, "stage")
    os.makedirs(stage)
    try:
        name, files, server_mods = build_folder(version, repo, manifest, keybinds, stage)
        mtime = int(os.environ.get("SOURCE_DATE_EPOCH", time.time()))
        zpath, tpath = write_archives(name, version, files, mtime)
    finally:
        shutil.rmtree(stage, ignore_errors=True)
    with open(os.path.join(DIST, "release-notes.md"), "w", encoding="utf-8", newline="\n") as f:
        f.write(notes)
    players = [m for m in manifest["mods"] if m["status"] == "included" and m["side"] in ("client", "both")]
    print(f"{name} {version} for {repo}: {len(players)} mods for players, {server_mods} for the server, {len(files)} files")
    for p in (zpath, tpath, os.path.join(DIST, "SHA256SUMS")):
        print(f"  {os.path.relpath(p, ROOT)}  ({os.path.getsize(p):,} bytes)")


if __name__ == "__main__":
    main()
