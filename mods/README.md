# CosmioCraft Mods

The CosmioCraft modpack's own two mods, for NeoForge 21.1.267 on Minecraft 1.21.1. This folder (`mods/` in the
pack's repository) is a Gradle project of its own, and the paths below are relative to it. The mods are released as
pre-releases in the pack's repository ([Releasing](#releasing)) and pinned in the pack like any other mod.

| Mod | Mod Id | Runs On | Purpose |
|---|---|---|---|
| CosmioCraft server tools | `cosmiocraft_server` | The server only | Facts only the game holds, for the server's dashboard and the CosmioCraft app |
| CosmioCraft | `cosmiocraft` | The server and every player's game | What players' games must have: translations, the pack channel and in-game help |

The pack pins each mod's released version (`pack/mods.json`); the version in the mod's `gradle.properties` is the
next one, listed in its `CHANGELOG.md` until it is released.

## What the Mods Are For

**CosmioCraft server tools** gives the dashboard and the app what only the game knows: one JSON line per event
(server runs, refused connections with their address, planet arrivals, quest completions) and a `state.json`
snapshot with tick times per dimension, in `<server>/cosmiocraft/server-mod/`. It also puts the pack version in the
server's status ping and adds the `/cosmiocraft` operator commands
([cosmiocraft_server/docs/server-files.md](cosmiocraft_server/docs/server-files.md)). Being server-only, it changes
without any player updating anything: no network channels, no content, only `COMMON` settings (NeoForge sends
`SERVER` settings to every player), and `dist = Dist.DEDICATED_SERVER` on its main class. It translates its texts on
the server, since a refused player's game has none of its files.

**CosmioCraft** carries what has to run in each player's game:

- language files for the pack's own content;
- the `cosmiocraft:pack` network channel, whose version is the fingerprint of the mods both sides need, and a screen
  that explains a refused join;
