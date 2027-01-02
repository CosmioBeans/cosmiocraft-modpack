#!/usr/bin/env python3
"""Tests for the tools' own rules, on made-up mods.json entries: nothing is downloaded and pack/ is only read.

    tools/test-tools.py                    run them (CI runs this on every push)
    tools/test-tools.py --write-samples    write tools/release-samples/valid again, after a change to what
                                           build-release.py makes or to the samples' source

They cover what each kind of entry ("type": mod, shaderpack, gunpack) must be, what comes with an optional extra
(an included entry that requires one), the release's format, the server's lists, the zip checks, docs/mods.md,
keybinds.json's Spanish texts, settings.json's JSON and plain-file settings, the copies of pack/facts.conf that the
app, the dashboard and the server scripts hold, and the sample releases in tools/release-samples/, which the app's
and the server updater's tests read too; also the key list releases are signed with, the app's copy of it, how
tools/sign-release.py compares a release with a build, the quest keys that releases had, the colors
the app and the game's menus share, what tools/check-keys.py makes of a game's key list, and
what tools/check-hud.py makes of a game's measurements of the HUD and tools/check-windows.py of its
measurements of the windows, the pictures tools/draw-brand.py draws for the quest book, and the form of the short
changelog, docs/changes.md, with its block in README.md.
"""
import copy, gzip, hashlib, importlib.util, io, json, os, re, shutil, sys, tarfile, tempfile, types, unittest, zipfile

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, os.path.join(TOOLS, filename))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


check_mods = load_module("check_mods", "check-mods.py")
check_quests = load_module("check_quests", "check-quests.py")
build_release = load_module("build_release", "build-release.py")
build_dashboard = load_module("build_dashboard", "build-dashboard.py")
make_docs = load_module("make_docs", "make-docs.py")
check_upkeep = load_module("check_upkeep", "check-upkeep.py")
sign_release = load_module("sign_release", "sign-release.py")
check_keys = load_module("check_keys", "check-keys.py")
check_hud = load_module("check_hud", "check-hud.py")
check_windows = load_module("check_windows", "check-windows.py")
check_docs = load_module("check_docs", "check-docs.py")
titles = load_module("titles", "titles.py")
words = load_module("words", "words.py")
build_sources = load_module("build_sources", "build-sources.py")
build_guide = load_module("build_guide", "build-guide.py")
build_music = load_module("build_music", "build-music.py")
check_crash_rules = load_module("check_crash_rules", "check-crash-rules.py")
changes = load_module("changes", "changes.py")


def read_json(*parts):
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return json.load(f)


def entry(slug, side="client", status="included", requires=(), kind=None, **more):
    """A mods.json entry with everything the release checks want; kind sets "type" (left out for a mod)."""
    ending = ".zip" if kind in ("shaderpack", "gunpack") else ".jar"
    m = {
        "name": slug.replace("-", " ").title(), "slug": slug, "source": "modrinth", "project_id": f"p-{slug}",
        "version_id": f"v-{slug}", "version": "1.0", "version_type": "release", "filename": f"{slug}-1.0{ending}",
        "url": f"https://cdn.modrinth.com/data/p-{slug}/versions/v-{slug}/{slug}-1.0{ending}",
        "sha512": "ab" * 64, "size": 1000, "side": side, "status": status, "requires": list(requires),
        "license": "MIT", "page": f"https://modrinth.com/mod/{slug}", "notes": "",
        "about": f"Adds {slug}.", "about_es": f"Agrega {slug}.",
    }
    if kind is not None:
        m["type"] = kind
    m.update(more)
    return m


def base_mods():
    """Sodium, Iris as an optional extra, TaCZ, a shader pack and Colorwheel that come with Iris, and a gun pack."""
    return [
        entry("sodium"),
        entry("iris", status="optional", requires=["sodium"]),
        entry("timeless-and-classics-zero", side="both"),
        entry("colorwheel", requires=["iris"]),
        entry("complementary", requires=["iris"], kind="shaderpack"),
        entry("tacz-extra-guns", side="both", requires=["timeless-and-classics-zero"], kind="gunpack"),
        entry("worldgen", side="server"),
    ]


def manifest(mods):
    real = read_json("pack", "mods.json")
    return {"name": "CosmioCraft", "minecraft": "1.21.1", "loader": real["loader"], "java": real["java"],
            "mods": mods}


def pack_problems(mods):
    keybinds = read_json("pack", "keybinds.json")
    settings = read_json("pack", "settings.json")
    return build_release.check_pack(manifest(mods), keybinds, settings)


def change(mods, slug, **fields):
    mods = copy.deepcopy(mods)
    for m in mods:
        if m["slug"] == slug:
            for k, v in fields.items():
                if v is None:
                    m.pop(k, None)
                else:
                    m[k] = v
    return mods


class ReleaseChecks(unittest.TestCase):
    def assertProblem(self, mods, *words):
        problems = pack_problems(mods)
        self.assertTrue(any(all(w in p for w in words) for p in problems),
                        f"no problem with {words} in:\n  " + "\n  ".join(problems))

    def test_every_kind_passes(self):
        self.assertEqual(pack_problems(base_mods()), [])

    def test_the_real_pack_passes(self):
        real = read_json("pack", "mods.json")
        self.assertEqual(build_release.check_pack(real, read_json("pack", "keybinds.json"),
                                                  read_json("pack", "settings.json")), [])

    def test_unknown_type(self):
        self.assertProblem(change(base_mods(), "colorwheel", type="resourcepack"), "colorwheel", "type")
        self.assertProblem(change(base_mods(), "worldgen", type="datapack", status="proposed"), "worldgen", "type")

    def test_file_endings(self):
        self.assertProblem(change(base_mods(), "complementary", filename="complementary.jar"), "complementary",
                           "ending in .zip")
        self.assertProblem(change(base_mods(), "sodium", filename="sodium.zip"), "sodium", "ending in .jar")

    def test_shader_pack_rules(self):
        self.assertProblem(change(base_mods(), "complementary", side="both"), "complementary", "side client")
        self.assertProblem(change(base_mods(), "complementary", status="optional"), "complementary", "optional")
        self.assertProblem(change(base_mods(), "complementary", requires=[]), "complementary", "iris")
        self.assertProblem(change(base_mods(), "complementary", about=None), "complementary", "'about'")
        self.assertProblem(change(base_mods(), "complementary", library=True), "complementary", "library")
        # Proposed or rejected, it may be anything.
        self.assertEqual(pack_problems(change(base_mods(), "complementary", status="rejected", requires=[])), [])

    def test_gun_pack_rules(self):
        self.assertProblem(change(base_mods(), "tacz-extra-guns", side="client"), "tacz-extra-guns", "side both")
        self.assertProblem(change(base_mods(), "tacz-extra-guns", requires=[]), "timeless-and-classics-zero")
        self.assertProblem(change(base_mods(), "tacz-extra-guns", about_es=None), "tacz-extra-guns", "about_es")

    def test_a_wiki_is_a_plain_https_address(self):
        good = "https://wiki.example.org/sodium/Home?page=1#top"
        self.assertEqual(pack_problems(change(base_mods(), "sodium", wiki=good)), [])
        for bad in ("http://wiki.example.org/", "wiki.example.org", "", 7, "https://wiki.example.org/a b",
                    "https://user:secret@wiki.example.org/", "https://wiki.example.org:8443/", "https://localhost/",
                    "https://[::1/"):
            self.assertProblem(change(base_mods(), "sodium", wiki=bad), "sodium", "'wiki'")
        self.assertProblem(change(base_mods(), "sodium", wiki="https://modrinth.com/mod/sodium/"), "sodium",
                           "page again")
        # Checked on every entry, also one the pack doesn't ship.
        self.assertProblem(change(base_mods(), "sodium", status="rejected", wiki="ftp://example.org/"), "sodium",
                           "'wiki'")

    def test_what_comes_with_an_extra_is_client_only(self):
        self.assertProblem(change(base_mods(), "colorwheel", side="both"), "colorwheel", "make it side client")

    def test_still_refused(self):
        mods = base_mods() + [entry("idea", status="proposed"), entry("dropped", status="rejected")]
        self.assertProblem(change(mods, "colorwheel", requires=["iris", "idea"]), "colorwheel", "idea", "proposed")
        self.assertProblem(change(mods, "colorwheel", requires=["dropped"]), "colorwheel", "dropped", "rejected")
        self.assertProblem(change(mods, "colorwheel", requires=["worldgen"]), "colorwheel", "worldgen", "server")
        self.assertProblem(change(mods, "colorwheel", requires=["missing"]), "missing", "no entry")
        # An extra still can't need another extra.
        self.assertProblem(change(mods, "iris", requires=["sodium", "colorwheel"]), "iris", "colorwheel")

    def test_needing_what_comes_with_an_extra(self):
        mods = base_mods() + [entry("addon", requires=["colorwheel"])]
        self.assertProblem(mods, "addon", "colorwheel", "iris")
        self.assertEqual(pack_problems(change(mods, "addon", requires=["colorwheel", "iris"])), [])

    def test_one_name_per_folder(self):
        mods = base_mods() + [entry("other-pack", requires=["iris"], kind="shaderpack",
                                    filename="complementary-1.0.zip")]
        self.assertProblem(mods, "shaderpacks/complementary-1.0.zip")
        # The same name in two folders is fine.
        mods = change(base_mods(), "tacz-extra-guns", filename="complementary-1.0.zip")
        self.assertEqual(pack_problems(mods), [])


class ReleasedQuestKeys(unittest.TestCase):
    """build-quests.py's list of the quest keys that releases had, and what it says of one that is gone."""
    RELEASED = {"start": ["wood", "stone"], "space": ["moon"]}

    @classmethod
    def setUpClass(cls):
        cls.quests = load_module("build_quests", "build-quests.py")

    def lost(self, keys, removed=None):
        return self.quests.lost_keys(keys, self.RELEASED, removed or {})

    def test_new_quests_and_a_new_order_lose_nothing(self):
        self.assertEqual([], self.lost({"space": ["moon", "mars"], "start": ["stone", "coal", "wood"], "new": ["one"]}))

    def test_a_renamed_quest_is_found(self):
        lines = self.lost({"start": ["wood", "stone_tools"], "space": ["moon"]})
        self.assertEqual(1, len(lines), lines)
        self.assertIn("start:stone is gone", lines[0])

    def test_a_quest_moved_to_another_chapter_is_found(self):
        lines = self.lost({"start": ["wood"], "space": ["moon", "stone"]})
        self.assertEqual(1, len(lines), lines)
        self.assertIn("start:stone is gone", lines[0])

    def test_a_renamed_chapter_is_one_line(self):
        lines = self.lost({"beginning": ["wood", "stone"], "space": ["moon"]})
        self.assertEqual(1, len(lines), lines)
        self.assertIn("chapter start is gone", lines[0])

    def test_a_quest_removed_on_purpose(self):
        keys = {"start": ["wood"], "space": ["moon"]}
        self.assertEqual([], self.lost(keys, {"start:stone": "its mod left the pack"}))
        self.assertIn("without a reason", self.lost(keys, {"start:stone": " "})[0])
        self.assertIn("the book has it", self.lost({**keys, "start": ["wood", "stone"]}, {"start:stone": "gone"})[0])
        self.assertIn("no release had it", self.lost({**keys, "start": ["wood", "stone"]}, {"start:clay": "gone"})[0])

    def test_the_list_keeps_what_it_has_and_adds_the_new(self):
        keys = {"start": ["stone", "coal"], "new": ["one"]}
        removed = {"start:wood": 'its "mod" left the pack'}
        self.assertEqual(["start:coal", "new:one"], self.quests.unkept_keys(keys, self.RELEASED))
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "released-keys.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write(self.quests.released_text(keys, self.RELEASED, removed))
            released, kept = self.quests.read_released(path)
        self.assertEqual({"start": ["wood", "stone", "coal"], "space": ["moon"], "new": ["one"]}, released)
        self.assertEqual(removed, kept)

    def test_a_step_waits_for_its_quest(self):
        """A step's task counts from the first tick on, so only strict progression keeps it from looking done."""
        book, _ = self.quests.load_book(os.path.join(ROOT, "pack", "quests"))
        steps = [q for q in book.quests() if q.target]
        self.assertGreater(len(steps), 30)
        with tempfile.TemporaryDirectory() as folder:
            out = os.path.join(folder, "quests")
            self.quests.write_book(book, out)
            with open(os.path.join(out, "chapters", "voyage.snbt"), encoding="utf-8") as f:
                text = f.read()
        self.assertEqual(len(steps), text.count('progression_mode: "linear"'))
        self.assertEqual(len(steps), text.count('stat: "minecraft:play_time"'))

    def test_the_weeks_quests_come_from_chapters_of_the_book(self):
        """The server mod picks them by chapter key and makes the ids itself (WeekPicks.java, WeekPicksTest.java)."""
        java = os.path.join(ROOT, "mods", "cosmiocraft_server", "src", "%s", "java", "io", "github", "cosmiobeans",
                            "cosmiocraft_server", "world", "%s.java")
        with open(java % ("main", "WeekPicks"), encoding="utf-8") as f:
            kinds = re.findall(r'^        [A-Z]+\((".*")\)[,;]$', f.read(), re.MULTILINE)
        keys = re.findall(r'"(\w+)"', " ".join(kinds))
        self.assertEqual(3, len(kinds))
        with open(java % ("test", "WeekPicksTest"), encoding="utf-8") as f:
            ids = dict(re.findall(r'"([a-z_]+)", "([0-9A-F]{16})"', f.read()))
        self.assertEqual({key: self.quests.hexid(self.quests.stable_id("chapter", key)) for key in keys}, ids)
        book, _ = self.quests.load_book(os.path.join(ROOT, "pack", "quests"))
        repeatable = {chapter.key for chapter in book.chapters if any(q.repeat for q in chapter.quests)}
        self.assertLessEqual(set(keys), repeatable)

    def test_the_front_page_counts_the_chapters(self):
        book, _ = self.quests.load_book(os.path.join(ROOT, "pack", "quests"))
        with open(os.path.join(ROOT, "README.md"), encoding="utf-8") as f:
            count = re.search(r"FTB Quests, (\d+) chapters in (\w+) groups", f.read())
        self.assertEqual((str(len(book.chapters)), "seven"), count.groups())
        self.assertEqual(7, len(book.groups))

    def test_the_real_book_has_every_released_key(self):
        book, problems = self.quests.load_book(os.path.join(ROOT, "pack", "quests"))
        self.assertEqual([], list(problems))
        released, removed = self.quests.read_released()
        self.assertGreater(sum(len(keys) for keys in released.values()), 1000)
        self.assertEqual([], self.quests.lost_keys(self.quests.book_keys(book), released, removed))


class OnePalette(unittest.TestCase):
    """The colors that the app, the dashboard and the game's menus share are written down once, in the app's
    tokens.css. The dashboard's jar copies that file; what can't read it has the same values."""
    # MenuLook's names (the main menu and the pause menu) and the app's.
    MENUS = {"GROUND": "ground", "SIDE": "sidebar", "FIELD": "field", "LINE": "line", "STRONG": "line-strong",
             "TEXT": "text", "TEXT_SOFT": "text-2", "TEXT_DIM": "text-3", "ACCENT": "accent",
             "ACCENT_HOVER": "accent-hover", "ACCENT_EDGE": "accent-edge", "INK": "accent-ink",
             "CELL_HOVER": "button-hover"}
    JAVA = os.path.join(ROOT, "mods", "cosmiocraft", "src", "main", "java")

    @staticmethod
    def read(*parts):
        with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
            return f.read()

    def setUp(self):
        self.tokens = dict(re.findall(r"^\s*--([a-z0-9-]+):\s*(#[0-9a-f]{6});",
                                      self.read("app", "src", "renderer", "design", "tokens.css"), re.M))

    def test_the_menus_have_the_apps_colors(self):
        with open(os.path.join(self.JAVA, "io", "github", "cosmiobeans", "cosmiocraft", "client", "menu",
                               "MenuLook.java"), encoding="utf-8") as f:
            menus = dict(re.findall(r"static final int ([A-Z_]+) = 0xFF([0-9A-F]{6});", f.read()))
        for name, token in self.MENUS.items():
            self.assertEqual(self.tokens[token], "#" + menus[name].lower(), f"MenuLook.{name} and --{token}")

    def test_the_apps_window_and_the_icons_tile_have_the_ground(self):
        self.assertIn(f"backgroundColor: '{self.tokens['ground']}'", self.read("app", "src", "main", "window.ts"))
        self.assertIn(f"TILE = '{self.tokens['ground']}'", self.read("tools", "draw-brand.py"))

    def test_one_link_color_in_chat(self):
        """Every link the mod writes takes WebLinks.COLOR: the color is written down nowhere else."""
        found = []
        for folder, _, names in os.walk(self.JAVA):
            for name in names:
                with open(os.path.join(folder, name), encoding="utf-8") as f:
                    text = f.read()
                color = re.search(r"int COLOR = (0x[0-9A-F]{6});", text) if name == "WebLinks.java" else None
                if color:
                    links = color.group(1)
                found += [name] * len(re.findall(r"withColor\(0x56D690\)|LINK_COLOR = 0x", text))
        self.assertEqual("0x56D690", links)
        self.assertEqual([], found)


class KeyChecks(unittest.TestCase):
    def problems(self, keybinds):
        return build_release.check_pack(manifest(base_mods()), keybinds, read_json("pack", "settings.json"))

    def test_spanish_texts(self):
        real = read_json("pack", "keybinds.json")
        noted = next(k for k in real["keys"] if k["note"])
        plain = next(k for k in real["keys"] if not k["note"])
        self.assertNotIn("note_es", plain)
        keybinds = copy.deepcopy(real)
        for k in keybinds["keys"]:
            if k["name"] == noted["name"]:
                del k["label_es"], k["note_es"]
        del keybinds["groups_es"][noted["group"]]
        self.assertEqual(self.problems(keybinds), [
            f"keybinds.json: {noted['name']}: no 'label_es' (its label in Spanish)",
            f"keybinds.json: {noted['name']}: no 'note_es' (its note in Spanish)",
            f"keybinds.json: group '{noted['group']}' has no Spanish name in 'groups_es'",
        ])
        del keybinds["groups_es"]
        self.assertIn("keybinds.json: no 'groups_es' (each group's name in Spanish)", self.problems(keybinds))


class ReleaseFiles(unittest.TestCase):
    def test_format(self):
        plain = [m for m in base_mods() if m["slug"] in ("sodium", "iris", "timeless-and-classics-zero")]
        self.assertEqual(build_release.format_for(manifest(plain)), (2, "0.1.0"))
        self.assertEqual(build_release.format_for(manifest(base_mods())), (3, "0.5.0"))
        # Colorwheel alone (a mod jar) still needs an app that knows it comes with Iris.
        self.assertEqual(build_release.format_for(manifest(plain + [entry("colorwheel", requires=["iris"])])),
                         (3, "0.5.0"))
        # A rejected shader pack would stop an older app from reading mods.json at all.
        rejected = entry("old-shaders", status="rejected", kind="shaderpack")
        self.assertEqual(build_release.format_for(manifest(plain + [rejected])), (3, "0.5.0"))
        # A download site that older apps refuse: they are told to update. Servers read it from their own release.
        maven = "https://maven.tamaized.com/releases/a/b/1.0/b-1.0.jar"
        self.assertEqual(build_release.format_for(manifest(plain + [entry("forest", side="both", url=maven)])),
                         (2, "0.7.5"))
        self.assertEqual(build_release.format_for(manifest(base_mods() + [entry("forest", side="both", url=maven)])),
                         (3, "0.7.5"))
        self.assertEqual(build_release.format_for(manifest(plain + [entry("forest", side="server", url=maven)])),
                         (2, "0.1.0"))
        self.assertEqual(build_release.format_for(manifest(plain + [entry("forest", status="proposed", url=maven)])),
                         (2, "0.1.0"))

    def test_server_lists(self):
        server, mods_tsv, packs_tsv = build_release.server_lists(manifest(base_mods()))
        self.assertEqual([m["slug"] for m in server], ["timeless-and-classics-zero", "worldgen"])
        self.assertEqual([line.split("\t")[0] for line in mods_tsv.splitlines()],
                         ["timeless-and-classics-zero-1.0.jar", "worldgen-1.0.jar"])
        self.assertEqual(packs_tsv.splitlines(), ["\t".join([
            "tacz", "tacz-extra-guns-1.0.zip", "ab" * 64, "1000",
            "https://cdn.modrinth.com/data/p-tacz-extra-guns/versions/v-tacz-extra-guns/tacz-extra-guns-1.0.zip",
            "Tacz Extra Guns"])])
        self.assertEqual(build_release.server_lists(manifest(base_mods()[:2]))[2], "")


def make_zip(names):
    """A zip of these names; with a dict, of their contents too."""
    raw = io.BytesIO()
    with zipfile.ZipFile(raw, "w") as z:
        for name in names:
            z.writestr(name, names[name] if isinstance(names, dict) else "x")
    return raw.getvalue()


