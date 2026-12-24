#!/usr/bin/env python3
"""Installs a CosmioCraft server release as a system service on a throwaway Linux machine, updates it from its
dashboard, uninstalls it, and fails when the machine is not what it was before.

    sudo python3 tools/test-server-install.py --throwaway [--from 1.6.5] [--to 1.7.0] [--java /path/to/java]
                                              [--scripts server]

It makes a system account, two services and commands in /usr/local/sbin, so it runs only as root, only with
--throwaway, and only where nothing of its names exists yet. GitHub runs it on a fresh machine (the workflow
"Server install test", started by hand, since it downloads every server mod).

The game is never started. The installer's question about Minecraft's EULA is answered yes, which the pack's owner
agreed to for this test, and its offer to start the server is answered no.

What it does, in order:

1. Notes what the machine has: files in the places an install writes to, accounts, groups and systemd's units.
2. Downloads two releases from GitHub (--from, by default the one before the newest, and --to, by default the
   newest), checks them against their SHA256SUMS and unpacks them as root.
3. Runs the first release's install.sh: a new folder, a system service under a new account, the dashboard.
   Every question the installer asks must be one this test knows; a new question fails the test until it has an
   answer here.
4. Checks what the install made, sets the dashboard's password through its own command, signs in and starts the
   update from the dashboard, as the Server page's "Update now" does.
5. Runs the second release's install.sh on the updated server, as the server guide says to after an update.
   With --scripts, the shell scripts of that folder (this repository's server/) take the place of the release's
   own first, so a change to the installer or the uninstaller is tested before it is released.
6. Runs <service>-uninstall, keeping nothing, and compares the machine with the notes of step 1.
"""
import argparse
import hashlib
import http.client
import json
import os
import pty
import re
import secrets
import select
import shutil
import ssl
import subprocess
import sys
import tarfile
import time
import urllib.request

SERVICE = "cosmiocraft-test"
ACCOUNT = "cosmiotest"
FOLDER = "/srv/cosmiocraft-test"
# The releases are unpacked where only root can write, as the installer asks of a release that root runs.
WORK = "/root/cosmiocraft-test"
PORT = 8449
SBIN = "/usr/local/sbin"
AGENT = "modpack-tools"

# Where an install may leave something. Folders with a number are listed that many levels deep, the others whole.
WHOLE = ["/etc/systemd", "/etc/polkit-1", "/etc/sudoers.d", "/etc/tmpfiles.d", "/etc/logrotate.d", "/srv",
         "/usr/local/sbin", "/usr/local/lib/cosmiocraft", "/var/lib/cosmiocraft"]
SHALLOW = {"/usr/local": 2, "/var/lib": 1, "/opt": 1, "/etc": 1}
# Where a file of the deleted account would be found.
OWNED = ["/srv", "/tmp", "/var/tmp", "/var/lib", "/var/log", "/run", "/opt", "/home", "/etc", "/usr/local"]


class Failed(Exception):
    """The test's verdict: something is not as it should be."""


def say(text):
    print(text, flush=True)


def step(text):
    say("\n== " + text)


def need(condition, text):
    if not condition:
        raise Failed(text)
    say("   ok: " + text)


def run(cmd, check=True, env=None):
    """Runs a command that asks nothing and returns its output, both streams together."""
    done = subprocess.run(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                          text=True, errors="replace", env=env)
    if check and done.returncode != 0:
        raise Failed("%s ended with %d:\n%s" % (" ".join(cmd), done.returncode, done.stdout[-3000:]))
    return done.stdout