- the pack's main menu, pause menu and loading screen, drawn by the mod in place of the game's: the Moon base behind a
  band with the pack's name and the buttons, the turning Moon behind the other menus with the same band behind their
  titles and their buttons, the waits between worlds as the loading screen, one look for the buttons and sliders of
  every menu ([The Menus](#the-menus));
- a color for every player: on the name over the head, in the chat and in the list of players, on pings, on both maps
  and on the experience bar, which shows where the others are; and a list of the players online at the top right of the
  pause menu, with a few things to do for each ([The Players](#the-players));
- the dark look of the windows of the game and its mods: the night sky under a rim of grass, painted onto their
  pictures as the game reads them ([The Dark Look](#the-dark-look));
- item links in chat: Shift+T links the item under the mouse in any window, an opening bracket in the chat line
  lists items to link by name, and a link shows the item's picture and description to everyone
  ([Item Links in Chat](#item-links-in-chat));
- one key that sorts what the mouse is over, in every window: the middle mouse button on a chest, a backpack, the
  player's own inventory or the hotbar ([Sorting](#sorting));
- a grindstone that keeps enchantments: with a plain book beside the enchanted item it moves them into the book, those
  the player chooses in a list, in a window of the mod's own ([Enchantments Into a Book](#enchantments-into-a-book));
- a small star on every item that is new in the inventory, until it has been looked at ([New Items](#new-items));
- web links in chat: a web address in a chat message is a link for every player, which asks before it opens and always
  shows its own address ([Web Links in Chat](#web-links-in-chat));
- pages in EMI, the pack's recipe viewer, on where an item comes from other than a recipe: the mobs that drop it,
  fishing, brushing, and for an item without a recipe the blocks that drop it and the mods whose structures hold it
  in their chests ([Where Items Come From](#where-items-come-from));
- the Guide, a window that answers questions about the pack from what the game knows: quests, items, mobs, manuals,
  keys and the pack's own notes ([The Guide](#the-guide));
- one chat line at the first join after a pack update, "CosmioCraft 1.9.0 is installed." with **[What Changed]**, which
  opens that release's page. The version last told about is in `pack-seen.json`, in the game folder beside the session
  files. A new install's first join gets "The quest book opens with Y." in its place, with the key as it is set; a game
  without a pack version shows nothing. `updateNote = false` under `chat` (**Update
  Note**) leaves the line out;
- one chat line as a player is back after a death, "Place of Death: Overworld [120, 64, -300]", whose numbers open
  Xaero's World Map there, as any place in the chat does ([Places in Chat](#places-in-chat)). The player's own game
  knows the place, so the line needs nothing from the server and nobody else sees it. `deathPlace = false` under `chat`
  (**Place of Death**) leaves the line out;
- the colors of the dots on Xaero's Minimap, one per kind (`client/map/MapColors`): monsters red, animals and villagers
  green, the player's own pets purple, items aqua, everything else dark gray, and players each in their own color
  ([The Players](#the-players)). The map itself has one yellow for all living things but players. It keeps its kinds in `config/xaero/minimap`, in the file a new profile
  starts from and in the player's profile, and reads them as it starts: the mod loads before the map and changes both
  files once, and only the colors that are still the map's own. A color a player picks in the map's Entity Radar
  Settings stays;
- the pack's music: where the tracks of the mod CosmioCraft Music play (only they in the menus and in space, in
  turn with the game's own songs in the Overworld), the lines that name a track and its artist, and a music disc
  for each track ([Music](#music));
- the pack's icon in place of the game's grass block: on the game's window (the taskbar and the window's corner on
  Windows and Linux, the dock on a Mac), and in the server list for a server without a `server-icon.png` of its own.
  The pictures are in `assets/cosmiocraft/icons`, drawn by `tools/draw-brand.py`;
- tips on the screens that load a world, and session files with real frame times for the app
  ([cosmiocraft/docs/session-files.md](cosmiocraft/docs/session-files.md));
- EMI's search bar off the open menu. EMI puts the bar in the middle of the screen's foot and never looks at what is
  there, so a menu that reaches down to it (a large backpack, any tall menu in a small window) has the bar across the
  player's own slots. There the bar moves under EMI's panel of items at the side, where EMI itself puts it with
  `center-search-bar: false`; everywhere else it stays in the middle (`client/emi/SearchBar`, `EmiSearchBarMixin`).
  EMI's log names the mixin as it loads ("EmiScreenManager is tainted by"), as it names those of
  TooManyRecipeViewers and Polymorph: its note that another mod changes one of its classes, and no fault;
- EMI's keys left to a text field. EMI takes a window's keys before the window does, for its keys on the item under the
  mouse (recipes, uses, favorites), and stands back only for a text field among the screen's own parts. The recipe
  book's search and the fields that mods lay over a window (Quark's search in a chest) are not among those, so a letter
  written there opened the recipes of the item the mouse was over. While any text field has the keyboard, by the mod's
  own word on that (`client/keys/Typing`), EMI is not asked (`client/emi/EmiKeys`, `EmiKeysMixin`). A search typed in
  another mod's window stays out of EMI's bar by settings, not by code:
  [`pack/search-bars.toml`](../pack/search-bars.toml) lists the mods that would copy it there;
- the chat and Northstar's oxygen display off other parts of the HUD (`client/hud`). The game ends the chat 40 pixels
  above the screen's foot, in the row of the armor, and at the game's own choice of interface size (427 pixels wide on a
  screen of 1280 by 720, 480 on one of 1920 by 1080) the chat, 332 pixels wide, reaches across the bars: its lowest line
  covers the armor. The mod ends the chat above the highest row the bars have, by NeoForge's event for the chat's place;
  while a message is typed the game draws the chat itself, and it stays where the game puts it. Northstar shows the
  oxygen left in a space suit right of the hotbar, which on an interface under 516 pixels wide is where TaCZ shows a
  held gun. The mod draws Northstar's layer `northstar:remaining_oxygen` as a row above the food, its right edge on the
  food's, and counts that row into the height the chat and the held item's name keep clear while a suit of Northstar's
  is worn. The settings **Chat Above Bars** and **Oxygen Row** (`hud.chatAboveBars` and `hud.oxygenRow` in
  `config/cosmiocraft-client.toml`, both on) switch each off. What mods draw at the HUD's end (the notes of picked-up
  items, Jade's tooltip, FTB Quests' pinned quests) is drawn in front of the layers: NeoForge draws each layer nearer
  than the one before and tells of the end at the depth of the first, where a note that reaches a line of chat lost its
  start behind the chat's background (`HudPlaces.inFront`). The parts at the window's edge keep one margin from it, the
  room Xaero's minimap leaves: 10 pixels of the screen, whatever the interface's size, so the margin is 3 of the
  interface's pixels at size 3 and 5 at size 2 (`HudPlace.margin`; in a window of 1500 pixels or more in height it grows
  as the minimap's own scale does). The game's effects, which stand 1 pixel of the interface from the top and the right
  edge, are drawn that much further in (`HudPlace.effectsShift`); the notes that slide in at the top right (advancements
  a plaque doesn't show, recipes, a mod's own notes) are moved in and down (`ToastEdgeMixin`); Jade's tooltip, which
  touches the top edge, is held inside the margin on every side through Jade's own interface for plugins (`JadeEdge`);
  and FTB Quests' pinned quests get the margin where their own inset is smaller (`PinnedQuestsEdgeMixin`: FTB Quests
  keeps that inset in a file of its own kind that the pack's settings can't write). The setting **Edge Margin**
  (`hud.edgeMargin`, 0 to 48) sets it, and 0 leaves each part where its mod or the game puts it. The hotbar, the bars,
  the chat and a boss's bar stay the game's own, and the notes of picked-up items stand 8 pixels of the interface in by
  their mod's setting. `HudPlace` holds the numbers, with its tests; the pack's `tools/check-hud.py` measures the result
  in a game, the room to the window's edge included ([With the Pack's Mods](#with-the-packs-mods));
- fixes for Distant Horizons' fog, Northstar's Mars worm nests, Northstar Structures' repeated log lines, Brewin' and
  Chewin's data fixer in structures, Veinminer's update check and the items shown on Sophisticated Storage's barrels,
  each active only when that mod is loaded. The jars that update check downloaded into `config/Veinminer/update/`
  under an earlier pack are removed as the mod loads (`VeinminerDownloads`);
- the skies of other worlds: ATMOSPHERICS leaves them to the mods they belong to, Northstar's worlds have a sun and no
  weather where there is no air, the worlds without air show the pack's star map, the suns, planets and moons in
  Northstar's skies are cubes, Mars and Venus have skies of their own and the End has dust and a far galaxy in its sky,
  each with a switch ([The Skies](#the-skies)), and the pack's shader packs get the options and code changes each planet
  needs from `assets/cosmiocraft/planet_shaders.json` ([Shader Packs on Planets](#shader-packs-on-planets));
- AmbientSounds' sounds by dimension (`assets/ambientsounds/basic/dimensions`): silent on the Moon, Mercury and the
  orbits, which have no air, and in the Undergarden and the Bumblezone, which have ambient sounds of their own; the
  deep dark's drone and dripping water in the Otherside. Its own files give the Nether and the End their low drones
  and Mars and Venus wind; the other worlds take the Overworld's sounds by biome;
- keys: Simple Voice Chat's push to talk and whisper, and Supplementaries' quiver key, wait for their modifier, and
  the inventory keys of TrashSlot, Sophisticated Backpacks, the Aether and Quark stay out while text is being written;
- Emojiful's list of emoji (`EmojiListMixin`): Emojiful fills it on a thread of its own while the game loads and reads
  it for every text the game measures, and a text of the loading screen measured in between ended the game. The list
  it gets instead can be read while it grows;
- titles and subtitles drawn smaller where they would run past the window's edges;
- answers to the server while the window is stuck, as a shader pack built from its screen holds it, so the server
  doesn't drop the player ("Timed out");
- a world that closes while land is still being generated, in a player's game or on the server: Minecraft can take the
  same unfinished chunk in and out of its queue without end, and the closing never finishes. Such a chunk now waits for
  the next tick, and the chunks are finished in between;
- the game's Loyalty enchantment, shipped again after Northstar Structures' copy (`data/minecraft/enchantment`):
  that copy counts the return speed from zero for its Medusa sword, which left a trident with Loyalty I lying where
  it landed. Every thrown weapon returns as in the game itself, and the entity types in the tag
  `cosmiocraft:loyalty_from_zero` keep the other count;
- what Carry On may not lift (`data/carryon/tags/block/block_blacklist.json`): Lootr's loot containers, Quark's
  chests in their Lootr form and its monster box, trial spawners and vaults, the Aether's treasure chest, and
  Cataclysm's altars and boss respawner. A plain monster spawner stays liftable. The machines of Create's add-ons are
  left alone as well: Carry On's own list has every mod whose id begins with "create", and `CarriedBlocks` names the
  others to it (Northstar, Steam 'n' Rails, Slice & Dice, Trading Floor), since a machine set down elsewhere would
  keep the data of its old place;
- Born in Chaos's three ores in the block tag `c:ores` (`data/c/tags/block/ores.json`), the tag VeinMiner's group of
  ores is, so the Veinmine enchantment works on every ore of the pack;
- a dimension's own mobs only (`OwnSpawns`, the biome modifier `cosmiocraft:own_spawns`): in the biomes of the mods
  a file names, a spawn stays only if its mob is from one of the mods the file lists. It runs after every other
  change to the spawns, so it also takes out what a mod adds in code or to every biome there is. One file for each
  of the seven dimensions that mods add, in `data/cosmiocraft/neoforge/biome_modifier`;
- the same files hold wild monsters back at a portal (`OwnDimensions`): a monster of a mod outside a file's list does
  not travel to a dimension of the mods the file names, unless it never despawns (a name tag). A file with
  `"monsters_enter": true` holds none back: the one for the spatial storage of Applied Energistics 2, where a room is
  stored with the mobs that stand in it and nothing spawns;
- stand-ins for 28 loot tables that other mods' structures name and no mod has (`data/<the named
  namespace>/loot_table`): 26 that left chests, barrels and pots empty, and two for what seven of Dungeons and
  Taverns' trial spawners drop on players while ominous. Each rolls the table that was meant and loads only with its
  mod. A unit test fails once a mod ships such a table itself, or a stand-in points at a table that is gone;
- four data files that other mods ship in a folder the game no longer reads (`loot_tables`, `tags/fluids`), under
  the name it reads: the drop of Enderman Overhaul's tiny skull (`data/endermanoverhaul/loot_table/blocks`, which
  loads only with its mod and is held to the same unit test), lava as the booster of My Nether's Delight's Leteos
  compost (`data/mynethersdelight/tags/fluid`), and the Bumblezone's honey and sugar water in Create's tags of
  bottomless fluids and of fluids that wash (`data/create/tags/fluid`). The pack's `pack/unread-data.toml` lists
  the files of that kind that are left as they are;
- no "Too Expensive!" at an anvil (`AnvilMenuMixin`). Each use of an item at an anvil doubles the price of the next,
  and the game refuses work of 40 levels and more; a price above 39 levels is 39 levels, and lower prices are the
  game's own. It holds for the anvil upgrade of Sophisticated Backpacks too, and for a price that another mod sets;
- enchantments up to level X at an anvil (`EnchantmentCaps`): two items with an enchantment of one level make the next,
  past the enchantment's own highest level. Those with a single level keep it, and those whose next level would do
  nothing or harm end sooner: Depth Strider at III, Lure, Quick Charge and Swift Sneak at V, Breach, Thorns and Create's
  Potato Recovery at VII, the Bumblezone's Neurotoxins at II and the Twilight Forest's Destruction at III. Enchanting
  tables, loot and villagers read the enchantment's own level and give what they gave. Quark's ancient tomes go by the
  same caps (`AncientTomesModuleMixin`, `AncientTomeItemMixin`), and their page in the recipe viewer says so
  (`assets/quark/lang`). Quark also takes over the anvil for every item with a level above the enchantment's own, where
  it makes no higher level and repairs nothing; the anvil does that work itself here. The anvil's GameTests run with
  Quark too when its jar and Zeta's are in the run's mods folder. The Blaze Forger of Create: Enchantment Industry goes
  by the same caps (`BlazeForgerMixin`): on its own it stops at the enchantment's own highest level, and would put a
  book of level VIII on a tool as level V and take a level VIII off a tool as level V;
- joins that don't hold the server: advancements that only unlock recipes are not loaded while Quark unlocks every
  recipe at login, and their entries are taken out of a player's file before the game reads it
  (`RecipeAdvancements`). With the pack's mods a player's file held more than 8,000 of them, and the game reads that
  file on the server thread in a step whose time grows with the square of the number of entries;
- Etched's bard's house in villages (`EtchedStructures`). Etched keeps the house's five templates in
  `data/etched/structures`, a folder the game has not read since 1.21. A hidden data pack that holds no file of its
  own answers for `etched:structure/...` with those files from Etched's jar, so nothing of Etched, which is under
  the GPL, is copied;
- the view cell slots of Applied Energistics 2's terminals beside the terminal (`integration/Ae2ViewCells`). The mod's
  layout file for every terminal places the strip of five slots 800 units from the terminal's right edge, 605 units to
  its left: off the screen in most windows, and alone far from the terminal in a very wide one. A hidden resource pack
  that holds no file of its own answers for `ae2:screens/terminals/base_terminal.json` with the file from the mod's jar,
  the strip's place changed to where the mod puts its upgrade slots, at the right edge from the top. Nothing of the mod
  is copied, and nothing is served once the mod's own file has the strip within 320 units of the terminal.
  [`pack/window-parts.toml`](../pack/window-parts.toml) lists the part, and `tools/check-mods.py` reads every mod's
  layout files for another;
- data for the pack's mods. Each file loads only when the mods it names are present (`neoforge:conditions`;
  Bountiful's own `requires`), and tag entries are optional (`"required": false`):
  - advancements, among them a hidden one for Emotecraft emotes, through the trigger `cosmiocraft:emote_played`, and
    two parents that Dungeons and Taverns and When Dungeons Arise name but don't have;
  - Northstar rocket fuel, and items hidden from recipe viewers;
  - Bountiful decrees: three expeditions, cooking and carpentry, the last two with Bountiful's own chef and carpenter
    pools, which no decree of its own uses;
  - bastion loot, and sources for More Armor Trims' Witness and Myth templates (woodland mansion chests and trail
    ruins);
  - the Endersoul Hand as the mutant enderman's drop: Mutant Monsters ships an empty loot table for it, so nothing
    gave the item;
  - drops for the fifteen mobs of Northstar's planets, whose loot tables Northstar ships empty: one table each in
    `loot_table/entities/northstar`, added to Northstar's by the `planet_*` loot modifiers;
  - the ink sacs of squids and the glow ink sacs of glow squids, as the game drops them: Cultural Delights' copies of
    the two loot tables give its whole squid item and leave the sacs out, so the `squid_ink_sac` and
    `glow_squid_ink_sac` loot modifiers add them back (`loot_table/entities/squid` and `glow_squid`), only with that
    mod;
  - gunpowder for the four of Creeper Overhaul's creepers that drop none (bamboo, ocean, savannah, snowy), in biomes
    where that mod takes the game's creeper out: the `creeper_gunpowder` loot modifier adds the game's drop to each
    (`loot_table/entities/creeperoverhaul/gunpowder`);
  - budding amethyst for a pickaxe with Silk Touch, so amethyst can be grown at home: the game gives nothing for the
    block with any tool. The `budding_amethyst` loot modifier adds the block to the game's empty table
    (`loot_table/blocks/budding_amethyst`). A piston or an explosion still destroys it;
  - the game's own recipes for mushroom stew, beetroot soup, rabbit stew and the fermented spider eye, in `recipe/`:
    Cultural Delights ships other recipes under the names of the game's five, which leave the crafting grid without
    them, so the mod ships them again under its own name, only with that mod;
  - Create Deco's recipe that turns a colored placard back into Create's plain one with white dye, under its own name
    (`data/createdeco/recipe/placard.json`): the mod's file names the dye in a form the game can't read, so the game
    leaves the recipe out. The mod loads after Create Deco, so its file is the one the game keeps;
  - the game's farm animals where Naturalist takes them out of biomes' spawns (pigs in forests; cows, sheep, pigs and
    chickens in savannas and swamps): three files in `data/naturalist/neoforge/biome_modifier` with the names of
    Naturalist's own and the type `neoforge:none`, which the game keeps because the mod loads after Naturalist
    (`neoforge.mods.toml`);
  - one stack of the pack's mods' items in the large supply bag and the treasure bag. The four quest loot bags
    themselves, `cosmiocraft:chests/quest_bag_*`, name only the game's items and load everywhere;
  - one stack of sixteen mods' items in some of the world's chests: nine tables in `loot_table/chests/world`, which
    the `world_*` loot modifiers add to chests of a fitting kind, 15 to 50 in a hundred;
  - the mob tags `cosmiocraft:creepers` and `cosmiocraft:endermen` that the quest book's hunts count, with every
    creeper and enderman of the pack's mods;
  - wild waystones in the pack's other dimensions: Waystones adds each kind of wild waystone to the biomes of a tag
    (`waystones:has_structure/...`), which name only the game's own biomes. The mod's copies of seven of those tags
    add the Aether (stone), the Twilight Forest (mossy), the Undergarden and the Otherside (deepslate), the Moon
    (end stone), Mars (red nether bricks), Mercury (blackstone) and Venus (sandstone). The pack's setting that
    empties Waystones' list of dimensions (`wildWaystonesDimensionAllowList` in `pack/settings.json`) lets them
    generate there. The Bumblezone gets none: its world generator places none, with or without a tag. The orbits
    have no ground. A waystone a player places works in all of them.

## Music

The pack's music is a mod of its own without code, **CosmioCraft Music** (`cosmiocraft_music`, in players' games
only): the tracks as Ogg Vorbis, the list of sounds and the credits, made by `python tools/build-music.py` from
[`pack/music.json`](../pack/music.json) ([docs/music.md](../docs/music.md) has the tracks and their licenses;
[CONTRIBUTING.md](../CONTRIBUTING.md#music) the rules for a new one). The CosmioCraft mod decides where it plays:

- `client/music/PackMusic` answers NeoForge's question for the game's music (`SelectMusicEvent`, asked on every
  tick): the music file's `music.menu` where the game chose its own menu music, `music.space` in a dimension of
  Northstar's, and in the Overworld `music.overworld` for the songs that `MusicChoice.Mix` picks, with the pauses of
  the song the game chose. The game's own music player does the rest, so the Music slider and the pauses between
  songs work as ever. A sound the game does not know is never chosen: without the music file nothing changes.
- The main menu and the pause menu name the song that plays for as long as it plays, by its title and its artist: for
  the pack's tracks, the credit their license asks for. The main menu has them in a line of words, the pause menu in
  its music player. In a world a track starts unannounced; with the setting `trackLine` on, the line "Now Playing: In
  Time by Stellardrone" shows above the hotbar as one of the pack's tracks starts. Titles and artists come from the
  music file's `tracks.json` and, for the game's own songs, from the mod's `assets/cosmiocraft/game_tracks.json` (the
  names the game itself gives them from 1.21.6), both read with the game's resources; a song that neither names is
  called by its file ("Ascending Dawn").
- The pause menu has a music player (`client/menu/MusicPanel`, `client/music/MusicPlayer`): the cover of what plays,
  which is the disc of one of the pack's tracks and a jukebox for any other music, its title and artist, a row of bars
  that rise and fall while music plays (`SoundLevels`; they show that it plays and do not follow the sound), and buttons
  with a player's signs, named under the mouse: **Skip** and **Stop** while a song plays, **Play** while none does. Skip
  ends the song and starts another of the place at once, a different file where the place has more than one. Stop ends
  it, and the next one follows after the pause the place keeps between songs. Play starts one without that wait. They
  act on the game's own music player (`MusicManagerAccessor`), which plays the game's songs, the pack's and those that
  mods give their biomes; music that a mod plays by itself, a boss's theme for one, is named and left alone. A song's
  file is opened beside the game, and one that is stopped before its file is open starts late, so each stopped song is
  told to stop again on every tick until the game has let it go (`MusicChoice.Stopped`). Raise Sound Limit Simplified
  starts every sound on a thread of its own and counts it as playing from the moment it is asked for: a song asked for
  before the sound engine runs, or as the game clears every sound on the way into a world, never starts there and would
  hold the game's music player for good. A song that has not started after two seconds of a running sound engine is let
  go, and another starts (`MusicChoice.Unstarted`). The engine's list of sounds is read with the list as the lock, since
  that thread changes it. In a world of one's own the
  game pauses every sound with the pause menu; with the buttons on, `PauseMusicMixin` lets the music go on right after,
  as it does on a server. With the Music slider or the Master Volume at nothing the player is not shown.
- In the Overworld, where the pack's tracks and the game's songs share the time, a button on the player's right names
  the mix and turns it: **Mix: Pack and Game**, **Mix: Pack Only**, **Mix: Game Only** (`MusicChoice.Blend`). It writes
  the setting `overworldShare` (50, 100 or 0 of 100 songs; a share set by hand between those reads as Pack and Game),
  the next song is picked by the new mix, and a song that plays and that the new mix leaves out is skipped. Without the
  music file, and in the other worlds, there is no mix and no button.
- The settings are NeoForge's client settings of the mod (`client/ClientSettings`), `config/cosmiocraft-client.toml`,
  with a screen behind **Mods**, **CosmioCraft**, **Config**: `menus`, `overworldShare` (of 100 songs, how many are
  the pack's), `space` and `trackLine` (off unless a player turns it on; until 0.2.17 it was `nowPlaying` and on,
  and the new name is what turns it off in every game that has the old one in its file).
- `music/MusicDiscs` registers a music disc for each track, the mod's first items, on both sides. A disc's song is a
  jukebox song of the mod (`data/cosmiocraft/jukebox_song/`) whose sound is the music file's `disc.<key>`, in mono so
  that a jukebox's sound has its place in the world. The discs are in `#c:music_discs`, and two loot modifiers add
  one at a chance to the chests of Northstar's bases (`music_disc_bases`) and to the vault rewards of Northstar
  Structures' chambers (`music_disc_chambers`).

`tools/build-music.py` writes the jukebox songs and the discs' item models from the list, and `--check` compares
them; the GameTest `everyMusicDiscHasItsSong` holds `MusicDiscs.KEYS` and the songs together.

## Layout

```
settings.gradle         the two mods
gradle.properties       every version the mods share
gradlew, gradle/        the Gradle wrapper
buildSrc/               the cosmiocraft.mod convention plugin both mods apply, and the check tasks
cosmiocraft_server/     the server-only mod; its folder name is its mod id
cosmiocraft/            the both-sides mod
  gradle.properties     the mod's name, version, side and description
  CHANGELOG.md          one section per version; the release text comes from it
  src/main/java         the mod; in cosmiocraft, client code lives only in the client package
  src/main/resources    assets/<mod id>/lang: en_us.json and the other 11 languages
  src/main/templates    META-INF/neoforge.mods.toml, filled in from gradle.properties
  src/test/java         JUnit 5 tests
  src/gametest          GameTests and their structures; never in the jar
scripts/                the local test server, gradlew.ps1, testclient.ps1, and fill-pack-client.py
```

The repository's `Checks` workflow builds and tests both mods (the `mods` job). Java packages are
`io.github.cosmiobeans.<mod id>`; the two jars never share a package.

## Shader Packs on Planets

A shader pack knows the Overworld, the Nether and the End, and draws every other world as the Overworld.
`planet_shaders.json` says which worlds have air (`air`) and which have none (`space`), and what each shader pack needs
there. Noctilume, a dimension of the pack's own that isn't released yet, is also `glow`: its dim light has the color of
the place the player is in, where shader packs make all light from blocks orange. Mars and Venus are also `thin`: what
the mod draws there as the stars keeps its colors, where another world with air gets white stars. On Mars that is the
star map and the blue glow around its low sun, on Venus the underside of its clouds. `uniforms` holds the values the
changed code can use, such as that color, written like the custom uniforms of a shader pack. Iris tells packs a biome's
`downfall` and `temperature`, so each place on Noctilume's land has a downfall of its own, and its caves are colder than
the land.

- `has`: options that only this pack has, by which the mod recognizes it, also with Euphoria Patches or a new version;
- `options`: the pack's options to set, for `space`, `air`, `glow`, `thin` or, on every planet, `both`;
- `code`: changes to its programs, as a pattern to replace or a line at the start of a function. A change's `world`
  names the kinds of worlds it is for, one or several; without one it is for every planet;
- `programs`: programs of the mod's own in place of the pack's. The changes in `code` count for them too.

A pack may keep a world's programs in a folder of their own: MakeUp has the Overworld's in `world0` and, in its root,
simpler ones for worlds it doesn't know. A world's changed programs are made from the folder Iris itself reads for that
world (`ShaderPatches.folder`: the one the pack names for the world, else the one it names for every world, else its
root), so MakeUp's Overworld keeps that pack's own light and clouds, and its Aether and the planets get the root's
programs.

The Overworld and the Aether are in the file as well, as `home`: a pack keeps its own sky, clouds and light there, and
only its stars change. The pack's own stars are left out, with Solas the pack's Milky Way too, and the pack draws the
mod's star map ([The Skies](#the-skies)) as the stars, in its colors and at a brightness set for each pack, under its
own clouds. With the switch of such a world's sky off ([The Skies](#the-skies)) the pack keeps its own stars there and
the programs are Iris' own (`Skies.draws`). `home` gets nothing of the planets: none of their options, so the pack is
not read a second time and its code is changed as Iris read it; none of the changes without a `world`; and of `programs`
only the files listed under `home`. A change marked `optional` has its place only while an option of the pack is on that
a player can switch off, such as Photon's galaxy, so the log does not name it where it fits no program. Solas switches
its program for the sky's textured things off while it draws its own sun and moon, and Iris then sends the game's sun
and moon through its program for every textured thing. In a `home` world that program leaves out what is drawn in the
sky: the star map reaches Solas through the same picture, and the game's sun and moon would show beside its own.
Complementary gives a triangle one color, that of one of its corners, which suits a star; what the mod has drawn as the
stars gets a color of its own there that changes from corner to corner, since the Aether's haze and aurora fade across
their squares. Code in the file names a part of the sky as Iris does, with the mod's name before it
(`COSMIOCRAFT_STARS`, `COSMIOCRAFT_SUN`; `ShaderPatches.STAGES`), and compares it with the pack's `renderStage`: a
pack's own code has Iris' numbers filled in before the mod sees it, and the file's code gets them when the programs are
made.

The End is in the file as `end`, and a pack takes part when it is marked `"end": true`. Like `home`, it gets none of the
planets' options and none of the changes without a `world`, and no other pack's programs are touched there. A pack
marked `"aurora": true` has no aurora of its own, so the Overworld's shows with it.

A change whose place none of the pack's programs has does nothing, and the log names it when the planet's programs are
made ("... has other code than its changes were written for; these fit none of its programs: ..."): an update of the
pack has then rewritten the code the change was for, as Solas Shader 3.10 did with the line that keeps the stars and the
planets in its sky. Where the changed programs don't compile, the pack's own are used. A shader pack added to the pack
or updated is checked on the Moon, on Mars, on Venus, in Noctilume, over the Overworld, in the Aether and in the End, by
day and by night, and the log of that game is read for that line (`fill-pack-client.py --extras iris` and the steps
`shaders` and `screenshot` under [With the Pack's Mods](#with-the-packs-mods)).

## The Skies

The mod draws the stars of the pack's worlds from one star map (`client/sky/StarMap`): nine thousand stars in five
colors, most of them faint and half of them gathered along the Milky Way, and the Milky Way itself as a band of square
cells of one color each, about a degree wide, with a bright middle, a dark lane of dust and clouds of pink gas. The map
is made from fixed numbers, so it is the same in every game and in every world that shows it. Northstar's worlds without
air show it, which are the Moon, Mercury and the four orbits (`SpaceSky`), the Overworld shows it through its
air, the Aether through thinner air, and Mars through its dust.

Each sky the mod draws is a class with a line in one list (`client/sky/Skies`, `WorldSky`): the Overworld's
(`OverworldSky`), that of the worlds without air (`SpaceSky`), and those of Mars (`MarsSky`), Venus (`VenusSky`), the
Aether (`AetherSky`) and the End (`EndSky`). A sky names its worlds, what `planet_shaders.json` calls them and the sun's
width there, and takes up the places it draws in: the sky's color, before Northstar's stars and bodies, in place of
Northstar's stars, and after a frame's sky. The mixins hand each place to `Skies`, which reaches the sky of the world in
view, so no hook names a world. A new world's sky is a class and a line in `Skies.ALL`, with the world in
`planet_shaders.json` where the shader packs don't know it; the unit tests hold the list against that file and against
the switches' texts (`SkiesTest`).

Each sky has a switch under Skies on the mod's settings screen (`skies` in `config/cosmiocraft-client.toml`, all on):
**The Overworld**, **Space**, **Mars**, **Venus**, **The Aether** and **The End**. Off, none of the sky's places is
called, from the next frame, and the world keeps the sky of its own mod: the white stars of ATMOSPHERICS over the
Overworld and Northstar's in a flight and in space, the one color of Northstar's fog on Mars and Venus, the Aether's
white stars, no dust in the End. **Cube Suns and Planets** switches the cubes, with the sun's widths. With a shader pack
on, the switch of the Overworld or of the Aether has Iris make the pack's programs again (`Skies.tick`,
`PlanetShaders.again`), since a pack leaves out its own stars only where the map is drawn. What gives a world the sky of
its own mod back has no switch: ATMOSPHERICS stepping aside (`OwnSkies`), the sun and the missing weather in space, and
Northstar's planets over the Overworld (`NorthstarSky`).

In the worlds without air the map takes the place of Northstar's three layers of white stars (`NorthstarStarsMixin`,
`SpaceSky`, `StarSky.space`). Northstar still turns the sky with the time of day, sets the stars' brightness and tells a
shader pack that stars are being drawn. The star programs that `planet_shaders.json` gives the shader packs keep each
star's color in the worlds without air and draw white stars, as before, in Northstar's worlds with air other than Mars
and Venus.

Over the Overworld, ATMOSPHERICS draws the sky in the game's place, with a method of its own in the game's
`LevelRenderer` for its layers of white stars. The map is drawn there instead (`AtmosphericsStarsMixin`,
`OverworldSky.throughAir`), with the light the game gives its stars for the time of day, less in rain. Seen through air,
the Milky Way has four tenths of its light in space and the stars nine tenths, and the stars twinkle: they are dealt
into twelve groups that each cover the whole sky, and each group's light falls by up to half in a slow wave and a quick
one of its own lengths (`StarMap.starQuads`, `StarMap.twinkle`). ATMOSPHERICS' comets, which are the sky's shooting
stars, and the rest of its sky stay as they are; its settings for the stars change nothing there any more. Northstar
draws its stars over the Overworld as well, after ATMOSPHERICS: those are left out. In a rocket's flight ATMOSPHERICS
steps aside where the air starts to thin, and the map takes the place of Northstar's stars (`OverworldSky.stars`).
Northstar lets its stars come out from none as the air ends; the map goes on from the light it had on the ground to all
of it, and with the height the stars stop twinkling and the Milky Way gains the rest of its light
(`NorthstarSky.aboveAir`). Iris names the parts of the sky as the game's own sky code reaches them, which it never does
in a sky another mod draws, so the map is named as the stars for a shader pack (`ShaderStage`); what the packs do with
it is under [Shader Packs on Planets](#shader-packs-on-planets). Enhanced Celestials colors the night of a lunar event
and the stars with it: under a Blue Moon nothing in the sky has red light.

Two things come to the Overworld's nights, and the number of the day alone tells which nights have them (`Nights`), so
every player of a server has them at once and the server sends nothing. In two of three nights the Aether's aurora
(`Aurora`, below) stands in the north over cold land, where the ground at the player's place is cold enough for snow; at
such a land's edge it comes and goes over eight seconds. In one night of every eight there is a meteor shower
(`Meteors`): up to five meteors at a time fly away from one point high in the northeast, each a row of squares with a
white one in front and a fading tail, worked out from the world's time. A line in the chat names the shower once the
night is dark and clear. Rain takes both away, and a rocket's flight has neither. Complementary, Solas and Photon draw
an aurora over snow themselves, so the mod's shows only without a shader pack and with those marked `aurora` in
`planet_shaders.json`, BSL and MakeUp; the shower shows with every pack, named as the stars.

The Aether draws its own sky: its colors, the game's sun and moon, and the game's white stars for the night. The pack's
night is drawn in place of those stars (`AetherStarsMixin`, `AetherSky`). The stars come out with the light the game
gives its own for the time of day, as the Aether's did. The Aether floats above the clouds, so they have thirteen tenths
of their light in space, which brings out faint stars and cannot lift the brightest, and twinkle four tenths as much as
over the Overworld. The rest waits for the sky to be dark (`StarSky.dark`): nothing until the Aether's sky color has
lost half of its light, which is at sunset, and all of it once that color is gone. Then the Milky Way shows at seven
tenths of its light in space, a violet haze lies around the horizon and thins toward the top of the sky, and an aurora
stands in the north (`Aurora`). The aurora is three curtains, one behind the other: the farthest pale gold and low, the
two nearer ones mint, the nearest up to the top of the sky. A curtain is a row of 96 upright columns of one color each,
all as wide as each other for the viewer, with a light and a height of their own that rise and fall, and it fades out
toward the top of each column; the row sways, and the whole aurora grows and fades over about a minute, never below 45
hundredths of its light. All of it is worked out from the world's time, so players on one server see the same aurora.
The haze and the aurora stand over the land and do not turn with the stars. The Aether has no ground below its islands,
so the map shows below the horizon too, as the game's stars did. A shader pack gets all of it named as the stars
(`ShaderStage`), as over the Overworld. None of it shows before the Aether has a night: the Aether keeps its eternal day
until its Sun Spirit is beaten, unless a server sets `Disables eternal day` in `aether-server.toml`, and its day is
three times as long as the Overworld's.

Mars has air, thin and full of dust, and Northstar gives it no sky: behind the land is the one color of its fog, and at
night Northstar's white stars. The mod draws a sky there (`NorthstarAirMixin`, `MarsSky`, with its numbers in
`MarsAir`). The sky's color is Northstar's dusty rose for Mars turned to butterscotch (`ClientLevelSkyColorMixin`,
`MarsAir.tint`), and without a shader pack a dome goes from the fog's color at the horizon to that color at the top, as
the shader packs mix the two on a planet with air. Around a low sun lies a blue glow, as dust does it on Mars: rings
around the sun out to sixty degrees, pale in the middle and blue outside it, with all of their light while the sun
stands just above or just under the horizon and none while it is high or well down (`MarsAir.glow`). The stars are the
star map, with the light the game gives its stars for the time of day: seven tenths of their light in space, twinkling
half as much as over the Overworld, and the Milky Way with three tenths once the sky is dark (`StarSky.dark`). Rain
takes the dome and the glow away, and in a rocket's climb they fade as the air ends while the stars and the Milky Way
gain the rest of their light (`NorthstarSky.aboveAir`). The two moons are Northstar's: Phobos is wide enough to be a
cube, and Deimos stays the dot Northstar draws. A shader pack makes its own sky from the two colors, so only the glow
and the stars are drawn for it, named as the stars (`ShaderStage`); Mars is `air thin` in `planet_shaders.json`, so they
keep their colors. Photon adds what is drawn into its sky under a bright haze of its own, so the glow is faint there and
has little of its blue.

Venus lies under a deck of clouds, and Northstar gives it no sky either: one yellow by day and a dark olive at night,
with no sun and no stars. The mod draws the underside of the deck there (`NorthstarAirMixin`, `VenusSky`, with its
numbers in `VenusAir`): a flat sheet of square cells over the eye, each an eighth of the sheet's height wide, so that a
cell straight overhead is seven degrees wide, and each of one color, pale where the clouds are thin and a dark amber
where they are thick. The cells lie over the air's own color and melt into it toward the horizon. The clouds roll, since
a cell's shade changes slowly, and the sheet drifts with the wind. The sun never shows there (`NorthstarSunMixin`,
`WorldSky.sunHidden`); the deck is paler where it stands. Lightning lights a patch of the deck from above, in two
strikes and a fade, now and then in clear weather and often in a storm. The game's option Hide Lightning Flashes leaves
it out, as it does the game's own. The deck has the light Northstar gives the air for the time of day, so the night is
nearly black, and it thins out as the player rises to where the air ends (`NorthstarSky.aboveAir`). A shader pack gets
the deck named as the stars (`ShaderStage`); Venus is `air thin` in `planet_shaders.json`, so it keeps its colors over
the pack's own sky.

Northstar leaves the air of both worlds empty on the surface. The mod fills it around the player (`BlownDust`): dust in
the colors of Mars that the wind carries along, and pale and gray ash that sinks on Venus. The wind turns once around in
a quarter of an hour and is the same for every player. The specks appear only over the highest block, so never under a
roof or a dome of glass, and go with the switch of their world's sky. With the game's Particles setting at Decreased
there are two fifths of them, and at Minimal none. The Undergarden and the other worlds have specks of their own from
their mods.

Northstar draws the sun, the planets and the moons of a sky as flat squares. Each becomes a cube with Northstar's
picture on its faces (`NorthstarPlanetsMixin`, `CubeBodies`, `SkyCubes`). Three faces show. A planet or a moon turns
once in two of the game's days and is lit from where the sun stands, so it has its phases without a picture for each
(`NorthstarPhaseMixin` keeps the Moon's whole face); a sun shines by itself and, without a shader pack, has its light
around it as three larger and fainter cubes (a shader pack makes a bright thing glow by itself). Northstar gives the sun
nearly one size in every world; it gets the width it has from each, against its width from Earth
(`WorldSky.sunWidth`): 2.6 times from Mercury, 1.4 times over Venus and two thirds from Mars. From Mercury it has a
corona in place of that light: seven cubes of a pale gold, each larger and fainter than the one inside it and turned
against it, which turn slowly and grow fainter and stronger in turn (`SkyCubes.corona`). A body less than about one
degree wide, which is every far planet, stays the dot that Northstar draws, and so does the planet below an orbit, which
is one face of a cube seen from above. With Complementary, what glows as the sun does is told from a body's picture
alone (lighter than 0.9 in every color), so the shaded faces of the sun glow like its lit one and the Moon's lightest
pixels do not.

The End keeps its sky, which ATMOSPHERICS draws as clouds of purple, and the mod adds two layers over it
(`LevelRendererSkyMixin`, `EndSky`, with its numbers in `EndDust`). Clouds of dust in square cells are lit violet,
magenta and teal along a band and dark where they are thick. A far galaxy stands west of the middle island, 35 degrees
up: a spiral seen at a slant, with two arms and a warm middle. The band lies around the galaxy, so the sky near it stays
clear, and the dust drifts around it once in an hour. A shader pack paints an End sky of its own over whatever was drawn
before it, so the two layers show only with a pack marked `end` in `planet_shaders.json`, BSL: there they are named as
the stars (`ShaderStage`) and mixed into the pack's sky. With any other pack its own End is left as it is.

The hooks are written for Northstar 0.6.6, ATMOSPHERICS 2.6.5 and the Aether 1.5.10 and do nothing where their code
differs: their own stars and squares then show again. The log says once in a game that each took ("The star map is drawn
in place of Northstar's stars", "The star map is drawn in place of the Overworld's stars", "The star map is drawn in
place of the Aether's stars", "Mars has a sky of its own colors, a glow around a low sun and the star map for its
stars", "Venus has a cloud deck for its sky", "The End's sky has dust and a far galaxy", "The sky's bodies are cubes").
After an update of any of them or a change here, the skies are looked at on the Moon, in Earth orbit, on Mercury, on
Mars, on Venus, over the Overworld, in the Aether and in the End, by night and toward the sun, on Mars at sunset and on
Venus in a storm too, without a shader pack and with each of the pack's (`fill-pack-client.py --extras iris` and the
steps `shaders` and `screenshot` under [With the Pack's Mods](#with-the-packs-mods)). For a look at the Overworld's
night, a lunar event is ended first: `/enhancedcelestials2core setLunarEvent enhancedcelestials2core:default`. For a
look at the Aether's night, `/aether eternal_day set false` and `/aether time set midnight` give it one.

## The Menus

The main menu and the pause menu are the game's own screens with the mod's parts (`client/menu`), so mods that look for
those screens still find them. The main menu shows the Moon base behind a band with the pack's name and Singleplayer,
Multiplayer, Mods, Options and Quit Game, the pack and game versions above the band on the left and the copyright line
on the right. Once a game was played, the band starts with a green **Continue** button (`Continue`, `LastGame`): it
joins the server or opens the world the player was in last, which the mod records in `last-game.json`, in the game
folder beside the session files, as the player enters a world (a server's address as the list of servers has it, or a
world's folder, with its name; LAN games and Realms are not recorded). A world whose folder is gone gives no button.
`continueButton = false` under `mainMenu` in `config/cosmiocraft-client.toml` (**Continue Button** on the mod's settings
screen) leaves the button out. A line beside the window's edge, the song's and the versions', is words in the menus' two
tones and nothing else (`MenuWords`): no picture, no sign and no square in a color stands in a corner. The pause menu shows the world blurred behind the same band with Back to Game in green, and
Advancements, Statistics, Options, Mods, Open to LAN (in a world of one's own) and Save and Quit to Title or Disconnect;
the pack's name stands in the middle at the top. These screens and the loading screens show the name in its own letters
without the pack's block, which stays the icon of the game's window and of a server in the list. On the band lies a
deck, a strip of the band's own look across the window (`PauseFacts`), with three sections side by side, as wide and as
high as each other and with a line between two of them; they stand over the row of buttons and are together at least as
wide as it. On the left the place (`SkyPanel`): the dimension and its biome, in the Overworld a picture of the sky
(`SkyScene`), and under it the world's time of day with its day and the time until the night or the day (the day alone
in a dimension without a day). The picture has the sky in the color of the hour and the weather, the square sun and the
square moon in its phase on their way from one side of the land to the other, stars at night, clouds that drift, and
rain, snow or lightning as they fall where the player stands; a night of Enhanced Celestials has the moon in the event's
light and the event's name in the sky. The weather and the moon's phase are named under the mouse (`SkyFacts`). In the
middle the music player ([Music](#music)). On the right the visit (`SessionPanel`), built as the place is: a row of
words, a framed strip, a row of words. The first row names the world or the server with the players there, and on a
server ends with its load on a bare meter (`client/session/ServerFacts`: the mean time of a tick as a share of the 50
milliseconds a tick has), which the mouse names with its share. The strip is as tall as the sky's picture and as wide as
the section, and holds what was done in the visit in four cells as wide as each other with a line between them: each
number under an item that stands for it (boots for the way, a pickaxe for the blocks mined, a sword for the mobs
defeated, a skull for the deaths) and named under the mouse. Nothing in the section stands loose: every part begins or
ends at the section's edges. In the place and in the visit the first row's capitals begin at the section's top and the
last row's words stand on its bottom (`MenuLine.topFrom`, `MenuLine.topOnto`), level with the music player's cover and
its buttons, and the framed part has the same room over it as under it. The last row has the local time, and at its end
the one thing the server tells last, in words: its pack in amber where it is not this game's, and otherwise its planned
restart or its next scheduled backup, whichever comes first ("Backup in 2 h 55 min"); a restart within five minutes is
amber. The deck has no signs before its facts and no square in a color: a fact is told in words, and the section holds
no more than these three rows. A dimension is named by the mod's text `cosmiocraft.dimension.<namespace>.<path>`, which
exists for the pack's dimensions, and otherwise by the words of its id; a biome by the game's own text for it. Times are
written as the computer writes them. A section there is nothing of leaves its place to the others: without music the
place and the visit share the deck. In a window too narrow for all three the visit is left out, and then the place.

The session's numbers are the game's own statistics (`client/session/SessionNumbers`): the mod asks the server for them
at the join, which is the starting point, and again each time the pause menu opens, and shows what was added since: the
way on foot, by swimming, flying and riding (falls are left out), the blocks mined, the mobs defeated and the deaths.
All four are always shown. The server's times come with its message of the tick times (`cosmiocraft:server_tick`, every
5 seconds), as seconds from then on, so a computer's wrong clock doesn't matter; `cosmiocraft` on the server gets them
from the server tools, which read them from the dashboard's `control.json`
([server-files.md](cosmiocraft_server/docs/server-files.md#controljson)), by the InterModComms message `schedule`. A
server without the tools or without a plan gives no such line, and news older than 20 seconds counts as none.

Under the name at the top of the pause menu stands one of the pack's tips, the same ones the loading screen shows, and
another one every 14 seconds with a short fade between them (`PauseTip`). Under `pauseMenu` in
`config/cosmiocraft-client.toml`, `facts = false` (**Place and Time** on the mod's settings screen) leaves only the
music player, `musicButtons = false` (**Music Buttons**) leaves the player without its buttons and lets the music pause
with the game again, and `tips = false` (**Tips**) leaves the tip out. Buttons other mods add to these two screens are
taken away, and a title screen another mod picks (Cumulus, with the Aether's menu) gives way to the pack's. The demo and
the pause without a menu (F3 and Esc) keep the game's screens.

Both menus measure in units of their own: the window's height holds 360, each a whole number of pixels, whatever GUI
scale the player chose. Where the row of buttons wouldn't fit across the window, as in a language with long labels, the
room beside its labels gives way first, down to 5 units, and only then the unit gets smaller (`MenuRow`). The loading
screen, shown while the game loads its mods and whenever it reloads its resources, is on the same dark ground and in the
same units. It has the pack's name, a green bar, and under the bar a line with the stage (**Loading Mods** or **Loading
Resources**) on the left and the percentage on the right. Slanted stripes run along the bar's filled part with every
frame the game draws, so a bar that stands still means the game is busy with one long step. Below the line is a list of
at most five rows with what loads now (`LoadingParts`): the steps NeoForge is on while it sets the mods up, each with
its count, and the parts of the resource reload that are working. A part of the game is named by what it loads
(**Textures**, **Models**, **Sounds**), a mod's part by the mod. The game reads the files of every part at once and then
builds one part at a time: while it reads, the list has the parts still being read, and after that the part it builds,
with a green square, and the parts that wait, with a grey one. When more is loading than fits, the last row counts the
rest. The game itself reports one number for a whole reload, so `SimpleReloadInstanceMixin` keeps each part and its
result beside the reload and hands a reload of the game's resources to the list once it is built. The list reads that
one and not the reload the loading screen holds, because a mod may put a reload of its own in front of the game's
(Moonlight Lib does). None of the three hooks is required, and without them the list has only NeoForge's steps. The note
to leave the mouse and keyboard alone is at the foot of the window, dimmer, and in smaller letters where the window is
large enough for them (three window pixels to a unit, a window 1,080 pixels high); where it needs two lines, they are
about equally long. Until the game's own font and texts have loaded, late in the first load, the texts are drawn with
the letters of the game's font pictures and the pack's language files, read straight from the resources (`EarlyText`); a
language whose letters aren't in those pictures shows English until then, and a mod whose name has such letters is left
out of the list. The early window before it is NeoForge's.

The waits between worlds are the same screen without the list and the note (`WorldLoading`, `LoadingLook.between`). A
world of one's own that loads has **Loading World** under the bar with the percentage, in place of the game's map of
chunks. Where the game can't tell how far it is, a piece of the bar travels along it and the line has no number:
**Loading Terrain**, where the game would show the main menu's picture behind it, and the screens that hold one line,
such as "Saving world", with that line. Through a Nether portal or an End portal "Loading terrain" keeps the portal's
own picture, and a screen that a mod puts in place of one of these (the Aether's on the way up, the Undergarden's,
Deeper and Darker's) is left alone. The game's screen still runs and draws, and the pack's is laid over it before
anything else is drawn on it, so the tip at the foot stays. `worldLoading = false` under `gameMenus` in
`config/cosmiocraft-client.toml` (**World Loading Screens** on the mod's settings screen) gives the game's screens back.

The game's other menus have the band as well (`MenuBands`): Options and its screens, the lists of worlds, servers and
resource packs, Statistics, Advancements, a mod's settings. Such a screen has a head with its title and a foot with its
buttons, and both get the band's ground with its line toward the middle. A screen takes part by how it is built, not by
its name: it lays itself out with the game's head and foot (`HeaderAndFooterLayoutMixin` tells of each such layout), or
it holds a list as wide as the window. A question in the middle of the window, the death screen and a screen that a mod
builds its own way stay as they are. The two lines the game draws above and below a list are the band's own two rows of
pixels, so a list meets the band without a seam. `bands = false` under `gameMenus` (**Menu Bands**) leaves the bands
out.

The game's buttons and sliders have one look wherever a screen of the game or of a mod uses them (`Controls`). A button
is a cell with a line around it that turns lighter under the pointer within 110 milliseconds, the time every part of the
menus takes for it (`Fade`). An option has its name on the left and its value on the right, **On** in green and **Off**
dim; the two are told apart by the game's own pattern for such a label, or at its first colon. A slider is the same cell
with a dark green ground up to its value, where a bright edge stands, dark where it is behind a letter; at 100% the
field is full. A screen has one green button at most, the one it is there for, such as **Done**, **Play Selected
World** or **Respawn**: the labels are listed in `Controls.MAIN`. A button that draws itself is left alone. The bars
of the lists, the tabs, the checkboxes and the fields to type in have the same colors by their pictures, and a list's
chosen row by `SelectionMixin`. `controls = false` under `gameMenus` (**Buttons and Sliders**) gives the game's own
drawing back, in dark colors.

The pictures are in `assets/cosmiocraft/textures/menu`. The game's buttons, sliders, fields to type in, lists' bars,
tabs, checkboxes, title panorama (the turning Moon behind every other menu) and the lines above and below a list are
replaced in `assets/minecraft/textures/gui`, below the player's resource packs.

Each of the three screens has its switch in `config/cosmiocraft-client.toml` and on the mod's settings screen.
`packMainMenu = false` under `mainMenu` (**Pack's Main Menu**) leaves the main menu to the game or to the mod that picks
one, and `packPauseMenu = false` under `pauseMenu` (**Pack's Pause Menu**) leaves the pause menu to the game (`Menus`).
`loadingScreen = false` under `gameMenus` (**Loading Screen**) gives NeoForge's and the game's own loading screens back:
the two mixins then leave the drawing alone (`LoadingLook.on`).

### The Title Panorama

The game draws the panorama as a cube around the camera: `panorama_0.png` to `panorama_3.png` look ahead, right, back
and left, `panorama_4.png` up and `panorama_5.png` down, each a quarter turn wide and high. Two faces meet without a
visible border only when all six are one view from one spot. `scripts/make-panorama.py` makes them from six
screenshots of the pack's game ([With the Pack's Mods](#with-the-packs-mods)) and writes nothing when they do not
meet; `PanoramaTest` holds the shipped faces to the same measure. The shots are taken so:

- **A still scene:** `gamerule doDaylightCycle false`, clear weather, nothing that moves in view, and the time set
  once. A shader pack eases the light for about half a minute after a jump in time, so the six are taken twice and
  the later set is used.
- **No widened view:** `fovEffectScale:0.0` in `options.txt`. Flying and sprinting widen the view by a tenth, and
  faces wider than a quarter turn repeat what their neighbours show.
- **Nothing a shader pack does to a picture's rim:** its vignette and lens flare off (for BSL, `VIGNETTE=false` and
  `LENS_FLARE=false` in `shaderpacks/<pack file>.txt`), and a field of view wider than a quarter turn (`fov 106` in
  a window 1,440 pixels square), of which the tool keeps the quarter turn in the middle.
- **Six directions from one spot:** `hud off`, then `command tp @s ~ ~ ~ <yaw> 0` for the yaw ahead and that plus 90,
  180 and 270, then `<yaw> -90` and `<yaw> 90` with the first yaw, a `wait 4` and a `screenshot pano<n>` after each.

```powershell
python scripts\make-panorama.py cosmiocraft\run\pack-client\screenshots --name pano --fov 106
```

`--check` measures the faces in the mod and changes nothing.

## The Players

Every player has a color, and everything that stands for a player shows it. The server gives it out (`PlayerColors`):
twelve colors that keep clear of those the map uses for other kinds, each new player getting the one the fewest have, so
twelve players have twelve. It is kept in the world's file `data/cosmiocraft_player_colors.dat` and stays until the
player picks the next free one with **Change Color** in the pause menu's list. Among up to six players a color is free
when nobody has it, so that a friend who is away keeps theirs; among more, when nobody online has it. The color is on

- the name over the head, in the chat, in messages and in the list of players (Tab), by NeoForge's events for a
  player's name, so a team's own color gives way to it;
- a ping of Ping Wheel, its mark and its distance (`PingColorMixin`);
- the frame around the player's face on Xaero's maps. The maps know only who is near, so the mod tells them where
  everyone is, by the interface both have for such sources (`MapPlayers`). On the minimap a player past its edge stands
  on the edge (`MapFarPlayerMixin`). On the world map the mod draws the face itself, in the size of the interface and
  with the name under it, since the map's own faces are 20 pixels of the window whatever its size (`MapFaces`,
  `WorldMapPlayerMixin`); a name that would cover another stands over its face, or shows only under the mouse. A player
  outside the view stands at its edge with an arrow toward the place and the distance, beside others who are the same
  way, and a click there moves the view to them (`WorldMapMarksMixin`). The map's button for tracked players turns all
  of them off. The map's radar, which draws who is near in a black frame, leaves these players out (the kind "tracked"
  in `MapColors`), and the minimap's own rule against faces within ten blocks holds only over the world. The minimap
  would draw the faces over the world as well; the pack's settings turn that off (`tracked_players_in_world`). A player
  whose place isn't told is a dot in their color while near (`MapPlayerColorMixin`), unless another color than white is
  picked for players in the map's Entity Radar Settings;
- the experience bar (`PlayerMarks`): a mark for each player in the same dimension, in the middle when the view is on
  them and toward an end the further it has to turn, up to 60 degrees to each side. Who is further aside or behind
  stands at the nearer end, half faded. A mark is larger within 200 blocks, and there a dark point in it says that the
  player is well above or below. `playerMarks = false` under `hud` (**Player Marks**) leaves the marks out.

The pause menu has the list of the players at its top right (`PlayersPanel`). It is one field, **Players** with their
number, that a click opens and closes, and it stays as it was left until the game is closed. Open, it has a row for each
player with the face in a frame of their color, the name, the dimension and the distance; the player's own row comes
first, and the list scrolls where it is longer than the room above the deck. A click on a row opens it, one at a time:
health, position and connection, and under them **Message**, which opens the chat with `/msg` and the name, **Map**,
which opens Xaero's World Map at the player, and **Ping**, which is a ping of Ping Wheel on that player, the same as its
key makes while looking at them (`PlayerPings`): its message goes to the server, so everyone it pings for sees the mark
on the player and hears it, and its channels, teams and limits hold. It also reaches a player who is far away or in
another dimension; the mark shows to those who are in that dimension. Without Ping Wheel on either side, or where the
place isn't told, the button is not there. In a world of one's own that is not open to others there is no list.
`players = false` under `pauseMenu` (**Players**) leaves it out.

The server sends the colors, the health and the places once a second over the optional channel `cosmiocraft:players`
(`PlayersPayload`), and the game moves a mark evenly between two of them. **Change Color** sends
`cosmiocraft:player_action` (`PlayerActionPayload`). On a server without them the names stay as they are, and the list
shows names and connection only.

**The switch** for the places is the game rule `showPlayerPlaces`, on at first: `gamerule showPlayerPlaces false` keeps
every player's position off the experience bar and the maps and out of the list, which then reads **Place Not
Shown**. A spectator's place and an invisible player's are never sent.

## The Dark Look

Every window of the game and its mods is a face of the pack's block: the night sky with a few stars, under a rim of
grass along its top edge (`client/look`). The look has five parts, all in a player's game only.

- **Pictures.** `FallbackResourceManagerMixin` passes every file the game takes from its resource packs to `Look`, and
  the pictures the list names are repainted before the game sees them (`NightLook`): the panels' gray becomes the sky, a
  slot a darker field, the white top edge grass, and a gray arrow or flame a light blue so it still shows. A slot with a
  sign drawn in it (a brewing stand's slot for blaze powder, a loom's three) stays a dark slot, and its sign turns
  light. Colors stay, so a mod's wood, brass or red keeps its place; a cream page and the blue-gray panels of Create go
  dark with the grays. The tan and brown of the game's own rows and buttons do not stay: an enchanting table's rows, a
  stonecutter's and a loom's buttons, an anvil's name field, and the rows mods draw in the same colors become lighter
  and darker fields of the sky. A white drawing on nothing (a progress arrow, a selection frame) stays as it is, and a
  small dark sign on nothing (the sign on a button) turns light. A window that a mod draws in a color of its own in
  place of the grays, as Chipped draws its workbench in tan, takes the look by the shades of that color
  (`NightLook.own`): the panel becomes the sky, its darker fields are as dark as slots, the light edge along its top
  becomes the grass, and its other colors, such as the red handle of a tool, stay. Its buttons and slots are pictures of
  their own and take the same blues, and a gray drawing on a button stays gray. A mod that draws its windows in grays
  of its own, as Applied Energistics 2 draws them in blue-grays that are lighter than the game's, has its colors set
  to others first (`NightLook.recolor`, by the table `LookSettings.OWN_COLORS`): in a window to the game's gray for
  the same part, after which the window takes the look as one of the game's own, and in a part drawn over a window
  (its buttons, its scrollers, its sheet of signs) to the look's blues and nothing more, so a white sign stays
  white. An advancement's plaque from Advancement Plaques is such a part: its cream becomes the sky and the dark box
  of its sign the look's darkest blue, and its copper, silver and gold rims, which tell a task, a goal and a challenge
  apart, stay. The same picture comes out the same every time.
- **Text.** While a screen is drawn, `FontMixin` passes the color of each text to `Look`, and a dark color turns light
  (`LabelColor`): a gray or black becomes the menus' soft cream, a dark color keeps its hue. The same holds while the
  game draws its toasts, the notes that slide in at the top of the window (`ToastTextMixin`): their pictures are dark in
  the look, and a new recipe's black line or the dark brown first line of a plaque would not read on them. Any other
  text outside a screen, and text that is light already, is not touched.
- **Descriptions.** The box around an item's description has the night behind it and a line in the sky's blue around it,
  unless another mod has colored it.
- **Slots.** In a window with slots the one under the mouse has a thin starlight over it, in place of the game's half
  white, which is a bright gray square on a dark slot (`AbstractContainerScreenAccessor` sets the color NeoForge keeps
  for it, unless a mod has set its own). A slot that a mod draws itself with NeoForge's method for that light, such as
  the blocks to choose from in Chipped's workbench, gets the same starlight (`SlotHighlightMixin`). The list of pieces
  in Quark's enchanting table, whose ground its code fills in with a plain gray, gets the look's color the same way
  (`QuarkPieceListMixin`).
- **The quest book.** FTB Quests draws its book from a theme file, `ftb_quests_theme.txt`, which it reads from every
  pack after its own, and from white shapes that it colors itself. The mod has such a file, in `assets/ftbquests`: the
  ground behind the quests is the sky with its stars, so the quests and the lines between them are a chart of it, and a
  panel with text on it (the chapter list, a quest's page, the list of keys) is a window of the look, a sky without
  stars under a rim of grass. A quest's rim says where it stands: done in the grass's green, begun in a warm star's
  gold, open in starlight, locked in a dim star's blue. `tools/draw-brand.py` draws the three pictures the file names
  (`textures/gui/quest_book`), and the two shapes that fill a quest take the night's blues as the game reads them
  (`LookSettings.OWN_COLORS`). With the look off, `Look` serves the mod's file empty and the book keeps FTB Quests' own
  colors (`QuestBookLook`); a resource pack's theme file comes after the mod's and has the last word. The windows FTB
  Library draws by itself (the book's search, a reward's choices, the party's screen) keep its gray-blue: their colors
  are in its code.

`LookSettings` holds the pack's list of pictures. An entry names files in a resource pack, `namespace:path` with `*` for
any run of characters; one without a namespace holds for every mod. Entries are read in order and the last one that fits
a picture decides. A mark in front says what happens: none, the pictures take the look; `?`, each takes it if it holds a
window (300 pixels of the panels' gray, or a quarter of it in the panels' and slots' grays); `+`, they take it with all
their colors, each a step lighter, for a picture whose rows or buttons have colors other than the game's; `=`, they take
it as a bar over the world (`NightLook.bar`): every gray of the frame takes one of the sky's blues by its lightness
alone, so the frame is the same from end to end, the dark see-through inside takes the sky's darkest, and a frame that
marks a slot takes the stars' light; `~`, they take it as a window in a color of its own, or as a part of one: the
picture's own color is the one, no gray, that fills the most of it; `!`, they stay. The hotbar, the slot of the other
hand and the frame around the slot in use are bars: read as a window, the grays of the hotbar's frame count partly as a
drawing and come out in pieces. The list starts with `?textures/gui/*`, so a mod's windows in the usual folder are found
without being named, and then names what that search can't find (the parts of recipe viewers, Create's windows in their
own colors, Sophisticated's sheets of controls, the rows Amendments draws a villager's trades with, Chipped's workbench
in tan with its buttons and slots, the windows of Applied Energistics 2 in a folder of its own, and the windows in a
color of their own that the pack's check found light: the Bumblezone's two in the orange of honey, Better Archeology's
table on a sheet of parchment, the tan note in the window of Supplementaries' cannon, Create's toolbox and requester in
browns) and what stays: the game's display over the world except the hotbar, titles, books' pages, and the mods that
draw a dark look themselves (FTB's, Xaero's maps, Timeless and Classics Zero). Of the last, the two sheets of its
table's menu are named again after it and take the look: they are light panels, and the menu of every table that mods
and gun packs add is drawn from them.

A window in a color of its own can have a part in a second color, which that look would leave: the gold title bar of
Create's toolbox on its brown panel, where a title in the look's light color could not be read, and the tan row of slots
in its requester. `LookSettings.OWN_COLORS` names such a color with the shade of the first that it becomes, as light as
it was, and the look takes both.

Whether a window is dark is measured in a game with the pack's mods: the DevSteps step `windowmap` opens the window of
every kind of block that can have one, and the pack's `tools/check-windows.py` names those that are light, with the
pictures they are drawn from ([With the Pack's Mods](#with-the-packs-mods)). A light window gets an entry in the list
above, by the mark that fits how it is drawn.

The same class names the screens whose text keeps its colors (signs, books, the Aether's Book of Lore, the chat, the
pack's two menus), each by the key of its title or by the name of its class or of one it extends.

The setting **Dark Look**, under Windows on the mod's settings screen (Mods, CosmioCraft, Config; `windows.darkLook` in
`config/cosmiocraft-client.toml`), turns all five parts on and off. It is read as the game starts, and the screen says
so when it is changed. With Mindful Darkness in the game the look stays off, since two dark looks would paint over each
other.

A player's `config/cosmiocraft-look.json` is read once, as the game starts, and written on the first start:

```json
{
  "pictures": [],
  "own_text": []
}
```

Entries in `pictures` and `own_text` come after the pack's, so they have the last word: `"somemod:textures/screens/*"`
adds a mod's windows kept in another folder, `"!somemod:*"` leaves a mod alone. A file from before the setting may hold
`"dark": false`, which still turns the look off.

## Item Links in Chat

A link is an item's name in brackets in a chat message, with the item's small picture in front. The mouse over it
shows the item as an inventory does, a click opens its recipes in EMI, the other mouse button what it is used
in, and a click with Shift writes the link into the chat line. A message holds up to 8 links. Quark's item
sharing, which answers the same keys, is off in the pack (`pack/settings.json`).

A player makes a link in two ways (`client/links`):

- **The key** (`key.cosmiocraft.link_item`, Shift+T in a window) links the item under the mouse, as a chat message
  of its own. Under the mouse is any item whose description the game is showing: `ClientLinks` hears of every
  description drawn with its item (`RenderTooltipEvent.Pre`), so the key works in an inventory, a chest, a backpack
  and a recipe viewer's list and recipes, with no code for any of them. The recipe book draws its descriptions
  without their item, and `RecipeBookPageMixin` tells of the recipe under the mouse. Where no description shows,
  the slot under the mouse and EMI (`EmiLinks`) are asked. The key does nothing while text is being
  typed.
- **Typing.** An opening bracket in the chat line starts a link, and a list above the line shows the items whose
  names fit what follows, each with its picture and its mod (`ChatLinkList`). The list narrows with every letter:
  names that start with the letters come first, then names with a word that starts with them, then names that hold
  them (`LinkSearch`, which leaves out case and accents). Tab takes the marked row, the arrow keys move the mark,
  Enter takes the row once the mark has been moved, Escape puts the list away, and the mouse marks, takes and
  scrolls. Before any letter the list holds the items in the player's hands and the last few linked. The items are
  the game's own list of all items, the search of the creative inventory, in the language of the game (`LinkNames`).
  A name in brackets that will be a link is green in the chat line; a name written out in full links without the
  list when one item alone has it.

**How a link travels.** The message itself is ordinary chat with the name in brackets, so the game's guards and the
server's log see it as any message, and a server without the mod shows the text. Right before the message, the
player's game sends the optional channel `cosmiocraft:item_links` (`LinkPayload`): for each name, where its item is.
`ItemLinks` puts the links into the message when it comes (`ServerChatEvent`), and decides itself what each shows:

- an item in one of the player's slots is named by its place, and the server reads it there, so a link to a
  player's sword shows the sword they have, with its enchantments and wear;
- any other item (out of a recipe viewer, the recipe book, the typed list) need not be had, and is sent along. The
  server sets back what an item gains in use (enchantments, wear, a name, lore, trims, contents), so no link shows
  gear nobody has;
- an item of more than 8,192 bytes links as the plain item of its kind.

Every player sees a link's name in the language of their own game. The picture in a chat line is drawn by
`ChatPictures` in the room the server leaves after the bracket (`ChatComponentMixin` wraps the game's drawing of a
line); a game without the mod shows the room as three spaces.

`itemLinks = false` under `chat` (**Item Links**) switches the key, the brackets and the list off in that player's game
(`ClientLinks.on`). Links that other players send still show there, with their pictures, and still open.

## Places in Chat

Coordinates in braces in a chat message are a link that every player can click: `{120 64 -340}` becomes
"[120, 64, -340]", and a click opens Xaero's World Map there over the full screen, with a pin on the place. A click with
Shift writes the place into the chat line, to send it on. A message holds up to 8.

| Typed | The Place |
|---|---|
| `{120 64 -340}` | X, height, Z |
| `{120 -340}` | X and Z |
| `{120, 64, -340}`, `{x120 y64 z-340}` | The same: commas, slashes and the axes' letters may stand there |
| `{120 64 -340 the_nether}` | The same in another dimension, by its id |

Without a dimension it is the sender's own. A link to any other than the Overworld names its dimension in front. Braces
with anything else in them stay text.

An opening brace in the chat line opens the list that item links have, here with **Current Position**, **Place of
Death** and the other players whose places are told (`client/links/PlaceRows`). It narrows with the letters typed, and a
row writes its numbers into the line. The list is there with **Item Links** off as well.

`PlaceText` reads the braces, and the server writes the links into the message (`PlaceLinks`, called by `ItemLinks` for
the text between items). The place travels in the link's insertion, which the game of whoever clicks reads
(`PlaceClicks`). The map has no call to open it at a place, so `WorldMapAt` does by reflection what a player does by
hand, and picks the player's own dimension again when that map closes. Without the map, without the mod or where that
fails, the click copies the numbers, which is what the link itself says. A server without the mod shows the braces as
they were typed.

## Sorting

The key **Sort Inventory** (`key.cosmiocraft.sort_inventory`, the middle mouse button) sorts what the mouse is over, in
every window with slots.

| The Mouse Is Over | What Is Sorted |
|---|---|
| A container's storage: a chest, a barrel, a hopper, a horse's chest, a mod's storage block | That storage |
| A backpack, barrel or chest of Sophisticated Backpacks and Storage | That storage, by its own order and with the slots its settings keep |
| The player's three rows, in any window | The three rows |
| The hotbar, in any window | The hotbar |
| An ME terminal's list | Nothing: the terminal keeps it in the order its own buttons set |
| Slots with a purpose: a furnace's, a crafting grid's, the armor's | The player's three rows |
| The window between its slots | What the nearest slot belongs to |

The rows and the hotbar are sorted each by itself, so no item goes from one to the other. The armor and the other hand
are never touched, and an item whose own window is open, such as a backpack or a filter in the hand, stays in its place
(`sorting/HeldWindows`). The key does nothing while text is being typed, in the creative inventory, and in two places
where the button has another use: in creative mode it copies the item under the mouse, and in an ME terminal it opens
the crafting of an item the network can make.

`client/keys/SortKey` finds what the mouse is over and sends the optional channel `cosmiocraft:sort` (`SortPayload`):
the open window and one of its slots, or the rows or the hotbar. The server does the rest (`sorting/Sorting`). It decides itself which slots belong
together, works out the new contents before anything moves, and leaves everything in place when an item would be lost, a
slot doesn't take its item, or the window would close, as a bag's does once the bag has moved. A slot whose item can't
be taken out stays as it is. On a server without the mod the key works in Sophisticated's windows alone.

What counts as storage is told by the window's slots, not by a list of windows: slots of one inventory and one kind,
when the window has no others beside the player's own, or when there are at least ten of them. Slots that show items
they wouldn't take back, such as a bounty board's, don't count. `Sorting.NOT_STORAGE` names the windows whose many slots
each have a meaning (Create's filters and toolbox, Applied Energistics 2's drives and patterns, albums of photographs
and records). The order is that of Quark's sort buttons (`integration/QuarkSorting`).

## Enchantments Into a Book

A grindstone moves enchantments from an item into a plain book. The game's own takes no book and burns the enchantments
off for a little experience.

| In the Grindstone | What Comes Out |
|---|---|
| An enchanted item and a plain book | An enchanted book with the enchantments chosen, each at the level it had; the item stays, without them |
| An enchanted book and a plain book | The same: the enchantments chosen go into the plain book, and a book left with none is a plain book |
| An enchanted item alone | The item without its enchantments, for experience, as in the game |
| Two items of one kind | One repaired item without enchantments, as in the game |

Every enchantment is chosen at first. No experience is paid out for what is kept. A curse stays on its item, as at the
game's grindstone. What an anvil asks for earlier work on the item goes down to what the game's grindstone leaves on an
item with as many enchantments, and never up. Of a pile of books one is used, and a name the book has stays on it.

- `enchanting/BookTransfer` says what goes in and what comes out. It works on stacks alone.
- `GrindstoneMenuMixin`, `GrindstoneInputSlotMixin` and `GrindstoneResultSlotMixin` bring it into the game's own menu:
  the slots take a plain book, the result is worked out on the server and in the player's game alike, and the item stays
  in its slot when the book is taken. `BookChoice` holds which enchantments stay. A choice goes to the server as the
  press of a menu's button, which the game sends for its stonecutter and loom too, so it needs no channel.
- `client/grindstone/GrindstoneWindow` is the window, in the size and the grays of the game's stonecutter, which the
  dark look repaints. Between the wheel and the result it lists the enchantments with a box for each, and a sentence says
  what the grindstone does where there is nothing to choose. The list takes the mouse, its wheel and the keyboard. It
  opens in place of the game's window for a grindstone and of no other.
- `client/emi/GrindstonePage` is the page on it in the recipe viewer, in a tab of its own at the grindstone.
- The advancement `cosmiocraft:tools/grindstone_book` is earned with the first book taken (`BookTaken`, the trigger
  `cosmiocraft:enchantments_moved`). A quest asks for it.

`GrindstoneGameTests` plays every row of the table.

## New Items

A small star in the corner of a slot marks an item that is new: a kind of item that was picked up and was not carried
before. It shows in every window with the player's own slots. The star goes when the mouse is over the item, when the
item is in the hand, and with the window: one look at the inventory is enough. A stack that only grew is not new.

`client/found/NewItems` keeps the kinds of item, not the slots, so a star stays with its item when the inventory is
sorted or the item is moved. The game tells of every pickup (`ItemTakenMixin`), and an item counts as new once it is in
the inventory, so what goes straight into a backpack has no star. `NewItemMarks` draws the star, the sprite
`cosmiocraft:new_item`, which `tools/draw-brand.py` draws. It is in the player's game alone, and `newItemMarks = false`
under `windows` (**New Item Marks**) leaves it out.

## Web Links in Chat

A web address in a player's chat message is a link for every player: the address as it was written, underlined in the
pack's link color. A click opens it as the game opens any link, so the game asks first (**Prompt on Links**) and opens
nothing with **Web Links** off, both under Chat Settings in each player's game. The mouse over a link shows the whole
address, and a click with Shift writes it into the chat line. The game itself leaves an address in chat as text, and
NeoForge makes links only on its own screens.

**What an address is** (`WebText`). A word of the message that starts with `http://`, `https://` or `www.`, without the
brackets and quotation marks around it and without the marks of a sentence after it; a closing bracket that is the
address's own stays (`/wiki/Moon_(disambiguation)`). A bare `www.` opens over `https://`. A file's name, a version
number and a site named without one of the three starts stay text.

**What a link never does.** Its text is its address, so a message can't name one site and open another. An address is no
link when the game couldn't open it (the game reads a clicked address with Java's `URI`, and so does `WebText.page`),
when it is not of the web, when it has a name or a password in front of its site (the part before an `@`, which makes an
address look like another site's), and when its site's name has no dot or holds anything but the letters, digits and
hyphens of a host name, so a letter of another alphabet that looks like a Latin one makes no link. No picture and no
title of a page is fetched: no player's game contacts a site before its player clicks.

**Where it happens.** `ItemLinks` hears a player's message (`ServerChatEvent`) and builds it once, with its item links
and its web links (`WebLinks`); a message another mod has rewritten is left as that mod made it. Only chat messages pass
there: `/msg`, `/me` and `/say` keep their text.

**The switch** is the game rule `chatWebLinks`, on at first: `gamerule chatWebLinks false` leaves addresses as text in
that world, and the dashboard's World page lists the rule with the others. A world of one's own has it as **Web Links in
Chat** under Chat on the game's Edit Game Rules screen.

## Where Items Come From

EMI shows how an item is made. What a mob drops, what is fished or brushed up, and what only a structure's chest or
a block gives has no recipe to show, so the mod adds an information page to such an item in EMI: "Dropped by:
Stoneling" on the heart of diamond. A page has a line for each kind of source:

- **Dropped by**: the mobs whose loot table holds the item, with the tables that table draws from and the drops the
  pack adds with its loot modifiers. For every item, with or without a recipe.
- **Caught by Fishing** and **Brushed Out of Suspicious Blocks**: also for every item.
- **From breaking**: the blocks that drop the item, other than its own block. Only for an item without a recipe.
- **In structure chests of**: the mods whose chest loot tables hold the item. Only for an item without a recipe.

The page is EMI's **Info** tab on the item. Twilight Forest's **Uncrafting** tab, which has an entry for nearly
every item and opened first, comes after it: `assets/emi/category/properties/cosmiocraft.json` in the mod gives it
its place in EMI's order of tabs.

A line names ten mobs, blocks or mods and counts the rest. An item, mob, block or mod that the game does not have
(an optional mod left out) is skipped, and a page without a line left is not added.

The data is `mods/cosmiocraft/src/main/resources/assets/cosmiocraft/emi/sources.json`, which
`python tools/build-sources.py` writes from the recipes and loot tables of the pack's mods, of the game and of this
mod's own source; `--check` says whether it is out of date, and the `Checks` workflow runs that. The file is never
edited by hand. What a mod adds to loot in code, or with a loot modifier of a kind of its own, is not in the loot
tables: a page can lack a source, and never names a wrong one. `ItemSources` reads the file and
`client/emi/SourcePages` is the EMI plugin, which EMI loads by its `@EmiEntrypoint` annotation: a game without EMI
never loads it.

## The Guide

F7 opens the Guide, in the world and in a window, there at the page of the item under the mouse. The pause menu has a
button for it. A question or a few words in its field list the pages that fit, and the first one is open beside them
with its picture, its text, the items it names and buttons to what it is about: the recipe, the quest, the scene, the
manual, the key. Nothing leaves the game, and no service answers.

- **The pages** (`client/guide/GuideBook`) are made for each world when the Guide is first opened in it. The notes, the
  keys, the mods and the quests are there at once. `GuideReader` takes the items with their descriptions, the mobs with
  what they drop and eat, the effects, the enchantments and Create's scenes in slices of 4 ms of a frame, so the game
  goes on, and the rest on a thread of its own. The manual of Applied Energistics is read from GuideME's files
  (`ManualPages`).
- **Where a mob lives** is known to the server alone. The Guide asks for it once in a world over the optional channels
  `cosmiocraft:ask_homes` and `cosmiocraft:homes`: each mob's biomes and structures (`MobHomes`), from the lists the
  game spawns mobs by. Without the mod on the server the pages lack that line.
- **The search** (`guide/GuideIndex`, `guide/GuideWords`) needs no game and is tested without one. It weighs a page by
  how rare the question's words are and where they stand, title before text; takes a word in its other forms, half
  written or with a wrong letter; and lets a question's own words choose a kind, as "which key" does. The words that say
  nothing and those that stand for each other are in `pack/guide/words.toml`.
- **The texts of the pack's own** come from `tools/build-guide.py`, one file for each language in
  `assets/cosmiocraft/guide` ([CONTRIBUTING.md](../CONTRIBUTING.md#the-guides-notes)). They are never edited by hand.
- **Windows of other mods** that a button opens (EMI, Ponder, GuideME, the quest book) come back to the Guide when they
  close (`Guide.leave`). EMI opens only over the world or a window with slots, so the Guide steps aside first. Over a
  chest's window the quest book takes its place for good, since the chest closes.

## Requirements

- Temurin JDK 21 ([adoptium.net](https://adoptium.net/)), with `JAVA_HOME` pointing at it while Gradle runs. The
  build uses a Java 21 toolchain and never downloads one, so Gradle started on another Java stops with "Cannot find
  a Java installation ... matching: {languageVersion=21".
- Nothing else: the Gradle wrapper downloads Gradle 9.2.1 and checks its SHA-256, and ModDevGradle downloads
  NeoForge and Minecraft.

On Windows, `scripts/gradlew.ps1` runs the wrapper with the JDK in `cosmiocraft-mods-tools\jdk-21` next to the pack
repository (or in the folder named by `COSMIOCRAFT_MODS_TOOLS`), and sets `JAVA_HOME` only while Gradle runs.
Elsewhere, point `JAVA_HOME` at a JDK 21 and use `./gradlew`.

## Build and Test

```powershell
.\scripts\gradlew.ps1 build               # both jars, JUnit tests and checks
.\scripts\gradlew.ps1 runGameTestServer   # GameTests on a real server, one per mod
```

The jars land in `cosmiocraft_server\build\libs` and `cosmiocraft\build\libs`. For each mod, `build` runs:

- **JUnit 5 tests** (`src/test/java`), which run in a loaded game's server environment and may use Minecraft
  classes. `@ExtendWith(EphemeralTestServerProvider.class)` gives a test class a running `MinecraftServer` (see
  `ServerStartTest`).
- **`checkLanguageFiles`**: every language file is valid JSON with no key that `en_us.json` lacks, no key twice, no
  empty text and the same number of `%s` placeholders, and all 18 files (12 languages plus the Spanish copies) are
  there. Keys a language lacks are listed in `build/reports/checkLanguageFiles.txt`.
- **`checkClientIsolation`**: no class outside `<package>.client` refers to client-only code
  (`net.minecraft.client`, `com.mojang.blaze3d`, `net.neoforged.neoforge.client` or the mod's own client package),
  and in the server-only mod no class does: such a reference crashes a dedicated server. The check reads class files
  and cannot see a call to a client-only method of a class both sides have, so those calls belong in the client
  package too.

GameTests are static methods in `src/gametest/java` annotated with `@GameTest(template = "empty")`, in a class with
`@GameTestHolder(<mod id>)` and `@PrefixGameTestTemplate(false)`. "empty" is a 1x1x1 structure in
`src/gametest/resources/data/<mod id>/structure/empty.nbt`.

The both-sides mod's `GameContentGameTests` exist only when the mods they test are loaded: before
`runGameTestServer`, copy those mods' jars, with the mods they require, from the pack's `downloads` folder into
`cosmiocraft\run\gametest\mods` (CI runs without them). `GameContentTest` checks the ids that the game content
names in other mods against the pack's jars when it finds the pack's `downloads` folder (`COSMIOCRAFT_PACK`, or the
repository around this folder).

## Languages

Each mod ships en_us, es_es, pt_br, fr_fr, de_de, it_it, pl_pl, ru_ru, tr_tr, ja_jp, ko_kr and zh_cn. Spanish is
written once, in `es_es.json`, in impersonal Spanish that suits every Spanish locale; the build copies it to es_mx,
es_ar, es_cl, es_uy, es_ve and es_ec (`copySpanishLanguage`), so only `es_es.json` belongs in `src`. New texts are
written in English and Spanish first; a key another language lacks shows in English. The server-only mod reads its
own language files with `Translations.get(language, key)`, because texts it sends to players must arrive as plain
text. The description in NeoForge's mod list comes from the key `fml.menu.mods.info.description.<mod id>`.

## Optional Mods

Both mods work without the other mods they use: code for those runs only when `ModList.get().isLoaded(...)` finds
them, and mixins into their classes are `@Pseudo`, so they apply only when the class exists.

Both compile against the mods below and never bundle them. Versions match `pack/mods.json` and live in
`gradle.properties`; `neoforge.mods.toml` lists these mods as optional, with the pack's versions as minimums. Code
that uses them lives in an `integration` package. Each repository may serve only its own group.

| Mod | Artifact | Repository |
|---|---|---|
| FTB Quests 2101.1.39 | `dev.ftb.mods:ftb-quests-neoforge` | maven.ftb.dev |
| FTB Teams 2101.1.12 | `dev.ftb.mods:ftb-teams-neoforge` | maven.ftb.dev |
| FTB Library 2101.1.40 | `dev.ftb.mods:ftb-library-neoforge` | maven.ftb.dev |
| Architectury API 13.0.12 (FTB's events use its types) | `dev.architectury:architectury-neoforge` | maven.architectury.dev |
| Chunky 1.4.23 (server mod only) | `org.popcraft:chunky-common`, the API part | repo.codemc.io |
| Simple Voice Chat API 2.6.20, inside Simple Voice Chat 2.6.22 (both-sides mod only) | `de.maxhenkel.voicechat:voicechat-api` | maven.maxhenkel.de |
| Jade 15.11.0 (both-sides mod only; named by its file's id like EMI, and found by Jade itself through `@WailaPlugin`) | `maven.modrinth:jade` | api.modrinth.com/maven |
| EMI 1.1.24 (both-sides mod only; named by its file's id, and not in `neoforge.mods.toml`: the mod asks it only when it is in the game. The search bar's place reaches into EMI's own screen classes, so `tools/test-tools.py` holds this file to be the one the pack ships) | `maven.modrinth:emi` | api.modrinth.com/maven |

## The Local Test Server

The test server, in `cosmiocraft-mods-tools\testserver` next to the repository, is a NeoForge 21.1.267 dedicated
server on 127.0.0.1:25590 only, with RCON on 127.0.0.1:25591 and a random RCON password in its `server.properties`.
It runs in offline mode so the development client can join, which is safe only because it listens on 127.0.0.1.
Installing it accepts the Minecraft EULA for that server ([aka.ms/MinecraftEULA](https://aka.ms/MinecraftEULA)).

```powershell
.\scripts\setup-testserver.ps1    # once: downloads NeoForge's installer, checks its SHA-256, installs
.\scripts\testserver.ps1          # builds, installs both jars, starts, waits for "Done", stops
.\scripts\testserver.ps1 -Extras chunky,ftb-quests -Commands 'neoforge tps','chunky radius 64'
.\scripts\testserver.ps1 -SkipBuild -Mods cosmiocraft_server -FreshWorld -HoldSeconds 120
.\scripts\testserver.ps1 -Extras chunky,ftb-quests -Dashboard   # tries the dashboard on it
.\scripts\testserver.ps1 -ServerSet -Java 'C:\Program Files\Java\jdk-25\bin\java.exe' -TimeoutSeconds 1500
```

Each run of `testserver.ps1`:

1. empties the server's `mods` folder and copies in the built jars and any `-Extras`: mods from the pack's
   `downloads` folder by their `pack/mods.json` slug, checked against its SHA-512, with the mods they require (the
   pack is the repository around this folder, or `-Pack`). `-ServerSet` adds every mod a CosmioCraft server runs,
   155 beside the pack's own two; it needs the server's Java (25 or newer) through `-Java`. With FTB Quests the server
   gets the quest book of `pack/quests`;
2. runs each `-Commands` entry through RCON, prints the answers and waits `-HoldSeconds`. An entry such as
   `wait 15` pauses that many seconds before the next command. `-Dashboard` then runs the server dashboard on the
   server (`tools/build-dashboard.py --live`): its pages, the console and its choices, a game rule, a backup and the
   `/cosmiocraft` commands, each asked for real;
3. stops the server and copies `console.log`, `latest.log`, `debug.log`, `rcon.log` and any new crash report into
   `cosmiocraft-mods-tools\testserver-runs\<date-time>`.

It exits with 1 when the server did not start, crashed, or a command was unknown.
`Get-Help .\scripts\testserver.ps1 -Full` lists every option.

## The Development Client

```powershell
.\scripts\gradlew.ps1 :cosmiocraft:runClient       # the game with the both-sides mod, as player Dev
.\scripts\gradlew.ps1 :cosmiocraft:runClientJoin   # the same, joining the test server at 127.0.0.1:25590
```

The client needs no sign-in and runs in `cosmiocraft\run\client`. For `runClientJoin`, start the test server first
with `-HoldSeconds`. The server-only mod has no client run. `gradlew :<mod>:runServer` starts a development server in
`<mod>\run\server` (it needs `eula=true` in its `eula.txt`); the test server script is usually simpler.

With a `cosmiocraft\run\client\cosmiocraft-dev-steps.txt`, the client plays the steps it lists, with no one at the
keyboard. DevSteps in the gametest source set defines the steps, among them:

- `shown`, only as the file's first step, shows the game's window. Without it the window is hidden for as long as the
  game runs, its volume is turned down, and the game closes when its steps are done. A hidden game never takes the
  pointer: the game takes it only while it holds its window to be active, so DevSteps tells a hidden game for good that
  its window is not (`guardPointer`), and the step `focused`, which makes a shown game take its window to have the
  focus, does nothing in a hidden one. A hidden game therefore counts no frames. The game draws all the same, and
  pictures read what it drew ([Out of Sight](#out-of-sight)).

- `census 128` logs the mobs within 128 blocks by category, for checking spawn rates.
- `frames 30 name` (or `frames begin name` and later `frames end`) logs the frame rate, 1% low, slowest frames,
  garbage collections, memory and server tick over that stretch.
- `memory` logs the memory in use after a full collection.
- `widgets` logs the open screen's buttons and texts with their places and sizes.
- `guide` opens the Guide, `guide MOB minecraft:cow` opens it at a page by kind and id, and `guide ready` waits until
  every item and mob is read. `guide dump` writes all pages to `guide-pages.json`, `guide ask questions.txt` asks every
  line of a file and logs the first pages and the time, and `guide mobs` opens the page of every mob and logs those
  whose picture can't be drawn. `guide time` logs how long each window took to draw since the last `guide time`, apart
  from the blurred world behind it; the first one starts it.
- `language es_mx` switches the game's language and waits until the game has read its files again.
- `press cosmiocraft.music.skip` presses the button whose label is that text of the language files, one of the open
  screen's own or one in a list it holds,
  `text Team One` types that text into the open screen's text field (the one that has the focus, or its first one),
  `close` closes the open screen, and `message Saving world` opens the game's screen of one line with those words.
- `player Alex 30 0 -20` has a player of that name without a game of their own join the open singleplayer world, that
  far from the real one, and a dimension after the numbers puts them there (`MockPlayers`). `wheel -2` turns the mouse
  wheel where the mouse is.
- `music` logs the song the game's music player holds, what the pause menu's music player shows, and every sound channel
  the game holds with its state (plays, waits, stopped or given back); `music next` ends the song and starts the place's
  next one. A change to the pack's sound mods is tried without `music next` first: only then does the log show whether
  the game starts a song by itself, on the title screen and in a world.
- `keys` logs every key binding with its key, modifier and context, its mod's own default and its category. In a
  game with the pack's mods (below), `python tools/check-keys.py <the game's log>` in the pack compares them with
  `pack/keybinds.json`: a key the layout leaves out, and two keys that clash.
- `hudmap name` measures what each part of the HUD draws in one frame. It reads the picture before and after every layer
  of the HUD and logs each part with its box, and every two parts whose shapes meet (`HudMeter`, which also says how the
  parts are named). It forgets the depths after each reading, so a part that the game draws behind another one is
  measured whole and counts as sharing that place. In a game with the pack's mods (below), `python tools/check-hud.py
  --steps steps.txt` in the pack writes the steps for the scenes and sizes of `pack/hud.json`, and `python
  tools/check-hud.py <the game's log>` checks what was measured.
- `windowmap blocks` measures how light the windows are (`WindowMeter`). It sets one block of every kind that can have a
  window (one that keeps a block entity, or names a menu) in front of the player, right-clicks it with an empty hand,
  and logs each window that opens: its screen, its menu, how many of a thousand pixels inside it are light, and the
  pictures the game loaded for it. A picture of each is saved in `screenshots/windows`. The pointer is put at the left
  edge of the game's window first, since the slot under it and an item's description would count as light. `windowmap
  skip somemod:block` before it leaves a block out, `windowmap only somemod:block` keeps the run to the blocks named so,
  and `windowmap screen name` measures the screen that is open. In a game with the pack's mods (below), `python
  tools/check-windows.py --steps steps.txt` in the pack writes the steps for a new world with a dark room, and `python
  tools/check-windows.py <the game's log>` checks what was measured against `pack/windows.json`.
- `models name` writes what every item and block looks like to `models-name.txt`, one line each, so two runs can be
  compared.
- `hud off`, `fov 45`, `shaders BSL_v10.1.9.zip` and `screenshot name` take pictures without the interface, with the
  field of view and the shader pack chosen. Shaders need Iris (`--extras iris` below).
- `loadshots load 4`, as the file's first step, saves a picture of the first loading screen every 4 seconds
  (`screenshots/load-1.png` and so on), and `reload` reloads the game's resources, as F3 and T do, for pictures
  of that loading screen.
- `join 127.0.0.1:25590` joins a server, such as the local test server.
- `more` keeps the game open for further steps: it plays `cosmiocraft-dev-more.txt` from the game folder, deletes it and
  waits for the next one.
- `key z down`, `mouse 0.5 0.9` and `click` send the window real key and mouse messages (Windows only): `click right` is
  the other mouse button, `click middle` the wheel's, and `key kp3 down` a key of the number pad. `keystate` logs
  whether text is being typed and what the zoom and voice chat keys do, for checking keys with a screen open.
- `held` logs the key bindings that count as held down, which shows which of two bindings on one key a press reaches,
  and `binding key.use down` holds a binding whatever key or button it is on (`up` lets go).

### Out of Sight

```powershell
.\scripts\testclient.ps1 :cosmiocraft:runClient
.\scripts\testclient.ps1 -Pbinary_minecraft=true :cosmiocraft:runClientPack
```

A game's window takes the focus as it opens, before any mod can hide it. `testclient.ps1` runs Gradle, and with it the
game, on a Windows desktop of its own, CosmioCraftTests, that is never shown: the window never comes on the screen,
never has the focus of the desktop someone works on, and gets none of their keys and clicks. It is the way to run a game
that plays steps on a computer that is in use. Gradle runs without its daemon there (a running daemon would start the
game on the desktop it was started on), what Gradle and the game print goes to `testclient.log` in the tools folder or
to the file `-Log` names, and the script waits and exits with Gradle's exit code. With `-Shown` it runs Gradle on the
desktop in use, as `gradlew.ps1` does; the window then shows when the steps file begins with `shown`.

A desktop of its own does not keep the pointer free. Windows confines the pointer for every desktop of the session when
a program on any of them asks for it, which a game does as it takes the pointer in a world. DevSteps keeps a hidden game
from asking, and the script watches that it holds: ten times a second it looks whether the pointer is confined to the
place of a window on the hidden desktop. If it is, the script frees the pointer, stops Gradle and the game, says so and
exits with code 3; a run that ends well says how often it looked. `.\scripts\testclient.ps1 -SelfTest` tries the watch
itself, without a game: a window on the hidden desktop confines the pointer to all of the screen but its outermost 3
pixels, and the script says whether it saw that from the desktop in use and freed it. A change to how a test game is
hidden is not done before the self-test and a run that enters a world both pass.

### With the Pack's Mods

```powershell
python scripts\fill-pack-client.py --extras ok-zoomer --steps steps.txt
.\scripts\testclient.ps1 -Pbinary_minecraft=true :cosmiocraft:runClientPack
```

`fill-pack-client.py` fills `cosmiocraft\run\pack-client` the way the CosmioCraft app installs the pack (the
player set from `pack/mods.json` with the chosen extras, the key layout in `options.txt`, the client values of
`pack/settings.json`, the quest book), and `runClientPack` runs the game there with this repository's both-sides mod.

- `--without slug,slug` leaves mods out, to find which one causes something.
- `--steps` copies a DevSteps file in; without it, any earlier one is removed.
- `--low` adds the mod settings of the Low graphics level.
- A new folder's `options.txt` gets `onboardAccessibility:false`, so the game's first start goes to the title
  screen and not to its accessibility screen, where a steps file would wait.
- The jars come from the pack's `downloads` folder (filled by its `tools/check-mods.py`); the pack is `--pack`,
  `COSMIOCRAFT_PACK` or the repository around this folder. A development game loads every mod's GameTest classes,
  so the copied jars leave out those written for mods the pack lacks.

`-Pbinary_minecraft=true` runs the original game classes instead of recompiled ones, since mixins of other mods
that target lambdas (Accessories, for one) find them only there. The game gets the CosmioCraft app's garbage
collector flags (the Minecraft Launcher's G1 flags), or generational ZGC with `-Ppack_gc=zgc`; `-Ppack_jvm="-Xmx4G"`
adds JVM arguments, here the memory an 8 GB computer gives it. It also gets `-Dowo.debug=false`: oωo's debug mode,
on in a development game, opens a handshake channel that a real server lacks, so the server would refuse the game. And
it gets `-Drailways.dev.skipLoggerRestoration=true`: Steam 'n' Rails loads the log's settings again in a development
game only, and a Windows path in them stops the game.

At times a development game stops while it starts, with "Found unused register callbacks" in the log and "Invalid
shaders/core/particle.json" as the crash. The cause is the count Create's library Registrate keeps of its callbacks,
which comes out wrong when mods load side by side. The library stops the game for it in development only, where the
next start goes through; a player's game clears the count and goes on.

## Releasing

The jars are released in the pack's repository as pre-releases tagged `<mod id>-<version>` (for example
`cosmiocraft-0.1.0`), never as GitHub's "latest", which the server updaters take for the pack. They are the only
GitHub files the pack's tools and the server updater (in `dashboard.jar`) accept.

1. Raise `mod_version` in the mod's `gradle.properties` and add a matching `## <version>` section to its
   `CHANGELOG.md`.
2. Commit, then build and test: `.\scripts\gradlew.ps1 build` and `.\scripts\gradlew.ps1 runGameTestServer` (both
   mods' GameTests).
3. Release the jar from `<mod>/build/libs/`, with the changelog section as the notes (here for `cosmiocraft` 0.2.2):

   ```powershell
   gh release create cosmiocraft-0.2.2 cosmiocraft/build/libs/cosmiocraft-0.2.2.jar --repo CosmioBeans/cosmiocraft-modpack --prerelease --latest=false --title "CosmioCraft mod 0.2.2" --notes-file notes.md
   ```

4. Pin it in the pack's `pack/mods.json` from the uploaded file: `source` `github`, `version_id` the tag, the
   release file's URL, its SHA-512 and size, and `side` `server` for `cosmiocraft_server` or `both` for
   `cosmiocraft`. Then run the pack's `tools/check-mods.py` and `tools/check-quests.py`.

## License

MIT, like the rest of the repository ([LICENSE](../LICENSE)). The build files started from NeoForge's MDK template,
also MIT ([LICENSE-MDK.txt](LICENSE-MDK.txt)).