class FileChecks(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def write(self, name, data):
        path = os.path.join(self.dir.name, name)
        with open(path, "wb") as f:
            f.write(data)
        return path

    def test_types(self):
        self.assertEqual(check_mods.file_type(entry("a")), "mod")
        self.assertEqual(check_mods.file_type(entry("a", kind="gunpack")), "gunpack")
        self.assertEqual(check_mods.source_problems(entry("a", kind="shaderpack")), [])
        self.assertIn("type", check_mods.source_problems(entry("a", kind="map"))[0])

    def test_the_packs_own_release_files(self):
        own = "https://github.com/CosmioBeans/cosmiocraft-modpack/releases/download/cosmiocraft-0.1.0/cosmiocraft-0.1.0.jar"
        self.assertEqual(check_mods.source_problems(entry("a", url=own)), [])
        for other in ("https://github.com/someone/else/releases/download/x-1.0/a-1.0.jar",
                      "https://github.com/CosmioBeans/cosmiocraft-modpack/raw/main/a-1.0.jar",
                      "https://github.com/CosmioBeans/cosmiocraft-modpack/releases/download/a-1.0.jar",
                      own + "?x=1", own.replace("https:", "http:")):
            self.assertIn("url must be", check_mods.source_problems(entry("a", url=other))[0], other)

    def test_settings_that_name_pack_files(self):
        mods = base_mods()
        def shader(value):
            return {"client_other": [{"format": "lines", "file": "config/iris.properties", "key": "shaderPack",
                                      "separator": "=", "value": value, "why": ""}]}
        self.assertEqual(check_mods.named_file_problems(mods, shader("complementary-1.0.zip")), [])
        self.assertEqual(check_mods.named_file_problems(mods, {"client_other": []}), [])
        self.assertIn("complementary-1.0.zip", check_mods.named_file_problems(mods, shader("complementary-0.9.zip"))[0])
        gone = change(mods, "complementary", status="rejected")
        self.assertIn("it has none", check_mods.named_file_problems(gone, shader("complementary-1.0.zip"))[0])

    def test_the_real_settings_name_real_files(self):
        self.assertEqual(check_mods.named_file_problems(read_json("pack", "mods.json")["mods"],
                                                        read_json("pack", "settings.json")), [])

    def test_a_mod_that_reaches_the_recipe_viewers_search_bar(self):
        def jar_of(files):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                for name, body in files.items():
                    z.writestr(name, body)
            return data.getvalue()
        emi = b"\xca\xfe\xba\xbe dev/emi/emi/api/EmiApi setSearchText"
        jei = b"\xca\xfe\xba\xbe mezz/jei/api/runtime/IIngredientFilter getFilterText"
        rei = b"\xca\xfe\xba\xbe me/shedaniel/rei/api/client/REIRuntime getSearchTextField"
        jars = {
            # The viewer itself, whose own classes use its search bar, and a mod that answers for JEI from a nested jar.
            "emi.jar": jar_of({"dev/emi/emi/api/EmiApi.class": b"setSearchText", "dev/emi/emi/screen/Bar.class": emi}),
            "stand-in.jar": jar_of({"META-INF/jarjar/jei.jar": jar_of(
                {"mezz/jei/api/runtime/IIngredientFilter.class": b"x"})}),
            "terminal.jar": jar_of({"a/Terminal.class": emi, "a/ForRei.class": rei}),
            "keeper.jar": jar_of({"META-INF/jarjar/part.jar": jar_of({"b/Keeper.class": jei})}),
            # EMI's interface for something else, and a method of the same name on a class of the mod's own.
            "plain.jar": jar_of({"c/Recipes.class": b"dev/emi/emi/api/EmiApi getRecipeManager",
                                 "c/Own.class": b"c/Own setSearchText", "notes.txt": emi}),
            "shaders.zip": b"not a zip",
        }
        entries = [{"slug": name[:-4], "filename": name} for name in jars if name.endswith(".jar")]
        entries.append({"slug": "shaders", "filename": "shaders.zip", "type": "shaderpack"})
        real = check_mods.jar
        check_mods.jar = lambda m: io.BytesIO(jars[m["filename"]])
        try:
            ties = check_mods.search_ties(entries)
            # REI is not in the set, so its search bar is nobody's to reach.
            self.assertEqual(ties, {"terminal": {"EMI": "a/Terminal"}, "keeper": {"JEI": "b/Keeper"}})
            without = [m for m in entries if m["slug"] != "stand-in"]
            self.assertEqual(check_mods.search_ties(without), {"terminal": {"EMI": "a/Terminal"}})
        finally:
            check_mods.jar = real

        setting = ("config/terminal-client.toml", "search", "sync", "false")
        def settings(value):
            return {"client": [dict(zip(check_mods.SEARCH_SETTING, setting[:3] + (value,)), why="")]}
        problems = check_mods.search_tie_problems(ties, {}, settings("false"))
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("keeper reads or writes the recipe viewer's search bar (JEI's in Keeper)", problems[0])
        self.assertIn("pack/search-bars.toml", problems[1])
        accepted = {"terminal": setting, "keeper": None}
        self.assertEqual(check_mods.search_tie_problems(ties, accepted, settings("false")), [])
        self.assertIn("sets it to true", check_mods.search_tie_problems(ties, accepted, settings("true"))[0])
        self.assertIn("doesn't set it", check_mods.search_tie_problems(ties, accepted, {"client": []})[0])
        # A setting only on the server does nothing for a player's window.
        self.assertIn("doesn't set it", check_mods.search_tie_problems(
            ties, accepted, {"server": settings("false")["client"]})[0])
        gone = check_mods.search_tie_problems(ties, dict(accepted, old=None), settings("false"))
        self.assertEqual(len(gone), 1, gone)
        self.assertIn("old no longer reaches", gone[0])

    def test_the_list_of_search_bars(self):
        accepted, problems = check_mods.accepted_search_ties()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        # Each listed setting is the one pack/settings.json gives players; the jars themselves are not read here.
        self.assertEqual(check_mods.search_tie_problems({slug: {} for slug in accepted}, accepted,
                                                        read_json("pack", "settings.json")), [])
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "search-bars.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[tie]]\nmod = "terminal"\nfile = "config/t.toml"\nsection = "search"\nkey = "sync"\n'
                        'value = "false"\nabout = "Both ways"\n'
                        '[[tie]]\nmod = "keeper"\nabout = "No setting"\n'
                        '[[tie]]\nmod = "keeper"\nabout = "Again"\n'
                        '[[tie]]\nmod = "half"\nfile = "config/h.toml"\nabout = "Part of a setting"\n'
                        '[[tie]]\nmod = "silent"\n')
            accepted, problems = check_mods.accepted_search_ties(path)
            self.assertEqual(accepted, {"terminal": ("config/t.toml", "search", "sync", "false"), "keeper": None})
            self.assertEqual(len(problems), 3, problems)
            self.assertIn("keeper is listed twice", problems[0])
            self.assertIn("half names a setting in part", problems[1])
            self.assertIn("needs 'mod' and 'about'", problems[2])
            self.assertIn("search-bars.toml", check_mods.accepted_search_ties(os.path.join(tmp, "none.toml"))[1][0])

    def test_a_part_of_a_window_placed_far_from_it_is_found(self):
        def jar_of(files):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                for name, body in files.items():
                    z.writestr(name, body)
            return data.getvalue()
        base = json.dumps({"widgets": {"scrollbar": {"left": 175, "top": 18}, "strip": {"right": 800, "top": 0}},
                           "text": {"count": {"position": {"right": 26, "top": -321}}},
                           "slots": {"GRID": [{"left": 26, "bottom": 158}]}})
        nested = jar_of({"assets/addon/screens/cell.json": json.dumps({"widgets": {"bar": {"left": 320}, "tab": {
            "bottom": 321.5}}})})
        files = {"assets/terminals/screens/terminals/base.json": base,
                 "assets/terminals/screens/broken.json": "{ not json",
                 "assets/terminals/models/item/far.json": json.dumps({"left": 900}),
                 "data/terminals/screens/far.json": json.dumps({"left": 900}),
                 "META-INF/jarjar/addon.jar": nested}
        found = {}
        with zipfile.ZipFile(io.BytesIO(jar_of(files))) as zf:
            self.assertEqual(check_mods.far_parts(zf, found), 2)
        self.assertEqual(found, {("assets/terminals/screens/terminals/base.json", "widgets.strip"): ("right", 800),
                                 ("assets/terminals/screens/terminals/base.json", "text.count.position"): ("top", -321),
                                 ("assets/addon/screens/cell.json", "widgets.tab"): ("bottom", 321.5)})
        self.assertEqual(check_mods.far_places({"a": True, "b": {"left": "900"}, "c": [{"right": 319}]}), {})

    def test_a_class_the_mods_name_that_no_jar_has_is_found(self):
        with tempfile.TemporaryDirectory() as tmp:
            os.makedirs(os.path.join(tmp, "code", "deep"))
            with open(os.path.join(tmp, "code", "deep", "Hooks.java"), "w", encoding="utf-8") as f:
                f.write('@Mixin(targets = "com.storage.gui.ChestMenu")\nString a = "com.storage.api.Locked$Slots";\n'
                        'String b = "com.inner.Sorter", c = "com.gone.OldMenu", d = "net.minecraft.world.Thing";\n'
                        'String e = "config.file.name", f = "key.cosmiocraft.sort";\n')
            names = check_mods.class_names_in_text([os.path.join(tmp, "code")])
            self.assertEqual(sorted(names), ["com.gone.OldMenu", "com.inner.Sorter", "com.storage.api.Locked$Slots",
                                             "com.storage.gui.ChestMenu"])
            self.assertEqual(names["com.gone.OldMenu"], {"Hooks.java"})
            inner = io.BytesIO()
            with zipfile.ZipFile(inner, "w") as zf:
                zf.writestr("com/inner/Sorter.class", b"")
            jar = os.path.join(tmp, "storage.jar")
            with zipfile.ZipFile(jar, "w") as zf:
                zf.writestr("com/storage/gui/ChestMenu.class", b"")
                zf.writestr("com/storage/api/Locked$Slots.class", b"")
                zf.writestr("META-INF/jarjar/inner.jar", inner.getvalue())
            self.assertEqual(check_mods.without_class(names, [jar]), ["com.gone.OldMenu"])

    def test_the_list_of_window_parts(self):
        accepted, problems = check_mods.accepted_window_parts()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        # Each listed part is set back by a class the CosmioCraft mod has; the jars themselves are not read here.
        self.assertEqual(check_mods.window_part_problems({key: ("right", 800) for key in accepted}, accepted), [])
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "window-parts.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[part]]\nmod = "terminals"\nfile = "assets/terminals/screens/base.json"\n'
                        'part = "widgets.strip"\nfixed_by = "integration/Strip.java"\nabout = "Set back"\n'
                        '[[part]]\nmod = "terminals"\nfile = "assets/terminals/screens/base.json"\n'
                        'part = "widgets.tab"\nabout = "Left where it is"\n'
                        '[[part]]\nmod = "terminals"\nfile = "assets/terminals/screens/base.json"\n'
                        'part = "widgets.tab"\nabout = "Again"\n'
                        '[[part]]\nmod = "terminals"\nfile = "assets/terminals/screens/base.json"\n'
                        'part = "widgets.bar"\nfixed_by = "a class"\nabout = "No Java file"\n'
                        '[[part]]\nmod = "silent"\nfile = "assets/silent/screens/a.json"\npart = "widgets.x"\n')
            accepted, problems = check_mods.accepted_window_parts(path)
            strip = ("terminals", "assets/terminals/screens/base.json", "widgets.strip")
            tab = ("terminals", "assets/terminals/screens/base.json", "widgets.tab")
            self.assertEqual(accepted, {strip: "integration/Strip.java", tab: None})
            self.assertEqual(len(problems), 3, problems)
            self.assertIn("widgets.tab is listed twice", problems[0])
            self.assertIn("needs a Java file of the CosmioCraft mod", problems[1])
            self.assertIn("needs 'mod', 'file', 'part' and 'about'", problems[2])
            self.assertIn("window-parts.toml", check_mods.accepted_window_parts(os.path.join(tmp, "none.toml"))[1][0])

            far = {strip: ("right", 800), tab: ("left", -400)}
            os.makedirs(os.path.join(tmp, "integration"))
            source = os.path.join(tmp, "integration", "Strip.java")
            missing = check_mods.window_part_problems(far, accepted, tmp)
            self.assertEqual(len(missing), 1, missing)
            self.assertIn("integration/Strip.java, which the CosmioCraft mod doesn't have", missing[0])
            with open(source, "w", encoding="utf-8") as f:
                f.write('static final String FILE = "screens/base.json";\nstatic final String PART = "strip";\n'
                        f'static final int FAR = {check_mods.FAR};\n')
            self.assertEqual(check_mods.window_part_problems(far, accepted, tmp), [])
            with open(source, "w", encoding="utf-8") as f:
                f.write('static final String FILE = "screens/other.json";\nstatic final String PART = "strip";\n'
                        'static final int FAR = 400;\n')
            other = check_mods.window_part_problems(far, accepted, tmp)
            self.assertEqual(len(other), 2, other)
            self.assertIn('names no "screens/base.json" with a "strip"', other[0])
            self.assertIn("FAR is 400 and tools/check-mods.py goes by 320", other[1])
            unlisted = check_mods.window_part_problems(far, {tab: None}, tmp)
            self.assertEqual(len(unlisted), 1, unlisted)
            self.assertIn("places widgets.strip 800 units from the window's right edge", unlisted[0])
            stale = check_mods.window_part_problems({tab: ("left", -400)}, accepted, tmp)
            self.assertEqual(len(stale), 1, stale)
            self.assertIn("no longer places widgets.strip", stale[0])
            self.assertIn("and so is integration/Strip.java", stale[0])

    def test_server_settings_reach_players_games(self):
        raids = {"file": "config/illagerinvasion-server.toml", "section": "invoker", "key": "participate_in_raids",
                 "value": "true", "why": ""}
        fortress = {"format": "json", "file": "config/moogs_structures.json", "path": ["disabled_structures"],
                    "value": "[\"mns:mega_fortress\"]", "why": ""}
        lan = {"file": "config/neoforge-server.toml", "section": "", "key": "advertiseDedicatedServerToLan",
               "value": "false", "why": ""}
        both = {"server": [raids, lan], "server_other": [fortress], "client": [raids], "client_other": [fortress]}
        self.assertEqual(check_mods.server_only_problems(both), [])
        self.assertEqual(check_mods.server_only_problems({"client": [raids]}), [])
        missing = check_mods.server_only_problems({"server": [raids, lan], "server_other": [fortress]})
        self.assertEqual(len(missing), 2)
        self.assertIn("[invoker] participate_in_raids", missing[0])
        self.assertIn("config/moogs_structures.json disabled_structures", missing[1])
        other = check_mods.server_only_problems({"server": [raids], "client": [dict(raids, value="false")]})
        self.assertIn("is true on servers and false in players' games", other[0])
        # The same key in another [section] is another setting.
        moved = check_mods.server_only_problems({"server": [raids], "client": [dict(raids, section="general")]})
        self.assertEqual(len(moved), 1)

    def test_the_real_server_settings_reach_players_games(self):
        self.assertEqual(check_mods.server_only_problems(read_json("pack", "settings.json")), [])

    def test_tags_of_a_mod_for_players_games_only(self):
        rain = make_zip({"data/rain/tags/block/metal.json": '{"values": ["minecraft:copper_block"]}',
                         "data/rain/tags/block/none.json": '{"values": []}',
                         "data/rain/recipe/a.json": "{}", "assets/rain/sounds.json": "{}"})
        with zipfile.ZipFile(io.BytesIO(rain)) as zf:
            tags = check_mods.tags_with_entries(zf)
        self.assertEqual(tags, ["data/rain/tags/block/metal.json"])
        with zipfile.ZipFile(io.BytesIO(make_zip({"META-INF/jarjar/rain.jar": rain}))) as zf:
            self.assertEqual(check_mods.tags_with_entries(zf), tags)
        found = check_mods.client_tag_problems({"rain": tags, "drops": []}, {})
        self.assertEqual(len(found), 1)
        self.assertIn("rain is for players' games only and ships tags", found[0])
        self.assertEqual(check_mods.client_tag_problems({"rain": tags}, {"rain": "nobody misses them"}), [])
        self.assertIn("lists drops", check_mods.client_tag_problems({"drops": []}, {"drops": "gone"})[0])

    def test_comes_with(self):
        by_slug = {m["slug"]: m for m in base_mods()}
        self.assertEqual(check_mods.comes_with(by_slug["colorwheel"], by_slug), ["iris"])
        self.assertEqual(check_mods.comes_with(by_slug["complementary"], by_slug), ["iris"])
        self.assertEqual(check_mods.comes_with(by_slug["iris"], by_slug), [])
        self.assertEqual(check_mods.comes_with(by_slug["tacz-extra-guns"], by_slug), [])

    def test_shader_pack_zip(self):
        pack = entry("s", kind="shaderpack")
        self.assertEqual(check_mods.pack_problems(pack, self.write("a.zip", make_zip(["shaders/final.fsh"]))), [])
        self.assertEqual(check_mods.pack_problems(pack, self.write("b.zip", make_zip(["Pack v1/shaders/x.fsh"]))), [])
        self.assertIn("no shaders/", check_mods.pack_problems(pack, self.write("c.zip", make_zip(["readme.txt"])))[0])
        self.assertIn("isn't a zip", check_mods.pack_problems(pack, self.write("d.zip", b"not a zip"))[0])

    def test_gun_pack_zip(self):
        pack = entry("g", kind="gunpack")
        good = make_zip(["gunpack.meta.json", "assets/g/lang/en_us.json", "data/g/index/guns/ak.json"])
        self.assertEqual(check_mods.pack_problems(pack, self.write("a.zip", good)), [])
        nested = make_zip(["g/gunpack.meta.json", "g/data/g/index/guns/ak.json"])
        self.assertIn("gunpack.meta.json", check_mods.pack_problems(pack, self.write("b.zip", nested))[0])


def shaped(pattern, key, result, **more):
    return {"type": "minecraft:crafting_shaped", "pattern": pattern,
            "key": {letter: {"item": item} for letter, item in key.items()}, "result": {"id": result}, **more}


def shapeless(items, result, **more):
    return {"type": "minecraft:crafting_shapeless", "ingredients": [{"item": item} for item in items],
            "result": {"id": result, "count": 8}, **more}


class DependencyOverrides(unittest.TestCase):
    """check-mods.py: the demands that config/fml.toml takes away from mods (NeoForge's dependencyOverrides)."""

    @staticmethod
    def setting(key, value, section="dependencyOverrides", file="config/fml.toml"):
        return {"file": file, "section": section, "key": key, "value": value, "why": "a reason"}

    def test_reads_the_removals_of_one_side(self):
        settings = {"client": [self.setting("polymorph", '["-jei"]'), self.setting("sophisticatedcore", '["-jei", "-emi"]'),
                               self.setting("versionCheck", "false", section=""),
                               self.setting("polymorph", '["-jei"]', file="config/other.toml")],
                    "server": []}
        self.assertEqual(check_mods.dependency_overrides(settings, "client"),
                         {"polymorph": {"jei"}, "sophisticatedcore": {"jei", "emi"}})
        self.assertEqual(check_mods.dependency_overrides(settings, "server"), {})

    def test_refuses_what_is_not_a_list_of_removals(self):
        for value in ('"-jei"', "[]", '["+jei"]', '["jei"]', "[1]", "-jei", '["-JEI"]'):
            with self.assertRaises(ValueError, msg=value):
                check_mods.dependency_overrides({"client": [self.setting("polymorph", value)]}, "client")

    def test_the_packs_overrides_are_for_players_games_only(self):
        settings = read_json("pack", "settings.json")
        self.assertEqual(check_mods.dependency_overrides(settings, "server"), {})
        mods = {m["slug"]: m for m in read_json("pack", "mods.json")["mods"]}
        # The override exists for TooManyRecipeViewers, which answers to the id jei: without it, no override.
        if check_mods.dependency_overrides(settings, "client"):
            self.assertEqual((mods["tmrv"]["status"], mods["tmrv"]["side"]), ("included", "client"))
            self.assertEqual(mods["jei"]["status"], "rejected")


