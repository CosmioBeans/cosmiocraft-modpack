# Contributing

Suggestions and fixes are welcome: an [issue](https://github.com/CosmioBeans/cosmiocraft-modpack/issues) to suggest a
mod or report a problem, or a pull request with a fix. The maintainer decides what goes into the pack.

## Setting Up

The tools need Git and Python 3.11 or newer (on Linux and macOS the command may be `python3`), with only its
standard library; `tools/draw-brand.py` also needs Pillow. Building the server dashboard, and so a release, also needs
JDK 21 or newer; the app needs Node.js 24 or newer.

```sh
python tools/check-mods.py               # mod jars: conflicts, missing or wrong-version dependencies, recipe clashes
python tools/check-quests.py             # quest book ids against the jars; every mod covered, every item obtainable
python tools/build-quests.py --check     # quest book source; missing texts per language
python tools/check-crash-rules.py        # the app's crash rules; missing texts per language
python tools/build-dashboard.py --texts  # dashboard language files; texts still in English
python tools/make-docs.py                # regenerates docs/keys.md, docs/mods.md and docs/music.md
python tools/build-music.py --check      # the music list, and the mod's disc files against it
python tools/build-sources.py            # regenerates where items come from, for the recipe viewer's pages
python tools/build-guide.py              # regenerates the Guide's texts; --check --ids also holds its items to the jars
python tools/check-docs.py               # the guides: every link, path, command and option they name exists
python tools/draw-brand.py --check       # the pack's icon and name, and the quest book's night, as drawn
python tools/test-tools.py               # the tools' own tests
python tools/check-upkeep.py             # before a release: mods whose project was given up, and newer files
python tools/build-release.py dev        # a test release in dist/
```

The first run of `check-mods.py` and `check-quests.py` downloads every jar (about 1 GB) into `downloads/`, which git
ignores. Files of earlier versions stay there after an update: `python tools/check-mods.py old` lists the jars and
zips that nothing reads any more, and `python tools/check-mods.py old --delete` removes them.

The pack's own mods in `mods/` are a separate Gradle build (Java 21, NeoForge). On Windows,
`.\mods\scripts\gradlew.ps1 build` and `.\mods\scripts\gradlew.ps1 runGameTestServer` build and test them;
[mods/README.md](mods/README.md) covers the rest.

## Keeping Faults Out

A fault is fixed together with the thing that catches it the next time. There are four such things, in this order
of choice:

1. **A check**, when files can show the fault: a script in `tools/`, or a test of the app, the dashboard or the
   pack's mods. CI runs them on every pull request, on `main`, and on the tagged commit before a release is built.
   The head of each script says what it fails on.
2. **An accepted list**, when the fault is known and stays: a file in `pack/` that names the case with its reason.
   The check stays strict for everything else, and it fails again for an entry that is out of date.
3. **A rule in this guide**, when only a habit prevents the fault.
4. **A look** in a running game or a browser, when nothing else can tell. The looks are listed below, with when each
   is due.

A change that adds a check names it under "For Contributors" in the changelog.

What has gone wrong, and what catches it now:

| Fault | Caught By |
|---|---|
| Two mods that refuse each other, a missing dependency, a file for another loader or a newer Java | `tools/check-mods.py`, from each jar's own metadata |
| A setting of the server that players' own worlds don't get | `tools/check-mods.py`, against `pack/settings.json` |
| Two recipes that take the same ingredients | `tools/check-mods.py`; accepted in `pack/recipe-clashes.toml` |
| A mod that replaces a recipe, a drop or an enchantment of the game or of another mod, silently | `tools/check-mods.py`; accepted in `pack/data-overrides.toml`, and told to players in a quest |
| What a mod takes away from the game: a squid without its ink sac, a creeper of a mod's own kind without gunpowder, a stew the crafting grid no longer makes, a forest without pigs | `tools/check-mods.py`, given back in the CosmioCraft mod; accepted in `pack/data-overrides.toml` under `[[lost_drop]]`, `[[lost_recipe]]` and `[[lost_spawn]]` |
| A recipe that the game leaves out because an ingredient is written in a form it can't read | `tools/check-mods.py`; shipped corrected in the CosmioCraft mod |
| An add-on of Create whose machines Carry On lifts with the data of their old place | `tools/check-mods.py`; named to Carry On in the CosmioCraft mod (`CarriedBlocks`) |
| An empty chest: a structure names a loot table that no mod has | `tools/check-mods.py`; accepted in `pack/missing-loot.toml` |
| A file that a mod ships in a folder the game no longer reads: a block without its drop, a tag without its entries | `tools/check-mods.py`; accepted in `pack/unread-data.toml` |
| A mod for players' games only that counts on tags a server without it doesn't send: rain on copper without its sound | `tools/check-mods.py`; the mod goes on both sides, or in `CLIENT_TAGS` there with the reason |
| A search typed in a mod's window that shows in EMI's search bar as well | `tools/check-mods.py`, from each jar's classes; the setting that stops it in `pack/settings.json`, the mod in `pack/search-bars.toml` |
| An ore that Veinmine skips, and mobs of one mod in another mod's dimension | `tools/check-mods.py`, fixed in the CosmioCraft mod |
| A quest that names something no mod has, or a mod without quests | `tools/check-quests.py`; accepted in `pack/quests/no-quests.toml` |
| A quest for an item that nothing makes or drops | `tools/check-quests.py`; accepted in `pack/quests/item-sources.toml` |
| A quest for an item that drops only with a certain tool, without a word about the tool | `tools/check-quests.py`; `pack/quests/tool-drops.toml` |
| A broken quest book: a loop, a duplicate key, a bad reward, a text for a quest that is gone | `tools/build-quests.py --check` |
| Two chapters with one picture in the quest book's list, or a chapter that needs one listed below it in its group | `tools/build-quests.py --check` |
| A renamed chapter or quest key, which starts players' progress on it over | `tools/build-quests.py --check`, against the keys that releases had (`pack/quests/released-keys.toml`); a quest removed on purpose is named there under `[removed]` |
| A key that a mod adds or moves in an update, and two actions on one key | `tools/check-keys.py`, with the log of a test game |
| Two parts of the HUD in one place: a line of chat on the armor, one mod's display on another's | `tools/check-hud.py`, with the log of a test game; accepted in `pack/hud.json` |
| A part of the HUD against the window's edge, nearer to it than the minimap stands | `tools/check-hud.py`, with the log of a test game; accepted under `edge` in `pack/hud.json` |
| A window of a mod that stays light in the pack's dark look | `tools/check-windows.py`, with the log of a test game; accepted in `pack/windows.json` |
| A part of a mod's window that the mod places far from the window: an ME terminal's view cell slots, 605 units to its left | `tools/check-mods.py`, from each jar's layout files; set back in the CosmioCraft mod, the part in `pack/window-parts.toml` |
| A class of another mod that the CosmioCraft mods know by its name, such as a mixin's target or a window the key Sort Inventory leaves alone, and that the other mod has renamed | `tools/check-mods.py`, from the names in the mods' Java code and the classes in every jar |
| A mod whose author has given it up | `tools/check-upkeep.py`, before a release |
| A guide that names a file, a heading, a command or an option that is gone, a link whose address the end of a line cuts, or a label of the app or the dashboard in other letters than the screen | `tools/check-docs.py` |
| A name, a heading or a label that is not in Title Case | `tools/build-quests.py --check` (the quest book), `tools/check-docs.py` (the guides), `tools/test-tools.py` (every label of the app, the dashboard and the mods, and the key labels); [`tools/titles.py`](tools/titles.py) has the rule |
| A generated file edited by hand or left behind | `tools/make-docs.py --check`, `tools/build-sources.py --check`, `tools/build-music.py --check`, `tools/build-guide.py --check` |
| A note of the Guide that names an item, a mob, a quest or a key the pack does not have, or breaks the quest book's wording rules | `tools/build-guide.py --check --ids` |
| A question of a player that the Guide answers with the wrong page | the mod's unit tests `GuideTextsTest` and `GuideIndexTest`, where the question goes with its page |
| A track without a license that lets the pack ship it, or a disc without its song | `tools/build-music.py --check`; the mod's GameTest `everyMusicDiscHasItsSong` |
| A release file that the app, the updater and the tools read differently | the samples in `tools/release-samples/`, read by all three |
| Something an install leaves on a Linux machine after its uninstall | `tools/test-server-install.py`, run on GitHub by hand ([Server Scripts](#server-scripts)) |
| A dashboard text that a language file or the page lacks, a text no page shows, an error without a text | `tools/build-dashboard.py`, before its tests |
| A second word for a thing the screens already name (**Try Again** beside **Retry**, "latest" beside "newest") | `tools/test-tools.py`, with the list in `tools/words.py` |
| A setting of the CosmioCraft mod's settings screen without its name or its explanation, in English or Spanish | `tools/test-tools.py` |
| A world with a sky of the mod's that `planet_shaders.json` lacks or calls something else, a world that file gives the star map without a sky, or a sky without its switch's texts | the mod's unit test `SkiesTest` |
| A release whose changes the short changelog lacks, a line there of another form, or a README that shows an older release as the newest | `tools/check-docs.py`, `tools/make-docs.py --check` and `tools/build-release.py`, by `tools/changes.py` |
| A dashboard page that asks for a route the dashboard doesn't answer, or uses a name it never defines | `tools/build-dashboard.py`, before its tests (the names by the app's ESLint, after `npm ci` in `app/`) |
| A dashboard style written for one part that draws another part of the same name out of its place: a green bar down the Logbook, from the Activity page's week | `tools/build-dashboard.py`, before its tests, from the style sheets and the classes the pages' scripts give |
| A comment in the dashboard's Java code that has lost the method it describes, which a newer JDK refuses to compile | `tools/build-dashboard.py`, before its tests |
| A server script that Windows PowerShell 5.1 or bash 3.2 can't run | CI: the scripts parsed by Windows PowerShell and checked as ASCII, `shellcheck` |
| A mod's data file that names an item or a table the pack lacks | the mods' unit tests, which read the pinned jars, and their GameTests |

The looks, and when each is due:

- **A game with the whole pack**, after mods were added or updated and before a release: it starts, a world opens,
  and the step `keys` gives `tools/check-keys.py` its log ([mods/README.md](mods/README.md#with-the-packs-mods)).
- **The HUD in that game**, after a mod that draws on the HUD was added or updated: the game plays the steps that
  `tools/check-hud.py --steps` writes for the scenes and sizes of [`pack/hud.json`](pack/hud.json) in a new world, and
  `tools/check-hud.py` reads its log for two parts in one place and for a part nearer to the window's edge than the
  margin.
- **The windows in that game**, after a mod with a window was added or updated: the game plays the steps that
  `tools/check-windows.py --steps` writes in a new world, which open the window of every kind of block that can have one
  and the scenes of [`pack/windows.json`](pack/windows.json), and `tools/check-windows.py` reads its log for a window
  that is light.
- **The local test server with the server's whole set** (`mods\scripts\testserver.ps1 -ServerSet`), after a change
  to the mods' data: loot tables rolled, recipes and commands tried, the log read for errors.
- **The dashboard on the running test server** (`mods\scripts\testserver.ps1 -Extras chunky,ftb-quests -Dashboard`),
  after a change to the dashboard's Java code or to the server mod, and before a release: its own tests answer for the
  game, and here the game answers.
- **The dashboard's pages in a browser** on a test server folder, after a change to a page or to what it is sent
  ([The Server Dashboard](#the-server-dashboard)).
- **The app's screens**, after a change to a screen: `npm run pages` in `app/` shows them in a browser on a made-up
  computer ([app/README.md](app/README.md)).
- **An install, an update and a rollback** of a test release, after a change to the updater or the server scripts
  ([Testing a Build](#testing-a-build)).
- **The wording**: `tools/check-docs.py` reads what a guide names, not what it says, and no tool reads a quest's
  text for sense. A change to how something works is followed by a search for the texts that describe it.

## Adding or Changing a Mod

Every mod, shader pack and gun pack is an entry in [`pack/mods.json`](pack/mods.json):

| Field | Meaning |
|---|---|
| `name`, `slug`, `page` | Name, Modrinth slug (or another unique id) and page |
| `wiki` | The mod's own wiki or documentation, as its page or repository names it; left out when it has none. A plain https address on any site, linked beside the page in the app's Pack Guide and in `docs/mods.md` |
| `type` | `mod` (the default), `shaderpack` (an Iris zip) or `gunpack` (a Timeless and Classics Zero zip, for the server and every game). Other types need CosmioCraft app 0.5.0 or later |
| `source`, `project_id`, `version_id`, `version`, `version_type` | The source (`modrinth`, `ftb-maven`, `tf-maven`, or `github` for the pack's own mods), its ids there and the version |
| `filename`, `url`, `sha512`, `size` | The exact file; a download whose SHA-512 doesn't match is refused |
| `side` | `both` (the server and every player's game), `client` (players' games) or `server` |
| `status` | `included`, `optional` (chosen by players on the app's Extras & Graphics page), `proposed` (undecided) or `rejected` (reason in `notes`) |
| `requires` | Slugs it needs. An `included` entry that requires an `optional` one is installed and removed with that extra, and is not an extra itself |
| `license`, `notes` | The license, and notes for the maintainers (not shown in the app) |
| `about`, `about_es` | One line on what the mod adds for players, for the app's Pack Guide and list of optional mods |
| `library` | `true` for a mod other mods need that adds nothing of its own; a library has no `about` |

Rules:

1. **Minecraft 1.21.1 and NeoForge only:** a NeoForge build whose metadata accepts 1.21.1.
2. **Pin exact files:** `version_id`, `filename`, `url`, `sha512` and `size` copied from the source's API, never
   "latest" or a URL edited by hand.
3. **Modrinth first,** for its permanent, checksummed links; nothing is re-hosted. FTB Library, FTB Teams and FTB
   Quests come from FTB's Maven (`maven.ftb.dev`) and The Twilight Forest from its team's (`maven.tamaized.com`),
   checked against their SHA-512. CurseForge isn't used: its downloads need a key that a public app can't keep
   secret. The two CosmioCraft mods are files of this repository's pre-releases (tags `cosmiocraft-<version>` and
   `cosmiocraft_server-<version>`, never "latest"), the only GitHub files `tools/check-mods.py` and the server
   updater (`UpdateRelease.java` in `server/dashboard`) accept. A new download site goes in `mod_hosts` in
   [pack/facts.conf](pack/facts.conf), which the tools read, and in the two copies that file names (the server
   updater's and the app's); `tools/test-tools.py` fails while a copy differs. It also needs its reason in
   [docs/privacy.md](docs/privacy.md), and in `HOST_APP_MIN` in `tools/build-release.py` the first app version that
   accepts it, so older apps are told to update.
4. **Get `side` right:** content mods (blocks, items, mobs, dimensions) are `both`, since the server refuses players
   without them.
5. **Every content mod gets quests** in the same change; libraries and mods with nothing to quest on go in
   `pack/quests/no-quests.toml` with the reason ([docs/quests.md](docs/quests.md)).
6. **Every key gets a place** in [`pack/keybinds.json`](pack/keybinds.json): a key no other in-game action uses, or
   *not bound* with the reason in `note`. The game is asked which keys there are: a test game with the pack's mods
   plays the step `keys` ([mods/README.md](mods/README.md#with-the-packs-mods)), and
   `python tools/check-keys.py <its log>` lists every key the layout leaves out and every two that clash, counting
   where each key works (in the world, in screens, everywhere). The game's own keys and the keys of single screens
   (`not_clashes`) need no entry. A new version of a mod can add, rename or drop a key, so the check also runs
   after mod updates, before a release.
7. **What a mod draws on the HUD gets a place of its own:** a minimap, a tooltip, a counter or a bar that a mod shows
   over the world is measured with the others. A test game with the pack's mods plays the steps of
   `python tools/check-hud.py --steps <file>` ([mods/README.md](mods/README.md#with-the-packs-mods)), and
   `python tools/check-hud.py <its log>` names every two parts that share a place at the sizes in
   [`pack/hud.json`](pack/hud.json). A part is moved by its mod's setting in `pack/settings.json` or, where the mod has
   none, in the CosmioCraft mod (`client/hud`); two parts that may share a place are listed under `accepted` with the
   reason. A scene for the new part goes in `scenes`. The check also names every part that stands nearer to the window's
   edge than the margin under `edge`, 10 pixels of the screen, which is the room Xaero's minimap keeps and the
   CosmioCraft mod's setting `hud.edgeMargin`: such a part is moved in the same way, or listed under `edge` and
   `accepted` with the reason.
8. **A mod's windows are dark:** the pack's dark look repaints the windows a mod keeps in `textures/gui` in the game's
   grays. A window kept elsewhere, or drawn in a color of the mod's own, stays light until the look's list names it
   ([mods/README.md](mods/README.md#the-dark-look)). A test game with the pack's mods plays the steps of `python
   tools/check-windows.py --steps <file>`, which open the window of every kind of block that can have one, and `python
   tools/check-windows.py <its log>` names every window with more light pixels than the `limit` in
   [`pack/windows.json`](pack/windows.json), with the pictures it is drawn from. Such a window gets an entry in the
   look's list, or one under `accepted` with the reason and how light it may be. `--blocks <ids>` writes the steps for
   single blocks, for the look after a change. A window that no block opens (from an item, a mob or a key) is measured
   as a scene under `scenes`, and a block that harms the test world is left out under `skip`.
9. **Rejected entries stay,** with the reason in `notes`, so the same mod isn't tried twice.
10. **Every mod players get has a line or is a library:** an `included` or `optional` mod on the `client` or `both` side
    has `about` and `about_es` (one plain sentence each, no "you", Argentine Spanish) or `"library": true`;
    `tools/build-release.py` refuses to build without them.
11. **Shader Packs:** `shaderpack`, side `client`, `included`, requiring `iris`, with `about` and `about_es`; a zip with
    a `shaders` folder. No quests. Its look on the planets is set in the CosmioCraft mod
    ([mods/README.md](mods/README.md#shader-packs-on-planets)). The app shows each with a picture of one place, so a new
    shader pack gets its picture in the same change
    ([app/README.md](app/README.md#pictures-of-worlds-and-shader-packs)).
12. **Gun packs:** `gunpack`, side `both`, `included`, requiring `timeless-and-classics-zero`, with `about` and
    `about_es`; a zip with `gunpack.meta.json` at its top (TaCZ 1.1 format). They get quests (a quest with the slug
    in `mods`) or a `no-quests.toml` entry.
13. **What comes with an extra** is side `client`, and an entry that requires it also requires the extra. An
    included entry never requires a proposed, rejected or server-only one.
14. **A crafting recipe that clashes is looked at:** `tools/check-mods.py` fails when two crafting recipes in the
    server's set take the same ingredients and give different items, as a new or updated mod can bring. Where
    the mod has a setting that turns its recipe or block off, that goes in `pack/settings.json`; otherwise the
    items go in [`pack/recipe-clashes.toml`](pack/recipe-clashes.toml) with a word about them. Polymorph lets
    players choose between the recipes that stay.
15. **A data file that a mod replaces is read:** the game keeps one copy of a recipe, a loot table, an enchantment or a
    piece of world generation that two mods ship under one name, the later mod's, and says nothing.
    `tools/check-mods.py` fails when mods of the server's set do that, the game's own files included, and
    [`pack/data-overrides.toml`](pack/data-overrides.toml) doesn't list them for that namespace. Read what each copy
    does first: what it takes away from the game or from the other mod is fixed in the CosmioCraft mod, which can ship
    the file again, or told to players in a quest. What a mod takes away from the game fails by itself, listed or not,
    until the CosmioCraft mod gives it back or that file says why it stays lost: an item that a copy of one of the
    game's loot tables no longer gives, or that a mod's own kind of one of the game's mobs doesn't drop (an `add_table`
    loot modifier gives it back, as `squid_ink_sac` and `creeper_gunpowder` do; `[[lost_drop]]`), a recipe of the game
    that a mod's copy leaves nothing to make in the same place (the game's recipe again under a name of the mod's own,
    as for mushroom stew; `[[lost_recipe]]`), and a mob of the game that a biome modifier takes out of biomes' spawns
    for no kind of its own (a file of the same name and the type `neoforge:none` in the CosmioCraft mod, which loads
    after that mod, as for Naturalist's farm animals; `[[lost_spawn]]`).
16. **A chest in a structure has its loot table:** the game fills a chest, a barrel, a pot or a vault with nothing, and
    logs nothing, when the loot table its structure piece names doesn't exist: a misspelled or renamed table, or one of
    a mod the pack lacks. `tools/check-mods.py` reads every structure piece of the server's set, the rewards of its
    trial spawners and what they drop while ominous included, and fails for such a table. A piece that generates gets a
    stand-in, a loot table of that name in the CosmioCraft mod
    (`mods/cosmiocraft/src/main/resources/data/<namespace>/loot_table/`) that loads only with the piece's mod and rolls
    the table that was meant; a piece that never generates goes in [`pack/missing-loot.toml`](pack/missing-loot.toml)
    with a word about it. The check also fails for a table listed there that is no longer missing.
17. **Every ore is in the block tag `c:ores`:** the Veinmine enchantment mines the blocks of that tag as one vein.
    `tools/check-mods.py` fails for a block of the server's set that is named as an ore (`..._ore`) or sits in a
    tag named for ores and is outside `c:ores`. The CosmioCraft mod's `data/c/tags/block/ores.json` adds it; a
    block that only looks like an ore by name goes in `NOT_ORES` in the tool.
18. **A dimension keeps to its own mobs:** a mod that adds mobs to every biome would put them in another mod's
    dimension too. `tools/check-mods.py` fails when a mod of the server's set adds a dimension (a dimension file, or
    only a dimension's type where the mod makes the dimension in code) that no `cosmiocraft:own_spawns` biome
    modifier of the CosmioCraft mod names (`data/cosmiocraft/neoforge/biome_modifier/` in the mod;
    [mods/README.md](mods/README.md) says how the files work), and when such a file names biomes or mobs of a mod
    the set doesn't have.
19. **A data file sits in a folder the game reads:** before 1.21 the game read `loot_tables`, `structures`,
    `recipes`, `advancements`, `tags/items` and their like; it reads `loot_table`, `structure`, `recipe`,
    `advancement` and `tags/item` now. A file that a mod still ships under an old name is skipped without a line in
    any log: a block that drops nothing, a tag without the mod's entries. `tools/check-mods.py` fails for such a
    file of the server's set that the set has nowhere under the new name, and for a tag whose entries the tag
    lacks. A loss that shows in play gets a copy under the right name in the CosmioCraft mod
    (`mods/cosmiocraft/src/main/resources/data/<namespace>/`); the rest goes in
    [`pack/unread-data.toml`](pack/unread-data.toml) with a word about it. The check also fails for a file listed
    there that is no longer lost.
20. **A mod's search stays in its own window:** a mod with a search bar of its own can copy what is typed there into the
    recipe viewer's bar and back, as Applied Energistics 2 does for an ME terminal unless told not to, and EMI then
    searches its panel of items along with the network. `tools/check-mods.py` reads the classes of every mod file of the
    players' set and fails for a mod that reads or writes the text of EMI's search bar, through EMI's interface or
    JEI's, and isn't in [`pack/search-bars.toml`](pack/search-bars.toml). The mod's setting that stops the copying goes
    in `pack/settings.json`, and the entry names that setting; the check also fails when the two differ, and for an
    entry whose mod no longer reaches a search bar.
21. **A window's parts stay by the window:** Applied Energistics 2 and its add-ons draw their windows from layout files
    (`assets/<namespace>/screens/`) that place each part by its distance from an edge of the window, and one wrong
    number there sets a part where most screens don't show it: an ME terminal's five view cell slots stand 605 units to
    the terminal's left. `tools/check-mods.py` reads the layout files of every mod of the players' set and fails for a
    part more than 320 units from an edge, the narrowest the game's interface can be, that isn't in
    [`pack/window-parts.toml`](pack/window-parts.toml). Look at the window in a game, set the part back by the window in
    the CosmioCraft mod as `integration/Ae2ViewCells` does, by serving the mod's own file with that one place changed,
    and list the part with that class; the check also fails for an entry whose part is no longer far, and for a class
    that is gone or names another file or part.

Rules 14 to 17 are fixed in the CosmioCraft mod, so the check passes once the mod's new release is pinned. For rule
17 the file stays in `pack/unread-data.toml` until then, and the check asks for it to be taken out at the pin.

Then run the checks above until they pass, run `tools/make-docs.py` and `tools/build-sources.py`, and test in a real
game and on a server ([Testing a Build](#testing-a-build)) before the change goes into a release.

`tools/build-sources.py` reads every recipe and loot table of the pack's mods and writes where items come from other
than a recipe into the CosmioCraft mod's source (`assets/cosmiocraft/emi/sources.json`), which the mod shows as pages
in EMI ([mods/README.md](mods/README.md#where-items-come-from)). A mod's new file can change it; the changed file
reaches players with the mod's next release.

## The Guide's Notes

The Guide, the window that F7 opens in the game, searches the quest book, the items, the mobs, the manuals and the keys
by itself ([mods/README.md](mods/README.md#the-guide)). What none of them says is in its notes, in
[`pack/guide/notes`](pack/guide/notes): one short answer to one question, such as why crops do not grow or how a storage
cell is upgraded with its items inside. [`tools/build-guide.py`](tools/build-guide.py) explains the format at its top,
checks the notes and writes them into the CosmioCraft mod, together with the words of `pack/guide/words.toml`, the keys
of `pack/keybinds.json` and the mods of `pack/mods.json`. A change to one of these files is written out in the same
commit, and it reaches players with the mod's next release.

- A note says what is true in this pack, and was seen in the game or read in the mod's own files.
- Its `words` are words players ask with that its text does not use.
- The Spanish text goes into `pack/guide/lang/es.toml`.
- A question that finds the wrong page gets a note or a word, and goes into the mod's test `GuideTextsTest`.

## Keys and Settings

Each key the pack sets is an entry in [`pack/keybinds.json`](pack/keybinds.json):

- `name`: the key's name in `options.txt`, without `key_`.
- `key` (`key.keyboard.unknown` for *not bound*) and an optional `modifier` (`ALT`).
- `group` and `label`: where [docs/keys.md](docs/keys.md) lists it.
- `about`: one plain sentence on what the key does, for the app's Controls page.
- `note`, which may be empty.

`label`, `about` and a non-empty `note` each have an Argentine Spanish twin (`label_es`, `about_es`, `note_es`), and
`groups_es` names each group in Spanish by its English name, which stays the group's id. The release checks refuse a
key or group without them. The other languages use the app's language codes the same way (`label_de`, `note_pt-BR`,
`groups_ja`), are optional, and show in English where missing; the release checks refuse an unknown code.

`not_clashes` (a pattern for keys that only work in their own screens) and `shared_keys` (keys shared on purpose)
decide what counts as a clash, in the release checks and on the Controls page; the app's tests compare its copy of
both with this file.

[`pack/settings.json`](pack/settings.json) lists the values the pack sets in mods' TOML config files: `client` ones
in players' games (by the app), `server` ones in the server folder (by the server updater). Each has the `file`
(relative to the game or server folder), the `[section]`, the `key`, the `value` as written in TOML (strings quoted:
`"\"ftb_teams\""`) and `why`, shown when it is set. A `key`, and each name in a `section`, is letters, digits, `_`
and `-`, or a quoted name with spaces, exactly as the mod writes it (`"\"Enables random trivia\""`,
`"\"Portal Settings\""`).

A setting that changes how the game plays is in both lists with the same value, so that a world a player opens alone
plays like the server. `tools/check-mods.py` refuses a `server` or `server_other` setting that the client lists lack
or set differently; the few that mean nothing in a game are named in that script (`SERVER_ONLY`).

Only a value that is missing, still what the pack last set, or new in the pack is changed; any other value someone
changed is kept. For a setting new in the pack, an owner's value can't be told from the mod's default, so both are
changed; the server update's plan lists it under "Settings to change".

NeoForge's own `config/fml.toml` takes `dependencyOverrides`: a key that is a mod's id, with a list of the mods it no
longer asks for (`"[\"-jei\"]"` under `polymorph`). The pack has four, for players' games: TooManyRecipeViewers shows
other mods' Just Enough Items recipes in EMI and answers to the id `jei` with an older version number than Polymorph,
Sophisticated Core and the Create integrations of Sophisticated Storage and Backpacks ask for. `tools/check-mods.py`
leaves an overridden demand out and prints it, and fails on an override that the set no longer needs, so the list stays
as short as it must be.

`client_other` and `server_other` hold values in other kinds of files; app 0.5.0 and the server updater of the same
release read them, older ones never see them. Each has a `format`, `file`, `value` and `why`:

- `json`: one value in a `.json` file, found by `path`, the member names that lead to it (`["client", "allow"]`,
  plain ASCII without `"` or `\`); the `value` is JSON (`"false"`, `"\"fancy\""`). Only the value's text changes,
  and a missing member is added after the last one of its object. JSON5 files (which may have comments) can't be
  edited this way, and a file that isn't valid JSON is left as it is.
- `lines`: one `key` in a plain `key: value` or `key=value` file (`.txt`, `.properties`, `.cfg`, `.ini`), with the
  `separator` written when the line is added (`": "`, `"="`, `" = "`). The key's last line changes, keeping its
  indent and separator.
- `ini` (`client_other` and `client_low` only, app 0.7.13 and later): one `key` in one `section` of an `.ini` file
  that has sections, written as `key = value` under `[section]`; the section and the key are added when the file
  lacks them. For a mod that reads a key only in its section, as Just Enough Items does (the pack has no such
  setting at present). Earlier apps leave such an entry out, and the server updaters don't know the format.
- `css` (`client_other` and `client_low` only, app 0.7.17 and later): one `key` in one `section` of a `.css` file
  written as style-sheet rules, which is how EMI keeps its settings (`config/emi.css`): a `key: value;` line in the
  block `#section { }`, the `section` being the block's name without its `#`. The `value` is written without its `;`,
  and a text keeps its double quotes. The key's last line in the block changes, keeping its indent; a missing key is
  added at the top of its block and a missing block at the end of the file. The pack sets EMI's `recipe-book-action`
  this way. Earlier apps leave such an entry out, and the server updaters don't know the format.
- `resource_pack` (`client_other` only, app 0.7.8 and later): one built-in resource pack, by its id in `options.txt`
  (`"pack": "mod/culturaldelights:resourcepacks/supplementaries"`), turned `on` or `off`; `file` is `options.txt`. A
  pack turned on goes below the player's own packs (`file/...`), which are never touched, and above the rest. The
  player turning it the other way counts as a value they changed.

`client_low` holds settings of both kinds that only the Low graphics level uses (app 0.7.3 and later; older ones never
see it). An entry without a `format` is a TOML one. `value` is what Low sets, and `normal`, the mod's own default, comes
back with Medium or High. With the player's own mix of video settings they stay as they are, and a value that is neither
`normal` nor what the pack set is the player's and is kept. Low never makes a JSON file or adds a value to one: some
mods take everything a JSON file lacks as off, so those values wait until the mod has made its file, and the app offers
to apply Low again.

A missing file is made from the pack's values alone; most mods fill in the rest at their next start.
BadOptimizations ignores a file that lacks any key, so the pack lists every key of its template
(`bo-config-template.txt` in its jar), at the template's default unless the pack changes it, and
`tools/check-mods.py` compares the list with the pinned version's template. A new mod like it goes in `WHOLE_FILES`
there.

## Music

The pack's music is other people's work under a free license, listed in [`pack/music.json`](pack/music.json). The
repository holds the list and never the audio. [`tools/build-music.py`](tools/build-music.py) makes the music file
from it, a mod without code (`cosmiocraft_music`, in players' games only), and writes the CosmioCraft mod's jukebox
song and item model for each track's disc. [docs/music.md](docs/music.md) is written from the same list.

A new track:

1. Its license is **CC0 1.0** or **CC BY 4.0**, read on the track's own page at the artist's site, not on a copy
   elsewhere. Nothing with a non-commercial or no-changes condition, and no track whose artist lets its music claim
   the videos it plays in: players record and stream.
2. The artist's own lossless file, downloaded from that page, goes into `downloads/music/` (git ignores the folder).
3. The entry in `pack/music.json`: `key` (lower-case; the name of its files and of its disc), `title`, `artist`,
   `album`, `year`, `page`, `license`, the downloaded file's name as `source` with its `sha256` and `size`,
   `seconds`, `loudness` (in LUFS, as ffmpeg's `ebur128` filter measures the whole file) and `disc`, two colors for
   the disc's label. `plays` names the places it plays in (`menu`, `overworld`, `space`) when not all three. What the
   page says about other people's material in the track goes in `notes`, word for word.
4. In the CosmioCraft mod: the key in `MusicDiscs.KEYS`, the texts `item.cosmiocraft.music_disc_<key>` and
   `jukebox_song.cosmiocraft.<key>` in English and Spanish, and the disc in `data/c/tags/item/music_discs.json` and
   in the loot table `chests/world/music_disc`.
5. `python tools/build-music.py` writes the mod's song and model, draws the disc, and makes
   `dist/cosmiocraft_music-<version>.jar`. It needs ffmpeg and Pillow. `version` in the list goes up with every
   change to the tracks.
6. `python tools/make-docs.py`, then the mods' build and GameTests.

A track is never edited: it is converted to Ogg Vorbis (in stereo for the game's music, in mono for the jukebox) and
played at the volume that brings its `loudness` to `music_loudness`, or to `disc_loudness` in a jukebox. The music
file is released like the pack's own mods: by hand, as the pre-release `cosmiocraft_music-<version>`, and pinned in
`pack/mods.json`.

## Crash Rules

[`pack/crash-rules.toml`](pack/crash-rules.toml) lists known ways the game fails, for the app's Help page to recognize
after a crash and offer a fix. Its header describes the format: the patterns, the conditions on the mods folder, the
fixes, the texts by app language, and when `format` goes up. A rule may also say what to do about the same failure on a
server (`server_advice`): the dashboard's Health page names the cause of a server's crash from the rules that have it,
read from the installed release's `pack/crash-rules.json` (`CrashRules.java`). The app passes the field over.

`python tools/check-crash-rules.py` checks known fields and fixes, unique ids, patterns that Python and JavaScript read
alike, English and Spanish texts for every rule and every advice for a server, only the app's languages, and one-line
texts without exclamation marks, em or en dashes or "...". CI and the release build run it; every release carries the
file as `pack/crash-rules.json`.

## Server Scripts

- `server/*.sh` run on bash 3.2, with GNU and BSD tools.
- `server/*.ps1` run on Windows PowerShell 5.1, and CI parses them with it: plain ASCII only (5.1 misreads other
  files), no PowerShell 7 syntax. `.gitattributes` gives `.ps1` CRLF line endings and everything else LF.
- The updater is the dashboard's `update` command (`Update.java` and the other `Update*` classes in
  `server/dashboard`) on every system. `update.sh` and `update.ps1` only find Java and run it; `install.sh` and
  `update.ps1 -Install` ask the install's questions first. The updater runs the update script of the release it
  downloads, so an older release, whose scripts did the work themselves, is applied by those scripts.
- The scripts never ask for or store a password, check every download, back up before replacing anything, and
  leave alone files the pack doesn't own.
- Root never runs a file another account can change. As root, `install.sh` and `uninstall.sh` refuse a release with
  a file or folder (or a folder above it) that isn't root's or the `sudo` account's, before they read `lib.sh`. The
  commands they make in `/usr/local/sbin` run only files outside the server folder: `<service>-update` runs the
  update as the server's account, `<service>-uninstall` runs root's copy of the uninstaller in
  `/usr/local/lib/cosmiocraft/<service>/`.
- The uninstall (`uninstall.sh`, `uninstall.ps1`) removes what the install made, and nothing that was there before.
  A change that makes the installer add something outside the server folder adds its removal in the same change;
  `install.sh` records it in `/var/lib/cosmiocraft/<service>.installed` unless it is a file marked "Made by
  CosmioCraft's install.sh".
- `tools/test-server-install.py` tries the scripts as a whole on a fresh Linux machine. It installs the release
  before the newest as a system service under a new account, updates it from the dashboard, runs the newest
  release's installer on it and uninstalls it, with this repository's `server/*.sh` in place of that release's own,
  and fails when a file, an account, a group or a unit is left behind or missing afterwards. A question of the
  installer that the test has no answer for fails it too. It makes an account and services, so it runs on GitHub
  and never on a machine in use: after a change to `install.sh`, `uninstall.sh` or `lib.sh`, push the commit and
  start it there (Actions, **Server install test**, **Run workflow**, on that branch). The game is never started;
  the installer's question about Minecraft's EULA is answered yes, which the pack's owner agreed to for this test.
- Only the dashboard has passwords: its own PBKDF2 hash (set with its `password` command, never by a script), and a
  random RCON password that its `setup` command writes into `server.properties` after backing that file up.

## The Server Dashboard

`server/dashboard/` is the server's web dashboard ([docs/server.md](docs/server.md#the-dashboard)): Java in `src/`,
tests in `test/` (the updater's, `UpdateTests.java`, install, update and roll back stand-in servers with a
stand-in network), the page in `web/` (plain JavaScript modules, no build step), fonts pinned in `fonts.json`.
`python tools/build-dashboard.py` compiles it for Java 21, runs the tests and packs `dashboard.jar`, as every release
build does. Its rules:

- **No dependencies:** the JDK's own HTTP server, TLS and crypto; nothing downloaded at run time.
- **Never in the server folder**, which is how the updater recognizes the server itself: the launchers
  (`dashboard.sh`, `dashboard.ps1`) and the service run it from `cosmiocraft/dashboard/`.
- **Text goes into pages as text** (`h()` in `web/js/ui.js`), never as HTML, since names, chat and log lines come
  from players and mods. The content security policy allows only the dashboard's own files.
- **Every request that changes something** needs a session, the `X-Dashboard` header and a same-site origin.
- **The server tools' files are optional.** The dashboard reads `cosmiocraft/server-mod/` and the world's
  `cosmiocraft/` folder in format version 1 (`"v": 1`), skips anything else, and works without them from the game's
  log and console. There it writes only `control.json` and the answers in `requests/`
  ([formats](mods/cosmiocraft_server/docs/server-files.md)).
- **The app's design rules and styles apply** ([The CosmioCraft App](#the-cosmiocraft-app)), with type and spacing
  for hierarchy. `tokens.css`, `base.css`, `panel.css` and `controls.css` come from `app/src/renderer/design`;
  `--prepare` and the jar build copy them into `web/shared/` (ignored by git), so they change in the app only.
- **Lists, tables, logs and charts sit in a panel** (`panel()` in `web/js/ui.js`): a head with the title, count and
  tools, and a body that scrolls inside the frame. Pages fit the window; only the area under the mouse scrolls.
- **A page has a class of its own** in `src/`, a `DashboardPart` (`LogbookPage`, `PlayersPage`, `ConsolePage`,
  `HealthPage`, `WorldPage`, `ServerPage`): what the page shows, as one answer, and what it does, each action recorded
  with the address it came from. `Dashboard` makes what the parts work on, runs the timed tasks and keeps what the
  parts share; `Web` turns requests into calls on them.
- **A page is one script in `web/js/pages/`.** A page with views or several panels keeps its frame, what it loads
  and the state its parts share in that script, and each view or panel is a module in a folder of the page's name
  (`pages/world/`, `pages/server/`): a function that takes its panel and the shared state and returns `draw`, which
  the page calls after every load.
- **Every text is in `web/js/texts/en.js`.** Every build first checks the other language files against it and stops
  on a file it can't read, a text en.js lacks, or a text of another kind (a text, a function or a group). It also
  stops on a text the scripts name that en.js lacks and, with Node on PATH, on a syntax error in a script. Counts
  arrive as numbers; each language formats them and picks its plural forms. Wording is neutral and technical and does
  not address the reader.
- **Every error has a code and a text.** The Java code reports an error as a `Problem` with a code and an English
  sentence, and the page words it from `problems` in en.js by that code. The build stops on a code without a text
  (the page would show the English sentence in every language) and on a text whose code the Java code no longer
  has. A code that only answers a link, a picture or the server tools mod is listed with its reason in
  `NO_PAGE_TEXT` in `tools/build-dashboard.py`.
- To try it, run `python tools/build-dashboard.py --prepare`, then `cosmiocraft.dashboard.Main` from the compiled
  classes with `--server <a test server folder> --web server/dashboard/web --http` (HTTP on 127.0.0.1 only).

## The CosmioCraft App

[`app/`](app/README.md) is the program players use to install and update the pack on Windows, macOS and Linux
(Electron, TypeScript and React; Node.js 24 or newer). In `app/`, `npm ci` installs the build tools, `npm run check`
runs every check and `npm run dev` runs the app ([app/README.md](app/README.md#building)). `npm run pages` shows its
screens in a browser on a made-up computer, in named states such as a first start, an update or a crash
([app/README.md](app/README.md#sample-pages)). Every change to the app follows [its rules](app/README.md#rules): the
core never uses Electron, no administrator rights, every text in `en.ts` and `es.ts`, the design rules, no reading
other programs' command lines, every download checked, no telemetry, and tests that never touch a real game folder.

## Testing a Build

`python tools/build-release.py dev` builds `dist/CosmioCraft-dev.zip` and `dist/CosmioCraft-dev.tar.gz`.

- **A server:** unpack the tar.gz and run `bash CosmioCraft/server/install.sh <test folder>`; in an installed
  server's folder, `./update.sh --from <path to CosmioCraft-dev.tar.gz>` tests an update. On Windows, unzip the zip
  and run `powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install` in the `CosmioCraft` folder;
  `update.bat -From <path to CosmioCraft-dev.zip>` tests an update.
- **The app:** `npm run check` in `app/` also tests it against the real data in `pack/`, and `npm run dist` builds
  the installer for the current system into `app/release/`. CI keeps every system's installers for 7 days
  ([app/README.md](app/README.md#building)).

A release's files are written by `tools/build-release.py` and read by the app and by the server updater, in three
languages. `tools/release-samples/` holds one set of samples for all three: `valid/pack` is what the tool makes of
the small made-up pack in `source/`, and `samples.json` lists that release with one thing wrong at a time (a newer
format, a mod from another site, a missing file) with what each reader makes of it. `tools/test-tools.py`,
`npm run check` and the dashboard's tests read them. A change to what a release holds is made in
`build-release.py`, `python tools/test-tools.py --write-samples` writes the valid sample again, and the readers'
tests then show what the change means for each of them; a new way for a release to be wrong gets a sample.

## Guides

The guides are README.md, this file, SECURITY.md, `docs/`, `app/README.md`, `mods/README.md` and the documents in
each mod's own `docs` folder. They describe what exists now, in the present tense: a change corrects the guides it
makes wrong in the same commit, and the changelog says what changed. `docs/keys.md` and `docs/mods.md` are written
by `tools/make-docs.py`, never by hand.

[docs/changes.md](docs/changes.md) is the short changelog: every release with one line for each change, for a reader who
looks the releases over. A line is written by hand with the release's notes and has one form, a mark (**Added**,
**Changed**, **Fixed**, **Removed**), who the change is for (**Players**, **Servers**, **Contributors**, **App**), one
or two plain sentences and the release's link reference: `- **Fixed** (Players): The chat no longer covers the armor.
[1.12.4]`. `tools/changes.py` holds the form, `tools/check-docs.py` fails for a release of a changelog that has no
section there, and `tools/make-docs.py` copies the newest release of the pack and of the app into the block of
README.md's Changelog.

`python tools/check-docs.py` reads every Markdown file and fails when a link leads to a file or a heading that isn't
there, when a path in a code span leads nowhere, when a command names a script of `tools/` or an option the script
doesn't read, when `npm run` names a script that `app/package.json` lacks, or when a name in bold is a label of the app
or the dashboard in other letters than the screen has it. CI runs it. It reads what a guide names, not what it says: a
guide that names nothing wrong can still be out of date.

## Languages

The quest book (`pack/quests/lang/<code>.toml`), the dashboard (`server/dashboard/web/js/texts/`), the app
(`app/src/renderer/texts/`) and the crash rules are in 12 languages: English, Spanish, German, French, Italian,
Polish, Brazilian Portuguese, Turkish, Russian, Japanese, Korean and Simplified Chinese. English is the source, and a
text another language lacks shows in English (`all.ts` in the app, `web/js/i18n.js` in the dashboard). The app and
the crash rules also require Spanish. The checks in [Setting Up](#setting-up) list what each language lacks.

English names and labels are in Title Case, as the game writes its own ("We Need to Go Deeper", "Open Inventory"):
quest, chapter and group names, the names the pack's own mods show in the game (advancements, keys), the key layout's
groups and key labels, and the headings and table headers of the guides. In the app, the dashboard and the mods,
every text that is not a sentence is a label and takes it too: a heading, a button, a link, a column, an option and
a status ("Check Again", "Online, No Players", "Voice Chat: Checking"). Every word takes a capital but the small ones
inside a name, and a unit after a figure stays as written ("12 s"); [`tools/titles.py`](tools/titles.py) has the
rule.

Sentences stay sentences: quest texts and subtitles, descriptions and messages. On a screen a sentence ends with a
full stop, a question mark or an exclamation mark, or leads to a list with a colon; a short label in front of one
takes Title Case, and the sentence starts with a capital ("Voice Chat: Connected in the last game session."). A
piece of a sentence, which another text is put around, starts with a small letter or a figure ("and 3 more"). The
dashboard's records are statements without a full stop and stay as written: the logbook's lines (what needs
attention and what happened) and the problems it reports. Other languages keep their own conventions.

One thing has one word in English: the button that asks again is **Retry** after a failure and **Check Again** for a
reading, a release is the newest and never the latest, a server that does not run is stopped, and the chooser of a
page's views is named View. [`tools/words.py`](tools/words.py) holds the pairs, and `tools/test-tools.py` reads every
English text of the app, the dashboard and the mods against them; a pair found in use is added there.

New texts are written in English and Spanish only for now; the other ten languages follow later in one pass, and
existing translations stay as they are.

## Releases

Before a pack release, `python tools/check-upkeep.py` asks Modrinth about every mod in use. It needs the network, so
the checks of a push do not run it. A mod it lists as given up (archived, withdrawn, gone, or unlisted and unchanged
for a year) is replaced, left out or kept on the maintainer's word before the release goes on. Its other two lists
are for reading: projects that have not changed for a year, most of them finished, and files newer than the pinned
ones, which go in with a change of their own.

1. Rename the `## [Unreleased]` section at the top of [CHANGELOG.md](CHANGELOG.md) to `## [x.y.z] - YYYY-MM-DD` (or
   add that section), and add its link
   (`[x.y.z]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/vx.y.z`) at the bottom.
2. Add the release to [docs/changes.md](docs/changes.md) under The Pack, as `### Pack x.y.z (YYYY-MM-DD)` with one line
   for each change and its link reference at the end ([Guides](#guides)), and run `python tools/make-docs.py`, which
   puts that section on the front page. `tools/build-release.py` refuses a version without it.
3. Run `python tools/build-quests.py --keep-keys`, which adds the keys of the release's new quests to
   `pack/quests/released-keys.toml`. `tools/build-release.py` refuses a version without them.
4. Commit, then tag and push: `git tag vx.y.z && git push origin main vx.y.z`.
5. The release workflow runs every check but the app's on macOS, builds the zip, the tar.gz and `SHA256SUMS`, and
   publishes them as the GitHub release with the changelog section as its notes. A pack release publishes no app,
   and its run would wait for as long as GitHub has no macOS runner free; the push to `main` runs the app's checks
   on all three systems.
6. Once releases are signed, the workflow leaves the release as a draft, and `python tools/sign-release.py sign vx.y.z`
   checks, signs and publishes it ([Signed Releases](#signed-releases)).

The app has its own versions:

1. Set `"version"` in `app/package.json` (and `app/package-lock.json`), and rename the `## [Unreleased]` section at
   the top of [app/CHANGELOG.md](app/CHANGELOG.md) to `## [x.y.z] - YYYY-MM-DD` (or add that section). Add the
   release to [docs/changes.md](docs/changes.md) under The App, as `### App x.y.z (YYYY-MM-DD)`, with its link
   reference `[app x.y.z]`.
2. Commit, then tag and push: `git tag app-vx.y.z && git push origin main app-vx.y.z`. The tag must be on `main`.
3. The app release workflow runs every check, builds `CosmioCraft-Setup.exe`, the Mac `.dmg` and `.zip` for Apple
   Silicon and Intel and the Linux AppImage, with their `SHA256SUMS`, and publishes them as a separate release (a
   pre-release for 0.x versions), where installed apps find their updates by these file names. It is never marked
   "latest": that stays the newest pack release, which the server updater looks for. The Mac files come from the
   `macos-latest` entry of the app job's list in `.github/workflows/check.yml`: without that entry a release has
   the Windows and Linux files alone, as 0.7.11 to 0.7.13 do.
4. Once releases are signed, the workflow leaves the release as a draft, and
   `python tools/sign-release.py sign app-vx.y.z` signs and publishes it.

### Signed Releases

A release's `SHA256SUMS` lists the checksums of its files, and the app and the server updater check every download
against it. Both come from GitHub, so a checksum shows that a file arrived whole, not who published it. A signature
shows that: `SHA256SUMS.sig`, beside it, is an Ed25519 signature of `SHA256SUMS` by a key that is on the maintainer's
computer and never on GitHub.

[`pack/release-keys.json`](pack/release-keys.json) lists the public keys (`keys`) and the pack releases from before
signing, each by the checksum of its `SHA256SUMS` (`unsigned`). `app/src/core/release-keys.ts` is the app's copy, and
`python tools/test-tools.py` and `npm run check` compare the two. The app and the dashboard's jar carry the list they
were built with. No key is listed yet, so nothing is signed or checked. With a key listed:

- the app and the server updater install only a release that a listed key signed, or a pack release on the `unsigned`
  list; `update.sh --from <file>` installs the file it is given, unchecked;
- the two release workflows leave a release as a draft, which no app or server is offered, until it is signed.

`tools/sign-release.py` does the signing, with Java 17 or newer and the `gh` command:

- `key new` makes the key in `~/.cosmiocraft/release-key.pem`. The file is not encrypted: it belongs to the
  maintainer's account alone, with a copy somewhere safe and off the computer.
- `key pin` adds the public key to both lists and, with the first key, every published pack release to `unsigned`.
  Both files are committed. A second key (`key new --key <file>`, then `key pin --key <file>`) is a spare: any listed
  key signs.
- `sign vx.y.z`, once the workflow has finished: downloads the draft's files, checks them against `SHA256SUMS`,
  builds the release again from the tagged commit and compares the two file by file (a jar by its entries), signs
  `SHA256SUMS`, uploads `SHA256SUMS.sig` and publishes the release. The build is made in a checkout of the tag in a
  temporary folder, whatever branch is checked out, with the JDK 21 in `cosmiocraft-mods-tools\jdk-21` beside the
  repository or the one `JAVA_HOME` names: another Java version compiles the dashboard into other class files, which
  the comparison then lists.
- `sign app-vx.y.z` does the same without the comparison: the installers are built on GitHub's machines, one system
  each, and can't be built again on one computer.
- `compare vx.y.z` only compares a release with a build made on the computer, and `verify <tag>` checks a published
  release against the list.

A key leaves the list in a release that another listed key signed. With one key and no spare, a lost key means that
installed apps and servers take no later release: each app is installed again by hand, and each server updated with
`--from`.

The pack's own mods are released by hand as pre-releases tagged `<mod id>-<version>` and pinned in `pack/mods.json`
like any other mod ([mods/README.md](mods/README.md#releasing)), before any pack release that needs them.

Versions follow [Semantic Versioning](https://semver.org/) as it applies to a modpack: major for a change that needs
a new world (new world generation everywhere, a new Minecraft version), minor for added or removed mods and quests,
patch for fixes and updated mod versions.
