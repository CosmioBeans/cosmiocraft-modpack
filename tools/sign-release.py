#!/usr/bin/env python3
"""Signs releases, and keeps the keys they are signed with.

    tools/sign-release.py key new [--key FILE]     make the signing key, on the releaser's own computer
    tools/sign-release.py key pin [--key FILE]     list its public key in pack/release-keys.json and in the app
    tools/sign-release.py sign TAG [--key FILE] [--accept-differences] [--tree DIR]
                                                   check the draft release TAG, sign it and publish it
    tools/sign-release.py compare TAG [--tree DIR] compare a release's files with a build made here; changes nothing
    tools/sign-release.py verify TAG               check a published release against the listed keys

Every command that asks GitHub takes --repository OWNER/NAME (default: as tools/build-release.py finds it) and needs
the gh command, signed in.

A release's SHA256SUMS lists the checksums of its files, and the app and the server updater check every download
against it. Both come from GitHub, so SHA256SUMS alone says that a download arrived whole, not who published it. The
signature says that: SHA256SUMS.sig, beside it, is an Ed25519 signature of SHA256SUMS by a key that is on the
releaser's computer and never on GitHub. The app and the updater carry the public keys (pack/release-keys.json, which
the dashboard's jar holds, and app/src/core/release-keys.ts, its copy) and install only a release that one of them
signed, or one of the releases from before signing, which "unsigned" lists by the checksum of their SHA256SUMS. While
the list has no key, nothing is signed or checked.

How a release goes out once a key is listed: the tag is pushed as before; the workflow builds the release and leaves
it as a draft, which nobody is offered; "sign TAG" here downloads the draft's files, checks them against SHA256SUMS,
builds a pack release again from the tagged commit and compares the two file by file (a jar by its entries; the
build needs the workflow's Java, a JDK 21, for the dashboard's classes to come out the same), signs SHA256SUMS,
uploads SHA256SUMS.sig and publishes the release. The build is made in a checkout of the tag in a temporary folder,
whatever is checked out here, or in the folder --tree names, which must be at the tagged commit. An app release is built on GitHub's machines for three
systems and can't be built again here, so its files are signed as they are.

The key (--key, default ~/.cosmiocraft/release-key.pem) is not encrypted: it is for its owner's account alone, with a
copy somewhere safe and off this computer. Whoever has it can publish a release that every app and server installs;
without it, no release can be published that they install, until a release signed by a second listed key.

The Ed25519 work is tools/ReleaseKey.java, run with java (17 or newer).
"""
import contextlib, hashlib, importlib.util, io, json, os, re, shutil, subprocess, sys, tarfile, tempfile, zipfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
KEYS = os.path.join(ROOT, "pack", "release-keys.json")
APP_KEYS = os.path.join(ROOT, "app", "src", "core", "release-keys.ts")
DEFAULT_KEY = os.path.join(os.path.expanduser("~"), ".cosmiocraft", "release-key.pem")
# The release workflow compiles the dashboard with Temurin 21, and another Java's compiler writes other class files.
# The mods' build keeps that JDK beside the repository (mods/README.md); the comparison uses it when JAVA_HOME names
# no other.
BUILD_JDK = os.path.join(os.path.dirname(ROOT), "cosmiocraft-mods-tools", "jdk-21")
SUMS = "SHA256SUMS"
SIGNATURE = "SHA256SUMS.sig"
PACK_TAG = re.compile(r"v[0-9]+\.[0-9]+\.[0-9]+")
APP_TAG = re.compile(r"app-v[0-9]+\.[0-9]+\.[0-9]+")


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def option(args, name, default=None):
    """The value after an option, which is taken out of args."""
    if name not in args:
        return default
    i = args.index(name)
    if i + 1 >= len(args):
        sys.exit(f"{name} needs a value.")
    value = args[i + 1]
    del args[i:i + 2]
    return value


def flag(args, name):
    if name not in args:
        return False
    args.remove(name)
    return True


def run(command, **more):
    try:
        return subprocess.run(command, capture_output=True, text=True, **more)
    except OSError as e:
        sys.exit(f"Couldn't run {command[0]}: {e}")