class RecipeClashes(unittest.TestCase):
    def test_conditions_the_mod_ids_decide(self):
        holds = lambda condition: check_mods.condition_holds(condition, {"minecraft", "here"})
        here, away = {"type": "neoforge:mod_loaded", "modid": "here"}, {"type": "neoforge:mod_loaded", "modid": "away"}
        own = {"type": "somemod:setting_on"}
        self.assertIs(holds(here), True)
        self.assertIs(holds(away), False)
        self.assertIs(holds({"type": "neoforge:not", "value": away}), True)
        self.assertIs(holds({"type": "neoforge:and", "values": [here, away]}), False)
        self.assertIs(holds({"type": "neoforge:or", "values": [away, here]}), True)
        # A mod's own condition is not known, and neither is anything that depends on it.
        self.assertIsNone(holds(own))
        self.assertIsNone(holds({"type": "neoforge:not", "value": own}))
        self.assertIsNone(holds({"type": "neoforge:and", "values": [here, own]}))
        self.assertIs(holds({"type": "neoforge:and", "values": [away, own]}), False)

    def test_the_same_grid_is_the_same_recipe(self):
        table = shaped(["###", "S S"], {"#": "m:planks", "S": "m:stick"}, "a:table")
        padded = shaped(["   ", " PPP", " | |"], {"P": "m:planks", "|": "m:stick"}, "b:table")
        hoe, mirrored = shaped(["##", " S"], {"#": "m:iron", "S": "m:stick"}, "a:hoe"), \
            shaped(["II", "/ "], {"I": "m:iron", "/": "m:stick"}, "b:hoe")
        self.assertEqual(check_mods.crafting_keys(table), check_mods.crafting_keys(padded))
        self.assertEqual(check_mods.crafting_keys(hoe), check_mods.crafting_keys(mirrored))
        self.assertNotEqual(check_mods.crafting_keys(table)[0], check_mods.crafting_keys(hoe)[0])
        self.assertEqual(check_mods.crafting_keys({"type": "minecraft:smelting", "ingredient": {"item": "m:ore"}}), [])
        self.assertEqual(check_mods.crafting_keys(shaped(["   "], {}, "a:nothing")), [])

    def test_clashes(self):
        wool = ["m:wool"] * 3
        recipes = {
            "a:table": ("a", shaped(["###", "S S"], {"#": "m:planks", "S": "m:stick"}, "a:table")),
            "b:table": ("b", shaped([" ###", " S S"], {"#": "m:planks", "S": "m:stick"}, "b:table")),
            # Three in a column and three in a row are different grids; three in any order takes both.
            "a:bag": ("a", shaped(["#", "#", "#"], {"#": "m:wool"}, "a:bag")),
            "a:carpet": ("a", shaped(["###"], {"#": "m:wool"}, "a:carpet")),
            "b:nuggets": ("b", shapeless(["m:ingot"], "b:nugget")),
            "c:nuggets": ("c", shapeless(["m:ingot"], "b:nugget")),              # the same item: no clash
            "c:gone": ("c", shapeless(["m:ingot"], "c:other", **{"neoforge:conditions": [
                {"type": "neoforge:mod_loaded", "modid": "away"}]})),          # its mod isn't in the set
            "c:tagged": ("c", {"type": "crafting_shapeless", "ingredients": [{"tag": "c:ingots"}],
                               "result": {"id": "c:tagged"}}),                  # a tag is another ingredient
        }
        self.assertEqual(check_mods.recipe_clashes(recipes, {"a", "b", "c"}), {
            ("a:table", "b:table"): [("a:table", "a", "a:table"), ("b:table", "b", "b:table")]})
        recipes["b:sheet"] = ("b", shapeless(wool, "b:sheet"))
        clashes = check_mods.recipe_clashes(recipes, {"a", "b", "c"})
        self.assertEqual(sorted(clashes), [("a:bag", "a:carpet", "b:sheet"), ("a:table", "b:table")])
        # The mod that was away is in the set: its recipe counts.
        self.assertIn(("b:nugget", "c:other"), check_mods.recipe_clashes(recipes, {"a", "b", "c", "away"}))

    def test_a_clash_is_listed_or_a_problem(self):
        clashes = {("a:table", "b:table"): [("a:table", "a", "a:table"), ("b:table", "b", "b:table")]}
        self.assertEqual(check_mods.clash_problems(clashes, {("a:table", "b:table")}), [])
        problems = check_mods.clash_problems(clashes, {("a:bag", "b:sheet")})
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("a:table (a) gives a:table, b:table (b) gives b:table", problems[0])
        self.assertIn('["a:table", "b:table"]', problems[0])
        self.assertIn("a:bag and b:sheet no longer clash", problems[1])

    def test_the_list_of_clashes(self):
        accepted, problems = check_mods.accepted_clashes()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "recipe-clashes.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[accepted]]\nabout = "Tables"\nitems = [["b:table", "a:table"], ["a:table", "b:table"], '
                        '["a:alone"]]\n[[accepted]]\nitems = [["a:x", "b:x"]]\n')
            accepted, problems = check_mods.accepted_clashes(path)
            self.assertEqual(accepted, {("a:table", "b:table")})
            self.assertEqual(len(problems), 3, problems)
            self.assertIn("listed twice", problems[0])
            self.assertIn("isn't a list of two or more items", problems[1])
            self.assertIn("needs 'about' and 'items'", problems[2])

    def test_old_files_in_the_downloads_folder(self):
        manifest = {"loader": {"version": "21.1.267",
                               "installer_url": "https://example.org/neoforge-21.1.267-installer.jar"},
                    "mods": [{"filename": "kept-2.jar", "status": "included"},
                             {"filename": "extra-1.zip", "status": "optional"},
                             {"filename": "left-out-1.jar", "status": "rejected"}]}
        with tempfile.TemporaryDirectory() as folder:
            for name in ("kept-1.jar", "kept-2.jar", "extra-1.zip", "left-out-1.jar", "neoforge-21.1.267-installer.jar",
                         "neoforge-21.1.267-universal.jar", "minecraft-server-1.21.1.jar", "font.woff2", "license.txt"):
                open(os.path.join(folder, name), "w").close()
            os.mkdir(os.path.join(folder, "folder.jar"))
            self.assertEqual(check_mods.old_files(manifest, folder), ["kept-1.jar", "left-out-1.jar"])
        self.assertEqual(check_mods.old_files(manifest, os.path.join(folder, "gone")), [])

    def test_data_files_that_mods_replace(self):
        def jar_of(files):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                for name, text in files.items():
                    z.writestr(name, text)
            return zipfile.ZipFile(io.BytesIO(data.getvalue()))
        nested = io.BytesIO()
        with zipfile.ZipFile(nested, "w") as z:
            z.writestr("data/base/recipe/pie.json", '{"with": "butter"}')
        maps = "data/neoforge/data_maps/item/compostables.json"
        files, replacing = {}, set()
        check_mods.read_data_files(jar_of({
            "data/base/recipe/pie.json": '{"with": "milk"}', "data/base/recipe/same.json": "{}",
            "data/base/tags/item/pies.json": '{"values": []}', maps: '{"values": {}}',
            "data/base/loot_table/": "", "data/base/pack.json": "{}"}), "base", files, replacing)
        check_mods.read_data_files(jar_of({
            "META-INF/jarjar/inner.jar": nested.getvalue(), "data/base/recipe/same.json": "{}",
            "data/base/tags/item/pies.json": '{"values": ["a:pie"]}', maps: '{"values": {"a:pie": {}}}',
            "data/addon/recipe/own.json": "{}"}), "addon", files, replacing)
        # Only the recipe counts: the same content, a tag and a data map replace nothing.
        self.assertEqual(check_mods.replaced_files(files, replacing),
                         {("base", ("addon", "base")): ["data/base/recipe/pie.json"]})
        check_mods.read_data_files(jar_of({maps: '{"replace": true, "values": {}}'}), "third", files, replacing)
        self.assertEqual(replacing, {maps})
        self.assertEqual(check_mods.replaced_files(files, replacing)[("neoforge", ("addon", "base", "third"))], [maps])

    def test_a_replaced_file_is_listed_or_a_problem(self):
        replaced = {("base", ("addon", "base")): ["data/base/recipe/pie.json", "data/base/recipe/cake.json",
                                                  "data/base/recipe/tart.json", "data/base/loot_table/pie.json"]}
        self.assertEqual(check_mods.override_problems(replaced, [("base", {"base", "addon", "other"})]), [])
        problems = check_mods.override_problems(replaced, [("other", {"base", "addon"}), ("base", {"base", "third"})])
        self.assertEqual(len(problems), 3, problems)
        self.assertIn("addon and base ship 4 data file(s) of base under one name (loot_table/pie.json, "
                      "recipe/cake.json, recipe/pie.json and 1 more)", problems[0])
        self.assertIn('namespace "base" with mods ["addon", "base"]', problems[0])
        self.assertIn("addon and base no longer ship a file of other", problems[1])
        self.assertIn("base and third no longer ship a file of base", problems[2])

    def test_the_list_of_replaced_files(self):
        accepted, problems = check_mods.accepted_overrides()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "data-overrides.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[accepted]]\nnamespace = "base"\nmods = ["base", "addon"]\nabout = "Pies"\n'
                        '[[accepted]]\nnamespace = "base"\nmods = ["addon", "base"]\nabout = "Again"\n'
                        '[[accepted]]\nnamespace = "base"\nmods = ["alone"]\nabout = "One mod"\n'
                        '[[accepted]]\nnamespace = "base"\nmods = ["base", "third"]\n')
            accepted, problems = check_mods.accepted_overrides(path)
            self.assertEqual(accepted, [("base", {"base", "addon"})])
            self.assertEqual(len(problems), 3, problems)
            self.assertIn("listed twice for base", problems[0])
            self.assertIn("needs 'about', 'namespace' and two or more 'mods'", problems[1])
            self.assertIn("needs 'about', 'namespace' and two or more 'mods'", problems[2])
            self.assertIn("data-overrides.toml", check_mods.accepted_overrides(os.path.join(tmp, "none.toml"))[1][0])

    def test_a_game_table_copy_keeps_its_bytes(self):
        data = io.BytesIO()
        with zipfile.ZipFile(data, "w") as z:
            z.writestr("data/minecraft/loot_table/entities/squid.json", '{"pools": []}')
            z.writestr("data/minecraft/recipe/stew.json", "{}")
            z.writestr("data/addon/loot_table/entities/squid.json", "{}")
        files, tables = {}, {}
        check_mods.read_data_files(zipfile.ZipFile(io.BytesIO(data.getvalue())), "addon", files, set(), tables)
        self.assertEqual(tables, {"data/minecraft/loot_table/entities/squid.json": {"addon": b'{"pools": []}'}})
        self.assertEqual(len(files), 3)

    def test_a_drop_a_mods_copy_takes_away(self):
        game = {"minecraft:entities/squid": {"minecraft:ink_sac"},
                "minecraft:entities/cod": {"minecraft:cod", "m:bone"}}
        copies = {"minecraft:entities/squid": {"addon": {"a:squid"}, "other": {"minecraft:ink_sac", "o:ring"}},
                  "minecraft:entities/cod": {"addon": {"minecraft:cod"}}}
        self.assertEqual(check_mods.lost_drops(game, copies, {}),
                         [("minecraft:entities/cod", "addon", "m:bone"),
                          ("minecraft:entities/squid", "addon", "minecraft:ink_sac")])
        # A loot modifier that adds the item to that table gives it back; one for another table does not.
        added = {"minecraft:entities/squid": {"minecraft:ink_sac"}, "minecraft:entities/salmon": {"m:bone"}}
        lost = check_mods.lost_drops(game, copies, added)
        self.assertEqual(lost, [("minecraft:entities/cod", "addon", "m:bone")])
        problems = check_mods.lost_drop_problems(lost, set())
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("addon ships its own copy of the loot table minecraft:entities/cod, and it no longer gives "
                      "m:bone", problems[0])
        self.assertIn('table "minecraft:entities/cod" and item "m:bone" under [[lost_drop]]', problems[0])
        self.assertEqual(check_mods.lost_drop_problems(lost, {("minecraft:entities/cod", "m:bone")}), [])
        stale = check_mods.lost_drop_problems([], {("minecraft:entities/cod", "m:bone")})
        self.assertEqual(len(stale), 1, stale)
        self.assertIn("m:bone of minecraft:entities/cod is no longer a lost drop", stale[0])

    def test_a_mods_own_kind_of_a_game_mob(self):
        def jar_of(files):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                for name, content in files.items():
                    z.writestr(name, content if isinstance(content, (str, bytes)) else json.dumps(content))
            return data.getvalue()
        folder = "data/addon/neoforge/biome_modifier/"
        nested = jar_of({folder + "cave.json": {"type": "neoforge:add_spawns", "biomes": "#c:is_cave",
                                               "spawners": {"type": "addon:cave_creeper", "weight": 5}}})
        removed, added = set(), set()
        check_mods.spawn_changes(zipfile.ZipFile(io.BytesIO(jar_of({
            folder + "remove.json": {"type": "neoforge:remove_spawns", "biomes": "#c:is_snowy",
                                     "entity_types": ["minecraft:creeper", "minecraft:pig"]},
            folder + "one.json": {"type": "neoforge:remove_spawns", "entity_types": "minecraft:enderman"},
            folder + "snowy.json": {"type": "neoforge:add_spawns", "spawners": [
                {"type": "addon:snowy_creeper", "weight": 75}, {"type": "addon:boar"}, {"type": "minecraft:cow"}]},
            folder + "broken.json": "{", "data/addon/recipe/remove.json": {"type": "neoforge:remove_spawns"},
            "META-INF/jarjar/inner.jar": nested}))), removed, added)
        self.assertEqual(removed, {"minecraft:creeper", "minecraft:pig", "minecraft:enderman"})
        files = {}
        check_mods.spawn_changes(zipfile.ZipFile(io.BytesIO(jar_of({
            folder + "remove.json": {"type": "neoforge:remove_spawns", "entity_types": ["minecraft:pig", 5]},
            folder + "none.json": {"type": "neoforge:remove_spawns", "entity_types": []},
            folder + "add.json": {"type": "neoforge:add_spawns", "spawners": []}}))), set(), set(), files)
        self.assertEqual(files, {folder + "remove.json": ["minecraft:pig"]})
        self.assertEqual(check_mods.removed_spawns({"type": "neoforge:remove_spawns", "entity_types": "m:cow"}),
                         ["m:cow"])
        self.assertEqual(check_mods.removed_spawns({"type": "neoforge:none", "entity_types": "m:cow"}), [])
        self.assertEqual(check_mods.removed_spawns(None), [])
        self.assertEqual(added, {"addon:snowy_creeper", "addon:cave_creeper", "addon:boar", "minecraft:cow"})
        # A boar is no kind of pig by its name, and a mob of the game is no mod's kind of anything.
        self.assertEqual(check_mods.kinds_of_game_mobs(removed, added),
                         {"addon:snowy_creeper": "minecraft:creeper", "addon:cave_creeper": "minecraft:creeper"})
        self.assertEqual(check_mods.kinds_of_game_mobs({"other:creeper"}, added), {})
        problems = check_mods.lost_drop_problems([("addon:entities/snowy_creeper", "addon", "minecraft:gunpowder")],
                                                 set(), {"addon:entities/snowy_creeper": "minecraft:creeper"})
        self.assertIn("addon's addon:snowy_creeper is a kind of the game's minecraft:creeper", problems[0])
        self.assertIn("its loot table addon:entities/snowy_creeper does not give minecraft:gunpowder", problems[0])

    def test_a_mob_of_the_game_a_mod_takes_out_of_spawns(self):
        removals = [("addon:no_pigs", "addon", ("addon",), "minecraft:pig"),
                    ("addon:no_farm", "addon", ("addon",), "minecraft:cow"),
                    ("addon:no_farm", "addon", ("addon",), "minecraft:sheep"),
                    ("other:no_bats", "other-mod", ("other", "more"), "minecraft:bat"),
                    ("third:no_cod", "third", ("third",), "minecraft:cod")]
        # The pack's mod has a file for three of them: one does nothing, one still takes the sheep out, and one is
        # for a mod it does not load after.
        cancelled = {"addon:no_pigs": [], "addon:no_farm": ["minecraft:sheep"], "other:no_bats": []}
        lost, unordered = check_mods.lost_spawns(removals, cancelled, {"addon", "elsewhere"})
        self.assertEqual(lost, [("addon:no_farm", "addon", "minecraft:sheep"),
                                ("third:no_cod", "third", "minecraft:cod")])
        self.assertEqual(unordered, [("other:no_bats", "other-mod")])
        self.assertEqual(check_mods.lost_spawns(removals, cancelled, {"addon", "more"})[1], [])
        problems = check_mods.lost_spawn_problems(lost, unordered, {("third:no_cod", "minecraft:cod"),
                                                                    ("gone:no_bees", "minecraft:bee")})
        self.assertEqual(len(problems), 3, problems)
        self.assertIn("addon's biome modifier addon:no_farm takes minecraft:sheep out of biomes' spawns", problems[0])
        self.assertIn('list modifier "addon:no_farm" and mob "minecraft:sheep" under [[lost_spawn]]', problems[0])
        self.assertIn("a file for other-mod's biome modifier other:no_bats, which the game keeps only if the mod "
                      "loads after other-mod", problems[1])
        self.assertIn("minecraft:bee of gone:no_bees is no longer a lost spawn", problems[2])

    def test_the_own_mods_files_for_other_mods_biome_modifiers(self):
        name = "data/naturalist/neoforge/biome_modifier/remove_forest_pigs.json"
        self.assertEqual(check_mods.removed_spawns(check_mods.own_data_file(name)), [])
        self.assertIsNone(check_mods.own_data_file("data/naturalist/neoforge/biome_modifier/none.json"))
        self.assertLessEqual({"naturalist", "northstar_structures"}, check_mods.loads_after())
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "neoforge.mods.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[mods]]\nmodId="${mod_id}"\n[[dependencies.${mod_id}]]\nmodId="first"\nordering="NONE"\n'
                        '[[dependencies.${mod_id}]]\nmodId = "second"\ntype="optional"\nordering = "AFTER"\n'
                        '[[dependencies.${mod_id}]]\nmodId="third"\nordering="BEFORE"\n')
            self.assertEqual(check_mods.loads_after(path), {"second"})
            self.assertEqual(check_mods.loads_after(os.path.join(tmp, "none.toml")), set())
            os.makedirs(os.path.join(tmp, "addon", "neoforge", "biome_modifier"))
            with open(os.path.join(tmp, "addon", "neoforge", "biome_modifier", "broken.json"), "w") as f:
                f.write("{")
            self.assertIsNone(check_mods.own_data_file("data/addon/neoforge/biome_modifier/broken.json", tmp))

    def test_a_recipe_of_the_game_a_mods_copy_takes_away(self):
        def crafting(item, kind="minecraft:crafting_shapeless", **more):
            return {"type": kind, "ingredients": [{"item": "m:bowl"}], "result": {"id": item}, **more}
        game = {"minecraft:stew": crafting("minecraft:stew"), "minecraft:soup": crafting("minecraft:soup"),
                "minecraft:eye": crafting("minecraft:eye"), "minecraft:bread": crafting("minecraft:bread"),
                "minecraft:pie": crafting("minecraft:pie"), "minecraft:special": {"type": "crafting_special_x"},
                "minecraft:iron": {"type": "minecraft:smelting", "result": {"id": "minecraft:iron"}}}
        off = [{"type": "neoforge:false"}]
        recipes = {rid: ("minecraft", recipe) for rid, recipe in game.items()}
        recipes.update({
            # Turned off, made in a pot, made another way under the game's name: three ways to lose a recipe.
            "minecraft:stew": ("addon", {"type": "minecraft:crafting_shapeless", "neoforge:conditions": off,
                                         "ingredients": [], "result": {"id": "minecraft:air"}}),
            "addon:pot/stew": ("addon", {"type": "addon:cooking", "result": {"id": "minecraft:stew"}}),
            "minecraft:eye": ("addon", {"type": "addon:aging", "result": {"id": "minecraft:eye"}}),
            "minecraft:iron": ("addon", {"type": "minecraft:blasting", "result": {"id": "minecraft:iron"}}),
            # Still made in the crafting grid: by the copy itself in another shape, or by a recipe of another name.
            "minecraft:bread": ("addon", crafting("minecraft:bread", "minecraft:crafting_shaped")),
            "minecraft:soup": ("addon", {"type": "addon:cooking", "result": {"id": "minecraft:soup"}}),
            "pack:soup": ("pack", crafting("minecraft:soup", "crafting_shaped")),
            "minecraft:pie": ("addon", {"type": "addon:baking", "result": {"id": "minecraft:pie"}}),
            "pack:pie": ("pack", crafting("minecraft:pie", **{"neoforge:conditions": [
                {"type": "neoforge:mod_loaded", "modid": "absent"}]})),
        })
        lost = check_mods.lost_recipes(game, recipes, {"minecraft", "addon"})
        self.assertEqual(lost, [("minecraft:eye", "addon", "minecraft:eye", "minecraft:crafting"),
                                ("minecraft:iron", "addon", "minecraft:iron", "minecraft:smelting"),
                                ("minecraft:pie", "addon", "minecraft:pie", "minecraft:crafting"),
                                ("minecraft:stew", "addon", "minecraft:stew", "minecraft:crafting")])
        self.assertEqual([row[0] for row in check_mods.lost_recipes(game, recipes, {"minecraft", "addon", "absent"})],
                         ["minecraft:eye", "minecraft:iron", "minecraft:stew"])
        problems = check_mods.lost_recipe_problems(lost[:2], {("minecraft:iron",), ("minecraft:cake",)})
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("addon ships another recipe under the name of the game's minecraft:eye, and nothing makes "
                      "minecraft:eye in the crafting grid any more", problems[0])
        self.assertIn('list recipe "minecraft:eye" under [[lost_recipe]]', problems[0])
        self.assertIn("minecraft:cake is no longer a lost recipe", problems[1])
        self.assertIn("in a recipe of the type minecraft:smelting",
                      check_mods.lost_recipe_problems(lost[1:2], set())[0])

    def test_add_ons_of_create_that_carry_on_lifts(self):
        self.assertEqual([], check_mods.carried_problems({"railways", "createdeco"}, ["railways"]))
        problems = check_mods.carried_problems({"railways", "createdeco"}, ["gone"], skips_create=False)
        self.assertEqual(3, len(problems), problems)
        self.assertIn("no longer leaves out", problems[0])
        self.assertIn("lifts the machines of railways", problems[1])
        self.assertIn("names gone, which is no add-on", problems[2])
        with tempfile.TemporaryDirectory() as tmp:
            def mod(name, needs, entity):
                path = os.path.join(tmp, f"{name}.jar")
                with zipfile.ZipFile(path, "w") as zf:
                    zf.writestr("META-INF/neoforge.mods.toml", f'modLoader = "javafml"\n[[mods]]\nmodId = "{name}"\n'
                                f'[[dependencies.{name}]]\nmodId = "{needs}"\n')
                    zf.writestr(f"assets/{name}/blockstates/engine.json", "{}")
                    zf.writestr("addon/EngineBlockEntity.class", entity)
                return path
            machine = check_mods.CREATE_DATA_CLASSES[1]
            jars = [mod("rails", "create", machine), mod("cakes", "create", b"plain"), mod("other", "minecraft", machine)]
            self.assertEqual({"rails"}, check_mods.create_add_ons(jars))

    def test_an_ingredient_the_game_cant_read(self):
        item, tag = {"item": "minecraft:stick"}, {"tag": "c:rods"}
        own_kind = {"type": "neoforge:components", "items": "minecraft:book"}
        self.assertEqual([], check_mods.unreadable_ingredients(
            {"type": "minecraft:crafting_shaped", "pattern": ["ab"], "key": {"a": item, "b": [tag, own_kind]}}))
        self.assertEqual([], check_mods.unreadable_ingredients({"type": "addon:cooking", "ingredients": [{"id": "x"}]}))
        dye = {"id": "minecraft:white_dye"}
        broken = {"type": "minecraft:crafting_shapeless", "ingredients": [tag, dye], "result": {"id": "addon:sign"}}
        self.assertEqual([dye], check_mods.unreadable_ingredients(broken))
        self.assertEqual(["#c:rods"], check_mods.unreadable_ingredients(
            {"type": "crafting_shaped", "pattern": ["a"], "key": {"a": "#c:rods"}}))
        off = [{"type": "neoforge:mod_loaded", "modid": "absent"}]
        recipes = {"addon:sign": ("addon", broken), "addon:off": ("addon", {**broken, "neoforge:conditions": off})}
        problems = check_mods.unreadable_recipe_problems(recipes, {"addon"})
        self.assertEqual(1, len(problems), problems)
        self.assertIn('addon\'s recipe addon:sign has the ingredient {"id": "minecraft:white_dye"}', problems[0])

    def test_the_own_mods_recipes_as_its_source_has_them(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name, content in (("pack/recipe/stew.json", '{"type": "crafting_shapeless"}'),
                                  ("pack/recipe/pot/soup.json", '{"type": "addon:cooking"}'),
                                  ("pack/recipe/broken.json", "{"), ("pack/recipe/list.json", "[]"),
                                  ("pack/loot_table/stew.json", "{}")):
                os.makedirs(os.path.dirname(os.path.join(tmp, name)), exist_ok=True)
                with open(os.path.join(tmp, name), "w", encoding="utf-8") as f:
                    f.write(content)
            recipes = {"pack:stew": ("pack-jar", {"type": "old"}), "other:pie": ("other", {})}
            check_mods.read_own_recipes(recipes, tmp, "pack")
            self.assertEqual(recipes, {"pack:stew": ("pack", {"type": "crafting_shapeless"}),
                                       "other:pie": ("other", {}),
                                       "pack:pot/soup": ("pack", {"type": "addon:cooking"})})
        own = {}
        check_mods.read_own_recipes(own)
        self.assertEqual(check_mods.station(own["cosmiocraft:mushroom_stew"][1]), "minecraft:crafting")

    def test_the_lists_of_what_stays_lost(self):
        self.assertEqual(check_mods.accepted_losses("lost_drop", ("table", "item"))[1], [])
        self.assertEqual(check_mods.accepted_losses("lost_recipe", ("recipe",))[1], [])
        self.assertEqual(check_mods.accepted_losses("lost_spawn", ("modifier", "mob")), (set(), []))
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "data-overrides.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[lost_drop]]\ntable = "minecraft:entities/cod"\nitem = "m:bone"\nabout = "Fillets"\n'
                        '[[lost_drop]]\ntable = "minecraft:entities/cod"\nitem = "m:bone"\nabout = "Again"\n'
                        '[[lost_drop]]\ntable = "minecraft:entities/squid"\nitem = "minecraft:ink_sac"\n'
                        '[[lost_recipe]]\nrecipe = "minecraft:eye"\nabout = "Aged"\n'
                        '[[lost_recipe]]\nrecipe = "minecraft:eye"\nabout = "Again"\n[[lost_recipe]]\nabout = "?"\n')
            accepted, problems = check_mods.accepted_losses("lost_drop", ("table", "item"), path)
            self.assertEqual(accepted, {("minecraft:entities/cod", "m:bone")})
            self.assertEqual(len(problems), 2, problems)
            self.assertIn("m:bone of minecraft:entities/cod is listed twice under [[lost_drop]]", problems[0])
            self.assertIn("a [[lost_drop]] entry needs 'table' and 'item' and 'about'", problems[1])
            accepted, problems = check_mods.accepted_losses("lost_recipe", ("recipe",), path)
            self.assertEqual(accepted, {("minecraft:eye",)})
            self.assertEqual(len(problems), 2, problems)
            self.assertIn("minecraft:eye is listed twice under [[lost_recipe]]", problems[0])
            self.assertIn("a [[lost_recipe]] entry needs 'recipe' and 'about'", problems[1])
            missing = check_mods.accepted_losses("lost_drop", ("table", "item"), os.path.join(tmp, "none.toml"))
            self.assertIn("data-overrides.toml", missing[1][0])

    def test_mod_ids_however_the_file_is_written(self):
        self.assertEqual(check_mods.mod_ids_of('modLoader = "javafml"\n[[mods]]\nmodId = "pies"\n[[mods]]\n'
                                               'modId = "tarts"\n'), {"pies", "tarts"})
        # A data pack published as a mod: one line, single quotes.
        self.assertEqual(check_mods.mod_ids_of("mods = [\n\t{ modId = 'mr_pies', version = '1' }\n]\n"), {"mr_pies"})
        self.assertEqual(check_mods.mod_ids_of('this is not TOML [[\nmodId = "pies"\n'), {"pies"})

    def world_of(self, jars):
        """What read_world gathers from jars given as (label, {name: content}), and the mod ids."""
        world, mod_ids = check_mods.new_world(), set()
        for label, files in jars:
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w") as z:
                for name, content in files.items():
                    z.writestr(name, content)
            with zipfile.ZipFile(io.BytesIO(data.getvalue())) as z:
                check_mods.read_world(z, label, world, mod_ids)
        return world, mod_ids

    def test_loot_tables_that_structure_pieces_name(self):
        def text(value):
            raw = value.encode()
            return len(raw).to_bytes(2, "big") + raw

        def piece(*tables):
            # A compound with one text per table, as a chest, a minecart and a vault keep it, and a look-alike.
            names = ["LootTable", "LootTable", "loot_table"]
            body = b"".join(b"\x08" + text(names[i % 3]) + text(table) for i, table in enumerate(tables))
            return b"\x0a\x00\x00" + body + b"\x08" + text("LootTableSeed") + text("pies:not_a_table") + b"\x00"

        self.assertEqual(list(check_mods.named_loot_tables(piece("pies:chests/oven", "chests/simple_dungeon", ""))),
                         ["pies:chests/oven", "minecraft:chests/simple_dungeon"])

        def spawner(ominous, *rewards):
            # A trial spawner's configuration: what it drops while ominous, and a list of rewards with weights. A
            # "data" outside the list is not a reward.
            ejected = b"".join(b"\x08" + text("data") + text(table) + b"\x03" + text("weight") + b"\x00\x00\x00\x01"
                               + b"\x00" for table in rewards)
            return (b"\x0a\x00\x00\x0a" + text("ominous_config")
                    + b"\x08" + text("items_to_drop_when_ominous") + text(ominous)
                    + b"\x09" + text("loot_tables_to_eject") + b"\x0a" + len(rewards).to_bytes(4, "big") + ejected
                    + b"\x00" + b"\x08" + text("data") + text("pies:not_a_reward") + b"\x00")

        self.assertEqual(list(check_mods.named_loot_tables(spawner("pies:spawners/flour", "pies:spawners/keys",
                                                                   "spawners/trial_chamber/consumables"))),
                         ["pies:spawners/flour", "pies:spawners/keys", "minecraft:spawners/trial_chamber/consumables"])
        self.assertEqual(list(check_mods.named_loot_tables(spawner("pies:spawners/flour"))), ["pies:spawners/flour"])
        condition = '{"neoforge:conditions": [{"type": "neoforge:mod_loaded", "modid": "%s"}], "pools": []}'
        inner = io.BytesIO()
        with zipfile.ZipFile(inner, "w") as z:
            z.writestr("data/pies/loot_table/chests/cellar.json", "{}")
        world, mod_ids = self.world_of([
            ("pies", {"META-INF/neoforge.mods.toml": '[[mods]]\nmodId = "pies"\n',
                      "META-INF/jarjar/inner.jar": inner.getvalue(),
                      "data/pies/loot_table/chests/oven.json": "{}",
                      "data/pies/structure/bakery/front.nbt": gzip.compress(piece("pies:chests/oven",
                                                                                 "pies:chests/till")),
                      "data/pies/structure/bakery/back.nbt": piece("pies:chests/till", "pies:chests/cellar",
                                                                   "pies:chests/shelf", "pies:chests/attic"),
                      "data/pies/structure/bakery/yard.nbt": piece("pies:chests/gone")}),
            ("fixes", {"data/pies/loot_table/chests/shelf.json": condition % "pies",
                       "data/pies/loot_table/chests/attic.json": condition % "tarts"})])
        self.assertEqual(mod_ids, {"pies"})
        # The oven and the cellar are there, the shelf's stand-in loads with its mod, the attic's does not.
        problems, missing = check_mods.loot_problems(world, mod_ids, {"pies": {"pies:chests/gone"}})
        self.assertEqual(missing, 3)
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("pies: the structure piece pies:bakery/back names the loot table pies:chests/attic", problems[0])
        self.assertIn("pies:bakery/back and 1 more names the loot table pies:chests/till", problems[1])
        problems, _ = check_mods.loot_problems(world, mod_ids, {
            "pies": {"pies:chests/gone", "pies:chests/till", "pies:chests/attic", "pies:chests/oven"},
            "tarts": {"tarts:chests/tin"}})
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("lists pies:chests/oven for pies, which is no longer missing", problems[0])
        self.assertIn("lists tarts:chests/tin for tarts, which is no longer missing", problems[1])

    def test_the_list_of_missing_loot_tables(self):
        accepted, problems = check_mods.accepted_missing_loot()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "missing-loot.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[accepted]]\nmod = "pies"\ntables = ["pies:chests/gone"]\nabout = "Never generates"\n'
                        '[[accepted]]\nmod = "pies"\ntables = ["pies:chests/old"]\nabout = "Nor this"\n'
                        '[[accepted]]\nmod = "tarts"\ntables = []\nabout = "No tables"\n'
                        '[[accepted]]\nmod = "tarts"\ntables = ["tarts:chests/tin"]\n')
            accepted, problems = check_mods.accepted_missing_loot(path)
            self.assertEqual(accepted, {"pies": {"pies:chests/gone", "pies:chests/old"}})
            self.assertEqual(len(problems), 2, problems)
            self.assertIn("needs 'about', 'mod' and one or more 'tables'", problems[0])
            self.assertIn("missing-loot.toml", check_mods.accepted_missing_loot(os.path.join(tmp, "none.toml"))[1][0])

    def test_data_under_folder_names_the_game_no_longer_reads(self):
        def jars(*given):
            old, read = {}, {}
            for label, files in given:
                data = io.BytesIO()
                with zipfile.ZipFile(data, "w") as z:
                    for name, content in files.items():
                        z.writestr(name, content)
                with zipfile.ZipFile(io.BytesIO(data.getvalue())) as z:
                    check_mods.read_renamed(z, label, old, read)
            return old, read

        inner = io.BytesIO()
        with zipfile.ZipFile(inner, "w") as z:
            z.writestr("data/pies/loot_tables/blocks/tin.json", "{}")
        old, read = jars(
            ("pies", {"META-INF/jarjar/inner.jar": inner.getvalue(),
                      "data/pies/loot_tables/blocks/oven.json": "{}",        # lost
                      "data/pies/loot_tables/blocks/rack.json": "{}",        # the same jar has it under the new name
                      "data/pies/loot_table/blocks/rack.json": "{}",
                      "data/pies/loot_tables/blocks/shelf.json": "{}",       # another jar has it under the new name
                      "data/pies/structures/bakery.nbt": b"\x0a\x00\x00\x00",
                      "data/minecraft/tags/blocks/mineable/axe.json": '{"values": ["pies:rack", "pies:shelf"]}',
                      "data/minecraft/tags/items/planks.json": '{"values": ["pies:board"]}',
                      "data/pies/recipe/tart.json": "{}",                    # not an old name
                      "data/pies/tags/item/crusts.json": '{"values": ["pies:crust"]}'}),
            ("fixes", {"data/pies/loot_table/blocks/shelf.json": "{}",
                       # Tags merge: the copy under the new name has one of the two blocks, and all the planks.
                       "data/minecraft/tags/block/mineable/axe.json":
                           '{"values": [{"id": "pies:rack", "required": false}]}',
                       "data/minecraft/tags/item/planks.json": '{"values": ["pies:board", "minecraft:oak_planks"]}'}))
        self.assertEqual(len(old), 7)
        lost = check_mods.unread_data(old, read)
        self.assertEqual(sorted(lost), ["pies"])
        self.assertEqual(sorted(lost["pies"]), [
            "data/minecraft/tags/blocks/mineable/axe.json", "data/pies/loot_tables/blocks/oven.json",
            "data/pies/loot_tables/blocks/tin.json", "data/pies/structures/bakery.nbt"])
        self.assertIn("the tag lacks pies:shelf", lost["pies"]["data/minecraft/tags/blocks/mineable/axe.json"])
        problems = check_mods.unread_problems(lost, {
            "pies": {"data/pies/structures/bakery.nbt", "data/pies/loot_tables/blocks/tin.json",
                     "data/pies/loot_tables/blocks/rack.json"},
            "tarts": {"data/tarts/recipes/tin.json"}})
        self.assertEqual(len(problems), 4, problems)
        self.assertIn("pies: data/minecraft/tags/blocks/mineable/axe.json is in a folder", problems[0])
        self.assertIn("pies: data/pies/loot_tables/blocks/oven.json is in a folder", problems[1])
        self.assertIn("lists data/pies/loot_tables/blocks/rack.json for pies, which is no longer lost", problems[2])
        self.assertIn("lists data/tarts/recipes/tin.json for tarts, which is no longer lost", problems[3])

    def test_the_list_of_unread_data_files(self):
        accepted, problems = check_mods.accepted_unread()
        self.assertEqual(problems, [])
        self.assertTrue(accepted)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "unread-data.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[[accepted]]\nmod = "pies"\nfiles = ["data/pies/structures/a.nbt"]\nabout = "Unused"\n'
                        '[[accepted]]\nmod = "pies"\nfiles = ["data/pies/recipes/b.json"]\nabout = "Nor this"\n'
                        '[[accepted]]\nmod = "tarts"\nfiles = []\nabout = "No files"\n'
                        '[[accepted]]\nmod = "tarts"\nfiles = ["data/tarts/recipes/tin.json"]\n')
            accepted, problems = check_mods.accepted_unread(path)
            self.assertEqual(accepted, {"pies": {"data/pies/structures/a.nbt", "data/pies/recipes/b.json"}})
            self.assertEqual(len(problems), 2, problems)
            self.assertIn("needs 'about', 'mod' and one or more 'files'", problems[0])
            self.assertIn("unread-data.toml", check_mods.accepted_unread(os.path.join(tmp, "none.toml"))[1][0])

    def test_ores_outside_the_tag_that_veinmine_reads(self):
        def tag(*values):
            return json.dumps({"values": list(values)})
        states = "assets/pies/blockstates/"
        world, _ = self.world_of([
            ("minecraft", {"data/c/tags/block/ores.json": tag("#c:ores/tin", "pies:salt_ore"),
                           "data/c/tags/block/ores/tin.json": tag("pies:tin_ore", "#c:ores")}),
            ("pies", {states + "tin_ore.json": "{}", states + "salt_ore.json": "{}",
                      states + "deepslate_zinc_ore.json": "{}", states + "ore_crusher_block.json": "{}",
                      states + "sugar_rock.json": "{}", states + "bore.json": "{}", states + "explorer.json": "{}",
                      "data/pies/tags/block/ores/sugar.json": tag("pies:sugar_rock", {"id": "tarts:sugar_rock",
                                                                                     "required": False}),
                      "data/pies/tags/block/storage.json": tag("pies:bore")})])
        problems, in_tag = check_mods.ore_problems(world)
        self.assertEqual(in_tag, 2)
        # Named as an ore, or in a tag named for ores; "bore" and "explorer" are neither, and tarts isn't in the set.
        self.assertEqual([p.split(" is named")[0] for p in problems],
                         ["pies: pies:deepslate_zinc_ore", "pies: pies:ore_crusher_block", "pies: pies:sugar_rock"])
        check_mods.NOT_ORES.add("pies:ore_crusher_block")
        try:
            self.assertEqual(len(check_mods.ore_problems(world)[0]), 2)
        finally:
            check_mods.NOT_ORES.discard("pies:ore_crusher_block")
        world, _ = self.world_of([("late", {"data/c/tags/block/ores.json": '{"replace": true, "values": []}'})])
        self.assertEqual(check_mods.tag_blocks(world["tags"], "c:ores"), set())

    def test_a_dimension_keeps_to_its_own_mobs(self):
        def own(biomes_of, mobs_of):
            return json.dumps({"type": "cosmiocraft:own_spawns", "biomes_of": biomes_of, "mobs_of": mobs_of})
        modifiers = "data/cosmiocraft/neoforge/biome_modifier/"
        jars = [("minecraft", {"data/minecraft/dimension/overworld.json": "{}"}),
                ("sky", {"META-INF/neoforge.mods.toml": '[[mods]]\nmodId = "sky"\n',
                         "data/sky/dimension/sky.json": "{}", "data/sky/worldgen/biome/cloud.json": "{}"}),
                ("deep", {"META-INF/neoforge.mods.toml": '[[mods]]\nmodId = "deep"\n',
                          "data/deep/dimension/deep.json": "{}", "data/deep/worldgen/biome/cave.json": "{}"}),
                ("cosmiocraft", {modifiers + "own_spawns_sky.json": own(["sky"], ["sky"]),
                                 modifiers + "scale.json": '{"type": "cosmiocraft:scale_spawns", "factor": 0.5}'})]
        world, mod_ids = self.world_of(jars)
        problems = check_mods.dimension_problems(world, mod_ids)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("deep adds a dimension under deep, and no cosmiocraft:own_spawns biome modifier", problems[0])
        jars[-1][1][modifiers + "own_spawns_deep.json"] = own(["deep", "abyss"], ["deep", "sky", "tide"])
        world, mod_ids = self.world_of(jars)
        problems = check_mods.dimension_problems(world, mod_ids)
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("own_spawns_deep.json: biomes_of names abyss, and the set has no biome of it", problems[0])
        self.assertIn("own_spawns_deep.json: mobs_of names tide, and the set has no mod of that id", problems[1])
        # A dimension that a mod makes in code has no dimension file, only its type.
        jars = [("cells", {"META-INF/neoforge.mods.toml": '[[mods]]\nmodId = "cells"\n',
                           "data/cells/dimension_type/stored.json": "{}",
                           "data/cells/worldgen/biome/stored.json": "{}"}),
                ("cosmiocraft", {modifiers + "scale.json": '{"type": "cosmiocraft:scale_spawns", "factor": 0.5}'})]
        world, mod_ids = self.world_of(jars)
        problems = check_mods.dimension_problems(world, mod_ids)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("cells adds a dimension under cells", problems[0])
        jars[-1][1][modifiers + "own_spawns_cells.json"] = own(["cells"], ["cells"])
        world, mod_ids = self.world_of(jars)
        self.assertEqual(check_mods.dimension_problems(world, mod_ids), [])

    def test_recipes_are_read_from_a_jar_and_the_jars_in_it(self):
        inner = io.BytesIO()
        with zipfile.ZipFile(inner, "w") as z:
            z.writestr("META-INF/neoforge.mods.toml", '[[mods]]\nmodId = "inner"\n')
            z.writestr("data/inner/recipe/tools/hoe.json", json.dumps(shapeless(["m:iron"], "inner:hoe")))
        outer = io.BytesIO()
        with zipfile.ZipFile(outer, "w") as z:
            z.writestr("META-INF/neoforge.mods.toml", 'modLoader = "javafml"\n[[mods]]\n  modId = "outer"\n')
            z.writestr("META-INF/jarjar/inner-1.0.jar", inner.getvalue())
            z.writestr("data/outer/recipe/table.json", json.dumps(shapeless(["m:planks"], "outer:table")))
            z.writestr("data/outer/recipe/broken.json", "{")
            z.writestr("data/outer/advancement/recipes/table.json", "{}")
        recipes, mod_ids = {}, set()
        with zipfile.ZipFile(outer) as z:
            check_mods.read_recipes(z, "outer-mod", recipes, mod_ids)
        self.assertEqual(mod_ids, {"inner", "outer"})
        self.assertEqual(sorted(recipes), ["inner:tools/hoe", "outer:table"])
        self.assertEqual(recipes["inner:tools/hoe"][0], "outer-mod")