def answered(cmd, answers, env=None, limit=3600):
    """Runs a script that asks questions on its terminal lines and answers them from a table.

    answers is a list of (text the question contains, answer, whether the question must come). The scripts print a
    question without a line end and then wait, so a last line that stays unfinished for a moment is a question. One
    that no entry matches fails the test, as does a needed entry that was never asked.
    """
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env)
    left = list(answers)
    text = b""
    shown = 0
    asked = 0   # where in the output the last answered question ended
    end = time.time() + limit
    while True:
        ready = select.select([proc.stdout], [], [], 1.0)[0]
        chunk = os.read(proc.stdout.fileno(), 65536) if ready else b""
        if ready and not chunk:
            break
        text += chunk
        whole = text.rfind(b"\n") + 1
        if whole > shown:
            sys.stdout.write(text[shown:whole].decode("utf-8", "replace"))
            sys.stdout.flush()
            shown = whole
        if time.time() > end:
            proc.kill()
            raise Failed("%s did not finish in %d minutes." % (cmd[-2] if len(cmd) > 1 else cmd[0], limit // 60))
        if chunk or len(text) <= max(whole, asked):
            continue
        # A second without output, and the last line is unfinished and ends like a question does.
        question = text[max(whole, asked):].decode("utf-8", "replace")
        if not question.endswith(("] ", "? ", ": ")):
            continue
        for entry in left:
            if entry[0] in question:
                left.remove(entry)
                say(question + entry[1] + "   <- the test's answer")
                proc.stdin.write((entry[1] + "\n").encode())
                proc.stdin.flush()
                asked = len(text)
                shown = len(text)
                break
        else:
            proc.kill()
            raise Failed("a question this test has no answer for: %r" % question.strip())
    proc.stdin.close()
    code = proc.wait()
    if shown < len(text):
        say(text[shown:].decode("utf-8", "replace"))
    if code != 0:
        raise Failed("%s ended with %d." % (" ".join(cmd), code))
    missing = [entry[0] for entry in left if entry[2]]
    if missing:
        raise Failed("questions that were expected and never asked: %s" % "; ".join(missing))
    return text.decode("utf-8", "replace")


# ---- what the machine has ------------------------------------------------------------------------------------


def listing(root, depth=None):
    out = []
    if not os.path.lexists(root):
        return out
    base = root.rstrip("/").count("/")
    for folder, folders, files in os.walk(root):
        out.extend(os.path.join(folder, name) for name in folders + files)
        if depth is not None and folder.rstrip("/").count("/") - base + 1 >= depth:
            folders[:] = []
    return out


def machine():
    """What an install could add to: paths, accounts, groups and unit files, as a set of lines."""
    seen = set()
    for root in WHOLE:
        seen.update("path " + p for p in listing(root))
    for root, depth in SHALLOW.items():
        seen.update("path " + p for p in listing(root, depth))
    for name, kind in (("/etc/passwd", "account"), ("/etc/group", "group")):
        with open(name, encoding="utf-8", errors="replace") as f:
            seen.update("%s %s" % (kind, line.split(":")[0]) for line in f if ":" in line)
    units = run(["systemctl", "list-unit-files", "--no-legend", "--no-pager", "--plain"])
    for line in units.splitlines():
        parts = line.split()
        # Units that systemd makes for a running command or a login come and go by themselves.
        if (len(parts) >= 2 and parts[1] not in ("transient", "generated")
                and not parts[0].startswith(("run-", "session-"))):
            seen.add("unit %s %s" % (parts[0], parts[1]))
    # The account tools keep a copy of the file they change, named with a "-" at its end.
    return {line for line in seen if not re.fullmatch(r"path /etc/(passwd|group|shadow|gshadow|subuid|subgid)-", line)}


def ours(line):
    """Whether a line of machine() is about this test's own work folder, which is not the installer's doing."""
    return line == "path " + WORK or line.startswith("path " + WORK + "/")


# ---- releases ------------------------------------------------------------------------------------------------


def fetch(url, token=None):
    request = urllib.request.Request(url, headers={"User-Agent": AGENT})
    if token and url.startswith("https://api.github.com/"):
        request.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(request, timeout=120) as answer:
        return answer.read()


def versions(repository, token):
    """The pack's published versions, oldest first: tags vX.Y.Z of releases that are neither drafts nor
    pre-releases (the app's and the mods' releases are pre-releases)."""
    found = []
    for page in range(1, 6):
        url = "https://api.github.com/repos/%s/releases?per_page=100&page=%d" % (repository, page)
        releases = json.loads(fetch(url, token))
        for release in releases:
            m = re.fullmatch(r"v(\d+)\.(\d+)\.(\d+)", release.get("tag_name", ""))
            if m and not release.get("draft") and not release.get("prerelease"):
                found.append(tuple(int(n) for n in m.groups()))
        if len(releases) < 100:
            break
    return [".".join(str(n) for n in v) for v in sorted(set(found))]


def unpack(repository, version):
    """Downloads a release, checks it against its SHA256SUMS and unpacks it as root. Returns its folder."""
    name = "CosmioCraft-%s.tar.gz" % version
    base = "https://github.com/%s/releases/download/v%s/" % (repository, version)
    data = fetch(base + name)
    sums = fetch(base + "SHA256SUMS").decode("utf-8", "replace")
    listed = [line.split()[0] for line in sums.splitlines() if line.strip().endswith(name)]
    need(listed and listed[0] == hashlib.sha256(data).hexdigest(), "%s matches its SHA256SUMS" % name)
    target = os.path.join(WORK, version)
    os.makedirs(target, mode=0o755)
    archive = os.path.join(WORK, name)
    with open(archive, "wb") as f:
        f.write(data)
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            inside = os.path.normpath(os.path.join(target, member.name))
            if not inside.startswith(target + os.sep) or member.issym() or member.islnk():
                raise Failed("%s holds %s, which this test does not unpack." % (name, member.name))
            member.uid = member.gid = 0
            member.uname = member.gname = "root"
        tar.extractall(target)
    os.remove(archive)
    release = os.path.join(target, "CosmioCraft")
    need(os.path.isfile(os.path.join(release, "server", "install.sh")), "%s unpacked into %s" % (name, release))
    return release


# ---- the dashboard -------------------------------------------------------------------------------------------


def set_password(password):
    """Types a password into <service>-dashboard-password, which reads it from a terminal without showing it."""
    lead, follow = pty.openpty()
    proc = subprocess.Popen([os.path.join(SBIN, SERVICE + "-dashboard-password")], stdin=follow, stdout=follow,
                            stderr=follow, start_new_session=True)
    os.close(follow)
    text = b""
    typed = 0
    end = time.time() + 120
    while time.time() < end:
        if select.select([lead], [], [], 1.0)[0]:
            try:
                chunk = os.read(lead, 4096)
            except OSError:   # the terminal closed: the command ended
                break
            if not chunk:
                break
            text += chunk
        elif proc.poll() is not None:
            break
        if typed < 2 and text.count(b"assword: ") > typed:
            os.write(lead, password.encode() + b"\n")
            typed += 1
    code = proc.wait(timeout=60)
    os.close(lead)
    shown = text.decode("utf-8", "replace").replace(password, "(the password)")
    say("\n".join("   " + line for line in shown.splitlines() if line.strip()))
    need(code == 0 and typed == 2, "%s-dashboard-password took a password typed twice" % SERVICE)


def api(method, path, body=None, cookie=None):
    """One request to the dashboard on this machine. Its certificate is its own, so it is not verified."""
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    connection = http.client.HTTPSConnection("127.0.0.1", PORT, timeout=60, context=context)
    headers = {"X-Dashboard": "1", "User-Agent": AGENT}
    if cookie:
        headers["Cookie"] = cookie
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers["Content-Type"] = "application/json"
    try:
        connection.request(method, path, body=data, headers=headers)
        answer = connection.getresponse()
        raw = answer.read()
        try:
            parsed = json.loads(raw) if raw else {}
        except ValueError:
            parsed = {"_text": raw[:300].decode("utf-8", "replace")}
        return answer.status, parsed, answer.getheader("Set-Cookie")
    finally:
        connection.close()


def dashboard_answers(limit=120):
    end = time.time() + limit
    error = None
    while time.time() < end:
        try:
            status, _, _ = api("GET", "/")
            if status == 200:
                return True
            error = "status %d" % status
        except OSError as e:
            error = str(e)
        time.sleep(3)
    say("   the dashboard's last answer: %s" % error)
    return False


def installed_version():
    try:
        with open(os.path.join(FOLDER, "cosmiocraft", "state"), encoding="utf-8", errors="replace") as f:
            found = [line.strip()[8:] for line in f if line.startswith("version=")]
        return found[-1] if found else ""
    except OSError:
        return ""


def update_from_dashboard(target):
    """Signs in to the dashboard and starts the pack's update there, then waits for the new version."""
    password = secrets.token_urlsafe(24)
    set_password(password)
    status, body, cookie = api("POST", "/api/login", {"password": password})
    need(status == 200 and cookie, "the dashboard signs in with that password (status %d)" % status)
    cookie = cookie.split(";")[0]
    status, body, _ = api("POST", "/api/server", {"action": "update-check"}, cookie)
    need(status == 200, "the dashboard looks for a newer release (status %d)" % status)
    last = None
    end = time.time() + 300
    while time.time() < end:
        status, page, _ = api("GET", "/api/server", cookie=cookie)
        text = json.dumps({"pack": page.get("pack"), "update": page.get("update")}, sort_keys=True)
        if text != last:
            say("   Server page: " + text[:900])
            last = text
        if target in json.dumps(page.get("pack")) and not (page.get("update") or {}).get("job"):
            break
        time.sleep(5)
    need(target in json.dumps(page.get("pack")), "the Server page names %s as the release to update to" % target)
    status, body, _ = api("POST", "/api/server", {"action": "update"}, cookie)
    need(status == 200, "the dashboard starts the update (status %d: %s)" % (status, json.dumps(body)[:300]))
    end = time.time() + 1800
    while time.time() < end and installed_version() != target:
        try:
            status, page, _ = api("GET", "/api/server", cookie=cookie)
            text = json.dumps(page.get("update"), sort_keys=True)
        except OSError as e:   # the dashboard restarts with the new release's files
            text = "no answer (%s)" % e
        if text != last:
            say("   update: " + text[:900])
            last = text
        time.sleep(5)
    need(installed_version() == target, "the server folder holds %s after the dashboard's update" % target)
    need(dashboard_answers(), "the dashboard answers after the update")


# ---- checks --------------------------------------------------------------------------------------------------


def unit_state(unit, what):
    return run(["systemctl", what, unit], check=False).strip().splitlines()[-1:] or [""]


def account_processes():
    out = run(["ps", "-u", ACCOUNT, "-o", "args="], check=False)
    return [line.strip() for line in out.splitlines() if line.strip()]


def check_installed(version, java):
    need(installed_version() == version, "the server folder holds %s" % version)
    need(unit_state(SERVICE + ".service", "is-enabled") == ["enabled"], "the service %s is enabled" % SERVICE)
    need(unit_state(SERVICE + ".service", "is-active") != ["active"], "the game was not started")
    need(unit_state(SERVICE + "-dashboard.service", "is-active") == ["active"], "the dashboard's service runs")
    for name in ("update", "uninstall", "dashboard-password"):
        path = os.path.join(SBIN, "%s-%s" % (SERVICE, name))
        need(os.access(path, os.X_OK), "%s is there" % path)
    need(os.path.isfile("/usr/local/lib/cosmiocraft/%s/server/uninstall.sh" % SERVICE),
         "root has its own copy of the uninstaller")
    line = [entry for entry in open("/etc/passwd", encoding="utf-8") if entry.startswith(ACCOUNT + ":")]
    need(line and line[0].strip().endswith("nologin"), "the account %s exists and can't log in" % ACCOUNT)
    owner = os.stat(FOLDER)
    need(owner.st_uid == int(line[0].split(":")[2]), "%s belongs to %s" % (FOLDER, ACCOUNT))
    mods = [n for n in os.listdir(os.path.join(FOLDER, "mods")) if n.endswith(".jar")]
    need(len(mods) > 100, "the mods folder holds %d jars" % len(mods))
    with open(os.path.join(FOLDER, "eula.txt"), encoding="utf-8") as f:
        need("eula=true" in f.read(), "eula.txt records the agreement")
    need(not os.path.exists(os.path.join(FOLDER, "world")), "there is no world: the game never ran")
    running = account_processes()
    need(running and all("dashboard.jar" in p for p in running),
         "the account's only process is the dashboard (%d)" % len(running))
    need(dashboard_answers(), "the dashboard answers on port %d" % PORT)
    out = run([os.path.join(SBIN, SERVICE + "-update"), "--check"], check=False)
    say("\n".join("   " + line_ for line_ in out.strip().splitlines()[-6:]))
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--throwaway", action="store_true", help="say that this machine may be changed")
    parser.add_argument("--from", dest="first", default="",
                        help="the release to install (default: the one before --to)")
    parser.add_argument("--to", dest="second", default="", help="the release to update to (default: the newest)")
    parser.add_argument("--java", default="", help="the Java that runs the server (default: JAVA, or java on PATH)")
    parser.add_argument("--scripts", default="",
                        help="a folder whose *.sh replace those of the release to update to (the repository's "
                             "server/)")
    parser.add_argument("--repository",
                        default=os.environ.get("GITHUB_REPOSITORY") or "CosmioBeans/cosmiocraft-modpack")
    args = parser.parse_args()
    if not args.throwaway:
        parser.error("this makes an account and services on the machine it runs on: add --throwaway to say that "
                     "the machine may be changed")
    if not sys.platform.startswith("linux") or os.geteuid() != 0 or not os.path.isdir("/run/systemd/system"):
        parser.error("this needs Linux with systemd, as root")
    java = args.java or os.environ.get("JAVA") or shutil.which("java") or ""
    if not java or not os.access(java, os.X_OK):
        parser.error("no Java found: give --java")
    taken = [p for p in (FOLDER, WORK, "/etc/systemd/system/%s.service" % SERVICE, "/var/lib/cosmiocraft",
                         "/usr/local/lib/cosmiocraft") if os.path.lexists(p)]
    if taken or run(["id", ACCOUNT], check=False).startswith("uid="):
        parser.error("this machine already has %s: the test starts from a machine without them"
                     % (", ".join(taken) or "the account " + ACCOUNT))
    token = os.environ.get("GITHUB_TOKEN", "")
    env = dict(os.environ, JAVA=java)
    env.pop("GITHUB_TOKEN", None)   # the scripts under test get no token

    step("The machine before")
    before = machine()
    say("   %d paths, accounts, groups and units noted" % len(before))

    step("The releases")
    known = versions(args.repository, token) if not (args.first and args.second) else []
    second = args.second or (known[-1] if known else "")
    first = args.first or next((v for v in reversed(known) if v != second), "")
    if not first or not second or first == second:
        raise Failed("no two releases to test with (from %r, to %r)" % (first, second))
    say("   install %s, update to %s" % (first, second))
    os.makedirs(WORK, mode=0o755)
    old = unpack(args.repository, first)
    new = unpack(args.repository, second)

    step("Install %s as the service %s" % (first, SERVICE))
    answered(["bash", os.path.join(old, "server", "install.sh"), FOLDER], [
        ("Agree to the EULA?", "y", True),
        ("GB of memory for the server:", "", True),
        ("Turn the whitelist on?", "", True),
        ("Set it up as a system service?", "y", True),
        ("Name for the service:", SERVICE, True),
        ("User account to run it as", ACCOUNT, True),
        ("There's no account", "y", True),
        ("Start the server when the install is done?", "n", True),
        ("Set up the dashboard?", "y", True),
        ("Port for it (https):", str(PORT), True),
        ("Install now?", "y", True),
    ], env=env)
    out = check_installed(first, java)
    need(second in out, "%s-update --check offers %s" % (SERVICE, second))

    step("Update to %s from the dashboard" % second)
    update_from_dashboard(second)

    step("The installer of %s on the updated server" % second)
    if args.scripts:
        for name in sorted(n for n in os.listdir(args.scripts) if n.endswith(".sh")):
            target = os.path.join(new, "server", name)
            if not os.path.isfile(target):
                continue
            with open(os.path.join(args.scripts, name), "rb") as f:
                data = f.read()
            with open(target, "rb") as f:
                same = f.read() == data
            if not same:
                with open(target, "wb") as f:   # the file stays root's, with the mode the release gave it
                    f.write(data)
            say("   %s: %s" % (name, "as released" if same else "taken from " + args.scripts))
    answered(["bash", os.path.join(new, "server", "install.sh"), FOLDER], [("Go ahead?", "y", True)], env=env)
    out = check_installed(second, java)
    need("Nothing to change" in out, "%s-update --check finds nothing to change" % SERVICE)
    with open("/usr/local/lib/cosmiocraft/%s/pack/release.env" % SERVICE, encoding="utf-8") as f:
        need("VERSION=%s" % second in f.read(), "root's copy of the uninstaller is that of %s" % second)

    step("Uninstall")
    uid = int(run(["id", "-u", ACCOUNT]).strip())
    gid = int(run(["id", "-g", ACCOUNT]).strip())
    answered([os.path.join(SBIN, SERVICE + "-uninstall")], [
        ("Keep the world", "n", False),
        ("Keep the backups", "n", False),
        ("Delete the account", "y", True),
        ("Uninstall now?", "y", True),
    ], env=env)

    step("The machine after")
    shutil.rmtree(WORK)
    after = machine()
    added = sorted(line for line in after - before if not ours(line))
    gone = sorted(line for line in before - after if not ours(line))
    for line in added:
        say("   left behind: " + line)
    for line in gone:
        say("   missing:     " + line)
    need(not added, "the uninstall left nothing of the install behind")
    need(not gone, "the uninstall removed nothing that was there before")
    need(not run(["id", ACCOUNT], check=False).startswith("uid="), "the account %s is gone" % ACCOUNT)
    units = run(["systemctl", "list-units", "--all", "--no-legend", "--no-pager", "--plain", SERVICE + "*"])
    need(not units.strip(), "systemd knows no unit named %s*" % SERVICE)
    roots = [p for p in OWNED if os.path.isdir(p)]
    owned = run(["find"] + roots + ["-xdev", "(", "-uid", str(uid), "-o", "-gid", str(gid), ")", "-print"],
                check=False)
    owned = [line for line in owned.splitlines() if line.startswith("/")]
    for line in owned[:40]:
        say("   still owned by the deleted account: " + line)
    need(not owned, "no file of the deleted account is left")
    alive = run(["ps", "-u", str(uid), "-o", "args="], check=False).strip()
    need(not alive, "no process of the deleted account runs")
    say("\nPASSED: %s installed, updated to %s from the dashboard and uninstalled; the machine is as it was."
        % (first, second))


if __name__ == "__main__":
    try:
        main()
    except Failed as e:
        say("\nFAILED: %s" % e)
        for unit in (SERVICE + "-dashboard", SERVICE):
            log = subprocess.run(["journalctl", "-u", unit, "-n", "40", "--no-pager"], stdout=subprocess.PIPE,
                                 stderr=subprocess.STDOUT, text=True, errors="replace").stdout
            say("\n-- journal of %s --\n%s" % (unit, log[-4000:]))
        sys.exit(1)