def key_tool(*args):
    """Runs tools/ReleaseKey.java; returns (exit status, what it printed)."""
    r = run(["java", os.path.join(TOOLS, "ReleaseKey.java"), *args])
    if r.returncode not in (0, 1):
        sys.exit(f"tools/ReleaseKey.java {args[0]} failed:\n{r.stderr.strip()}")
    return r.returncode, r.stdout.strip()


def gh(*args, binary=False):
    """Runs gh and returns what it printed; stops with gh's own words when it fails."""
    try:
        r = subprocess.run(["gh", *args], capture_output=True)
    except OSError as e:
        sys.exit(f"Couldn't run gh, GitHub's command ({e}). Install it and sign in with: gh auth login")
    if r.returncode != 0:
        sys.exit(f"gh {' '.join(args[:3])} failed:\n{r.stderr.decode('utf-8', 'replace').strip()}")
    return r.stdout if binary else r.stdout.decode("utf-8")


def git(*args, tree=ROOT):
    r = run(["git", "-C", tree, *args])
    if r.returncode != 0:
        sys.exit(f"git {' '.join(args)} failed:\n{r.stderr.strip()}")
    return r.stdout.strip()


# ---- the listed keys --------------------------------------------------------------------------------------------

def read_keys():
    """pack/release-keys.json, checked: {"keys": [...], "unsigned": {...}}."""
    return json.loads(load_module("build_dashboard", "build-dashboard.py").release_keys())


def app_module(keys):
    """app/src/core/release-keys.ts for these keys. Prettier leaves the list as this writes it."""
    lines = [
        "// The keys that releases are signed with, and the releases from before signing: a copy of",
        "// pack/release-keys.json, which tools/sign-release.py writes; a test compares the two (release-signature.ts",
        "// reads it).",
        "",
        "/** keys: Ed25519 public keys, base64. unsigned: pack version to the SHA-256 of its SHA256SUMS, in hex. */",
        "export interface ReleaseKeys {",
        "  readonly keys: readonly string[];",
        "  readonly unsigned: Readonly<Record<string, string>>;",
        "}",
        "",
        "// prettier-ignore",
        "export const RELEASE_KEYS: ReleaseKeys = {",
        "  keys: [",
        *[f"    '{k}'," for k in keys["keys"]],
        "  ],",
        "  unsigned: {",
        *[f"    '{version}': '{digest}'," for version, digest in keys["unsigned"].items()],
        "  },",
        "};",
        "",
    ]
    return "\n".join(lines)


def write_keys(keys):
    with open(KEYS, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(keys, indent=2) + "\n")
    with open(APP_KEYS, "w", encoding="utf-8", newline="\n") as f:
        f.write(app_module(keys))


def version_order(version):
    return tuple(int(n) for n in version.split("."))


def key_new(key):
    if os.path.exists(key):
        sys.exit(f"{key} exists already. A second key, to keep as a spare, needs another file: --key FILE.")
    os.makedirs(os.path.dirname(key), exist_ok=True)
    status, public = key_tool("new", key)
    if status != 0:
        sys.exit("The key wasn't made.")
    print(f"The signing key is in {key}.")
    print(f"Its public key: {public}")
    print("Keep a copy of that file somewhere safe and off this computer: without the key no release can be signed,")
    print("and whoever has it can sign one. It is not encrypted.")
    print("Next: tools/sign-release.py key pin   (it lists the public key; commit the two files it changes)")