class DashboardProblemCodes(unittest.TestCase):
    def test_codes_are_read_from_the_first_argument(self):
        source = """
            throw new RequestError("backup.busy", "A backup, already (in progress).");
            throw new RequestError(ban && isAddress(a) ? "address.ipv6" : "address.invalid",
                ban ? "The game's \\"bans\\" apply." : "Not an address: " + a, "address", a);
            send(x, 404, new Problem("icon.missing", "No server icon.").toJson());
            throw new RconException(
                "rcon.refused", "The server refused: wrong.password");
            this(new Problem(code, english, values));
            lastError = new RequestError(Problem.of(e));
            new Other("not.a.problem", "x");
        """
        self.assertEqual(build_dashboard.problem_codes(source),
                         {"backup.busy", "address.ipv6", "address.invalid", "icon.missing", "rcon.refused"})

    def test_codes_and_texts_are_compared(self):
        with tempfile.TemporaryDirectory() as tmp:
            java, texts = os.path.join(tmp, "src"), os.path.join(tmp, "texts")
            os.makedirs(java)
            os.makedirs(texts)
            with open(os.path.join(java, "A.java"), "w", encoding="utf-8") as f:
                f.write('throw new Problem("a.known", "Known."); throw new Problem("a.new", "New.");\n'
                        'throw new Problem("a.link", "Answers a link.");')
            with open(os.path.join(texts, "en.js"), "w", encoding="utf-8") as f:
                f.write("export default {\n  title: 'Dashboard',\n  problems: {\n    'a.known': 'Known.',\n"
                        "    'a.gone': (a) => `Gone: ${a.detail}`,\n  },\n};\n")
            check = lambda no_text: build_dashboard.check_problem_codes(java, texts, no_text)
            problems = check({"a.link": "answers a link"})
            self.assertEqual(len(problems), 2, problems)
            self.assertIn("A.java: the problem a.new has no text", problems[0])
            self.assertIn("problems.a.gone is the text of a problem the Java code doesn't have", problems[1])
            # The list of codes without a text names only codes that exist and have none.
            problems = check({"a.link": "", "a.new": "", "a.known": "", "a.other": ""})
            self.assertEqual(len(problems), 3, problems)
            self.assertIn("NO_PAGE_TEXT names a.known, which has a text in en.js", problems[1])
            self.assertIn("NO_PAGE_TEXT names a.other, which the Java code doesn't have", problems[2])

    def test_the_dashboard_has_a_text_for_every_problem(self):
        self.assertEqual(build_dashboard.check_problem_codes(), [])
        unlisted = build_dashboard.check_problem_codes(no_text={})
        self.assertEqual(len(unlisted), len(build_dashboard.NO_PAGE_TEXT), unlisted)

    def test_routes_are_read_from_the_pages_and_the_dashboard(self):
        page = """
            const state = await get('state');
            await post(`players/${name}/ban`, { reason });
            const log = await getText(`crash/${file}`);
            await postFile('icon', file, type);
            const kind = headers.get('content-type'); map.get('x'); forget('y');
        """
        self.assertEqual(build_dashboard.page_routes(page),
                         {("GET", "state"), ("POST", "players"), ("GET", "crash"), ("POST", "icon")})
        java = """
            if (route.equals("session") && method.equals("GET")) {
            switch (method + " " + route.replaceAll("/.*", "")) {
                case "POST logout" -> {
                case "GET state", "GET overview" -> send(x, 200, state());
        """
        self.assertEqual(build_dashboard.answered_routes(java),
                         {("GET", "session"), ("POST", "logout"), ("GET", "state")})

    def test_pages_and_routes_are_compared(self):
        with tempfile.TemporaryDirectory() as tmp:
            pages = os.path.join(tmp, "js")
            os.makedirs(os.path.join(pages, "pages"))
            web = os.path.join(tmp, "Web.java")
            with open(web, "w", encoding="utf-8") as f:
                f.write('case "GET state" -> a();\ncase "POST console" -> b();\ncase "POST console/choices" -> c();\n')
            with open(os.path.join(pages, "pages", "console.js"), "w", encoding="utf-8") as f:
                f.write("await get('state'); await post('console', {}); await post('choices', {});\n")
            problems = build_dashboard.check_routes(web, pages)
            self.assertEqual(len(problems), 2, problems)
            self.assertIn('the case "POST console/choices" is never reached', problems[0])
            self.assertIn('pages/console.js: the page asks for "POST choices", which Web.java doesn\'t answer',
                          problems[1])

    def test_the_dashboard_answers_every_route_its_pages_ask_for(self):
        self.assertEqual(build_dashboard.check_routes(), [])

    def test_a_style_sheets_rules_are_read_with_those_inside_a_media_rule(self):
        css = """
            /* .gone { position: absolute; } */
            .a, .b .c { color: red; }
            @media (max-width: 40rem) { .d { position: fixed; } .e > .f { top: 0; } }
            @font-face { font-family: X; }
        """
        self.assertEqual([selector for selector, body in build_dashboard.style_rules(css)],
                         [".a, .b .c", ".d", ".e > .f"])

    def test_the_classes_a_script_gives_its_elements(self):
        page = """
            h('span', { class: 'mono faint session' }, text);
            h('li', { class: on ? 'row on' : 'row', title: 'not a class' }, x);
            h('b', { class: `sq sq-${kind} ${big ? 'big' : ''}`, id: 'no' });
            h('tr', { class: [opened ? 'open' : '', late ? 'late' : ''].join(' ') }, cells);
            el.className = 'a b'; other = 'c';
            el.classList.toggle('shown', isShown); call('stray');
            if (x.class === 'no') y();
        """
        self.assertEqual(build_dashboard.given_classes(page),
                         {"mono", "faint", "session", "row", "on", "sq", "big", "open", "late", "a", "b", "shown"})

    def test_a_bare_rule_that_draws_two_scripts_parts_out_of_their_place_is_found(self):
        pages = {"pages/activity.js": "h('span', { class: 'session', style: bar });\n"
                                      "h('span', { class: 'visually-hidden' }, a);\n",
                 "pages/logbook.js": "h('span', { class: 'mono faint session' }, played);\n"
                                     "h('span', { class: 'visually-hidden' }, b); h('i', { class: 'tip' });\n"}
        hidden = ".visually-hidden { position: absolute; width: 1px; }\n"
        problems = build_dashboard.check_styles(
            {"style.css": hidden + ".session { position: absolute; top: 3px; }\n.online .session { font-size: 13px; }\n"
                                   ".tip { position: fixed; }\n"}, pages)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("style.css: the rule for .session takes a part out of the flow (position: absolute)", problems[0])
        self.assertIn("pages/activity.js and pages/logbook.js give that name", problems[0])
        self.assertEqual(build_dashboard.check_styles(
            {"style.css": hidden + ".track .session { position: absolute; }\n.session { color: red; }\n"}, pages), [])
        stale = build_dashboard.check_styles({"style.css": ".visually-hidden { width: 1px; }\n"}, pages)
        self.assertEqual(len(stale), 1, stale)
        self.assertIn("ANY_PART names visually-hidden", stale[0])

    def test_no_rule_of_the_dashboards_styles_reaches_two_parts(self):
        self.assertEqual(build_dashboard.check_styles(), [])

    def test_a_comment_that_lost_its_method_is_found(self):
        with tempfile.TemporaryDirectory() as folder:
            with open(os.path.join(folder, "Page.java"), "w", encoding="utf-8") as f:
                f.write("class Page {\n    /** Of b. */\n    /** Of a. */\n    void a() { }\n\n    /* Plain. */\n"
                        "    /** Of b. */\n    void b() { }\n}\n")
            problems = build_dashboard.check_comments([folder])
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("Page.java, line 2", problems[0])
        self.assertEqual(build_dashboard.check_comments(), [])

    def test_a_text_no_page_shows_is_found(self):
        page = """
            const W = t.world;
            const F = t.health.files;
            h('p', null, W.title, t.common.cancel.length, F[status]);
            choices(input, { texts: C });
        """
        self.assertEqual(build_dashboard.shown_texts(page),
                         {"world.title", "common.cancel.length", "health.files"})
        with tempfile.TemporaryDirectory() as tmp:
            texts, pages = os.path.join(tmp, "texts"), os.path.join(tmp, "js")
            os.makedirs(texts)
            os.makedirs(pages)
            with open(os.path.join(texts, "en.js"), "w", encoding="utf-8") as f:
                f.write("export default {\n  common: { cancel: 'Cancel', yes: 'Yes' },\n  world: { title: 'World' },\n"
                        "  health: { files: { absent: 'Absent', fresh: 'Fresh' } },\n};\n")
            with open(os.path.join(pages, "world.js"), "w", encoding="utf-8") as f:
                f.write(page)
            problems = build_dashboard.check_unused(texts, pages)
            self.assertEqual(len(problems), 1, problems)
            self.assertIn("en.js: common.yes is a text no page shows", problems[0])
        self.assertEqual(build_dashboard.check_unused(), [])

    def test_a_name_a_page_script_never_defines_is_found(self):
        eslint = os.path.join(ROOT, "app", "node_modules", "eslint", "bin", "eslint.js")
        if not shutil.which("node") or not os.path.isfile(eslint):
            self.skipTest("the app's packages are not installed (npm ci in app/)")
        with tempfile.TemporaryDirectory() as tmp:
            pages = os.path.join(tmp, "js")
            os.makedirs(os.path.join(pages, "pages"))
            with open(os.path.join(pages, "ui.js"), "w", encoding="utf-8") as f:
                f.write("export const h = (tag) => document.createElement(tag);\n")
            with open(os.path.join(pages, "pages", "logbook.js"), "w", encoding="utf-8") as f:
                f.write("import { h } from '../ui.js';\n"
                        "export const row = (p) => { const a = h('a'); a.href = playerHash(p.name); return a; };\n")
            problems = build_dashboard.check_names(pages)
            self.assertEqual(len(problems), 1, problems)
            self.assertIn("pages/logbook.js:2: 'playerHash' is not defined.", problems[0])
        self.assertEqual(build_dashboard.check_names(), [])


class FakeBook:
    def __init__(self, claims=(), no_quests=None):
        self.claims = list(claims)
        self.no_quests = no_quests or {}

    def references(self):
        return []

    def mod_claims(self):
        return [("quests/chapters/guns.toml", slug) for slug in self.claims]


class QuestChecks(unittest.TestCase):
    def test_only_mods_are_read(self):
        self.assertEqual([m["slug"] for m in check_quests.server_set(base_mods())],
                         ["timeless-and-classics-zero", "worldgen"])

    def test_coverage(self):
        mods = base_mods()
        covered = ["sodium", "iris", "timeless-and-classics-zero", "colorwheel", "worldgen"]
        problems = check_quests.check_coverage(FakeBook(covered), check_quests.Index(), mods)
        # A gun pack needs a quest (or a reason); a shader pack needs neither.
        self.assertEqual(len(problems), 1)
        self.assertIn("tacz-extra-guns", problems[0])
        self.assertEqual(check_quests.check_coverage(FakeBook(covered + ["tacz-extra-guns"]), check_quests.Index(),
                                                     mods), [])

    def test_gun_packs_inside_a_jar(self):
        # TaCZ loads the data/ folder of a gun pack inside a jar (and of each overlay in it) like a data pack.
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            pack = "assets/guns/custom/default_pack/"
            z.writestr(pack + "gunpack.meta.json", "{}")
            z.writestr(pack + "data/guns/advancement/old_layout.json", "{}")
            z.writestr(pack + "compat_1_21_1/data/guns/advancement/first_gun.json", "{}")
            z.writestr(pack + "assets/guns/lang/en_us.json", '{"item.guns.not_read": "Not read"}')
            z.writestr("data/guns/advancement/root.json", "{}")
            z.writestr("assets/elsewhere/data/guns/advancement/not_a_pack.json", "{}")
        index = check_quests.Index()
        with zipfile.ZipFile(buf) as z:
            index.read_jar(z, "guns")
        self.assertEqual(index.ids["advancement"], {"guns:root", "guns:old_layout", "guns:first_gun"})

    def test_a_quest_item_needs_a_recipe_loot_or_a_named_source(self):
        names = ("made", "dropped", "tagged", "added", "caught", "sold")
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            z.writestr("assets/m/lang/en_us.json", json.dumps({f"item.m.{name}": name for name in names}))
            z.writestr("data/m/recipe/made.json", '{"type": "crafting_shapeless", "result": {"id": "m:made"}}')
            z.writestr("data/m/loot_table/chests/a.json", json.dumps({"pools": [{"entries": [
                {"type": "minecraft:item", "name": "m:dropped"}, {"type": "minecraft:tag", "name": "m:loot"}]}]}))
            z.writestr("data/m/tags/item/loot.json", '{"values": ["#m:inner"]}')
            z.writestr("data/m/tags/item/inner.json", '{"values": ["m:tagged", {"id": "m:other", "required": false}]}')
            z.writestr("data/m/loot_modifiers/add.json", '{"type": "m:add", "item": "m:added"}')
            z.writestr("data/m/recipe/broken.json", "{")
            # A file in the folder of older versions is not loaded, so what it gives is not counted.
            z.writestr("data/m/recipes/old.json", '{"type": "crafting_shapeless", "result": {"id": "m:sold"}}')
        index = check_quests.Index()
        with zipfile.ZipFile(buf) as z:
            index.read_jar(z, "m")
        index.finish()
        self.assertEqual(index.recipes, {"m:made", "m:broken"})
        self.assertEqual(index.obtainable(), {"m:made", "m:dropped", "m:tagged", "m:other", "m:added"})

        def book(*items):
            tasks = [types.SimpleNamespace(kind="item", value=item) for item in items]
            tasks.append(types.SimpleNamespace(kind="item", value="#m:loot"))
            tasks.append(types.SimpleNamespace(kind="kill", value="m:sold"))
            quest = types.SimpleNamespace(key="q", tasks=tasks)
            return types.SimpleNamespace(chapters=[types.SimpleNamespace(key="c", quests=[quest])])

        every = [f"m:{name}" for name in names]
        asked, problems = check_quests.check_obtainable(book(*every), index, {"m:caught": "caught with a net"})
        self.assertEqual(asked, 6)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("c.q: no recipe makes m:sold", problems[0])
        # The list names only what needs it: an item with a recipe, or one no quest asks for, is a problem too.
        _, problems = check_quests.check_obtainable(book("m:made"), index, {"m:made": "x", "m:caught": "y"})
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("no quest asks for m:caught", problems[0])
        self.assertIn("m:made has a recipe or loot now", problems[1])

    def test_the_tools_a_loot_condition_asks_for(self):
        def tool(**predicate):
            return {"condition": "minecraft:match_tool", "predicate": predicate}
        silk = tool(predicates={"minecraft:enchantments": [{"enchantments": "minecraft:silk_touch"}]})
        knife, shears = tool(items="#m:knives"), tool(items=["minecraft:shears"])
        killer = {"condition": "minecraft:entity_properties", "entity": "attacker",
                  "predicate": {"equipment": {"mainhand": {"items": "#m:knives"}}}}
        burning = {"condition": "minecraft:entity_properties", "entity": "this", "predicate": {"flags": {}}}
        chance = {"condition": "minecraft:random_chance", "chance": 0.5}
        needed = check_quests.tools_needed
        self.assertEqual(needed(knife), {"#m:knives"})
        self.assertEqual(needed([chance, killer]), {"#m:knives"})
        self.assertEqual(needed(tool(tag="m:old_knives")), {"#m:old_knives"})
        self.assertEqual(needed(tool()), {"a certain tool"})
        self.assertEqual(needed({"condition": "minecraft:any_of", "terms": [shears, silk]}),
                         {"minecraft:shears", "minecraft:silk_touch"})
        self.assertEqual(needed({"condition": "minecraft:all_of", "terms": [chance, silk]}), {"minecraft:silk_touch"})
        # No tool: one of the ways holds without it, the condition is turned around, or it is about the mob itself.
        for free in ({"condition": "minecraft:any_of", "terms": [shears, chance]}, burning, chance, None, [],
                     {"condition": "minecraft:inverted", "term": silk},
                     {"condition": "minecraft:entity_properties", "entity": "attacker", "predicate": {"type": "m:x"}}):
            self.assertEqual(needed(free), frozenset(), free)

    def test_what_a_recipe_takes_slot_by_slot(self):
        slots = lambda recipe: sorted(sorted(slot) for slot in check_quests.recipe_slots(recipe))
        self.assertEqual(slots({"type": "minecraft:crafting_shaped", "pattern": ["ab"], "result": {"id": "m:made"},
                                "key": {"a": {"item": "m:a"}, "b": [{"item": "m:b"}, {"tag": "m:bs"}]}}),
                         [["#m:bs", "m:b"], ["m:a"]])
        self.assertEqual(slots({"ingredients": [{"item": "m:a"}, [{"item": "m:b"}, {"item": "m:c"}], {"item": "m:d"}],
                                "tool": {"tag": "m:knives"}, "result": [{"item": {"id": "m:made"}}]}),
                         [["#m:knives"], ["m:a"], ["m:b", "m:c"], ["m:d"]])
        self.assertEqual(slots({"ingredient": [{"item": "m:a"}, {"item": "m:b"}], "result": {"id": "m:made"}}),
                         [["m:a", "m:b"]])
        self.assertEqual(slots({"ingredients": [{"type": "neoforge:compound", "children": [{"item": "m:a"},
                                                                                          {"tag": "m:as"}]},
                                                {"fluid": "m:milk", "amount": 250}], "results": [{"id": "m:made"}]}),
                         [["#m:as", "m:a"]])
        self.assertEqual(slots(None), [])

    def test_quest_items_that_need_a_tool_in_hand(self):
        def drop(name, *conditions, kind="minecraft:item"):
            return {"pools": [{"entries": [{"type": kind, "name": name, "conditions": list(conditions)}]}]}

        def recipe(result, *slots):
            return {"type": "m:cooking", "ingredients": [s if isinstance(s, list) else {"item": s} for s in slots],
                    "result": {"id": result}}
        knife = {"condition": "minecraft:match_tool", "predicate": {"items": "#m:knives"}}
        silk = {"condition": "minecraft:match_tool",
                "predicate": {"predicates": {"minecraft:enchantments": [{"enchantments": "minecraft:silk_touch"}]}}}
        files = {
            "loot_table/entities/squid.json": {"pools": [{"conditions": [knife], "entries": [
                {"type": "minecraft:item", "name": "m:tentacles"}, {"type": "minecraft:item", "name": "m:ham"}]}]},
            "loot_table/chests/butcher.json": drop("m:ham"),
            "loot_table/blocks/egg.json": drop("m:egg", silk),
            "loot_table/blocks/moss.json": drop("m:mosses", silk, kind="minecraft:tag"),
            "tags/item/mosses.json": {"values": ["m:moss", "m:lichen"]},
            "loot_table/blocks/lichen.json": drop("m:lichen"),
            "loot_modifiers/gristle.json": {"type": "m:add", "conditions": [knife], "item": "m:gristle"},
            "loot_modifiers/straw.json": {"type": "m:add", "conditions": [knife], "item": "m:straw"},
            "recipe/rings.json": recipe("m:rings", "m:tentacles", "m:flour"),
            "recipe/platter.json": recipe("m:platter", "m:rings", "m:gristle"),
            "recipe/stew.json": recipe("m:stew", [{"item": "m:tentacles"}, {"item": "m:ham"}]),
            "recipe/straw.json": recipe("m:straw", "m:wheat"),
            "recipe/bale.json": recipe("m:bale", "m:straw"),
            "recipe/gristle_block.json": recipe("m:gristle_block", "m:gristle"),
            "recipe/gristle.json": recipe("m:gristle", "m:gristle_block"),
            # Each made only from the other, with a source the files don't show.
            "recipe/honey_block.json": recipe("m:honey_block", "m:honey_bottle"),
            "recipe/honey_bottle.json": recipe("m:honey_bottle", "m:honey_block"),
            "recipe/cake.json": recipe("m:cake", "m:honey_bottle", "m:milk")}
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            for name, content in files.items():
                z.writestr("data/m/" + name, json.dumps(content))
        index = check_quests.Index()
        with zipfile.ZipFile(buf) as z:
            index.read_jar(z, "m")
        index.finish()
        bound = index.tool_bound()
        self.assertEqual(bound, {
            "m:tentacles": {"m:tentacles": {"#m:knives"}}, "m:rings": {"m:tentacles": {"#m:knives"}},
            "m:egg": {"m:egg": {"minecraft:silk_touch"}}, "m:moss": {"m:moss": {"minecraft:silk_touch"}},
            "m:gristle": {"m:gristle": {"#m:knives"}}, "m:gristle_block": {"m:gristle": {"#m:knives"}},
            "m:platter": {"m:tentacles": {"#m:knives"}, "m:gristle": {"#m:knives"}}})
        self.assertNotIn("m:egg", index.tool_bound({"m:egg": "a tortoise lays it"}))

        def book(*items):
            quests = [types.SimpleNamespace(key=f"q{i}", tasks=[types.SimpleNamespace(kind="item", value=item)])
                      for i, item in enumerate(items)]
            quests.append(types.SimpleNamespace(key="kill", tasks=[types.SimpleNamespace(kind="kill", value="m:egg")]))
            return types.SimpleNamespace(chapters=[types.SimpleNamespace(key="c", quests=quests)])

        asking = book("m:egg", "m:platter", "m:stew", "m:bale", "m:cake", "#m:mosses", "m:rings")
        problems = check_quests.check_tool_drops(asking, index, {}, {"c.q6": "The text names the knife"})
        self.assertEqual(len(problems), 2, problems)
        self.assertEqual(problems[0], "c.q0: m:egg drops only with minecraft:silk_touch in hand: say so in the "
                                      "quest's text, then name the quest in pack/quests/tool-drops.toml")
        self.assertIn("c.q1: m:platter is made only from m:gristle, which drops only with #m:knives in hand and "
                      "m:tentacles, which drops only with #m:knives in hand: say so", problems[1])
        problems = check_quests.check_tool_drops(book("m:stew"), index, {}, {"c.q0": "x", "c.gone": "y"})
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("c.gone asks for no item that needs a tool in hand", problems[0])
        self.assertIn("c.q0 asks for no item that needs a tool in hand", problems[1])
        self.assertEqual(check_quests.check_tool_drops(None, index, {}, {}), [])

    def test_the_list_of_quests_that_need_a_tool(self):
        quests, problems = check_quests.tool_drop_quests()
        self.assertEqual(problems, [])
        self.assertTrue(quests)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "tool-drops.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[quests]\n"c.a" = ""\n"c.b" = "The text names the knife"\n')
            quests, problems = check_quests.tool_drop_quests(path)
            self.assertEqual(sorted(quests), ["c.a", "c.b"])
            self.assertEqual(len(problems), 1)
            self.assertIn("c.a: say what the quest's text tells about the tool", problems[0])
            self.assertIn("tool-drops.toml", check_quests.tool_drop_quests(os.path.join(tmp, "none.toml"))[1][0])

    def test_the_pack_names_a_source_for_each_listed_item(self):
        sources, problems = check_quests.item_sources()
        self.assertEqual(problems, [])
        self.assertTrue(sources)
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "item-sources.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write('[items]\n"m:a" = ""\n"m:b" = "from a chest"\n')
            sources, problems = check_quests.item_sources(path)
            self.assertEqual(sorted(sources), ["m:a", "m:b"])
            self.assertEqual(len(problems), 1)
            self.assertIn("m:a: say where players get it", problems[0])
            self.assertIn("item-sources.toml", check_quests.item_sources(os.path.join(tmp, "missing.toml"))[1][0])


