# Quest Book

The CosmioCraft quest book (FTB Quests, opened in game with Y) is written in `pack/quests/` as plain TOML, one
file per chapter. FTB Quests' own files are built from it, so don't edit them by hand or with the in-game editor:
the next release that changes the book replaces them on every server.

| File in `pack/quests/` | What It Is |
|---|---|
| `book.toml` | The book's title, the default XP reward, and the chapter groups with their chapters in order |
| `chapters/<key>.toml` | One chapter: its title, icon, and its quests. These are the book's English texts |
| `lang/<code>.toml` | One language: its texts by chapter key and quest key (see [Languages](#languages)) |
| `no-quests.toml` | Mods with no quests, each with the reason (libraries, performance, client looks and sounds, admin tools) |
| `item-sources.toml` | Quest items that no recipe makes and no loot gives, each with where players get it |
| `tool-drops.toml` | Quests for an item that drops only with a certain tool in hand, each with what its text says about the tool |

The tools (in `tools/`; Python 3.11 or newer):

- `tools/check-quests.py` reads the real jars of the server's mod set and the vanilla 1.21.1 server jar. CI runs it
  on every push to main and every pull request, and a release isn't built unless it passes. Its last lines give the
  number of recipes, advancements and loot tables in the server's jars. It fails for:
  - an id in the book (an item, a mob, an advancement, a structure, a biome, a dimension, a loot table) that no jar
    has;
  - a mod in `mods.json` that has no quests and isn't in `no-quests.toml`;
  - a quest that asks for an item no recipe makes and no loot table or loot modifier gives, unless
    `item-sources.toml` names where players get it (a caught animal, a drop a mod's code decides). A mod update that
    takes a quest item's recipe away is seen before the release. The check goes by the jars' data files: a recipe a
    setting turns off still counts;
  - a quest that asks for an item players get only with a certain tool in hand (every loot table and loot modifier
    that gives it asks for a knife, shears or Silk Touch, and no recipe makes it), or for one that can only be made
    from such a drop, unless `tool-drops.toml` names the quest;
  - an entry of `item-sources.toml` or `tool-drops.toml` that is out of date: the item has a recipe or loot now, or
    no quest asks for it.
- `tools/check-quests.py --ids <slug>` lists the ids of those kinds that a mod adds, to copy into quests.
- `--with-jar <slug>=<path>` (with either form, repeatable) also reads a local jar, for a mod that isn't pinned yet:
  the CosmioCraft mods' advancements are checked against their built jar before the release that pins them.
- `tools/build-quests.py` writes FTB Quests' files to `dist/quests/`; `--check` only reads `pack/quests/`, reports
  problems, and lists each language's missing texts. `tools/build-release.py` builds the same files into each
  release, and the server updater installs them in the server's `config/ftbquests/quests/`.

## Adding Quests for a New Mod

Every content mod gets quests. When a mod goes into `mods.json`:

1. Run `tools/check-quests.py --ids <slug>` to see what it adds.
2. Add a chapter for a big mod (list it in a `[[group]]` in `book.toml` and give it a picture of its own: [The Chapter
   List](#the-chapter-list)), or a few quests in the chapter it fits best: a new biome mod in `biomes.toml`, a structure
   mod in `structures.toml` or `dungeons.toml`, a mob mod in `wildlife.toml`. Give bosses a rematch in
   `boss_rematches.toml` and common monsters a repeatable hunt in `bounties.toml` (the "Monster Hunts" chapter;
   Bountiful's boards have their own, `bounty_boards.toml`).
3. A mod with nothing to put in a task (a library, a performance or client-only mod, a mechanic like Carry On) either
   goes in `no-quests.toml` with the reason, or is named in a quest's (or chapter's) `mods = [...]` when a quest
   explains it. The checker refuses `no-quests.toml` for a mod that adds items, mobs, structures, biomes or
   dimensions. Gun packs get quests like mods (the slug in `mods`); shader packs need none.
4. A quest item that comes from a mod's own mechanic and not from a recipe or loot (the checker names it) gets a
   line in `item-sources.toml` that says where players get it.
5. A quest item that drops only with a certain tool in hand, or is made only from such a drop (the checker names
   it and the tool), has the tool in the quest's text; then the quest gets a line in `tool-drops.toml`.
6. Run `tools/check-quests.py` until it reports 0 problems. The next release carries the new quests: servers get
   them when they update, and players when they next join. Progress on existing quests carries over.
7. After updating a test server, look in its log for `Tried to load invalid item`. The checker reads the jars'
   files, and a mod can ship names for things it never registers (Another Furniture 4.0.3's awnings, under
   `blockstates/unused/`). FTB Quests logs each such id once at start; replace it in `pack/quests/`.

## Chapter Format

```toml
title = "The Nether"
subtitle = "Fortresses, bastions, keeps and the Wither"   # optional; a string or a list of lines
icon = "minecraft:netherrack"                             # an item id
xp = 75                         # reward for a quest that names none (default: the book's xp)
mods = ["some-slug"]            # optional: mods this chapter covers without naming their ids
shape = "square"                # optional: default shape of its quests

[[quest]]
key = "fortress"                # lowercase letters, digits and _; unique in the chapter. Never rename it (see below)
title = "A Terrible Fortress"
needs = "enter"                 # quest keys this one follows: "key" in this chapter, "chapter:key" in another
text = "One line, or a list of lines."
structure = "betterfortresses:fortress"
```

### Tasks

A quest needs at least one task, and completes when all are done.

| Setting | Task |
|---|---|
| `item = "mod:id"` or `"mod:id*16"` (or a list) | Have the item(s). `count = 16` sets the count for all of them |
| `items = ["mod:a*4", "mod:b"]` | Several items, each with its own count |
| `consume = true` | Items are handed in (taken) with the Submit button, for repeatable supply runs |
| `kill = "mod:mob"` or `"mod:mob*10"` | Kill a mob (`kills = 10` also works) |
| `kill = "#mod:tag*10"` + `kill_title = "..."` | Kill mobs of any kind in an entity tag; `kill_title` names the task, since the game would show the tag's id |
| `advancement = "mod:path"` | Earn an advancement (FTB Quests ticks it off for the whole party) |
| `structure = "mod:id"` or `"#mod:tag"` | Stand inside a structure, or any structure in a tag |
| `biome = "mod:id"` or `"#mod:tag"` | Stand in a biome |
| `dimension = "mod:id"` | Be in a dimension |
| `check = "text"` | A checkbox the player ticks: for things the game can't see (the honor system). A quest that begins with one names an `icon`: its picture would be a check mark, which reads as done |
| `stat = "minecraft:fish_caught"` + `value = 10` | A statistic reaches a value (not for repeatable quests) |
| `has_stage = "name"` (or a list) | The player has the stage; with `team_stage = true`, the party has it (FTB Teams' party stages) |
| `points = "chapter:key"` | None of its own: a step of a main line, done with the quest it names |

A quest with `points` is a signpost, and the chapter The Voyage is made of them. It needs the quest it names, beside
its other `needs`, and finishes with it, also where that quest was done before the step was in the book. The game shows
that quest's title as its task and that chapter's title under its own, in every language that has them. It has no other
task, and no XP unless it names a reward. For FTB Quests the task is a statistic every player has from the first tick
on (`minecraft:play_time`), so only the needs count.

Item tags aren't accepted: name one item. A kill takes a mob tag only with `kill_title`.

### Rewards

Each player in the party claims their own.

| Setting | Reward |
|---|---|
| `xp = 100` | XP points |
| `xp_levels = 5` | XP levels |
| `give = "mod:id*4"` (or a list) | Items |
| `loot = "mod:chests/..."` + `loot_title = "..."` | A roll of a chest loot table (only `chests/...` tables) |
| `reward = false` | No reward at all |

Keep rewards modest: XP for small steps, loot bags for milestones, bosses and dimensions, nothing that skips the game.

A quest can also run commands and give stages, in tables after its own settings:

```toml
[[quest.command]]                 # any number of them
run = "/scoreboard players add #casings cc_works 32"
title = "32 casings for the common works"   # required: what it does, in words (translated like any text)
team = true                       # one claim for the whole party (default: each player claims their own)
elevate_perms = true              # run with permission level 2, which most commands need
silent = true                     # hide the command's own chat output

[[quest.stage]]
add = "works_casings"             # or remove = "..."
title = "The casing crew"         # required
team = true                       # a party stage (FTB Teams); without it, a player stage (a vanilla /tag)
```

The command runs as the player who claims the reward. FTB Quests fills in `{p}` (that player's name), `{team}`,
`{team_id}`, `{long_team_id}`, `{member_count}`, `{online_member_count}`, `{x}`, `{y}`, `{z}`, `{chapter}` and
`{quest}`; any other `{word}` is a problem. A command that adds to a shared score needs `team = true`, or every
member's claim runs it again. A command that a player can't run (`/scoreboard`, `/give`, `/function` and most
others) needs `elevate_perms = true`; the check reports one without it.

### Other Settings

| Setting | Meaning |
|---|---|
| `subtitle` | A short line under the title |
| `needs_any = true` | Unlock when any one of `needs` is done, instead of all |
| `optional = true` | Not needed for the chapter to count as finished |
| `repeat = true` + `cooldown = "6h"` | Can be done again; resets that long after it's claimed (`30m`, `6h`, `2d`) |
| `icon`, `shape`, `size` | Looks: an item id; circle, square, rsquare, diamond, pentagon, hexagon, octagon, heart, gear; 1.0 is normal |
| `x`, `y` | Place the quest by hand (both). Otherwise the build lays the chapter out by dependency |
| `mods = ["slug"]` | Mods this quest covers without naming their ids |

## The Chapter List

The list at the book's left shows the groups of `book.toml` and their chapters, in the file's order, each chapter with
its picture and title. `tools/build-quests.py --check` holds the list to two rules:

- **A picture of its own.** Every chapter names an `icon`, an item id, and no two chapters name the same one. The game
  draws the item, so every picture in the list is of one kind.
- **One order inside a group.** The chapters of a group stand in the order a player reaches them: no quest needs a quest
  of a chapter listed below its own in the same group. Between groups there is no such order. A group is a subject, and
  the kitchen's quests need the Nether's.

In the game the book is drawn in the pack's dark look, the night sky of the pack's windows, by the pack's own mod ([The
Dark Look](../mods/README.md#the-dark-look)).

## Languages

Every language other than English (the chapter files) is one file, `pack/quests/lang/<code>.toml`, in the app's and
the dashboard's languages: `de`, `es`, `fr`, `it`, `ja`, `ko`, `pl`, `pt-br`, `ru`, `tr` and `zh-hans`. It holds that
language's texts by chapter key and quest key:

```toml
title = "CosmioCraft"                 # the book's title

[group]                               # chapter group titles, by their key in book.toml
start = "Primeros pasos"

[chapter.welcome]                     # a chapter: title and subtitle
title = "Bienvenida"

[quest.welcome.party]                 # a quest, by chapter key and quest key
title = "Unirse a un grupo"
text = ["...", "..."]                 # a string or a list of lines, as in the chapter
check = "..."                         # check tasks: a string, or a list in the chapter's order
loot_title = "..."                    # the title of the quest's loot rolls
command = ["..."]                     # the titles of its command rewards, in order
stage = ["..."]                       # the titles of its stage rewards, in order
```

Any text can be left out: the game shows the English one. A text the English book doesn't have (an unknown quest key,
a subtitle the English quest lacks, more checks than it has) is a problem. The build writes each language for every
Minecraft locale of it (Spanish for `es_es`, `es_mx`, `es_ar` and the others, Brazilian Portuguese also for
`pt_pt`); any other locale shows English. For now, new quests are written in English and Spanish only, and the other
languages follow later.

English names are in Title Case, as the game writes its own ("We Need to Go Deeper"): a group's, a chapter's and a
quest's `title`, a `kill_title` and a `loot_title`. Every word takes a capital but the small ones inside a name (a,
an, the, and, or, of, in, on, to, for, with and the like); [`tools/titles.py`](../tools/titles.py) has the rule, and
the build fails on a name that is not in it. Subtitles, texts, check texts and the titles of command and stage
rewards are sentences. Other languages keep their own conventions.

No language has exclamation marks or em dashes, and the English never addresses the reader ("you", "your"): the
check reports them. An English check text that breaks this can stay as it is, listed in `ENGLISH_CHECKS_KEPT` in
`build-quests.py`, since new wording would start its progress over (see below); the list is empty now.

## Ids and Progress

FTB Quests keeps each party's progress in the world, by the id of each quest and task. `build-quests.py` makes those
ids from the chapter key, the quest key and what each task asks, so building again gives the same ids and progress
carries over. Changing a quest's key, moving it to another chapter or changing a task makes a new quest or task
(its progress starts over). `pack/quests/released-keys.toml` has every key that a release had, and
`build-quests.py --check` fails for one that is gone; a quest taken out on purpose is named there under `[removed]`,
with the reason. A `check` task's English text is part of what it asks, so new wording is a new task;
its translations are not. Changing titles, text, `needs` or looks is always safe. A changed reward is a new reward:
parties who already claimed the old one can claim it again.
