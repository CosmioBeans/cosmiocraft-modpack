# Quest book

The CosmioCraft quest book (FTB Quests, opened in game with Alt+J) is written in `pack/quests/` as plain TOML, one
file per chapter. FTB Quests' own files are built from it, so don't edit them by hand or with the in-game editor:
the next release that changes the book replaces them on every server.

| File in `pack/quests/` | What it is |
|---|---|
| `book.toml` | The book's title, the default XP reward, and the chapter groups with their chapters in order |
| `chapters/<key>.toml` | One chapter: its title, icon, and its quests |
| `no-quests.toml` | Mods with no quests, each with the reason (libraries, performance, client looks and sounds, admin tools) |

The tools (in `tools/`; Python 3.11 or newer):

- `tools/check-quests.py` checks every id in the book (items, mobs, advancements, structures, biomes, dimensions,
  loot tables) against the real jars of the server's mod set plus the vanilla 1.21.1 server jar, and fails if any mod
  in `mods.json` has no quests and isn't in `no-quests.toml`. CI runs it on every push to main and every pull
  request, and a release isn't built unless it passes.
- `tools/check-quests.py --ids <slug>` lists the ids a mod adds (items, mobs, advancements, structures, biomes,
  dimensions, loot tables), so you can copy them into quests.
- `tools/build-quests.py` writes FTB Quests' files to `dist/quests/`; `--check` only reads `pack/quests/` and
  reports problems. `tools/build-release.py` builds the same files into each release, and the server updater
  installs them in the server's `config/ftbquests/quests/`.

## Adding quests for a new mod

Every content mod gets quests. When a mod goes into `mods.json`:

1. Run `tools/check-quests.py --ids <slug>` to see what it adds.
2. Add a chapter for a big mod (and list it in a `[[group]]` in `book.toml`), or a few quests in the chapter it fits
   best: a new biome mod in `biomes.toml`, a structure mod in `structures.toml` or `dungeons.toml`, a mob mod in
   `wildlife.toml`. Give bosses a rematch in `boss_rematches.toml` and common monsters a repeatable hunt in
   `bounties.toml` (the "Monster hunts" chapter; Bountiful's boards have their own, `bounty_boards.toml`).
3. A mod with nothing to put in a task (a library, a performance or client-only mod, a mechanic like Carry On) either
   goes in `no-quests.toml` with the reason, or is named in a quest's (or chapter's) `mods = [...]` when a quest
   explains it. The checker refuses `no-quests.toml` for a mod that adds items, mobs, structures, biomes or
   dimensions.
4. Run `tools/check-quests.py` until it reports 0 problems. The next release carries the new quests: servers get
   them when they update, and players when they next join. Progress on existing quests carries over.
5. After updating a test server, look in its log for `Tried to load invalid item`. The checker reads the jars'
   files, and a mod can ship names for things it never registers (Another Furniture 4.0.3's awnings, under
   `blockstates/unused/`). FTB Quests logs each such id once at start; replace it in `pack/quests/`.

## Chapter format

```toml
title = "The Nether"
subtitle = "Fortresses, bastions, keeps and the Wither"   # optional; a string or a list of lines
icon = "minecraft:netherrack"                             # an item id
xp = 75                         # reward for a quest that names none (default: the book's xp)
mods = ["some-slug"]            # optional: mods this chapter covers without naming their ids
shape = "square"                # optional: default shape of its quests

[[quest]]
key = "fortress"                # lowercase letters, digits and _; unique in the chapter. Never rename it (see below)
title = "A terrible fortress"
needs = "enter"                 # quest keys this one follows: "key" in this chapter, "chapter:key" in another
text = "One line, or a list of lines."
structure = "betterfortresses:fortress"
```

### Tasks (a quest needs at least one; it completes when all are done)

| Setting | Task |
|---|---|
| `item = "mod:id"` or `"mod:id*16"` (or a list) | Have the item(s). `count = 16` sets the count for all of them |
| `items = ["mod:a*4", "mod:b"]` | Several items, each with its own count |
| `consume = true` | Items are handed in (taken) with the Submit button, for repeatable supply runs |
| `kill = "mod:mob"` or `"mod:mob*10"` | Kill a mob (`kills = 10` also works) |
| `advancement = "mod:path"` | Earn an advancement (FTB Quests ticks it off for the whole party) |
| `structure = "mod:id"` or `"#mod:tag"` | Stand inside a structure, or any structure in a tag |
| `biome = "mod:id"` or `"#mod:tag"` | Stand in a biome |
| `dimension = "mod:id"` | Be in a dimension |
| `check = "text"` | A checkbox the player ticks: for things the game can't see (the honor system) |
| `stat = "minecraft:fish_caught"` + `value = 10` | A statistic reaches a value (not for repeatable quests) |

Item and mob tags aren't accepted: name one item or mob.

### Rewards (each player in the party claims their own)

| Setting | Reward |
|---|---|
| `xp = 100` | XP points |
| `xp_levels = 5` | XP levels |
| `give = "mod:id*4"` (or a list) | Items |
| `loot = "mod:chests/..."` + `loot_title = "..."` | A roll of a chest loot table (only `chests/...` tables) |
| `reward = false` | No reward at all |

A quest with no reward settings gets the chapter's `xp`. Keep rewards modest: XP for small steps, loot bags for
milestones, bosses and dimensions, nothing that skips the game.

### Other settings

| Setting | Meaning |
|---|---|
| `subtitle` | A short line under the title |
| `needs_any = true` | Unlock when any one of `needs` is done, instead of all |
| `optional = true` | Not needed for the chapter to count as finished |
| `repeat = true` + `cooldown = "6h"` | Can be done again; resets that long after it's claimed (`30m`, `6h`, `2d`) |
| `icon`, `shape`, `size` | Looks: an item id; circle, square, rsquare, diamond, pentagon, hexagon, octagon, heart, gear; 1.0 is normal |
| `x`, `y` | Place the quest by hand (both). Otherwise the build lays the chapter out by dependency |
| `mods = ["slug"]` | Mods this quest covers without naming their ids |

## Ids and progress

FTB Quests keeps each party's progress in the world, by the id of each quest and task. `build-quests.py` makes those
ids from the chapter key, the quest key and what each task asks, so building again gives the same ids and progress
carries over. Changing a quest's key, moving it to another chapter or changing a task makes a new quest or task
(its progress starts over). Changing titles, text, `needs` or looks is always safe. A changed reward is a new
reward: parties who already claimed the old one can claim it again.