class Docs(unittest.TestCase):
    def test_sections(self):
        text = make_docs.mods_markdown(manifest(base_mods()))
        self.assertIn("## Shader Packs (1)", text)
        self.assertIn("## Gun Packs (1)", text)
        self.assertIn("## With an Optional Extra (1)", text)
        self.assertIn("| [Colorwheel](https://modrinth.com/mod/colorwheel) | 1.0 | Iris |", text)
        players_only = text.split("## In Players' Games Only")[1].split("##")[0]
        self.assertIn("Sodium", players_only)
        self.assertNotIn("Colorwheel", players_only)
        self.assertIn("It also ships 1 shader pack and 1 gun pack.", text)
        self.assertIn("A player downloads 2 mods and 1 gun pack", text)

    def test_real_pack(self):
        text = make_docs.mods_markdown(read_json("pack", "mods.json"))
        self.assertIn("## With an Optional Extra", text)
        self.assertIn("[Colorwheel](https://modrinth.com/mod/colorwheel)", text)


class ShortChangelog(unittest.TestCase):
    PAGE = "https://github.com/Owner/pack/releases/tag/"
    SHORT = "\n".join([
        "# Changes in Short", "", "- **Added** is new: this line explains the list and is no change.", "",
        "## The Pack", "", "### Pack 1.2.0 (2026-12-31)", "", "With the mod 0.3.0.", "",
        "- **Added** (Players): A new chapter with 27 quests. [1.2.0]",
        "- **Fixed** (Servers): A rollback undoes the update before it, which runs on over",
        "  a second line. [1.2.0]", "",
        "### Pack 1.1.0 (2026-12-01)", "", "- **Removed** (Contributors): A tool nothing ran. [1.1.0]", "",
        "## The App", "", "### App 0.2.0 (2026-12-30)", "", "- **Changed** (App): Home opens sooner. [app 0.2.0]", "",
        f"[1.2.0]: {PAGE}v1.2.0", f"[1.1.0]: {PAGE}v1.1.0", f"[app 0.2.0]: {PAGE}app-v0.2.0", ""])
    PACK = ("# Changelog\n\n## [Unreleased]\n\n## [1.2.0] - 2026-12-31\n\n## [1.1.0] - 2026-12-01\n\n"
            "## [1.0.0] - 2026-11-01\n")
    APP = "# Changelog\n\n## [0.2.0] - 2026-12-30\n\n## [0.1.0] - 2026-11-02\n"

    def read(self, short=None, pack=None, app=None):
        files = {"docs/changes.md": short or self.SHORT, "CHANGELOG.md": pack or self.PACK,
                 "app/CHANGELOG.md": app or self.APP}
        return files.__getitem__

    def test_the_repository_s_list_is_in_order(self):
        def read(path):
            with open(os.path.join(ROOT, *path.split("/")), encoding="utf-8") as f:
                return f.read()

        self.assertEqual(changes.problems(read), [])
        sections, _ = changes.parse(read(changes.FILE))
        self.assertGreater(len(sections), 20)
        # README.md shows the newest release of the pack and of the app as the list has them.
        self.assertEqual(make_docs.readme_with_changes(read("README.md"), read(changes.FILE)), read("README.md"))

    def test_sections_and_lines(self):
        sections, problems = changes.parse(self.SHORT)
        self.assertEqual(problems, [])
        self.assertEqual([(s["kind"], s["version"], s["date"], len(s["lines"])) for s in sections],
                         [("pack", "1.2.0", "2026-12-31", 2), ("pack", "1.1.0", "2026-12-01", 1),
                          ("app", "0.2.0", "2026-12-30", 1)])
        self.assertEqual(sections[0]["note"], ["With the mod 0.3.0."])
        self.assertEqual(sections[0]["lines"][1], (
            "Fixed", "Servers", "A rollback undoes the update before it, which runs on over a second line."))
        # The releases before the list's first one are in the changelogs alone.
        self.assertEqual(changes.problems(self.read()), [])

    def test_a_line_of_another_form(self):
        for good, bad, says in (
                ("**Added** (Players)", "**New** (Players)", "the mark is one of"),
                ("**Added** (Players)", "**Added** (Everyone)", "a change is for one of"),
                ("**Added** (Players)", "**Added** (App)", "App is for the app's releases"),
                ("**Changed** (App)", "**Changed** (Players)", "App is for the app's releases"),
                ("27 quests. [1.2.0]", "27 quests [1.2.0]", "ends with a full stop"),
                ("27 quests. [1.2.0]", "27 quests. [1.1.0]", "ends with its release's reference, [1.2.0]"),
                ("27 quests. [1.2.0]", "27 quests.", "a line is '- **Mark** (For): One sentence. [reference]'"),
                ("### Pack 1.1.0 (2026-12-01)", "### 1.1.0", "a release's heading is"),
                ("### App 0.2.0 (2026-12-30)", "### Pack 0.2.0 (2026-12-30)", "stands under '## The Pack'")):
            self.assertIn(good, self.SHORT)
            problems = changes.parse(self.SHORT.replace(good, bad))[1]
            self.assertTrue(any(says in problem for problem in problems), (bad, problems))
        outside = self.SHORT.replace("### Pack 1.2.0 (2026-12-31)\n\nWith the mod 0.3.0.\n\n", "")
        self.assertTrue(any("under no release's heading" in problem for problem in changes.parse(outside)[1]))

    def test_the_list_follows_the_changelogs(self):
        def problems(**files):
            return changes.problems(self.read(**files))

        newer = self.PACK.replace("## [1.2.0]", "## [1.3.0] - 2027-01-02\n\n## [1.2.0]")
        self.assertEqual(problems(pack=newer), [
            "docs/changes.md: CHANGELOG.md has 1.3.0 of 2027-01-02, which has no section "
            "'### Pack 1.3.0 (2027-01-02)'"])
        self.assertEqual(problems(app=self.APP.replace("2026-12-30", "2026-12-29")), [
            "docs/changes.md: App 0.2.0 is of 2026-12-29 in app/CHANGELOG.md, not of 2026-12-30"])
        self.assertEqual(problems(pack=self.PACK.replace("## [1.1.0] - 2026-12-01\n\n", "")), [
            "docs/changes.md: Pack 1.1.0 is no dated section of CHANGELOG.md"])
        swapped = self.SHORT.replace("### Pack 1.2.0", "### Pack 9.9.9").replace("### Pack 1.1.0", "### Pack 1.2.0") \
            .replace("### Pack 9.9.9", "### Pack 1.1.0")
        self.assertIn("docs/changes.md: the releases under '## The Pack' stand newest first, each once",
                      problems(short=swapped))
        self.assertEqual(problems(short=self.SHORT.replace(f"[1.1.0]: {self.PAGE}v1.1.0", "")), [
            "docs/changes.md: Pack 1.1.0 needs the link reference '[1.1.0]: "
            "https://github.com/OWNER/NAME/releases/tag/v1.1.0' at the end"])
        self.assertIn("docs/changes.md: no release under '## The App'",
                      problems(short=self.SHORT.split("## The App")[0]))
        self.assertTrue(changes.has_section(self.SHORT, "pack", "1.2.0", "2026-12-31"))
        self.assertFalse(changes.has_section(self.SHORT, "pack", "1.2.0", "2026-12-30"))
        self.assertFalse(changes.has_section(self.SHORT, "app", "1.2.0", "2026-12-31"))

    def test_the_block_in_the_readme(self):
        block = changes.readme_block(self.SHORT)
        self.assertEqual(block.split("\n"), [
            changes.BLOCK_START, "", "### Pack 1.2.0 (2026-12-31)", "", "With the mod 0.3.0.", "",
            "- **Added** (Players): A new chapter with 27 quests. [1.2.0]",
            "- **Fixed** (Servers): A rollback undoes the update before it, which runs on over a second line. [1.2.0]",
            "", "### App 0.2.0 (2026-12-30)", "", "- **Changed** (App): Home opens sooner. [app 0.2.0]", "",
            f"[1.2.0]: {self.PAGE}v1.2.0", f"[app 0.2.0]: {self.PAGE}app-v0.2.0", "", changes.BLOCK_END])
        readme = f"# Pack\n\n## Changelog\n\n{changes.BLOCK_START}\nold\n{changes.BLOCK_END}\n\n## License\n"
        written = make_docs.readme_with_changes(readme, self.SHORT)
        self.assertEqual(written, f"# Pack\n\n## Changelog\n\n{block}\n\n## License\n")
        self.assertEqual(make_docs.readme_with_changes(written, self.SHORT), written)
        with self.assertRaises(SystemExit):
            make_docs.readme_with_changes("# Pack\n", self.SHORT)
        long = changes.bullet("Changed", "Players", "word " * 40 + "end.", "1.2.0").split("\n")
        self.assertTrue(all(len(line) <= changes.WIDTH for line in long) and long[1].startswith("  "))


def other(kind="json", **more):
    """A settings.json "client_other" entry that passes."""
    s = ({"format": "json", "file": "config/Veinminer/settings.json", "path": ["metrics"], "value": "false",
          "why": "No usage figures."} if kind == "json" else
         {"format": "lines", "file": "config/badoptimizations.txt", "key": "enable_sky_color_caching",
          "separator": ": ", "value": "false", "why": "ATMOSPHERICS sets the sky color."})
    s.update(more)
    return s


class OtherSettings(unittest.TestCase):
    def problems(self, *entries, side="client_other"):
        return build_release.settings_problems({"client": [], "server": [], side: list(entries)})

    def test_good_entries_pass(self):
        self.assertEqual(self.problems(other(), other("lines")), [])
        self.assertEqual(self.problems(other(path=["client", "allow"], value='{"a": [1, "b"]}')), [])

    def test_the_real_settings_pass(self):
        self.assertEqual(build_release.settings_problems(read_json("pack", "settings.json")), [])

    def test_quoted_toml_names(self):
        entry = {"file": "config/aether-startup.toml", "section": "Gui", "key": '"Enables random trivia"',
                 "value": "false", "why": "One tip line."}
        for side in ("client", "server"):
            self.assertEqual(self.problems(entry, side=side), [])
            for key in ('"a\\"b"', '"a"b"', '""', '"tab\there"', "two words"):
                self.assertTrue(self.problems(dict(entry, key=key), side=side), key)
            for section in ('"Portal Settings"', 'common."Portal Settings"', '"Portal Settings".fire'):
                self.assertEqual(self.problems(dict(entry, section=section), side=side), [])
            for section in ("Portal Settings", '"Portal Settings', '""', '"a".', '"a""b"', "a..b"):
                self.assertTrue(self.problems(dict(entry, section=section), side=side), section)

    def test_json_rules(self):
        for bad in (other(format="yaml"), other(file="config/a.json5"), other(file="../a.json"), other(path=[]),
                    other(path="metrics"), other(path=["a", ""]), other(path=['a"b']), other(path=["a\\b"]),
                    other(path=["caf\u00e9"]), other(value="yes"), other(value="tr\tue"),
                    other(why=" ")):
            self.assertTrue(self.problems(bad), bad)
        self.assertTrue(any("listed twice" in p for p in self.problems(other(), other(value="true"))))
        self.assertEqual(self.problems(other(path=["Some Key", "a-b.c"])), [])
        self.assertTrue(self.problems(other("lines", file="server.properties", separator="="), side="server_other"))

    def test_lines_rules(self):
        for bad in (other("lines", file="config/a.toml"), other("lines", key="two words"), other("lines", key="#a"),
                    other("lines", separator=" - "), other("lines", separator="\t="), other("lines", value=" x"),
                    other("lines", value="a\nb")):
            self.assertTrue(self.problems(bad), bad)

    def test_ini_rules(self):
        ini = {"format": "ini", "file": "config/jei/client/default/jei-client.ini", "section": "search",
               "key": "tooltipSearchMode", "value": "DISABLED", "why": "The search reads names, not tooltips."}
        self.assertEqual(self.problems(ini, dict(ini, key="tagSearchMode"), dict(ini, section="lists")), [])
        for bad in (dict(ini, file="config/a.txt"), dict(ini, file="../a.ini"), dict(ini, section=""),
                    dict(ini, section="two words"), dict(ini, key="a=b"), dict(ini, value=""), dict(ini, value=" x"),
                    dict(ini, value="a # b"), dict(ini, value="a\nb"), dict(ini, why=" ")):
            self.assertTrue(self.problems(bad), bad)
        self.assertTrue(any("listed twice" in p for p in self.problems(ini, dict(ini, value="ENABLED"))))
        # The server updaters don't know the format; the Low graphics level may use it.
        self.assertTrue(any("players' games only" in p for p in self.problems(ini, side="server_other")))
        self.assertEqual(build_release.settings_problems({"client": [], "server": [],
                                                          "client_low": [dict(ini, normal="ENABLED")]}), [])

    def test_css_rules(self):
        css = {"format": "css", "file": "config/emi.css", "section": "ui", "key": "recipe-book-action",
               "value": "default", "why": "The recipe book button opens the game's recipe book."}
        self.assertEqual(self.problems(css, dict(css, key="right-sidebar-pages", value="index, craftables"),
                                       dict(css, section="binds", key="focus-search", value='"ctrl key.keyboard.f"')),
                         [])
        for bad in (dict(css, file="config/emi.txt"), dict(css, file="../emi.css"), dict(css, section=""),
                    dict(css, section="#ui"), dict(css, section="two words"), dict(css, key="a:b"),
                    dict(css, value=""), dict(css, value=" x"), dict(css, value="a; b: c"), dict(css, value="a }"),
                    dict(css, value="a /* b */"), dict(css, value='"a"b"'), dict(css, value="a\nb"),
                    dict(css, why=" ")):
            self.assertTrue(self.problems(bad), bad)
        self.assertTrue(any("listed twice" in p for p in self.problems(css, dict(css, value="toggle-visibility"))))
        # The server updaters don't know the format; the Low graphics level may use it.
        self.assertTrue(any("players' games only" in p for p in self.problems(css, side="server_other")))
        self.assertEqual(build_release.settings_problems({"client": [], "server": [],
                                                          "client_low": [dict(css, normal="toggle-craftables")]}), [])

    def test_resource_pack_rules(self):
        pack = {"format": "resource_pack", "file": "options.txt", "value": "on", "why": "Bean models on ropes.",
                "pack": "mod/culturaldelights:resourcepacks/supplementaries"}
        self.assertEqual(self.problems(pack, dict(pack, pack="mod/atmospherics:a", value="off")), [])
        for bad in (dict(pack, file="config/options.txt"), dict(pack, value="true"), dict(pack, pack="file/Music.zip"),
                    dict(pack, pack="two words"), dict(pack, pack='a"b'), dict(pack, pack=""), dict(pack, why=" ")):
            self.assertTrue(self.problems(bad), bad)
        self.assertTrue(any("listed twice" in p for p in self.problems(pack, dict(pack, value="off"))))
        self.assertTrue(self.problems(pack, side="server_other"))
        self.assertTrue(self.problems(dict(pack, normal="off"), side="client_low"))

    def test_low_graphics_settings(self):
        toml = {"file": "config/a.toml", "section": "fireflies", "key": "enabled", "value": "false", "normal": "true",
                "why": "Fewer particles."}
        good = [toml, other(normal="true"), other("lines", normal="true")]
        self.assertEqual(self.problems(*good, side="client_low"), [])
        for bad in (dict(toml, normal="false"), dict(toml, normal="tr ue"), other(normal="yes"), other(),
                    other("lines", normal=" x"), other(format="yaml", normal="true")):
            self.assertTrue(self.problems(bad, side="client_low"), bad)
        # A setting the pack sets at every level can't be one of Low's too.
        self.assertTrue(build_release.settings_problems({"client_other": [other()], "client_low": [other(normal="true")]}))

    def test_server_tsv(self):
        tsv = build_release.other_settings_tsv([other(path=["client", "allow"]), other("lines")])
        self.assertEqual(tsv.splitlines(), [
            'json\tconfig/Veinminer/settings.json\t["client", "allow"]\t\tfalse\tNo usage figures.',
            "lines\tconfig/badoptimizations.txt\tenable_sky_color_caching\t: \tfalse\tATMOSPHERICS sets the sky color.",
        ])


def source(*parts):
    """A file of the repository as text."""
    with open(os.path.join(ROOT, *parts), encoding="utf-8") as f:
        return f.read()


class SharedFacts(unittest.TestCase):
    """pack/facts.conf against the copies that the programs in other languages hold. A failure names the copy."""
    FACTS = check_mods.FACTS
    SITES = set(FACTS["mod_hosts"].split()) | {FACTS["loader_host"]}
    SCRIPTS = ("install.sh", "update.sh", "dashboard.sh", "lib.sh", "uninstall.sh", "Common.ps1", "update.ps1",
               "dashboard.ps1", "uninstall.ps1")

    def test_the_file_has_every_fact(self):
        self.assertEqual(set(self.FACTS), {"mod_hosts", "loader_host", "release_format", "server_java_start_memory",
                                           "server_java_options", "dashboard_java_memory"})
        self.assertTrue(all(self.FACTS.values()))
        self.assertTrue(set(os.listdir(os.path.join(ROOT, "server"))) >= set(self.SCRIPTS))

    def test_the_server_updater_takes_files_from_the_same_sites(self):
        java = source("server", "dashboard", "src", "cosmiocraft", "dashboard", "UpdateRelease.java")
        found = re.search(r"MOD_HOSTS\s*=\s*Set\.of\((.*?)\);", java, re.S)
        self.assertIsNotNone(found, "UpdateRelease.java: MOD_HOSTS = Set.of(...) not found")
        self.assertEqual(set(re.findall(r'"([^"]+)"', found[1])), self.SITES,
                         "UpdateRelease.java: MOD_HOSTS differs from mod_hosts and loader_host in pack/facts.conf")

    def app_sites(self):
        ts = source("app", "src", "core", "http.ts")
        found = re.search(r"ALLOWED_HOSTS[^=]*=\s*new Set\(\[(.*?)\]\)", ts, re.S)
        self.assertIsNotNone(found, "app/src/core/http.ts: ALLOWED_HOSTS = new Set([...]) not found")
        return set(re.findall(r"'([^']+)'", re.sub(r"//[^\n]*", "", found[1])))

    def test_the_app_allows_the_same_sites(self):
        missing = self.SITES - self.app_sites()
        self.assertFalse(missing, f"app/src/core/http.ts: ALLOWED_HOSTS lacks {sorted(missing)} of pack/facts.conf")

    def test_the_privacy_notes_name_every_site(self):
        notes = source("docs", "privacy.md")
        missing = sorted(site for site in self.SITES | self.app_sites() if f"`{site}`" not in notes)
        self.assertFalse(missing, f"docs/privacy.md doesn't name {missing}")

    def test_older_apps_are_only_warned_of_the_pack_s_sites(self):
        unknown = set(build_release.HOST_APP_MIN) - set(self.FACTS["mod_hosts"].split())
        self.assertFalse(unknown, f"build-release.py: HOST_APP_MIN names {sorted(unknown)}, not in pack/facts.conf")

    def test_the_release_format(self):
        newest = int(self.FACTS["release_format"])
        self.assertEqual(max(build_release.RELEASE_FORMAT, build_release.TYPES_FORMAT), newest,
                         "build-release.py's newest format differs from release_format in pack/facts.conf")
        found = re.search(r"export const SUPPORTED_FORMAT = (\d+);", source("app", "src", "core", "pack", "data.ts"))
        self.assertIsNotNone(found, "app/src/core/pack/data.ts: SUPPORTED_FORMAT not found")
        self.assertEqual(int(found[1]), newest,
                         "app/src/core/pack/data.ts: SUPPORTED_FORMAT differs from release_format in pack/facts.conf")

    def test_both_installers_write_the_same_java_options(self):
        options = [self.FACTS["server_java_start_memory"], "-Xmx<memory>G"] + self.FACTS["server_java_options"].split()
        found = re.search(r'user_jvm_args\.txt" <<EOF\n(.*?)\nEOF\n', source("server", "install.sh"), re.S)
        self.assertIsNotNone(found, "install.sh: the lines written to user_jvm_args.txt not found")
        lines = [line.replace("${MEMORY}", "<memory>") for line in found[1].split("\n") if not line.startswith("#")]
        self.assertEqual(lines, options, "install.sh: the server's Java options differ from pack/facts.conf")
        found = re.search(r"Write-Text \$jvmPath \(\(@\((.*?)\) -join", source("server", "update.ps1"), re.S)
        self.assertIsNotNone(found, "update.ps1: the lines written to user_jvm_args.txt not found")
        lines = [a or b for a, b in re.findall(r"'([^']*)'|\"([^\"]*)\"", found[1])]
        lines = [line.replace("${memory}", "<memory>") for line in lines if not line.startswith("#")]
        self.assertEqual(lines, options, "update.ps1: the server's Java options differ from pack/facts.conf")

    def test_the_dashboard_and_the_updater_get_the_same_memory(self):
        want, seen = self.FACTS["dashboard_java_memory"], {}
        for name in self.SCRIPTS:
            # The server's own -Xmx is written with the installer's variable, and read back with a pattern.
            seen[name] = re.findall(r"-Xmx\d+[kmgKMG]\b", source("server", name))
            self.assertTrue(all(found == want for found in seen[name]),
                            f"server/{name}: {seen[name]} differs from dashboard_java_memory in pack/facts.conf")
        with_one = sorted(name for name, found in seen.items() if found)
        self.assertEqual(with_one, ["dashboard.ps1", "dashboard.sh", "install.sh", "update.ps1", "update.sh"],
                         "the scripts that start the dashboard's jar changed: name them in pack/facts.conf")


SAMPLES = os.path.join(TOOLS, "release-samples")
SAMPLE_SOURCES = ("mods.json", "keybinds.json", "settings.json")


def sample_release():
    """The valid sample's pack/ folder, by file name: the made-up pack in release-samples/source as it is, and what
    build-release.py makes of it. samples.json names the version."""
    files, parsed = {}, {}
    for name in SAMPLE_SOURCES:
        with open(os.path.join(SAMPLES, "source", name), "rb") as f:
            files[name] = f.read().replace(b"\r\n", b"\n")
        parsed[name] = json.loads(files[name].decode("utf-8"))
    version = read_json("tools", "release-samples", "samples.json")["version"]
    made, _, _ = build_release.made_files(version, check_mods.PACK_REPOSITORY, parsed["mods.json"],
                                          parsed["settings.json"])
    files.update({path.removeprefix("pack/"): data for path, data in made.items()})
    return files, parsed


def write_samples():
    folder = os.path.join(SAMPLES, "valid", "pack")
    os.makedirs(folder, exist_ok=True)
    files, _ = sample_release()
    for name in set(os.listdir(folder)) - set(files):
        os.remove(os.path.join(folder, name))
    for name, data in files.items():
        with open(os.path.join(folder, name), "wb") as f:
            f.write(data)
    print(f"wrote {len(files)} files to {os.path.relpath(folder, ROOT)}")


class ReleaseSamples(unittest.TestCase):
    """tools/release-samples/: the valid sample is what build-release.py writes today, and every other sample is a
    change that applies to it. What the readers make of each sample is tested where the readers are."""

    def valid(self):
        folder, files = os.path.join(SAMPLES, "valid", "pack"), {}
        for name in os.listdir(folder):
            with open(os.path.join(folder, name), "rb") as f:
                files[name] = f.read().replace(b"\r\n", b"\n")
        return files

    def test_the_source_is_a_pack_the_release_checks_accept(self):
        _, parsed = sample_release()
        self.assertEqual(build_release.check_pack(*(parsed[name] for name in SAMPLE_SOURCES)), [])

    def test_the_valid_sample_is_what_the_tool_writes(self):
        files, _ = sample_release()
        valid = self.valid()
        self.assertEqual(sorted(valid), sorted(files), "run tools/test-tools.py --write-samples")
        for name in files:
            self.assertEqual(valid[name], files[name],
                             f"release-samples/valid/pack/{name} differs: run tools/test-tools.py --write-samples, "
                             f"and check the samples that change this file")

    def test_the_sample_has_every_kind_of_entry(self):
        files, parsed = sample_release()
        mods = parsed["mods.json"]["mods"]
        self.assertEqual({check_mods.file_type(m) for m in mods}, set(check_mods.TYPES))
        self.assertEqual({m["status"] for m in mods}, build_release.STATUSES)
        self.assertEqual({m["side"] for m in mods}, build_release.SIDES)
        hosts = {m["url"].split("/")[2] for m in mods}
        self.assertTrue({"cdn.modrinth.com", "maven.ftb.dev", "github.com"} <= hosts)
        self.assertEqual(json.loads(files["release.json"])["format"], int(check_mods.FACTS["release_format"]))
        other = [s["format"] for s in parsed["settings.json"]["client_other"]]
        self.assertEqual(sorted(other), sorted(build_release.OTHER_FORMATS))
        self.assertTrue(all(files[name].strip() for name in files), "a file of the sample is empty")

    def test_every_sample_is_a_change_to_the_valid_one(self):
        listed, valid, names = read_json("tools", "release-samples", "samples.json"), self.valid(), []
        for sample in listed["samples"]:
            names.append(sample["name"])
            self.assertTrue(sample["about"].strip(), sample["name"])
            self.assertEqual(set(sample), {"name", "about", "changes", "app", "updater"}, sample["name"])
            for reader in ("app", "updater"):
                self.assertTrue(set(sample[reader]) in ({"reads"}, {"refuses"}, {"refuses", "file"}),
                                f"{sample['name']}: {reader} says neither reads nor refuses")
            for change in sample["changes"]:
                where = f"{sample['name']}: {change.get('file')}"
                self.assertIn(change.get("file"), valid, where)
                if "find" in change:
                    self.assertEqual(set(change), {"file", "find", "put"}, where)
                    text = valid[change["file"]].decode("utf-8")
                    self.assertEqual(text.count(change["find"]), 1, f"{where}: 'find' must be in the file once")
                else:
                    self.assertTrue(set(change) in ({"file", "text"}, {"file", "remove"}), where)
        self.assertEqual(names[0], "valid")
        self.assertEqual(listed["samples"][0]["changes"], [])
        self.assertEqual(len(set(names)), len(names), "two samples share a name")