def key_pin(key, repo):
    if not os.path.isfile(key):
        sys.exit(f"There is no key in {key}. Make one with: tools/sign-release.py key new")
    _, public = key_tool("public", key)
    keys = read_keys()
    if public in keys["keys"]:
        sys.exit("That key is listed already.")
    if not keys["keys"]:
        # The first key: every release that is out stays installable, by the checksum of its SHA256SUMS.
        listed = json.loads(gh("release", "list", "--repo", repo, "--limit", "1000", "--exclude-drafts", "--json", "tagName"))
        tags = sorted((r["tagName"] for r in listed if PACK_TAG.fullmatch(r["tagName"])),
                      key=lambda t: version_order(t[1:]))
        for tag in tags:
            try:
                r = subprocess.run(["gh", "release", "download", tag, "--repo", repo, "--pattern", SUMS, "--output", "-"],
                                   capture_output=True)
            except OSError as e:
                sys.exit(f"Couldn't run gh ({e}).")
            if r.returncode != 0 or not r.stdout:
                print(f"  {tag}: no {SUMS}; left out (nothing installs such a release)")
                continue
            keys["unsigned"][tag[1:]] = hashlib.sha256(r.stdout).hexdigest()
        print(f"{len(keys['unsigned'])} releases from before signing are listed by their {SUMS}.")
    keys["keys"].append(public)
    write_keys(keys)
    print(f"Listed {public} in pack/release-keys.json and app/src/core/release-keys.ts.")
    print("Commit both. From the first pack and app release with them, releases are drafts until 'sign TAG' here.")
    if len(keys["keys"]) == 1:
        print("CONTRIBUTING.md (Signed releases) and SECURITY.md (How releases are checked) say that no key is listed")
        print("yet: those two sentences change in the same commit.")


# ---- a release's files ------------------------------------------------------------------------------------------

def parse_sums(text):
    """SHA256SUMS as {file name: lowercase hex}."""
    out = {}
    for line in text.splitlines():
        m = re.fullmatch(r"([0-9a-fA-F]{64})\s+\*?(.+?)\s*", line)
        if m:
            out[m.group(2)] = m.group(1).lower()
    return out