class UpkeepChecks(unittest.TestCase):
    """tools/check-upkeep.py: what counts as given up, as quiet and as a newer file, on made-up answers."""

    TODAY = check_upkeep.datetime.date(2026, 12, 23)

    def project(self, status="approved", updated="2026-12-01T10:00:00.000000Z"):
        return {"id": "P1", "status": status, "updated": updated}

    def entry(self, **changes):
        return dict({"name": "Example", "slug": "example", "source": "modrinth", "status": "included",
                     "project_id": "P1", "version_id": "V1", "version": "1.0", "sha512": "aa"}, **changes)

    def test_given_up(self):
        judge = check_upkeep.judge
        self.assertEqual(judge(None, self.TODAY)[0], "given up")
        self.assertEqual(judge(self.project("archived"), self.TODAY), ("given up", "archived by its author"))
        self.assertEqual(judge(self.project("withdrawn"), self.TODAY)[0], "given up")
        # Noisium on the day it was found: unlisted, and unchanged for a year and a half.
        self.assertEqual(judge(self.project("unlisted", "2025-06-24T08:00:00.000000Z"), self.TODAY),
                         ("given up", "unlisted, and unchanged since 2025-06-24"))

    def test_not_given_up(self):
        judge = check_upkeep.judge
        self.assertIsNone(judge(self.project(), self.TODAY))
        # A library its author keeps out of the search and still updates.
        self.assertIsNone(judge(self.project("unlisted"), self.TODAY))
        self.assertEqual(judge(self.project(updated="2025-01-04T08:00:00.000000Z"), self.TODAY),
                         ("quiet", "unchanged since 2025-01-04"))
        # Exactly a year is not yet over a year.
        self.assertIsNone(judge(self.project(updated="2025-12-23T23:59:59.000000Z"), self.TODAY))

    def test_newer_file(self):
        newer = check_upkeep.newer_file
        pinned = {"id": "V1", "date_published": "2026-10-16T09:00:00.000000Z"}
        later = {"id": "V2", "version_number": "1.1", "version_type": "release",
                 "date_published": "2026-12-22T09:00:00.000000Z"}
        self.assertEqual(newer(self.entry(), pinned, later), "1.0 (2026-10-16) -> 1.1, release, 2026-12-22")
        self.assertIsNone(newer(self.entry(), pinned, None))
        self.assertIsNone(newer(self.entry(), pinned, dict(later, id="V1")))
        # Another file of the same game version that is older than the pinned one is not an update.
        self.assertIsNone(newer(self.entry(), pinned, dict(later, date_published="2026-01-01T09:00:00.000000Z")))
        self.assertEqual(newer(self.entry(), None, later), "1.0 -> 1.1, release, 2026-12-22")

    def test_report_asks_only_about_modrinth_entries_in_use(self):
        mods = [self.entry(),
                self.entry(name="Gone", slug="gone", project_id="P2", version_id="V9", sha512="bb"),
                self.entry(name="Turned down", slug="turned-down", project_id="P3", status="rejected"),
                self.entry(name="From GitHub", slug="from-github", source="github")]
        pack = {"minecraft": "1.21.1", "loader": {"name": "neoforge"}, "mods": mods}
        self.assertEqual(([m["slug"] for m in check_upkeep.asked(pack)[0]], check_upkeep.asked(pack)[1]),
                         (["example", "gone"], 1))
        given_up, quiet, newer = check_upkeep.report(pack, {"P1": self.project()}, {}, {}, self.TODAY)
        self.assertEqual(given_up, ["Gone (gone): Modrinth has no such project any more"])
        self.assertEqual((quiet, newer), ([], []))


class ReleaseSigning(unittest.TestCase):
    """pack/release-keys.json and tools/sign-release.py, without a key: no signature is made here (the dashboard's
    and the app's tests do that)."""

    KEY = "6vIIX0WKHs9UEQ8Rm2yPkPvnvk1ITY2F6c6NwnnSNXA="   # of a pair made for a test; its private half is gone

    def problem(self, **file):
        return build_dashboard.release_keys_problem(json.dumps(file).encode())

    def test_key_list(self):
        digest = "ab" * 32
        self.assertIsNone(self.problem(keys=[], unsigned={}))
        self.assertIsNone(self.problem(keys=[self.KEY], unsigned={"1.6.4": digest}))
        for wrong in ({"keys": []}, {"keys": [], "unsigned": {}, "more": 1}, {"keys": {}, "unsigned": {}},
                      {"keys": ["c2hvcnQ="], "unsigned": {}}, {"keys": ["not base64"], "unsigned": {}},
                      {"keys": [self.KEY, self.KEY], "unsigned": {}},
                      {"keys": [self.KEY], "unsigned": {"1.6.4": digest.upper()}},
                      {"keys": [self.KEY], "unsigned": {"1.6.4": "ab"}},
                      # A list of old releases with no key would be read by nobody.
                      {"keys": [], "unsigned": {"1.6.4": digest}}):
            self.assertIsNotNone(self.problem(**wrong), wrong)
        self.assertIsNotNone(build_dashboard.release_keys_problem(b"[]"))
        self.assertIsNotNone(build_dashboard.release_keys_problem(b"{"))

    def test_the_apps_copy_is_the_packs(self):
        with open(sign_release.KEYS, encoding="utf-8") as f:
            keys = json.load(f)
        with open(sign_release.APP_KEYS, encoding="utf-8", newline="") as f:
            self.assertEqual(f.read(), sign_release.app_module(keys),
                             "app/src/core/release-keys.ts is not what tools/sign-release.py writes for "
                             "pack/release-keys.json")
        listed = sign_release.app_module({"keys": [self.KEY], "unsigned": {"1.6.4": "ab" * 32}})
        self.assertIn(f"    '{self.KEY}',\n", listed)
        self.assertIn(f"    '1.6.4': '{'ab' * 32}',\n", listed)

    def test_sums(self):
        a, b = "ab" * 32, "CD" * 32
        self.assertEqual(sign_release.parse_sums(f"{a}  CosmioCraft-1.0.0.zip\n{b} *CosmioCraft-Setup.exe\r\nnot a line\n"),
                         {"CosmioCraft-1.0.0.zip": a, "CosmioCraft-Setup.exe": b.lower()})
        with tempfile.TemporaryDirectory() as folder:
            def write(name, data):
                with open(os.path.join(folder, name), "wb") as f:
                    f.write(data)
            write("a.zip", b"one")
            write("b.tar.gz", b"two")
            sums = f"{hashlib.sha256(b'one').hexdigest()}  a.zip\n{hashlib.sha256(b'two').hexdigest()}  b.tar.gz\n"
            write("SHA256SUMS", sums.encode())
            names = ["a.zip", "b.tar.gz", "SHA256SUMS"]
            self.assertEqual(sign_release.check_sums(folder, names), ["a.zip", "b.tar.gz"])
            # A file the list doesn't name, a file that changed, and a listed file the release lacks.
            write("c.exe", b"three")
            with self.assertRaises(SystemExit):
                sign_release.check_sums(folder, names + ["c.exe"])
            write("a.zip", b"other")
            with self.assertRaises(SystemExit):
                sign_release.check_sums(folder, names)
            write("a.zip", b"one")
            with self.assertRaises(SystemExit):
                sign_release.check_sums(folder, ["a.zip", "SHA256SUMS"])

    def test_archives_compare_by_what_they_hold(self):
        def jar(method, text=b"class bytes"):
            data = io.BytesIO()
            with zipfile.ZipFile(data, "w", method) as z:
                z.writestr("cosmiocraft/Main.class", text)
            return data.getvalue()

        def release_zip(path, inner):
            with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
                z.writestr("CosmioCraft/server/dashboard.jar", inner)
                z.writestr("CosmioCraft/server/update.sh", b"#!/usr/bin/env bash\n")

        def release_tar(path, mode):
            with tarfile.open(path, "w:gz") as t:
                info = tarfile.TarInfo("CosmioCraft/server/update.sh")
                data = b"#!/usr/bin/env bash\n"
                info.size, info.mode = len(data), mode
                t.addfile(info, io.BytesIO(data))

        with tempfile.TemporaryDirectory() as folder:
            one, two, three = (os.path.join(folder, n) for n in ("1.zip", "2.zip", "3.zip"))
            release_zip(one, jar(zipfile.ZIP_STORED))
            release_zip(two, jar(zipfile.ZIP_DEFLATED))
            release_zip(three, jar(zipfile.ZIP_STORED, b"other bytes"))
            # The same classes packed into other bytes are the same release; another class is not.
            self.assertNotEqual(sign_release.file_hash(one), sign_release.file_hash(two))
            self.assertEqual(sign_release.contents(one), sign_release.contents(two))
            self.assertIn("CosmioCraft/server/dashboard.jar!/cosmiocraft/Main.class", sign_release.contents(one))
            self.assertNotEqual(sign_release.contents(one), sign_release.contents(three))
            # In a tar.gz, whether a script may be run is part of it.
            runs, plain = os.path.join(folder, "1.tar.gz"), os.path.join(folder, "2.tar.gz")
            release_tar(runs, 0o755)
            release_tar(plain, 0o644)
            self.assertNotEqual(sign_release.contents(runs), sign_release.contents(plain))


class GameHud(unittest.TestCase):
    """tools/check-hud.py, on a made-up list and made-up lines of a game's log."""

    DATA = {"world_name": "hudcheck",
            "sizes": [{"window": [1280, 720], "scale": 3, "stands_for": "A small window."},
                      {"window": [1280, 720], "scale": 2, "stands_for": "The same, one size smaller."}],
            "world": ["command gamemode survival"], "each": ["command tellraw @s \"A line.\""],
            "end": ["command bossbar remove cosmiocraft:hud"],
            "scenes": [{"name": "play", "what": "A sword in hand.", "steps": ["wait 10"],
                        "shows": ["minecraft:hotbar", "example:minimap"]},
                       {"name": "gun", "what": "A gun in hand.", "steps": ["command give @s example:gun", "wait 10"],
                        "shows": ["example:gun_hud"]}],
            "accepted": [{"parts": ["minecraft:food_level", "example:food_values"],
                          "why": "The values are drawn on the food on purpose."}],
            "edge": {"margin": 0, "accepted": []}}

    def log(self, *lines):
        return check_hud.read_log("\n".join(
            "[28Dec2026 03:10:07.123] [Render thread/INFO] [DevSteps/]: DevSteps: hud " + line for line in lines))

    def capture(self, name, parts, over=()):
        """The lines of one measurement: each part with a box of its own, and the given pairs in one place."""
        lines = [f"{name} screen 426 240 scale 3"]
        lines += [f"{name} part {part} box {10 * i} 0 {10 * i + 9} 9 pixels 81" for i, part in enumerate(parts)]
        lines += [f"{name} over {a} {b} box 300 200 320 210 pixels 60" for a, b in over]
        return lines + [f"{name} done {len(parts)} parts {len(over)} overlaps"]

    def whole(self, play=(), gun=(), over=()):
        """All four measurements, with more parts in the scenes and more pairs in the first one."""
        lines = []
        for scale in (3, 2):
            lines += self.capture(f"play-1280x720-s{scale}", ["minecraft:hotbar", "example:minimap", *play],
                                  over if scale == 3 else ())
            lines += self.capture(f"gun-1280x720-s{scale}", ["minecraft:hotbar", "example:gun_hud", *gun])
        return self.log(*lines)

    def test_the_pack_s_own_list_is_sound(self):
        data = read_json("pack", "hud.json")
        self.assertEqual(check_hud.problems_in(data), [])
        lines = check_hud.steps(data)
        self.assertEqual(sum(line.startswith("hudmap ") for line in lines), len(data["scenes"]) * len(data["sizes"]))
        self.assertEqual(lines[-1], "quit")
        # A part that fades is brought back before every measurement.
        at = lines.index(next(line for line in lines if line.startswith("hudmap ")))
        self.assertIn(data["each"][0], lines[at - len(data["each"]) - 1:at])

    def test_a_list_with_faults(self):
        data = copy.deepcopy(self.DATA)
        self.assertEqual(check_hud.problems_in(data), [])
        data["scenes"].append({"name": "play", "what": "Twice.", "shows": ["minecraft:hotbar"]})
        data["scenes"].append({"name": "On The Moon", "what": "", "shows": []})
        data["accepted"].append({"parts": ["example:food_values", "minecraft:food_level"], "why": "Again."})
        data["accepted"].append({"parts": ["a:b", "a:b"], "why": "One part."})
        data["sizes"].append({"window": [1280], "scale": 3})
        problems = check_hud.problems_in(data)
        self.assertEqual(len(problems), 6, problems)
        self.assertIn("2 scenes are named play", problems)

    def test_a_part_at_the_window_s_edge(self):
        data = copy.deepcopy(self.DATA)
        data["scenes"] = data["scenes"][:1]
        data["sizes"] = data["sizes"][:1]
        data["edge"] = {"margin": 10, "accepted": [
            {"part": "minecraft:hotbar", "why": "The game's own layout."},
            {"part": "minecraft:chat", "why": "The game's own layout."}]}
        self.assertEqual(check_hud.problems_in(data), [])
        name = "play-1280x720-s3"
        # 10 pixels of the screen are 3 of the interface at scale 3, which is where the minimap stands.
        captures = self.log(f"{name} screen 426 240 scale 3",
                            f"{name} part minecraft:hotbar box 122 217 304 240 pixels 3920",
                            f"{name} part example:minimap box 3 3 66 76 pixels 4000",
                            f"{name} part example:tooltip box 155 0 270 28 pixels 3000",
                            f"{name} part example:effects box 380 1 425 25 pixels 500",
                            f"{name} part minecraft:camera_overlays box 0 0 426 240 pixels 80000 whole",
                            f"{name} done 5 parts 0 overlaps")
        problems, notes = check_hud.check(data, captures)
        # The tooltip touches the top edge, and the effects stand 1 pixel from the right and the top one.
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("example:tooltip stands 0 pixels of the interface from the window's edge, under the margin of 3",
                      problems[0])
        self.assertIn("example:effects stands 1 pixels", problems[1])
        self.assertEqual(notes, ["Accepted and not met in this game: minecraft:food_level and example:food_values",
                                 "Accepted at the edge and not met there in this game: minecraft:chat"])
        # The margin is the screen's, turned into the interface's as the mod does: the same on every size of the
        # interface, and more in a window of 1500 pixels or more on its short side.
        self.assertEqual([check_hud.interface_margin(10, [1280, 720], scale) for scale in (1, 2, 3)], [10, 5, 3])
        self.assertEqual(check_hud.interface_margin(10, [1920, 1080], 4), 3)
        self.assertEqual(check_hud.interface_margin(10, [2560, 1440], 6), 2)
        self.assertEqual(check_hud.interface_margin(10, [3840, 2160], 5), 4)
        self.assertEqual(check_hud.interface_margin(1, [1280, 720], 3), 1)
        self.assertEqual(check_hud.interface_margin(0, [1280, 720], 3), 0)
        # The margin kept on every side is no problem, and a part that reaches past the window counts as on its edge.
        self.assertEqual(check_hud.from_edge((6, 6, 420, 234), (426, 240, 3)), 6)
        self.assertEqual(check_hud.from_edge((300, 100, 430, 120), (426, 240, 3)), -4)

    def test_an_edge_list_with_faults(self):
        data = copy.deepcopy(self.DATA)
        del data["edge"]
        self.assertEqual(len(check_hud.problems_in(data)), 1)
        data["edge"] = {"margin": 6, "accepted": [{"part": "minecraft:hotbar", "why": ""},
                                                  {"part": "minecraft:chat", "why": "The game's own."},
                                                  {"part": "minecraft:chat", "why": "Again."}]}
        problems = check_hud.problems_in(data)
        self.assertEqual(len(problems), 2, problems)
        self.assertIn("edge, accepted minecraft:chat: listed 2 times", problems)

    def test_steps(self):
        lines = check_hud.steps(self.DATA)
        self.assertEqual(lines[:8], ["title 5", "focused", "window 1280 720", "guiscale 3", "wait 2",
                                     "singleplayer hudcheck", "world 6", "wait 45"])
        self.assertEqual([line for line in lines if line.startswith(("hudmap", "screenshot"))],
                         ["hudmap play-1280x720-s3", "screenshot hud-play-1280x720-s3",
                          "hudmap play-1280x720-s2", "screenshot hud-play-1280x720-s2",
                          "hudmap gun-1280x720-s3", "screenshot hud-gun-1280x720-s3",
                          "hudmap gun-1280x720-s2", "screenshot hud-gun-1280x720-s2"])
        # A scene's own steps come once, before its first size.
        self.assertEqual(lines.count("command give @s example:gun"), 1)
        self.assertLess(lines.index("command give @s example:gun"), lines.index("hudmap gun-1280x720-s3"))
        self.assertEqual(lines[-2:], ["command bossbar remove cosmiocraft:hud", "quit"])

    def test_reads_a_measurement(self):
        captures = self.log("play-1280x720-s3 screen 426 240 scale 3",
                            "play-1280x720-s3 part minecraft:hotbar box 93 217 304 240 pixels 3920",
                            "play-1280x720-s3 part minecraft:camera_overlays box 0 0 426 240 pixels 80000 whole",
                            "play-1280x720-s3 over minecraft:hotbar example:gun_hud box 300 220 304 230 pixels 31",
                            "play-1280x720-s3 done 2 parts 1 overlaps")
        self.assertEqual(captures, {"play-1280x720-s3": {
            "screen": (426, 240, 3), "done": True,
            "parts": {"minecraft:hotbar": ((93, 217, 304, 240), 3920, False),
                      "minecraft:camera_overlays": ((0, 0, 426, 240), 80000, True)},
            "over": [("minecraft:hotbar", "example:gun_hud", (300, 220, 304, 230), 31)]}})
        self.assertEqual(check_hud.read_log("no such lines"), {})

    def test_a_game_with_every_part_in_its_own_place(self):
        problems, notes = check_hud.check(self.DATA, self.whole())
        self.assertEqual(problems, [])
        # The accepted pair is only named: this game had no values on the food.
        self.assertEqual(notes, ["Accepted and not met in this game: minecraft:food_level and example:food_values"])

    def test_two_parts_in_one_place(self):
        problems, notes = check_hud.check(self.DATA, self.whole(over=[
            ("example:oxygen", "example:gun_hud"),
            # Accepted, in either order.
            ("example:food_values", "minecraft:food_level"),
            # Two layers of the game itself are a fault like any other pair: the chat on the armor is one.
            ("minecraft:armor_level", "minecraft:chat")]))
        self.assertEqual(problems, [
            "play-1280x720-s3: example:gun_hud draws over example:oxygen, 60 pixels within 300,200 to 320,210 of "
            "426 by 240",
            "play-1280x720-s3: minecraft:chat draws over minecraft:armor_level, 60 pixels within 300,200 to "
            "320,210 of 426 by 240"])
        self.assertEqual(notes, [])

    def test_a_plaque_in_a_measurement_is_named(self):
        _, notes = check_hud.check(self.DATA, self.whole(play=["after-the-hud/top"]))
        self.assertEqual(len(notes), 2)
        self.assertIn("Accepted and not met", notes[1])
        self.assertIn("showed in play-1280x720-s3, play-1280x720-s2:", notes[0])

    def test_a_scene_that_shows_too_little(self):
        captures = self.whole()
        del captures["gun-1280x720-s2"]["parts"]["example:gun_hud"]
        del captures["play-1280x720-s2"]
        captures["play-1280x720-s3"]["done"] = False
        problems, _ = check_hud.check(self.DATA, captures)
        self.assertEqual(problems, [
            "play-1280x720-s3: the log has no measurement of it",
            "play-1280x720-s2: the log has no measurement of it",
            "gun-1280x720-s2: example:gun_hud drew nothing, so the scene checks nothing for it"])


class GameKeys(unittest.TestCase):
    """tools/check-keys.py, on made-up lines of a game's log."""

    LAYOUT = {"not_clashes": r"^(key\.)?(jei|ftbquests\.gui)", "shared_keys": ["key.keyboard.g"],
              "keys": [{"name": "key.example.open", "key": "key.keyboard.b", "modifier": "", "label": "Open"},
                       {"name": "key.example.dash", "key": "key.keyboard.r", "modifier": "ALT", "label": "Dash"},
                       {"name": "key.extra.zoom", "key": "key.keyboard.c", "modifier": "", "label": "Zoom"}]}

    def game(self, *lines):
        return check_keys.read_log("\n".join(
            "[23Dec2026 18:41:07.123] [Render thread/INFO] [DevSteps/]: DevSteps: key " + line for line in lines))

    BASE = ("key.jump key.keyboard.space NONE IN_GAME default key.keyboard.space NONE category key.categories.movement",
            "key.example.open key.keyboard.b NONE UNIVERSAL default key.keyboard.b NONE category Example Mod",
            "key.example.dash key.keyboard.r ALT IN_GAME default key.keyboard.v NONE category Example Mod",
            "key.jei.showRecipe key.keyboard.r NONE JEI_GUI_HOVER default key.keyboard.r NONE category jei.key.category")

    def test_reads_a_line_with_and_without_defaults(self):
        game = self.game(*self.BASE, "key.old.style key.keyboard.unknown NONE some.Mod$Context@1e0cd44d")
        self.assertEqual(game["key.example.dash"],
                         {"key": "key.keyboard.r", "modifier": "ALT", "context": "IN_GAME",
                          "default_key": "key.keyboard.v", "default_modifier": "", "category": "Example Mod"})
        self.assertEqual(game["key.old.style"],
                         {"key": "key.keyboard.unknown", "modifier": "", "context": "some.Mod$Context@1e0cd44d",
                          "default_key": None, "default_modifier": None, "category": None})
        self.assertEqual(check_keys.read_log("no such lines"), {})

    def test_a_layout_that_covers_the_game(self):
        problems, notes = check_keys.check(self.LAYOUT, self.game(*self.BASE))
        self.assertEqual(problems, [])
        # The optional extra's key is only named: a game without the extra is not a fault of the layout.
        self.assertEqual(len(notes), 1)
        self.assertIn("key.extra.zoom", notes[0])
        self.assertEqual(check_keys.changed_defaults(self.LAYOUT, self.game(*self.BASE)), ["Dash: v -> Alt+r"])
        self.assertIsNone(check_keys.changed_defaults(self.LAYOUT, self.game("key.jump key.keyboard.space NONE IN_GAME")))

    def test_a_key_the_layout_leaves_out(self):
        game = self.game(*self.BASE, "key.example.new key.keyboard.n NONE IN_GAME default key.keyboard.n NONE category Example Mod",
                         "key.ftbquests.gui.zoom_in key.keyboard.equal NONE GUI default key.keyboard.equal NONE category FTB")
        problems, _ = check_keys.check(self.LAYOUT, game)
        self.assertEqual(problems, ["key.example.new (n, Example Mod) is not in pack/keybinds.json"])

    def test_clashes(self):
        def clashes(*more):
            layout = copy.deepcopy(self.LAYOUT)
            game = self.game(*self.BASE, *more)
            layout["keys"] += [{"name": n, "key": g["key"], "modifier": g["modifier"], "label": n}
                               for n, g in game.items() if n.startswith("key.more.")]
            return check_keys.check(layout, game)[0]
        # The same key in the world and in a screen never meet; in the world twice, or once everywhere, they do.
        self.assertEqual(clashes("key.more.a key.keyboard.k NONE IN_GAME", "key.more.b key.keyboard.k NONE GUI"), [])
        self.assertEqual(clashes("key.more.a key.keyboard.k NONE IN_GAME", "key.more.b key.keyboard.k NONE IN_GAME"),
                         ["k is the key of key.more.a, key.more.b"])
        self.assertEqual(clashes("key.more.a key.keyboard.b NONE GUI"),
                         ["b is the key of key.example.open, key.more.a"])
        # A mod's own context is taken as everywhere.
        self.assertEqual(len(clashes("key.more.a key.keyboard.k NONE GUI", "key.more.b key.keyboard.k NONE a.Mod$Context@1f")), 1)
        # Another modifier is another key; a shared key, an unbound key and a screen's own key are no clash.
        self.assertEqual(clashes("key.more.a key.keyboard.r NONE IN_GAME",
                                 "key.more.b key.keyboard.g NONE IN_GAME", "key.more.c key.keyboard.g NONE IN_GAME",
                                 "key.more.d key.keyboard.unknown NONE IN_GAME", "key.more.e key.keyboard.unknown NONE IN_GAME",
                                 "key.jei.showUses key.keyboard.b NONE JEI_GUI_HOVER"), [])

    def test_the_games_own_keys(self):
        self.assertEqual(len(check_keys.VANILLA), 34)
        self.assertIn("key.hotbar.9", check_keys.VANILLA)


class GuideReferences(unittest.TestCase):
    """tools/check-docs.py: what the guides name is there."""

    FILES = {"README.md", "docs/server.md", "docs/players.md", "tools/check-mods.py", "app/package.json",
             "app/README.md", "app/src/core/service.ts", "mods/README.md", "mods/scripts/gradlew.ps1", "CHANGELOG.md"}

    def setUp(self):
        self.dirs = check_docs.folders(self.FILES)

    def test_headings_get_githubs_addresses(self):
        text = ("# The `server` (and its *files*)\n## Shader packs on planets\n## What's new?\n"
                "## [Releases](docs/releases.md) and tags\n```\n# a comment in a code block\n```\n"
                "## Shader packs on planets\n## snake_case stays\n")
        self.assertEqual(check_docs.anchors(text), {
            "the-server-and-its-files", "shader-packs-on-planets", "whats-new", "releases-and-tags",
            "shader-packs-on-planets-1", "snake_case-stays"})

    def test_links_lead_to_files_and_headings(self):
        def anchors_of(path):
            return {"docs/server.md": {"backups"}, "README.md": {"the-pack"}}.get(path, set())
        text = ("[server](docs/server.md) [backups](docs/server.md#backups) [folder](tools/) [top](#the-pack)\n"
                "[site](https://example.com/x.md) [mail](mailto:a@example.com) [code](app/src/core/service.ts#L10)\n"
                "[gone](docs/gone.md) [no heading](docs/server.md#restores) [out](../other/file.md) [here](#nowhere)\n")
        problems = check_docs.link_problems("README.md", text, self.FILES, self.dirs, anchors_of)
        self.assertEqual(len(problems), 4, problems)
        self.assertIn("README.md:3: the link to docs/gone.md leads to no file", problems[0])
        self.assertIn("docs/server.md#restores leads to a heading docs/server.md doesn't have", problems[1])
        self.assertIn("../other/file.md leads to no file", problems[2])
        self.assertIn("#nowhere leads to a heading README.md doesn't have", problems[3])
        # A link is read from the folder its document is in.
        self.assertEqual(check_docs.link_problems("docs/players.md", "[server](server.md) [app](../app/README.md)",
                                                  self.FILES, self.dirs, anchors_of), [])
        self.assertEqual(len(check_docs.link_problems("docs/players.md", "[server](docs/server.md)",
                                                      self.FILES, self.dirs, anchors_of)), 1)
        # An address cut by the end of a line, as wrapping at a hyphen leaves it, is no link.
        self.assertEqual(check_docs.link_problems("docs/players.md", "See [the page](server.md#the-\nworld-page) below.",
                                                  self.FILES, self.dirs, anchors_of),
                         ["docs/players.md:1: the end of the line cuts a link's address"])

    def test_paths_in_code_spans_exist(self):
        def ignored(paths):
            return {path for path in paths if path.startswith(("downloads", "dist/", "app/node_modules"))}
        text = ("`tools/check-mods.py` `tools/` `app/src/core` `mods\\scripts\\gradlew.ps1` `.\\mods\\scripts\\gradlew.ps1`\n"
                "`downloads/` `dist/release.json` `pack/crash-rules.json` `app/src/core/service.ts:12`\n"
                "`config/sodium-options.json` `logs/latest.log` `/srv/minecraft/server` `tools/check-<name>.py`\n"
                "`server/*.sh` `python tools/check-mods.py` `https://example.com/tools/x` `README.md`\n"
                "`tools/check-gone.py` and `app/src/gone/`\n"
                "```\n`tools/inside-a-code-block.py`\n```\n")
        problems = check_docs.path_problems("README.md", text, self.FILES, self.dirs, ignored)
        self.assertEqual(problems, ["README.md:5: `tools/check-gone.py` is no file or folder of the repository",
                                    "README.md:5: `app/src/gone/` is no file or folder of the repository"])
        # A guide in a folder may write paths from that folder, or from the top.
        here = "`src/core/service.ts` `app/src/core/service.ts` `src/gone.ts` `scripts/x.ps1`"
        self.assertEqual(check_docs.path_problems("app/README.md", here, self.FILES, self.dirs, ignored),
                         ["app/README.md:1: `src/gone.ts` is no file or folder of the repository"])

    def test_commands_name_real_scripts_and_options(self):
        def source_of(path):
            return 'parser.add_argument("--check")\nif "--out" in sys.argv:\n'
        text = ("`python tools/check-mods.py --check` and `python3 ../tools/check-mods.py --out dist/x.jar`\n"
                "```sh\npython tools/check-mods.py --fast   # a comment --with dashes\npython tools/gone.py\n```\n"
                "`npm run check` and `npm run pages`, never `npm run gone`\n")
        problems = check_docs.command_problems("README.md", text, self.FILES, source_of, {"check", "pages"})
        self.assertEqual(problems, ["README.md:3: tools/check-mods.py reads no option --fast",
                                    "README.md:4: tools/gone.py doesn't exist",
                                    "README.md:6: app/package.json has no script 'gone'"])

    def test_a_label_in_other_letters_than_the_screen_is_found(self):
        known = check_docs.labels(["home: { open: 'Open the Launcher', lead: 'Play starts the game.' },\n"
                                   "  add: \"Add to Whitelist\", count: (n) => `${n} Players`,\n"])
        self.assertEqual(known, {"open the launcher": {"Open the Launcher"},
                                 "add to whitelist": {"Add to Whitelist"}})
        text = ("Home has **Open the\nlauncher**; **Add to Whitelist:** adds a player.\n"
                "```\n**open the launcher**\n```\n**Run anyway** is Windows' own button and **add to whitelist** ours.\n")
        self.assertEqual(check_docs.label_problems("docs/players.md", text, known),
                         ["docs/players.md:1: **Open the launcher** is on the screen as Open the Launcher",
                          "docs/players.md:6: **add to whitelist** is on the screen as Add to Whitelist"])
        # A guide not held to Title Case yet is not read for its labels either.
        for start in check_docs.TITLES_LATER:
            self.assertEqual(check_docs.label_problems(start + "docs/x.md", text, known), [])

    def test_the_real_guides(self):
        files = check_docs.tracked()
        self.assertIn("tools/check-docs.py", files)
        self.assertTrue(check_docs.is_changelog("app/CHANGELOG.md") and not check_docs.is_changelog("README.md"))
        # A folder a build makes is ignored also where it doesn't exist yet, as in a fresh checkout.
        self.assertEqual(check_docs.git_ignored(["app/no-such-folder", "app/release", "tools/check-docs.py"]),
                         {"app/release"})
        for name in check_docs.ONLY_IN_A_RELEASE:
            self.assertNotIn(name, files, f"{name} is in the repository now: take it off ONLY_IN_A_RELEASE")
            self.assertIn(f'"{name}"', build_release_source(), f"{name} is no longer built into a release")


def build_release_source():
    with open(os.path.join(TOOLS, "build-release.py"), encoding="utf-8") as f:
        return f.read()



class Sources(unittest.TestCase):
    """tools/build-sources.py: where items come from other than a recipe, read from loot tables."""

    @staticmethod
    def data(files):
        d = build_sources.Data()
        for name, content in files.items():
            d.add(name, lambda content=content: json.dumps(content).encode("utf-8"))
        return d

    @staticmethod
    def table(*entries):
        return {"type": "minecraft:entity", "pools": [{"rolls": 1, "entries": list(entries)}]}

    @staticmethod
    def item(name):
        return {"type": "minecraft:item", "name": name}

    def test_a_recipes_results_in_the_mods_formats(self):
        made = set()
        build_sources.results({"type": "minecraft:crafting_shaped", "key": {"a": {"item": "minecraft:stick"}},
                               "result": {"id": "minecraft:ladder", "count": 3}}, made)
        build_sources.results({"type": "create:crushing", "ingredients": [{"item": "minecraft:gravel"}],
                               "results": [{"id": "minecraft:flint", "chance": 0.25}, {"item": "clay_ball"}]}, made)
        build_sources.results({"type": "minecraft:smelting", "ingredient": {"item": "minecraft:raw_iron"},
                               "result": "minecraft:iron_ingot"}, made)
        self.assertEqual({"minecraft:ladder", "minecraft:flint", "minecraft:clay_ball", "minecraft:iron_ingot"}, made)

    def test_a_tables_items_with_the_tables_it_draws_from(self):
        tables = {
            "a:entities/boss": self.table(self.item("a:trophy"), {"type": "minecraft:loot_table", "value": "a:shared"},
                                          {"type": "minecraft:alternatives", "children": [self.item("bone")]},
                                          {"type": "minecraft:tag", "name": "c:gems"}),
            "a:shared": self.table(self.item("a:scale"), {"type": "minecraft:loot_table", "value": "a:entities/boss"}),
        }
        self.assertEqual({"a:trophy", "a:scale", "minecraft:bone"},
                         build_sources.table_items(tables["a:entities/boss"], tables, ("a:entities/boss",)))

    def test_sources_by_kind_and_only_what_the_game_names(self):
        d = self.data({
            "assets/a/lang/en_us.json": {"entity.a.boss": "Boss", "block.a.bush": "Bush", "block.a.rose": "Rose",
                                         "block.a.potted_rose": "Potted Rose", "item.a.x": "X"},
            "data/a/loot_table/entities/boss.json": self.table(self.item("a:trophy"), self.item("a:ingot")),
            "data/a/loot_table/entities/unnamed.json": self.table(self.item("a:trophy")),
            "data/a/loot_table/entities/sheep/white.json": self.table(self.item("a:trophy")),
            "data/a/loot_table/gameplay/fishing/fish.json": self.table(self.item("a:carp")),
            "data/a/loot_table/archaeology/ruin.json": self.table(self.item("a:sherd")),
            "data/a/loot_table/chests/tower.json": self.table(self.item("a:relic"), self.item("a:ingot")),
            "data/a/loot_table/blocks/bush.json": self.table(self.item("a:berry"), self.item("a:ingot")),
            "data/a/loot_table/blocks/rose.json": self.table(self.item("a:rose")),
            "data/a/loot_table/blocks/potted_rose.json": self.table(self.item("a:rose"), self.item("air")),
            "data/a/recipe/ingot.json": {"type": "minecraft:smelting", "result": {"id": "a:ingot"}},
        })
        self.assertEqual({
            "a:berry": {"blocks": ["a:bush"]},
            "a:carp": {"fishing": True},
            # A recipe makes the ingot: the mob that drops it is still named, the chest and the block are not.
            "a:ingot": {"mobs": ["a:boss"]},
            "a:relic": {"chests": ["a"]},
            "a:sherd": {"brushing": True},
            "a:trophy": {"mobs": ["a:boss"]},
        }, build_sources.sources(d))

    def test_the_packs_own_tables_count_where_a_listed_modifier_adds_them(self):
        modifier = {"type": "neoforge:add_table", "table": "cosmiocraft:entities/a/boss",
                    "conditions": [{"condition": "neoforge:loot_table_id", "loot_table_id": "a:entities/boss"}]}
        files = {
            "assets/a/lang/en_us.json": {"entity.a.boss": "Boss"},
            "data/a/loot_table/entities/boss.json": self.table(self.item("a:scale")),
            "data/cosmiocraft/loot_table/entities/a/boss.json": self.table(self.item("minecraft:diamond")),
            "data/cosmiocraft/loot_table/chests/quest_bag.json": self.table(self.item("minecraft:emerald")),
            "data/cosmiocraft/loot_modifiers/boss.json": modifier,
            "data/cosmiocraft/loot_modifiers/unlisted.json": dict(modifier, table="cosmiocraft:chests/quest_bag"),
            "data/neoforge/loot_modifiers/global_loot_modifiers.json": {"entries": ["cosmiocraft:boss"]},
        }
        self.assertEqual({"a:scale": {"mobs": ["a:boss"]}, "minecraft:diamond": {"mobs": ["a:boss"]}},
                         build_sources.sources(self.data(files)))

    def test_a_modifier_that_names_a_list_of_tables_and_a_chance(self):
        def table_is(name):
            return {"condition": "neoforge:loot_table_id", "loot_table_id": name}

        any_of = {"condition": "minecraft:any_of", "terms": [table_is("a:chests/base"), table_is("b:chests/vault")]}
        chance = {"condition": "minecraft:random_chance", "chance": 0.15}
        self.assertEqual({"a:chests/base", "b:chests/vault"}, build_sources.modifier_targets([any_of, chance]))
        self.assertEqual({"a:chests/base"}, build_sources.modifier_targets([any_of, table_is("a:chests/base")]))
        self.assertEqual({"minecraft:chests/x"}, build_sources.modifier_targets([chance, table_is("chests/x")]))
        # Conditions that name no table, or a list with another kind of term, say nothing about where it adds.
        self.assertEqual(set(), build_sources.modifier_targets([chance]))
        self.assertEqual(set(), build_sources.modifier_targets(
            [{"condition": "minecraft:any_of", "terms": [table_is("a:chests/base"), chance]}]))
        files = {
            "data/a/loot_table/chests/base.json": self.table(self.item("a:relic")),
            "data/b/loot_table/chests/vault.json": self.table(self.item("b:gem")),
            "data/cosmiocraft/loot_table/chests/world/disc.json": self.table(self.item("cosmiocraft:disc")),
            "data/cosmiocraft/loot_modifiers/discs.json": {"type": "neoforge:add_table", "conditions": [any_of, chance],
                                                           "table": "cosmiocraft:chests/world/disc"},
            "data/neoforge/loot_modifiers/global_loot_modifiers.json": {"entries": ["cosmiocraft:discs"]},
        }
        self.assertEqual({"a:relic": {"chests": ["a"]}, "b:gem": {"chests": ["b"]},
                          "cosmiocraft:disc": {"chests": ["a", "b"]}}, build_sources.sources(self.data(files)))

    def test_a_blocks_own_item_and_the_files_text(self):
        self.assertTrue(build_sources.own_block("a:rose", "a:rose"))
        self.assertTrue(build_sources.own_block("a:rose", "a:potted_rose"))
        self.assertTrue(build_sources.own_block("a:naga_trophy", "a:naga_wall_trophy"))
        self.assertFalse(build_sources.own_block("a:berry", "a:berry_bush"))
        self.assertFalse(build_sources.own_block("a:rose", "b:rose"))
        text = build_sources.text({"a:berry": {"blocks": ["a:bush"]}, "a:carp": {"fishing": True}})
        self.assertEqual({"a:berry": {"blocks": ["a:bush"]}, "a:carp": {"fishing": True}}, json.loads(text)["items"])
        # One item a line, so that a change shows as the lines it touches.
        self.assertEqual(['    "a:berry": {"blocks": ["a:bush"]},', '    "a:carp": {"fishing": true}'],
                         text.splitlines()[3:5])

    def test_the_mods_file_is_the_one_the_tool_writes(self):
        with open(build_sources.OUT, encoding="utf-8") as f:
            file = json.load(f)
        self.assertEqual(build_sources.ABOUT, file["about"])
        self.assertIn("quark:stoneling", file["items"]["quark:diamond_heart"]["mobs"])
        self.assertEqual(sorted(file["items"]), list(file["items"]))


class Music(unittest.TestCase):
    """tools/build-music.py: the list of the pack's music, and what is made from it."""

    @staticmethod
    def track(**changes):
        track = {"key": "in_time", "title": "In Time", "artist": "Stellardrone", "album": "Light Years", "year": 2013,
                 "page": "https://stellardrone.bandcamp.com/track/in-time", "license": "CC-BY-4.0",
                 "source": "Stellardrone - In Time.flac", "sha256": "ab" * 32, "size": 1000, "seconds": 227,
                 "loudness": -13.0, "disc": ["#2fa3b8", "#8fe3ee"]}
        track.update(changes)
        return {key: value for key, value in track.items() if value is not None}

    @staticmethod
    def music(*tracks):
        return {"id": "cosmiocraft_music", "name": "CosmioCraft Music", "version": "1.0.0", "music_loudness": -20.0,
                "disc_loudness": -16.0, "tracks": list(tracks)}

    def faults(self, **changes):
        return build_music.faults(self.music(self.track(**changes)))

    def test_the_packs_own_list_is_in_order_and_the_mod_is_in_step_with_it(self):
        music = build_music.load()
        self.assertEqual([], build_music.faults(music))
        self.assertEqual([], build_music.mod_faults(music))

    def test_a_sound_entry_and_a_full_list_pass(self):
        self.assertEqual([], self.faults())
        self.assertEqual([], self.faults(plays=["menu"], notes="Other people's audio, by the page's own words."))

    def test_only_licenses_that_let_the_pack_ship_a_track(self):
        self.assertEqual([], self.faults(license="CC0-1.0"))
        for license_name in ("CC-BY-NC-4.0", "CC-BY-ND-4.0", "CC-BY-NC-ND-4.0", "All rights reserved", ""):
            self.assertTrue(self.faults(license=license_name), license_name)

    def test_what_an_entry_must_hold(self):
        for name in ("title", "artist", "album", "year", "page", "license", "source", "sha256", "size", "seconds",
                     "loudness", "disc"):
            self.assertTrue(any(f'"{name}"' in fault for fault in self.faults(**{name: None})), name)
        for changes in ({"key": "In Time"}, {"key": "1st"}, {"page": "http://example.org/track"},
                        {"sha256": "AB" * 32}, {"sha256": "abc"}, {"source": "music/in time.flac"},
                        {"seconds": 0}, {"size": True}, {"loudness": "-13"}, {"plays": ["nether"]}, {"plays": []},
                        {"disc": ["#2fa3b8"]}, {"disc": ["blue", "#8fe3ee"]}, {"notes": 3}):
            self.assertTrue(self.faults(**changes), changes)

    def test_a_key_is_listed_once(self):
        found = build_music.faults(self.music(self.track(), self.track()))
        self.assertEqual(["pack/music.json, in_time: the key is listed twice"], found)

    def test_the_volume_brings_a_track_to_the_wanted_loudness_and_never_raises_it(self):
        self.assertEqual(0.45, build_music.volume(-20.0, -13.0))
        self.assertEqual(1.0, build_music.volume(-20.0, -20.0))
        self.assertEqual(1.0, build_music.volume(-16.0, -17.2))

    def test_the_sounds_are_one_event_per_place_and_one_per_disc(self):
        music = self.music(self.track(), self.track(key="quiet", loudness=-24.0, plays=["menu"]))
        sounds = build_music.sounds_json(music)
        self.assertEqual({"music.menu", "music.overworld", "music.space", "disc.in_time", "disc.quiet"}, set(sounds))
        self.assertEqual([{"name": "cosmiocraft_music:music/in_time", "stream": True, "volume": 0.45},
                          {"name": "cosmiocraft_music:music/quiet", "stream": True, "volume": 1.0}],
                         sounds["music.menu"]["sounds"])
        self.assertEqual(["cosmiocraft_music:music/in_time"], [s["name"] for s in sounds["music.space"]["sounds"]])
        self.assertEqual([{"name": "cosmiocraft_music:disc/in_time", "stream": True, "volume": 0.71}],
                         sounds["disc.in_time"]["sounds"])

    def test_the_mods_files_for_a_disc(self):
        files = build_music.mod_files(self.music(self.track()))
        song = json.loads(files["data/cosmiocraft/jukebox_song/in_time.json"])
        self.assertEqual({"sound_id": "cosmiocraft_music:disc.in_time"}, song["sound_event"])
        self.assertEqual(227.0, song["length_in_seconds"])
        self.assertEqual({"translate": "jukebox_song.cosmiocraft.in_time"}, song["description"])
        model = json.loads(files["assets/cosmiocraft/models/item/music_disc_in_time.json"])
        self.assertEqual("cosmiocraft:item/music_disc_in_time", model["textures"]["layer0"])

    def test_the_credits_name_title_artist_page_and_license(self):
        music = self.music(self.track(notes="The album's page says so."))
        credits = build_music.credits(music)
        for text in ('"In Time" by Stellardrone', "Light Years (2013)", "https://stellardrone.bandcamp.com/track/in-time",
                     "CC BY 4.0, https://creativecommons.org/licenses/by/4.0/", "converted to Ogg Vorbis",
                     "The album's page says so."):
            self.assertIn(text, credits)
        toml = build_music.mods_toml(music)
        for text in ('modLoader="lowcodefml"', 'modId="cosmiocraft_music"', 'version="1.0.0"', 'license="CC-BY-4.0"',
                     'side="CLIENT"'):
            self.assertIn(text, toml)
        self.assertEqual({"tracks": {"cosmiocraft_music:music/in_time": {"title": "In Time", "artist": "Stellardrone"}}},
                         build_music.tracks_json(music))

    def test_the_music_page_names_every_track_with_its_page_and_license(self):
        self.assertEqual(build_music.LICENSES, make_docs.MUSIC_LICENSES)
        music = build_music.load()
        page = make_docs.music_markdown(music, "CosmioCraft")
        for track in music["tracks"]:
            self.assertIn(f"[{track['title']}]({track['page']})", page)
            self.assertIn(build_music.LICENSES[track["license"]][1], page)
            if track.get("notes"):
                self.assertIn(track["notes"], page)

    def test_a_discs_picture_is_a_round_disc_with_its_label(self):
        try:
            import PIL  # noqa: F401
        except ImportError:
            self.skipTest("Pillow is not installed")
        picture = build_music.disc_picture("#2fa3b8", "#8fe3ee")
        self.assertEqual((16, 16), picture.size)
        self.assertEqual(0, picture.getpixel((0, 0))[3])
        self.assertEqual(0, picture.getpixel((15, 15))[3])
        self.assertEqual((0x2f, 0xa3, 0xb8, 255), picture.getpixel((9, 9)))
        self.assertEqual((0x8f, 0xe3, 0xee, 255), picture.getpixel((6, 6)))
        self.assertEqual(164, sum(1 for x in range(16) for y in range(16) if picture.getpixel((x, y))[3]))


class GuideNotes(unittest.TestCase):
    """tools/build-guide.py: the rules of the Guide's notes."""

    def problems(self, **changes):
        note = {"key": "lamp", "title": "Lighting a Room", "text": ["{key:key.use} lights it."], "items": ["minecraft:lantern"],
                "quest": "welcome.welcome", **changes}
        found = []
        build_guide.check_note("here", note, {"key.use": {}}, {"welcome.welcome"}, found)
        return [problem.removeprefix("here: ") for problem in found]

    def test_a_good_note_passes(self):
        self.assertEqual([], self.problems())

    def test_what_a_note_names_exists(self):
        self.assertEqual(["pack/keybinds.json has no key 'key.gone'"], self.problems(text=["{key:key.gone} lights it."]))
        self.assertEqual(["the quest book has no quest 'welcome.gone' (chapter.key)"], self.problems(quest="welcome.gone"))
        self.assertEqual(["'Lantern' is no id"], self.problems(items=["Lantern"]))
        self.assertEqual(["nothing reads 'item'"], self.problems(item="minecraft:lantern"))

    def test_the_wording_of_the_quest_book(self):
        self.assertEqual(1, len(self.problems(text=["Then you light it."])))
        self.assertEqual(1, len(self.problems(text=["A lantern \u2013 or a torch."])))
        self.assertEqual(1, len(self.problems(text=["A lantern"])))
        self.assertEqual(1, len(self.problems(title="Lighting a room")))
        self.assertEqual(1, len(self.problems(text=["Light. " * 200])))

    def test_a_translation_names_the_same_keys(self):
        self.assertEqual([], build_guide.zip_keys({"text": ["{key:a} and {key:b}."]}, {"text": ["{key:b} y {key:a}."]}))
        self.assertEqual(1, len(build_guide.zip_keys({"text": ["{key:a} sorts."]}, {"text": ["Ordena."]})))


class CrashRules(unittest.TestCase):
    """tools/check-crash-rules.py: a rule's advice for a server, on a made-up rules file and on the pack's own."""

    RULE = """format = 1

[[rule]]
id = "out-of-memory"
text = ['java\\.lang\\.OutOfMemoryError']
fix = "raise-memory"

[rule.title]
en = "Out of Memory"
es = "Sin memoria"

[rule.advice]
en = "The game needs more memory."
es = "El juego necesita mas memoria."
"""

    def rules(self, more=""):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "crash-rules.toml")
            with open(path, "w", encoding="utf-8") as f:
                f.write(self.RULE + more)
            return check_crash_rules.check(path)

    def test_a_rule_without_advice_for_a_server(self):
        data, problems = self.rules()
        self.assertEqual(problems, [])
        self.assertNotIn("server_advice", check_crash_rules.release_json(data)["rules"][0])

    def test_advice_for_a_server_goes_into_the_release(self):
        data, problems = self.rules('\n[rule.server_advice]\nen = "Raising -Xmx solves this."\nes = "Subir -Xmx lo resuelve."\n')
        self.assertEqual(problems, [])
        self.assertEqual(check_crash_rules.release_json(data)["rules"][0]["server_advice"],
                         {"en": "Raising -Xmx solves this.", "es": "Subir -Xmx lo resuelve."})

    def test_advice_for_a_server_is_checked_like_the_other_texts(self):
        _, problems = self.rules('\n[rule.server_advice]\nen = "Raising -Xmx solves this."\n')
        self.assertEqual([p.split(": ", 1)[1] for p in problems], ["rule out-of-memory: server_advice: no es"])
        _, problems = self.rules('\n[rule.server_advice]\nen = "Raise it!"\nes = "Subir -Xmx lo resuelve."\n')
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("server_advice.en: one line", problems[0])

    def test_the_rules_a_server_can_meet_have_the_advice(self):
        data, problems = check_crash_rules.check()
        self.assertEqual(problems, [])
        # A server has no shaders and no OptiFine: those two rules have none, and the dashboard passes them over.
        self.assertEqual({r["id"] for r in data["rule"] if "server_advice" in r},
                         {"out-of-memory", "added-jar-conflict", "missing-pinned-jar", "wrong-java"})