def file_hash(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for piece in iter(lambda: f.read(1 << 20), b""):
            h.update(piece)
    return h.hexdigest()


def check_sums(folder, names):
    """Stops unless SHA256SUMS in the folder lists exactly the release's other files, with their checksums."""
    with open(os.path.join(folder, SUMS), encoding="utf-8", newline="") as f:
        sums = parse_sums(f.read())
    files = sorted(n for n in names if n not in (SUMS, SIGNATURE))
    for name in files:
        if name not in sums:
            sys.exit(f"{SUMS} doesn't list {name}: not signing.")
        if file_hash(os.path.join(folder, name)) != sums[name]:
            sys.exit(f"{name} doesn't match its checksum in {SUMS}: not signing.")
    for name in sums:
        if name not in files:
            sys.exit(f"{SUMS} lists {name}, which the release doesn't have: not signing.")
    return files


def jar_entries(data, prefix, out):
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for info in z.infolist():
            if not info.is_dir():
                out[f"{prefix}!/{info.filename}"] = hashlib.sha256(z.read(info)).hexdigest()


def contents(path):
    """What an archive holds: {entry: checksum}. A jar inside counts by its own entries, since the same files can
    pack into different bytes; in a .tar.gz a file that may be run is marked, since the scripts need that."""
    out = {}
    if path.endswith(".zip"):
        with zipfile.ZipFile(path) as z:
            for info in z.infolist():
                if info.is_dir():
                    continue
                data = z.read(info)
                if info.filename.endswith(".jar"):
                    jar_entries(data, info.filename, out)
                else:
                    out[info.filename] = hashlib.sha256(data).hexdigest()
    else:
        with tarfile.open(path, "r:gz") as t:
            for member in t:
                if not member.isfile():
                    continue
                data = t.extractfile(member).read()
                if member.name.endswith(".jar"):
                    jar_entries(data, member.name, out)
                else:
                    out[member.name] = hashlib.sha256(data).hexdigest() + (" x" if member.mode & 0o100 else "")
    return out


@contextlib.contextmanager
def tagged_tree(tag, tree):
    """A folder that holds the tagged commit, to build in: `tree` when one is named, which must be at that commit
    with nothing changed, else a checkout of the tag in a temporary folder, removed afterwards. The checkout is a
    detached git worktree, so the folder the tool runs from keeps its branch and its files, dist/ included."""
    if run(["git", "-C", ROOT, "rev-parse", "--verify", "--quiet", tag + "^{commit}"]).returncode != 0:
        sys.exit(f"There is no tag {tag} in this repository: fetch it first.")
    if tree is not None:
        head, tagged = git("rev-parse", "HEAD", tree=tree), git("rev-parse", tag + "^{commit}", tree=tree)
        if head != tagged:
            sys.exit(f"{tag} is commit {tagged[:7]}, and {tree} is at {head[:7]}.")
        if git("status", "--porcelain", "--untracked-files=no", tree=tree):
            sys.exit(f"{tree} has changes that aren't committed, so a build there isn't the tagged commit's.")
        yield tree
        return
    with tempfile.TemporaryDirectory(prefix="cosmiocraft-sign-") as folder:
        checkout = os.path.join(folder, "tree")
        git("worktree", "add", "--detach", checkout, tag)
        try:
            # The dashboard's fonts, which the build checks against their pinned checksums: the copies that are
            # here save the build their download.
            cache = os.path.join(ROOT, "downloads")
            if os.path.isdir(cache):
                os.makedirs(os.path.join(checkout, "downloads"), exist_ok=True)
                for name in os.listdir(cache):
                    if name.endswith(".woff2"):
                        shutil.copy2(os.path.join(cache, name), os.path.join(checkout, "downloads", name))
            yield checkout
        finally:
            run(["git", "-C", ROOT, "worktree", "remove", "--force", checkout])
            run(["git", "-C", ROOT, "worktree", "prune"])


def compare(tag, folder, repo, tree=None):
    """Builds the tagged commit and compares the release's archives in `folder` with the build, entry by entry.
    Returns the differences as lines; none when the two hold the same files."""
    with tagged_tree(tag, tree) as built_in:
        return compare_with(tag, folder, repo, built_in)


def compare_with(tag, folder, repo, tree):
    version = tag[1:]
    env = dict(os.environ, SOURCE_DATE_EPOCH=git("log", "-1", "--format=%ct", tree=tree))
    if not env.get("JAVA_HOME") and os.path.isdir(BUILD_JDK):
        env["JAVA_HOME"] = BUILD_JDK
    print(f"Building {tag} here to compare" + (f" (Java: {env['JAVA_HOME']})" if env.get("JAVA_HOME") else ""))
    r = run([sys.executable, os.path.join(tree, "tools", "build-release.py"), version, "--repository", repo], env=env)
    if r.returncode != 0:
        sys.exit(f"The build failed:\n{(r.stdout + r.stderr).strip()[-2000:]}")
    lines = []
    for name in sorted(os.listdir(folder)):
        if not name.endswith((".zip", ".tar.gz")):
            continue
        built = os.path.join(tree, "dist", name)
        if not os.path.isfile(built):
            lines.append(f"{name}: the build here makes no such file")
            continue
        theirs, mine = contents(os.path.join(folder, name)), contents(built)
        for entry in sorted(set(theirs) | set(mine)):
            if entry not in mine:
                lines.append(f"{name}: {entry} is only in the release")
            elif entry not in theirs:
                lines.append(f"{name}: {entry} is only in the build here")
            elif theirs[entry] != mine[entry]:
                lines.append(f"{name}: {entry} differs")
        print(f"  {name}: {len(theirs)} files in the release, {len(mine)} in the build here")
    return lines


def show(differences):
    for line in differences[:40]:
        print("  " + line)
    if len(differences) > 40:
        print(f"  and {len(differences) - 40} more")


def release_info(tag, repo):
    info = json.loads(gh("release", "view", tag, "--repo", repo, "--json", "isDraft,assets,tagName"))
    return info["isDraft"], [a["name"] for a in info["assets"]]


def command_compare(tag, repo, tree):
    if not PACK_TAG.fullmatch(tag):
        sys.exit("Only a pack release (vX.Y.Z) can be built again here.")
    _, names = release_info(tag, repo)
    with tempfile.TemporaryDirectory() as folder:
        gh("release", "download", tag, "--repo", repo, "--dir", folder)
        check_sums(folder, names)
        differences = compare(tag, folder, repo, tree)
    if differences:
        print(f"{tag} differs from the build here:")
        show(differences)
        sys.exit(1)
    print(f"{tag} holds the same files as the build here.")


def command_sign(tag, key, repo, accept, tree):
    pack = bool(PACK_TAG.fullmatch(tag))
    if not pack and not APP_TAG.fullmatch(tag):
        sys.exit("A release tag is vX.Y.Z (the pack) or app-vX.Y.Z (the app).")
    if not os.path.isfile(key):
        sys.exit(f"There is no key in {key}. Make one with: tools/sign-release.py key new")
    _, public = key_tool("public", key)
    if public not in read_keys()["keys"]:
        sys.exit(f"The key in {key} isn't listed in pack/release-keys.json, so nothing would accept its signature.")
    draft, names = release_info(tag, repo)
    if not draft:
        sys.exit(f"{tag} is published already, and a published release takes no more files.")
    if SUMS not in names:
        sys.exit(f"{tag} has no {SUMS}.")
    with tempfile.TemporaryDirectory() as folder:
        gh("release", "download", tag, "--repo", repo, "--dir", folder)
        files = check_sums(folder, names)
        print(f"{tag}: {len(files)} files match {SUMS}")
        if pack:
            differences = compare(tag, folder, repo, tree)
            if differences:
                print(f"{tag} differs from the build here:")
                show(differences)
                if not accept:
                    sys.exit("Not signed. The release workflow compiles the dashboard with Temurin 21, and another Java writes\n"
                             "other class files (set JAVA_HOME to a JDK 21 and sign again); anything else needs an\n"
                             "explanation. To sign as it is: --accept-differences.")
                print("Signing all the same (--accept-differences).")
            else:
                print(f"{tag} holds the same files as the build here.")
        else:
            print("An app release is built on GitHub's machines and can't be built again here: signing its files as they are.")
        sums = os.path.join(folder, SUMS)
        _, signature = key_tool("sign", key, sums)
        status, _ = key_tool("verify", public, sums, signature)
        if status != 0:
            sys.exit("The signature doesn't verify with its own key: not published.")
        target = os.path.join(folder, SIGNATURE)
        with open(target, "w", encoding="ascii", newline="\n") as f:
            f.write(signature + "\n")
        if SIGNATURE in names:
            gh("release", "delete-asset", tag, SIGNATURE, "--repo", repo, "--yes")
        gh("release", "upload", tag, target, "--repo", repo)
    # /releases/latest stays the newest pack release, which the server updater asks for.
    gh("release", "edit", tag, "--repo", repo, "--draft=false", "--latest" if pack else "--latest=false")
    print(f"{tag} is signed and published.")


def command_verify(tag, repo):
    keys = read_keys()
    sums = gh("release", "download", tag, "--repo", repo, "--pattern", SUMS, "--output", "-", binary=True)
    if PACK_TAG.fullmatch(tag) and keys["unsigned"].get(tag[1:]) == hashlib.sha256(sums).hexdigest():
        print(f"{tag} is from before signing, and its {SUMS} is the listed one.")
        return
    if not keys["keys"]:
        sys.exit("No key is listed in pack/release-keys.json: nothing is signed yet.")
    _, names = release_info(tag, repo)
    if SIGNATURE not in names:
        sys.exit(f"{tag} has no {SIGNATURE}: it is not signed.")
    signature = gh("release", "download", tag, "--repo", repo, "--pattern", SIGNATURE, "--output", "-").strip()
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, SUMS)
        with open(path, "wb") as f:
            f.write(sums)
        for n, public in enumerate(keys["keys"], 1):
            status, _ = key_tool("verify", public, path, signature)
            if status == 0:
                print(f"{tag} is signed by listed key {n} of {len(keys['keys'])}.")
                return
    sys.exit(f"The signature of {tag} is by none of the listed keys.")


def main():
    args = sys.argv[1:]
    key = option(args, "--key", DEFAULT_KEY)
    tree = option(args, "--tree")
    tree = os.path.abspath(tree) if tree else None
    accept = flag(args, "--accept-differences")
    asks_github = args[:2] == ["key", "pin"] or args[:1] in (["sign"], ["compare"], ["verify"])
    repo = None
    if asks_github:
        repo = load_module("build_release", "build-release.py").repository(args)
        option(args, "--repository")
    if args == ["key", "new"]:
        key_new(key)
    elif args == ["key", "pin"]:
        key_pin(key, repo)
    elif len(args) == 2 and args[0] == "sign":
        command_sign(args[1], key, repo, accept, tree)
    elif len(args) == 2 and args[0] == "compare":
        command_compare(args[1], repo, tree)
    elif len(args) == 2 and args[0] == "verify":
        command_verify(args[1], repo)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