class Titles(unittest.TestCase):
    """tools/titles.py: Title Case, the form of the project's English names."""

    def test_names_as_the_game_writes_them(self):
        for plain, name in (("True coal miner", "True Coal Miner"), ("Somewhere to put it", "Somewhere to Put It"),
                            ("We need to go deeper", "We Need to Go Deeper"), ("the end", "The End"),
                            ("A friend in", "A Friend In"), ("Wanted: illagers", "Wanted: Illagers"),
                            ("Artifacts: on the move", "Artifacts: On the Move"),
                            ("Just a 'fetch' quest", "Just a 'Fetch' Quest"), ("Deep-sea treasure", "Deep-Sea Treasure"),
                            ("Fee-fi-fo-fum", "Fee-Fi-Fo-Fum"), ("Show/hide minimap", "Show/Hide Minimap"), ("chunks/s", "Chunks/s"), ("Rate (chunks/s)", "Rate (Chunks/s)"),
                            ("2x2 grid of JEI", "2x2 Grid of JEI"), ("Extras & graphics", "Extras & Graphics"),
                            ("What's for dinner?", "What's for Dinner?"), ("Why so salty?", "Why So Salty?"),
                            ("records.json, works.json and players.json", "records.json, works.json and players.json"),
                            ("The `cc_works` objective", "The `cc_works` Objective"),
                            ("File in `pack/quests/`", "File in `pack/quests/`"),
                            ("Settings of `a b` and more", "Settings of `a b` and More"),
                            ("Steam 'n' rails: block sets", "Steam 'n' Rails: Block Sets"),
                            ("On the server only (34)", "On the Server Only (34)")):
            self.assertEqual(titles.title_case(plain), name)
            self.assertEqual(titles.problems(name), [], name)
            if plain != name:
                self.assertTrue(titles.problems(plain), plain)

    def test_a_small_word_inside_a_name_is_right_either_way(self):
        for name in ("Hang In There", "Hang in There", "A Friend in Me", "Turn On the Lights"):
            self.assertEqual(titles.problems(name), [], name)
            self.assertEqual(titles.title_case(name), name)
        self.assertEqual(titles.problems("Hang in there"), ["there"])
        self.assertEqual(titles.problems("on the Move"), ["on"])
        self.assertEqual(titles.problems("Look-out"), ["Look-out"])

    def test_the_books_names_and_the_generated_lists(self):
        build_quests = load_module("build_quests", "build-quests.py")
        self.assertTrue(build_quests.is_name(("quest", "c", "q", "title")))
        self.assertTrue(build_quests.is_name(("quest", "c", "q", "loot_title")))
        self.assertTrue(build_quests.is_name(("chapter", "c", "title")))
        self.assertTrue(build_quests.is_name(("group", "g")))
        for sentence in (("chapter", "c", "subtitle"), ("quest", "c", "q", "text"), ("quest", "c", "q", "check", 0),
                         ("quest", "c", "q", "command", 0)):
            self.assertFalse(build_quests.is_name(sentence), sentence)
        # The key layout's groups are headings of docs/keys.md and of the app's Controls page.
        for group in sorted({key["group"] for key in read_json("pack", "keybinds.json")["keys"]}):
            self.assertEqual(titles.problems(group), [], group)

    # The texts of the app and of the dashboard that are names: a page's name and title, a heading, a view and a
    # table's column. Every other text there is a sentence or the label of one thing, and stays as written.
    SCREEN_NAME = re.compile(r"(^|\.)(nav\.(?!label$|attention$|language$|signOut$)[\w-]+|title(\.[\w-]+)?|heading|\w+Title"
                             r"|(views|columns|joinColumns|changeColumns)\.(?!label$)[\w-]+)$")
    SCREEN_KEY = r"""["']?([\w.-]+)["']?:\s*"""
    SCREEN_TEXT = r"""(["'])((?:(?!\2)[^\\]|\\.)*)\2"""

    def screen_texts(self, *path):
        """{dotted key: text} of an English text file of the app or the dashboard, for its plain one-line texts."""
        found, stack = {}, []
        with open(os.path.join(ROOT, *path), encoding="utf-8") as f:
            lines = f.read().split("\n")
        for line in lines:
            indent = len(line) - len(line.lstrip())
            if line.strip():
                while stack and stack[-1][0] >= indent:
                    stack.pop()
            where = ".".join(name for _, name in stack)
            opened = re.match(r"^\s*" + self.SCREEN_KEY + r"\{\s*$", line)
            group = re.match(r"^\s*" + self.SCREEN_KEY + r"\{(.*)\},?\s*$", line)
            single = re.match(r"^\s*" + self.SCREEN_KEY + self.SCREEN_TEXT + r",?\s*$", line)
            if opened:
                stack.append((indent, opened.group(1)))
            elif group:
                for key, _, text in re.findall(self.SCREEN_KEY + self.SCREEN_TEXT, group.group(2)):
                    found[f"{where}.{group.group(1)}.{key}"] = text
            elif single:
                found[f"{where}.{single.group(1)}"] = single.group(3)
        return found

    def test_page_names_and_headings_of_the_app_and_the_dashboard(self):
        for path, least in ((("app", "src", "renderer", "texts", "en.ts"), 40),
                            (("server", "dashboard", "web", "js", "texts", "en.js"), 60)):
            names = {key: text for key, text in self.screen_texts(*path).items() if self.SCREEN_NAME.search(key)}
            self.assertGreater(len(names), least, path)       # the reader still finds them
            wrong = {key: titles.title_case(text) for key, text in names.items() if titles.problems(text)}
            self.assertEqual(wrong, {}, f"{'/'.join(path)}: names not in Title Case (tools/titles.py)")

    # Every text of a screen that is not a sentence is a label, in Title Case: a button, a link, a column, an option,
    # a status. The exceptions are pieces of sentences that start with a capital, and the dashboard's records: the
    # logbook's lines (what needs attention and what happened) and the problems it reports are statements, written
    # without a full stop.
    APP_PIECES = {"Saved to the Desktop as", "Saved to the Downloads folder as"}        # a file's name follows
    LOGBOOK_LABELS = {"logbook." + key for key in (
        "title", "backingUp", "restartBegun", "needs", "online", "events", "chat", "earlier", "addToWhitelist", "unban",
        "approve", "dismiss", "turnOff", "backUpNow", "updateOpen", "facts")}
    MOD_MESSAGES = {"cosmiocraft_server.link.unsent"}

    def label_problems(self, texts, record=lambda path, text: False):
        """{place: the text in Title Case} for each label of [(line, path, text)] that is not in it."""
        return {f"{line} {path}": titles.title_case(text) for line, path, text in texts
                if titles.is_label(text) and titles.problems(text) and not record(path, text)}

    def test_labels_of_the_app_the_dashboard_and_the_mods(self):
        with open(os.path.join(ROOT, "app", "src", "renderer", "texts", "en.ts"), encoding="utf-8") as f:
            source = f.read()
        texts = titles.script_texts(source[source.index("export const en = {"):source.index("export type Texts")])
        self.assertGreater(len(texts), 800)
        self.assertEqual(self.label_problems(texts, lambda path, text: text in self.APP_PIECES
                                             or path.startswith("performance.found.slowParts")), {},
                         "app/src/renderer/texts/en.ts: labels not in Title Case (tools/titles.py)")
        with open(os.path.join(ROOT, "server", "dashboard", "web", "js", "texts", "en.js"), encoding="utf-8") as f:
            texts = titles.script_texts(f.read())
        self.assertGreater(len(texts), 800)
        self.assertEqual(self.label_problems(
            texts, lambda path, text: path.startswith("logbook") and path not in self.LOGBOOK_LABELS
            or path.startswith(("problems", "players.addressView.profiles"))), {},
            "server/dashboard/web/js/texts/en.js: labels not in Title Case (tools/titles.py)")
        for mod in ("cosmiocraft", "cosmiocraft_server"):
            path = ("mods", mod, "src", "main", "resources", "assets", mod, "lang", "en_us.json")
            texts = [(0, key, re.sub(r"%(\d\$)?[sd]", "0", text).strip("[]")) for key, text in read_json(*path).items()]
            self.assertEqual(self.label_problems(texts, lambda key, text: key in self.MOD_MESSAGES), {},
                             f"{'/'.join(path)}: labels not in Title Case (tools/titles.py)")
        labels = [(0, key["name"], key["label"]) for key in read_json("pack", "keybinds.json")["keys"]]
        self.assertEqual(self.label_problems(labels), {},
                         "pack/keybinds.json: key labels not in Title Case (tools/titles.py)")
        with open(os.path.join(ROOT, "pack", "crash-rules.toml"), encoding="utf-8") as f:
            crash_titles = [(n, "title", line.split('"')[1]) for n, line in enumerate(f, 1) if line.startswith('en = "')]
        self.assertGreater(len(crash_titles), 10)
        self.assertEqual(self.label_problems(crash_titles), {},
                         "pack/crash-rules.toml: a failure's English title not in Title Case (tools/titles.py)")

    def test_one_word_for_one_thing(self):
        self.assertEqual(words.second_words("Install the latest driver, then try again."),
                         [("latest", "newest"), ("try again", "Retry")])
        self.assertEqual(words.second_words("This session ends with Sign out. Sign Out ends it; to sign out, press it."),
                         [("Sign out", "Sign Out")])
        self.assertEqual(words.second_words("The newest release is refreshed-looking; Check Again asks anew."), [])
        self.assertEqual(words.problems([(3, "guide.view", "Show"), (4, "players.views.label", "View"),
                                         (5, "health.overview", "Show"), (6, "common.again", "Refresh")]),
                         ["3 guide.view: a chooser of views is named 'View', not 'Show'",
                          "6 common.again: 'Refresh' is 'Check Again' everywhere else"])
        # Every English text of the app, the dashboard and the mods: labels and sentences alike.
        with open(os.path.join(ROOT, "app", "src", "renderer", "texts", "en.ts"), encoding="utf-8") as f:
            source = f.read()
        texts = titles.script_texts(source[source.index("export const en = {"):source.index("export type Texts")])
        self.assertGreater(len(texts), 800)
        self.assertEqual(words.problems(texts), [], "app/src/renderer/texts/en.ts (tools/words.py has the list)")
        with open(os.path.join(ROOT, "server", "dashboard", "web", "js", "texts", "en.js"), encoding="utf-8") as f:
            texts = titles.script_texts(f.read())
        self.assertGreater(len(texts), 800)
        self.assertEqual(words.problems(texts), [],
                         "server/dashboard/web/js/texts/en.js (tools/words.py has the list)")
        for mod in ("cosmiocraft", "cosmiocraft_server"):
            path = ("mods", mod, "src", "main", "resources", "assets", mod, "lang", "en_us.json")
            self.assertEqual(words.problems([(0, key, text) for key, text in read_json(*path).items()]), [],
                             f"{'/'.join(path)} (tools/words.py has the list)")

    # A section or a setting of the CosmioCraft mod's settings: the name it is built with.
    SETTING = re.compile(r"""\.(?:push|define[A-Za-z]*)\(\s*"([A-Za-z]+)\"""")

    def test_every_setting_of_the_mods_settings_screen_has_its_texts(self):
        # The screen (Mods, CosmioCraft, Config) names a section or a setting by cosmiocraft.configuration.<name>
        # and explains it by <name>.tooltip. Without the two texts it shows the key.
        self.assertEqual(self.SETTING.findall('builder.comment("Music.").push("music");\n'
                                              'SHARE = builder\n.defineInRange("overworldShare", 50, 0, 100);'),
                         ["music", "overworldShare"])
        folder = ("mods", "cosmiocraft", "src", "main")
        source = os.path.join(ROOT, *folder, "java", "io", "github", "cosmiobeans", "cosmiocraft", "client",
                              "ClientSettings.java")
        with open(source, encoding="utf-8") as f:
            names = self.SETTING.findall(f.read())
        self.assertGreater(len(names), 8)
        for language in ("en_us", "es_es"):
            texts = read_json(*folder, "resources", "assets", "cosmiocraft", "lang", language + ".json")
            missing = [key for name in names
                       for key in (f"cosmiocraft.configuration.{name}", f"cosmiocraft.configuration.{name}.tooltip")
                       if not texts.get(key)]
            self.assertEqual(missing, [], f"{language}.json: a setting of ClientSettings.java without its text")

    # A game rule the CosmioCraft mod adds: the name it joins the game's list with.
    GAME_RULE = re.compile(r"""GameRules\s*\.register\(\s*"([A-Za-z]+)\"""")

    def test_every_game_rule_of_the_mod_has_its_texts(self):
        # The game's Edit Game Rules screen names a rule by gamerule.<name> and explains it by <name>.description.
        # Without the two texts it shows the key.
        self.assertEqual(self.GAME_RULE.findall('rule = GameRules\n        .register("chatWebLinks", GameRules.Category'),
                         ["chatWebLinks"])
        folder = ("mods", "cosmiocraft", "src", "main")
        names = []
        for path, _, files in os.walk(os.path.join(ROOT, *folder, "java")):
            for name in files:
                if name.endswith(".java"):
                    with open(os.path.join(path, name), encoding="utf-8") as f:
                        names += self.GAME_RULE.findall(f.read())
        self.assertIn("chatWebLinks", names)
        for language in ("en_us", "es_es"):
            texts = read_json(*folder, "resources", "assets", "cosmiocraft", "lang", language + ".json")
            missing = [key for name in names for key in (f"gamerule.{name}", f"gamerule.{name}.description")
                       if not texts.get(key)]
            self.assertEqual(missing, [], f"{language}.json: a game rule of the mod without its text")

    # What a server script prints: a step's heading, and the label of one or two words in front of a value
    # ("Server Folder: /srv/minecraft"). A name the script fills in counts as a word with a capital. The updater's
    # own lines (server/dashboard, Update*.java) are not here: a dashboard on a server reads the step lines of the
    # release it updates to (PackUpdate.stage), so they change only once dashboards in use read both forms.
    SCRIPT_STEP = re.compile(r"""\b(?:step|Write-Step)\s+(["'])(.+?)\1\s*$""")
    SCRIPT_LABEL = re.compile(r"""\b(?:note|Write-Note)\s+["']([A-Z][A-Za-z']*(?:,? [A-Za-z']+)?):\s""")
    SCRIPT_VALUE = re.compile(r"\$\((?:[^()]|\([^()]*\))*\)|\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_.]*")

    def test_headings_and_labels_of_the_server_scripts(self):
        folder = os.path.join(ROOT, "server")
        steps, labels = [], []
        for name in sorted(os.listdir(folder)):
            if not name.endswith((".sh", ".ps1")):
                continue
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                for n, line in enumerate(f, 1):
                    step = self.SCRIPT_STEP.search(line.rstrip())
                    if step and not line.lstrip().startswith(("function ", "step()")):
                        steps.append((n, name, self.SCRIPT_VALUE.sub("X", step.group(2))))
                    label = self.SCRIPT_LABEL.search(line)
                    if label:
                        labels.append((n, name, label.group(1)))
        self.assertGreater(len(steps), 25)
        self.assertGreater(len(labels), 30)
        wrong = {f"{name}:{n}": titles.title_case(text) for n, name, text in steps + labels if titles.problems(text)}
        self.assertEqual(wrong, {}, "server/: headings and labels not in Title Case (tools/titles.py)")

    def test_the_packs_server_list_message_is_the_one_the_dashboard_tests_stamp(self):
        """A new server's message names the pack, Minecraft and NeoForge with stand-in numbers, which the updater
        replaces (MotdVersions.java). The dashboard's tests stamp this very line, so a message changed here is
        changed there, and one the updater would not find fails there."""
        with open(os.path.join(ROOT, "pack", "server.properties"), encoding="ascii") as f:
            lines = [line.rstrip("\n") for line in f if line.startswith("motd=")]
        self.assertEqual(len(lines), 1)
        with open(os.path.join(ROOT, "server", "dashboard", "test", "cosmiocraft", "dashboard", "ServerTests.java"),
                  encoding="utf-8") as f:
            self.assertIn('PACK_MOTD = "%s";' % lines[0].replace("\\", "\\\\"), f.read())
        for name in ("CosmioCraft", "Minecraft", "NeoForge"):
            self.assertRegex(lines[0], name + r"(?:\\u00A7[0-9a-z]| )+0\.0\.0", name)

    def test_the_mod_is_built_against_the_emi_the_iris_and_the_jade_the_pack_ships(self):
        """The CosmioCraft mod reaches into classes of EMI (the place of its search bar) and of Iris (its shader
        packs) that are no part of an interface those mods keep. It is compiled against one file of each, so that
        file is the one the pack ships: with a newer one in the pack alone, the mod would reach into classes nobody
        compiled it against. Jade is named by its file as well (its version number names several files), and moves
        its tooltip's place through the interface it keeps for plugins."""
        with open(os.path.join(ROOT, "mods", "gradle.properties"), encoding="utf-8") as f:
            build = dict(line.strip().split("=", 1) for line in f if "=" in line and not line.startswith("#"))
        with open(os.path.join(ROOT, "pack", "mods.json"), encoding="utf-8") as f:
            pins = {mod["name"]: mod for mod in json.load(f)["mods"]}
        self.assertEqual(build["emi_version"], pins["EMI"]["version_id"], "mods/gradle.properties: emi_version")
        self.assertEqual(build["iris_version"], pins["Iris Shaders"]["version"], "mods/gradle.properties: iris_version")
        self.assertEqual(build["jade_version"], pins["Jade"]["version_id"], "mods/gradle.properties: jade_version")

    def test_a_label_a_sentence_and_a_piece_of_one(self):
        for label in ("Check Again", "Online, No Players", "Voice Chat: Checking", "12 Quests", "Backing Up…"):
            self.assertTrue(titles.is_label(label) or label[0].isdigit(), label)
        for other in ("The settings could not be read.", "Close the game?", "and 3 more", "3 more", "Saved as ",
                      "These files differ:", "Found. Game Folder: C:", " shows the server status"):
            self.assertFalse(titles.is_label(other), other)
        # A unit after a figure stays as written, wherever it stands.
        self.assertEqual(titles.title_case("4, 12 s in total"), "4, 12 s in Total")
        self.assertEqual(titles.title_case("under 1 min"), "Under 1 min")
        self.assertEqual(titles.problems("3 h 20 min"), [])
        self.assertEqual(titles.problems("Slowest Frame 31 ms"), [])
        self.assertEqual(titles.problems("The last s"), ["last", "s"])

    def test_the_texts_of_a_script(self):
        source = ("// 'a comment'\nexport default {\n  nav: {\n    home: 'Home',\n    'not-found': \"It's gone.\",\n"
                  "    /* 'another' */\n    online: (n) =>\n      n === 0 ? 'Online, no players' : `Online, ${plural(n, 'one', `${n} "
                  "many`)} here`,\n    facts: { state: 'State', since: 'Up since' },\n  },\n};\n")
        self.assertEqual(titles.script_texts(source), [
            (4, "nav.home", "Home"), (5, "nav.not-found", "It's gone."), (8, "nav.online", "Online, no players"),
            (8, "nav.online", "Online, 0 here"), (9, "nav.facts", "State"), (9, "nav.facts", "Up since")])

    def test_headings_and_table_headers_of_a_guide(self):
        text = ("# Server guide\n\n## Setting It Up\n\n| Setting | What it does |\n|---|---|\n| `a` | what it does |\n\n"
                "```\n# a comment in a code block\n```\n\n### [Signed releases](#x) and `state.json`\n\n"
                "| not a header | row |\n")
        self.assertEqual(check_docs.title_problems("docs/x.md", text), [
            "docs/x.md:1: 'Server guide' is a heading and not in Title Case: 'Server Guide' (tools/titles.py has the "
            "rule)",
            "docs/x.md:5: 'What it does' is a heading and not in Title Case: 'What It Does' (tools/titles.py has the "
            "rule)",
            "docs/x.md:13: '[Signed releases](#x) and `state.json`' is a heading and not in Title Case: 'Signed "
            "Releases and `state.json`' (tools/titles.py has the rule)"])
        # A guide under a path named in TITLES_LATER is left alone.
        later, check_docs.TITLES_LATER = check_docs.TITLES_LATER, ("mods/later/",)
        try:
            self.assertEqual(check_docs.title_problems("mods/later/docs/x.md", text), [])
        finally:
            check_docs.TITLES_LATER = later


class GameWindows(unittest.TestCase):
    """tools/check-windows.py, on a made-up list and made-up lines of a game's log."""

    DATA = {"world_name": "windowcheck", "window": [1280, 720], "scale": 2, "limit": 50,
            "world": ["command fill ~-3 199 ~-2 ~3 205 ~5 minecraft:black_concrete hollow"],
            "skip": [{"block": "example:bomb", "why": "It takes the room apart."}],
            "scenes": [{"name": "inventory", "what": "The inventory.", "steps": ["inventory", "wait 1"],
                        "after": ["close"]}],
            "accepted": [{"window": "example:map_table", "up_to": 180, "why": "The map in it is paper."}]}

    def log(self, *lines):
        return check_windows.read_log("\n".join(
            "[28Dec2026 05:30:07.123] [Render thread/INFO] [DevSteps/]: DevSteps: " + line for line in lines))

    def window(self, source, menu, light, screen="net.example.ChestScreen", pictures="-", title="Chest"):
        box = "232 96 176 168" if menu != "-" else "- - - -"
        return (f"window from {source} screen {screen} menu {menu} box {box} light {light} frame 28 mean 30 "
                f"pictures {pictures} title {title}")

    def whole(self, *windows, done=True):
        lines = [self.window("inventory", "-", 14, screen="net.example.InventoryScreen", title="Crafting"),
                 "windows blocks 3 of 900 at 0 200 2"]
        for line in windows:
            lines += ["window try " + line.split()[2], line]
        if done:
            lines.append(f"windows done 3 blocks {len(windows)} windows")
        return self.log(*lines)

    def test_the_pack_s_own_list_is_sound(self):
        data = read_json("pack", "windows.json")
        self.assertEqual(check_windows.problems_in(data), [])
        lines = check_windows.steps(data)
        self.assertEqual(lines[-2:], ["windowmap blocks", "quit"])
        self.assertEqual(sum(line.startswith("windowmap screen ") for line in lines), len(data["scenes"]))
        # The room is built before anything is measured.
        self.assertLess(lines.index(data["world"][0]), min(i for i, line in enumerate(lines)
                                                           if line.startswith("windowmap ")))

    def test_a_list_with_faults(self):
        data = copy.deepcopy(self.DATA)
        self.assertEqual(check_windows.problems_in(data), [])
        self.assertIn("limit: a number of pixels in a thousand, from 1 to 999",
                      check_windows.problems_in({**data, "limit": 1000}))
        data["scenes"].append({"name": "inventory", "what": "Twice.", "steps": ["inventory"]})
        data["scenes"].append({"name": "Trades", "what": "", "steps": []})
        data["accepted"].append({"window": "example:map_table", "up_to": 200, "why": "Again."})
        data["accepted"].append({"window": "example:chart_table", "up_to": 40, "why": "Below the limit."})
        data["skip"].append({"block": "example:mine"})
        problems = check_windows.problems_in(data)
        self.assertEqual(len(problems), 6, problems)
        self.assertIn("accepted example:chart_table: needs up_to, a number above the limit", problems)
        self.assertIn("2 scenes are named inventory", problems)

    def test_steps(self):
        lines = check_windows.steps(self.DATA)
        self.assertEqual(lines[:8], ["title 5", "focused", "window 1280 720", "guiscale 2", "wait 2",
                                     "singleplayer windowcheck", "world 6", "wait 20"])
        self.assertEqual(lines[8:], [self.DATA["world"][0], "inventory", "wait 1", "windowmap screen inventory",
                                     "close", "windowmap skip example:bomb", "windowmap blocks", "quit"])
        # For named blocks alone: the same world and scenes, so that the same check reads the log.
        only = check_windows.steps(self.DATA, ["example:chest", "example:map_table"])
        self.assertEqual(only[:-2] + only[-2:], lines[:-2] + ["windowmap only example:chest",
                                                              "windowmap only example:map_table"] + lines[-2:])

    def test_reads_a_window(self):
        log = self.whole(self.window("example:chest", "example:chest", 15,
                                     pictures="example:textures/gui/chest.png,example:textures/gui/slot.png",
                                     title="A Chest of Oak"))
        self.assertEqual(log["blocks"], 3)
        self.assertTrue(log["done"])
        self.assertEqual(log["tried"], ["example:chest"])
        window = log["windows"][1]
        self.assertEqual((window["from"], window["name"], window["light"], window["title"]),
                         ("example:chest", "example:chest", 15, "A Chest of Oak"))
        self.assertEqual(window["pictures"], ["example:textures/gui/chest.png", "example:textures/gui/slot.png"])
        # A screen without a menu is named by its class.
        self.assertEqual(log["windows"][0]["name"], "net.example.InventoryScreen")

    def test_dark_windows_pass(self):
        log = self.whole(self.window("example:chest", "example:chest", 15),
                         self.window("example:map_table", "example:map_table", 153))
        self.assertEqual(check_windows.check(self.DATA, log), ([], []))

    def test_a_light_window(self):
        log = self.whole(self.window("example:oak_chest", "example:chest", 15),
                         self.window("example:pale_chest", "example:chest", 921,
                                     pictures="example:textures/screens/chest.png"),
                         self.window("example:sign", "-", 300, screen="net.example.SignScreen", title=""))
        problems, notes = check_windows.check(self.DATA, log)
        self.assertEqual(len(problems), 2, problems)
        # The lightest first, by the lightest block that opens it, with the pictures that came with it.
        self.assertTrue(problems[0].startswith("example:chest: 921 of 1000 pixels are light (the limit is 50), "
                                               "opened from example:pale_chest"), problems[0])
        self.assertIn("example:textures/screens/chest.png", problems[0])
        self.assertTrue(problems[1].startswith("net.example.SignScreen: 300 of 1000"), problems[1])
        self.assertEqual(notes, ["Accepted and not shown in this game: example:map_table"])

    def test_an_accepted_window_lighter_than_accepted(self):
        log = self.whole(self.window("example:map_table", "example:map_table", 900))
        problems, _ = check_windows.check(self.DATA, log)
        self.assertEqual(problems, ["example:map_table: 900 of 1000 pixels are light, more than the 180 it is "
                                    "accepted with, opened from example:map_table, titled \"Chest\""])

    def test_an_accepted_window_that_is_dark_now(self):
        log = self.whole(self.window("example:map_table", "example:map_table", 20))
        self.assertEqual(check_windows.check(self.DATA, log),
                         ([], ["Accepted and no longer light: example:map_table (20 of 1000)"]))

    def test_a_run_that_stopped(self):
        log = self.whole(self.window("example:chest", "example:chest", 15), done=False)
        problems, _ = check_windows.check(self.DATA, log)
        self.assertEqual(len(problems), 1, problems)
        self.assertIn("stopped at example:chest, after 1 of 3", problems[0])

    def test_a_scene_or_a_window_without_a_measurement(self):
        log = self.log("window unknown example:chset", "windows blocks 3 of 900 at 0 200 2",
                       "window try example:chest", "window unmeasured example:chest", "window moved example:gate",
                       "windows done 3 blocks 0 windows")
        problems, notes = check_windows.check(self.DATA, log)
        self.assertEqual(problems, ["scene inventory: the log has no measurement of it",
                                    "example:chest: its window opened and could not be measured",
                                    "example:chset: named with --blocks, and the game has no such block"])
        self.assertIn("Blocks that moved the player (put back each time): example:gate", notes)


class QuestBookPictures(unittest.TestCase):
    """The night that tools/draw-brand.py draws for the quest book: its sky, its panels and their frame."""

    def setUp(self):
        try:
            import PIL  # noqa: F401
        except ImportError:
            self.skipTest("Pillow is not installed")
        self.draw = load_module("draw_brand", "draw-brand.py")

    def colors(self, picture):
        return {"#%02x%02x%02x" % color[:3] for _, color in picture.getcolors(picture.width * picture.height)
                if color[3]}

    def test_the_noise_is_the_dark_looks(self):
        # NightLook.noise in the mod, by hand for two places: the pictures follow the windows only while both agree.
        self.assertEqual(0, self.draw.night_noise(0, 0, 0))
        n = (3 * 374761393 + 5 * 668265263 + 1 * 0x7FFFFFFF) & 0xFFFFFFFF
        n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
        self.assertEqual((n ^ (n >> 16)) & 0xFFFF, self.draw.night_noise(3, 5, 1))

    def test_the_sky_has_stars_and_a_panel_has_none(self):
        night = self.draw.NIGHT
        sky, panel = self.draw.quest_sky(), self.draw.quest_panel()
        self.assertEqual(((256, 256), (128, 128)), (sky.size, panel.size))
        self.assertEqual({night["deep"], night["deep_light"], night["deep_dark"], night["deep_dim"],
                          night["deep_star"], night["warm"]}, self.colors(sky))
        self.assertEqual({night["sky"], night["sky_light"], night["sky_dark"]}, self.colors(panel))
        self.assertEqual(sky.tobytes(), self.draw.quest_sky().tobytes())

    def test_the_frame_has_grass_on_top_and_one_color_along_each_edge(self):
        night = self.draw.NIGHT
        frame = self.draw.quest_frame()
        self.assertEqual((16, 16), frame.size)
        rgb = lambda name: self.draw.rgb(night[name]) + (255,)
        # the parts between the corners of 4 are stretched: every pixel of a row or column there is the same
        for at in range(4, 12):
            self.assertEqual([rgb("line"), rgb("grass"), rgb("grass_low")], [frame.getpixel((at, y)) for y in range(3)])
            self.assertEqual([rgb("line"), rgb("light"), rgb("light")], [frame.getpixel((x, at)) for x in range(3)])
            self.assertEqual([rgb("shade"), rgb("shade"), rgb("line")], [frame.getpixel((x, at)) for x in (13, 14, 15)])
            self.assertEqual([rgb("shade"), rgb("shade"), rgb("line")], [frame.getpixel((at, y)) for y in (13, 14, 15)])
            self.assertEqual(0, frame.getpixel((at, at))[3])
        # round corners
        self.assertEqual(0, frame.getpixel((0, 0))[3])
        self.assertEqual(rgb("line"), frame.getpixel((1, 1)))


class WindowPictures(unittest.TestCase):
    """The windows that tools/draw-brand.py draws: every slot and part is drawn where the mod's code puts it."""

    WINDOW = ("mods/cosmiocraft/src/main/java/io/github/cosmiobeans/cosmiocraft/client/grindstone/"
              "GrindstoneWindow.java")

    def setUp(self):
        try:
            import PIL  # noqa: F401
        except ImportError:
            self.skipTest("Pillow is not installed")
        self.draw = load_module("draw_brand", "draw-brand.py")
        with open(os.path.join(ROOT, self.WINDOW), encoding="utf-8") as f:
            self.code = f.read()

    def number(self, name):
        return int(re.search(rf"int {name} = (\d+);", self.code).group(1))

    def sunk(self, window, x, y, width, height):
        """Whether a field of this size is drawn sunk into the window, with its first pixel inside the edge at x, y."""
        gray = {name: (value,) * 3 + (255,) for name, value in self.draw.GRAYS.items()}
        return (window.getpixel((x - 1, y - 1)) == gray["e"] and window.getpixel((x + width, y + height)) == gray["w"]
                and {window.getpixel((x + i, y + j)) for i in range(width) for j in range(height)} == {gray["f"]})

    def test_the_grindstones_slots_and_list_are_where_the_code_has_them(self):
        window = self.draw.grindstone_window()
        self.assertEqual((256, 256), window.size)
        slots = re.search(r"int\[\]\[\] SLOTS = \{(.*)\};", self.code).group(1)
        places = [(int(x), int(y)) for x, y in re.findall(r"\{(\d+), (\d+)\}", slots)]
        self.assertEqual(3, len(places))
        places += [(8 + column * 18, 84 + row * 18) for row in range(3) for column in range(9)]
        places += [(8 + column * 18, 142) for column in range(9)]
        for x, y in places:
            self.assertTrue(self.sunk(window, x, y, 16, 16), f"no slot at {x}, {y}")
        self.assertTrue(self.sunk(window, self.number("LIST_X"), self.number("LIST_Y"), self.number("LIST_WIDTH"),
                                  self.number("ROWS") * self.number("ROW_HEIGHT") + 1))

    def test_the_grindstones_parts_have_the_sizes_the_code_draws_them_in(self):
        sizes = {name: self.draw.gray_picture(rows).size for name, rows in self.draw.GRINDSTONE_PARTS.items()}
        box = self.number("BOX_SIZE")
        self.assertEqual({"box": (box, box), "box_ticked": (box, box), "row": (4, 4), "book": (16, 16),
                          "scroller": (self.number("SCROLLER_WIDTH"), self.number("SCROLLER_HEIGHT"))}, sizes)

if __name__ == "__main__":
    if sys.argv[1:] == ["--write-samples"]:
        write_samples()
    else:
        unittest.main(verbosity=1)
