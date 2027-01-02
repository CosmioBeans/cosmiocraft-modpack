# Changelog

All notable changes to CosmioCraft are recorded here. Versions follow [Semantic Versioning](https://semver.org/) as
it applies to a modpack: a new major version for a change that needs a new world (new world generation everywhere, a
new Minecraft version), a minor version for added or removed mods and quests, and a patch version for fixes and
updated mod versions.

## [1.16.0] - 2027-01-02

The Guide: a window in the game that answers questions about the whole pack. With the CosmioCraft mod 0.2.36. The
server and the games on it update together.

### For Players

- **The Guide answers questions about the pack.** F7, or **Guide** in the pause menu, opens it. A question or a few words
  find the page that answers them while they are typed: quests, items, mobs, enchantments, effects, Create's scenes, the
  manual of Applied Energistics, keys and mods. Everything is searched in the game itself, without the internet.
- **A page shows what the game knows of its subject:** a picture, what an item is made from and where it comes from, what
  a mob drops, eats and is tamed with and where it lives, and buttons to the recipe, the quest, the scene or the manual.
  Closing one of those leads back to the Guide.
- **F7 over an item in a window opens that item's page.**
- **79 notes of the pack's own** answer what nothing else in the pack says, such as why crops do not grow, how a storage
  cell is upgraded with its items inside, and why the meteorite compass only spins.
- The quest **Asking the Guide** is in the chapter Welcome.

### For Contributors

- The Guide's notes are in `pack/guide`. `tools/build-guide.py` checks them, holds the items, mobs, quests and keys they
  name to the pack, and writes them into the CosmioCraft mod.
- A test game's steps can open the Guide, ask it questions, draw every mob's page and measure a window's drawing
  (`guide`), and switch the game's language (`language`).

## [1.15.1] - 2027-01-01

Coordinates in the chat as links to the map, a real ping in the list of players, and a world map that shows the other
players clearly. With the CosmioCraft mod 0.2.35. The server and the games on it update together.

### For Players

- **Coordinates in the chat are a link.** `{` in the chat line opens a list with the current position, the place of the
  last death and the other players, and picking one writes its coordinates; `{120 64 -340}` and `{120 -340}` can be typed
  as well. In the sent message they are a link for everyone, and a click opens the world map there over the full screen,
  with a pin on the place.
- **Ping in the list of players is a real ping.** It marks the player in the world with the sender's color and the ping's
  sound, as the ping key does, and no longer writes into the chat. It reaches players who are far away.
- **The world map shows the other players clearly.** Their faces have the size of the interface and the name under them.
  A player outside the map's view stands at its edge with the distance, and a click there moves the view to the player.

### For Contributors

- A test game's steps can ping a place as the list of players does (`ping`), to try pings over a connection.

## [1.15.0] - 2027-01-01

A color for every player, a list of the players in the pause menu, the direction of the others on the experience bar,
and one look for the game's buttons and sliders. With the CosmioCraft mod 0.2.34. The server and the games on it
update together.

### For Players

- **Every player has a color.** It is on the name over the head, in the chat and in the list of players, on the player's
  pings, on both maps, on the experience bar and in the pause menu. The server gives each player a different one and
  keeps it; **Change Color**, in a player's own row of the pause menu's list, picks the next free one.
- **The pause menu lists the players.** **Players**, at its top right, opens and closes with a click and scrolls. A row
  shows a player's name, world and distance, and a click on it the health, the position and the connection, with three
  buttons: **Message** starts a private message, **Map** opens the world map at the player, and **Ping** sends the
  player a sound and a line in the chat. The setting **Players**, under Pause Menu in the CosmioCraft mod's settings,
  leaves the list out.
- **The experience bar shows where the others are.** Each player of the same world has a mark in their color: in the
  middle when the view is on them, and at an end when they are to that side or behind. The setting **Player Marks**,
  under HUD, turns the marks off.
- **The maps show every player of the world**, near or far, as a face in a frame of the player's color. On the minimap a
  player past its edge stands on the edge.
- **The minimap's dots have a color per kind:** monsters red, animals and villagers green, the player's own pets purple,
  items aqua, everything else dark gray. All living things but players were yellow before. Colors picked in the map's
  own settings stay.
- **Buttons and sliders have one look in every menu.** An option has its name on the left and its value on the right, a
  slider's field is green up to its value, and a screen has one green button at most. Tabs, checkboxes, scroll bars and
  the chosen row of a list match. The setting **Buttons and Sliders**, under Game Menus, brings the game's own back in
  dark colors.
- The main menu no longer names the last game and its server's state. The **Continue** button stays.

### For Servers

- The game rule `showPlayerPlaces`, on at first, decides whether players see where the others are. Off, the marks, the
  maps and the list leave the places out. Spectators and invisible players are never shown.

### For Contributors

- `tools/check-hud.py` measures the HUD with three other players' marks on the experience bar.
- The test game's steps can bring sample players (`player <name> <dx> <dy> <dz> [dimension]`) and turn the mouse wheel
  (`wheel`).

## [1.14.0] - 2026-12-31

Six add-ons for Create, a grindstone that saves enchantments in a book, and a mark on new items. With the CosmioCraft
mod 0.2.33. The server and the games on it update together.

### For Players

- **A grindstone moves enchantments into a book.** An enchanted item goes in one slot and a plain book in the other. The
  list between them shows the item's enchantments, and a click chooses which ones go. The item stays, without them, and
  the book holds them at the levels they had. Curses stay on the item, and no experience is paid out for what is kept.
  Without a book the grindstone works as before. The recipe viewer has a page on it.
- **New items have a small star.** An item of a kind that was not carried before is marked in the inventory until the
  mouse has been over it, it has been in the hand, or the window has been closed. The star moves with its item when the
  inventory is sorted. **New Item Marks**, under Windows in the CosmioCraft mod's settings, turns it off.
- **Railways.** Create: Steam 'n' Rails adds conductors and a whistle that calls a train, track switches, semaphores, a
  coupler for trains, a handcar, tracks in every wood, narrow and wide tracks, a monorail, and the plates, boilers and
  smokestacks to build locomotives from.
- **Experience as a liquid.** Create: Enchantment Industry stores experience in tanks and enchants with it: the Blaze
  Enchanter, the Blaze Forger, a printer that copies books, and a grindstone and a lantern that gather experience. The
  Blaze Forger goes up to the same levels as the anvil. A copy of an enchanted book costs five times what the mod asks.
- **Automatic trade.** Create: Trading Floor adds the trading depot, which trades with a villager who works beside it.
- **Metal to build with.** Create Deco adds catwalks, supports, mesh fences, hulls, doors, windows, cage lamps, decals,
  shipping containers and coins.
- **Storage on the move.** Sophisticated Storage's chests and barrels and placed backpacks keep their windows and
  upgrades on Create's contraptions.
- Twenty-one quests on all of this: twenty in the chapter Create and one, **Saved in a Book**, in Gear and Combat.
- Carry On no longer lifts the machines of Northstar and Slice & Dice, which kept the data of their old place when set
  down. It never lifted Create's own. A wrench takes such a machine along.
- The quest **Lunar Sapphire** names the tool: only Silk Touch takes a grown cluster on the Moon.
- The game can no longer end on its own while it loads because the loading screen draws a line at the very moment
  Emojiful adds an emoji to its list.

### For Servers

- The six mods run on the server too. Three settings of Create: Enchantment Industry differ from the mod's own
  (`config/create_enchantment_industry-server.toml`): the price of a copied book, and no level above the highest from
  super enchanting and super forging.

### For Contributors

- `tools/check-mods.py` finds recipes that the game leaves out because an ingredient is written in a form it can't read.
- `tools/check-mods.py` finds add-ons of Create whose machines Carry On would lift.
- `pack/windows.json` measures the list of bogeys of Create: Steam 'n' Rails too.
- `tools/test-tools.py` holds the pictures of the grindstone's window to the places its code uses.

## [1.13.1] - 2026-12-30

Music plays again, the pause menu's music player is back, and the key that sorts inventories sorts the hotbar too. With
the CosmioCraft mod 0.2.32. The server and the games on it update together.

### For Players

- **Music plays again.** With 1.13.0 a game could stay without music from its start to its end: Raise Sound Limit
  Simplified took the first song, asked for while the game still loads, for one that plays, and no other followed it.
  The pause menu left its music player out for the same reason. A song that does not start is let go after two seconds
  now, and the next one begins.
- **The pause menu reads the list of sounds safely.** With the same mod the list could change while the menu read it,
  which could end the game.
- **The middle mouse button sorts the hotbar.** With the mouse over the hotbar, in any window, **Sort Inventory** puts
  the hotbar in order; it sorted the three rows above it before. The rows and the hotbar are sorted each by itself, so
  no item goes from one to the other. An item whose own window is open, such as a backpack or a filter in the hand,
  stays in its place.
- Over the list of an ME terminal, which the terminal keeps in order by itself, **Sort Inventory** leaves the player's
  inventory alone.

## [1.13.0] - 2026-12-30

Six mods for sound and movement: footsteps that differ by ground, rain that sounds like what it falls on, drops heard
where they land, more sounds at once, players seen eating and climbing, and doors and levers that turn. With the server
tools 0.3.12 and app 0.7.20. The server and the games on it update together.

### For Players

- **Footsteps change with the ground.** The Sound of Walking gives players and mobs steps that differ by block, pace
  and boots. F10 opens its settings, such as the volume of each kind of step.
- **Rain sounds like what it falls on.** Cool Rain Reforged gives rain its own sound on metal, glass, leaves, wool,
  water and lava, and amethyst and note blocks chime in it.
- **Drops are heard where they land.** With Drip Sounds, water and lava that drip through a ceiling make a sound on the
  floor below.
- **No sound is left out in a busy place.** Raise Sound Limit Simplified lets more sounds play at the same time.
- **Players are seen doing what they do.** With Not Enough Animations, others and the third-person view show eating,
  drinking, reading a map, climbing a ladder, riding and rowing.
- **Doors and levers move instead of jumping.** With Fancy World Animations, doors, trapdoors, fence gates, levers and
  buttons turn smoothly from one place to the other, and lanterns, chains and hanging signs swing.
- A new optional quest, **Mob Catcher**, in Storage and Travel: the mob catcher upgrade works with the backpack held in
  a hand. With both hands empty, sneaking and right-clicking a mob lifts it with Carry On instead.

### For Servers

- Cool Rain Reforged runs on the server too, which sends every game the list of blocks that sound like metal. The other
  five new mods are for players' games only.
- The dashboard's options, such as the console's filters, have the green square centered together with its label.
- A join and its timing have the same time in the server tools' event files. They could be a millisecond apart.

### For Contributors

- `tools/check-mods.py` fails for a mod for players' games only that ships tags with entries. A server without the mod
  sends none of them, so what the mod does with them is missing there. `CLIENT_TAGS` in the script lists the mods whose
  tags nobody misses.

## [1.12.9] - 2026-12-30

The Voyage, a new chapter, leads through the whole quest book, and a server has three quests of the week. One key sorts
every inventory, an anvil never refuses an item as too expensive, and enchantments go up to level X there. Nights over
cold land have an aurora, some nights a meteor shower, and a line in the chat names the place of a death. With the
CosmioCraft mod 0.2.31, the server tools 0.3.11 and app 0.7.19.

### For Players

- **A main line through the quest book: The Voyage.** The second chapter leads from the first tree to the last world in
  the atlas in 24 steps, with ten more beside the line for the other worlds. Each step points to a quest and names the
  chapter that teaches it, and ticks itself off with that quest, also with one that was done long ago.
- **A new install says where to begin.** Its first join has a line in the chat with the quest book's key and its first
  chapter, Welcome. That chapter fits the window now, with its quests around the first one, and leads on to The Voyage.
- **A quest that is ticked off by hand shows what it is about.** 24 quests that begin with such a tick had a check mark
  for a picture, which looked as if they were done already.
- The tip about recipes names its keys, R and U. It showed their names inside the game, such as "key.keyboard.r".
- **Three quests of the week on a server.** Every Monday the server picks a boss rematch, a hunt and a delivery that
  some party can already do. The first time a party finishes one, its players online get five extra levels. The first
  join of a day names those that are left, and `/cosmiocraft week` does at any time.
- **An ME terminal's view cell slots stand beside the terminal.** Applied Energistics 2 places the strip of five slots
  far to the terminal's left: off the screen in most windows, and alone in the middle of a very wide one. It is at the
  terminal's right edge now, from the top, in the terminal, the crafting terminal and the pattern encoding terminal.
- **One key sorts every inventory.** The middle mouse button sorts what the mouse is over, in any window: a chest, a
  backpack, a hopper, or the player's own three rows. Over a furnace, a crafting grid or an ME terminal's list it sorts
  the player's rows. It worked only in backpacks and Sophisticated Storage before. The key is **Sort Inventory** on the
  app's Controls page and in the game's key settings, and can be any other key; the hotbar never moves.
- **An anvil never says "Too Expensive!".** Combining, repairing or enchanting at an anvil costs 39 levels at the most,
  however often the item has been at one before. Lower prices are as they were.
- **Enchantments go up to level X at an anvil.** Two items or books with the same enchantment at one level make the next
  level, past the old limit: two of Efficiency V make Efficiency VI, and Fortune, Looting, Unbreaking, Protection and
  the enchantments of the pack's mods go to X too. A few end sooner, where a higher level does nothing or breaks them:
  Depth Strider at III, Lure, Quick Charge and Swift Sneak at V, Breach and Thorns at VII. Silk Touch, Mending and the
  others with a single level stay as they are, and so do enchanting tables, loot and villagers. An ancient tome adds
  one level up to the same limits.
- **A line in the chat names the place of a death.** It comes as the player is back, and only that player sees it. A
  click on its numbers opens the world map there, in the dimension of the death too. **Place of Death** on the mod's
  settings screen leaves it out.
- **The Overworld's nights have more in them.** Over cold land an aurora stands in the north in two of three clear
  nights. One night of every eight has a meteor shower, which a line in the chat names, and everyone on a server sees
  the same meteors at the same time. This aurora stays off with the Complementary, Solas and Photon shader packs,
  which have one of their own in their settings.
- **Mars and Venus have something in their air**: dust that the wind carries over Mars, and ash that sinks on Venus.
  The game's Particles setting thins it out, and Minimal leaves it out.
- **The End's dust and far galaxy show with the BSL shaders too.** They showed only without a shader pack before.
- **The pause menu and the main menu keep their size in every language.** In Spanish, German, French, Portuguese and
  Russian the row of buttons did not fit at the menu's size, so the whole menu was drawn one size smaller. The buttons
  stand closer together there now.
- **Silk Touch takes budding amethyst.** A pickaxe with Silk Touch drops the block, which grows amethyst wherever it is
  placed. The game gives nothing for it with any tool.

### For Servers

- The choices under the dashboard's command line leave out a word that the console may not use.
- This week's quests can be switched off, and their extra levels changed, under `[week]` in
  `config/cosmiocraft_server-common.toml`.
- **The dashboard's Logbook has no green bar down the page.** With a player online, a style of the Activity page's week
  drew the time played in the list of who is online as a bar from the page's top to its foot. The time stands at the
  right of the player's row again.

### For Contributors

- `tools/build-quests.py --check` fails when a quest that a release had is gone from the book, which starts players'
  progress on it over. `pack/quests/released-keys.toml` has the keys, and `--keep-keys` adds the new ones at a release.
- `tools/build-quests.py` refuses a quest that begins with a `check` and has no `icon`.
- A quest can point to a quest of another chapter (`points`, [docs/quests.md](docs/quests.md)).
- `mods/scripts/testserver.ps1 -Dashboard` tries the server dashboard on the running test server: its pages, the
  console and its choices, a game rule, a backup and the `/cosmiocraft` commands. The test server and the test game get
  the quest book of `pack/quests` each time.
- `tools/test-tools.py` fails when the game's menus and the app no longer have the same colors.
- The front page shows the pack in pictures (`docs/pictures/`).
- `tools/check-mods.py` fails for a class of another mod that the CosmioCraft mods' code names in its text and that no
  jar of the pack has, such as a mixin's target that a mod's update renamed.
- `tools/check-mods.py` reads the layout files that Applied Energistics 2 and its add-ons draw their windows from, and
  fails for a part more than 320 units from an edge of its window that `pack/window-parts.toml` doesn't list.
  `tools/build-dashboard.py` fails for a style rule on a bare class that takes its part out of the flow where two of the
  page's scripts give that class (CONTRIBUTING.md, "Keeping Faults Out").
- The dashboard compiles with JDK 23 and newer again: two comments in its code had lost their methods, which these
  versions report as a warning and the build treats as an error. `tools/build-dashboard.py` finds such a comment with
  any JDK.

## [1.12.8] - 2026-12-29

The pause menu's rows of words in its left and right sections reach the section's top and bottom, level with the music
player's cover and its buttons. With the CosmioCraft mod 0.2.30.

### For Players

- **The pause menu's rows of words reach their section's edges.** In the left and the right section the first row begins
  at the section's top and the last stands on its bottom, level with the music player's cover and its buttons. The words
  have more room from the sky's picture and from the strip of numbers, the same over them as under them.

## [1.12.7] - 2026-12-29

The main menu's lines at the window's edge are words only, and the pause menu's right section is built as its left one:
a row of words, a framed strip with the visit's four numbers, and a row of words. A hidden test game can no longer take
the pointer. With the CosmioCraft mod 0.2.29.

### For Players

- **The main menu's lines at the window's edge are words only.** The square in a color before a server's state and the
  note before the song are gone: the line reads Last Played, the server's name, Online and its players.
- **The pause menu's right section is calmer.** It is built as the left one is: a row of words, a framed strip, a row of
  words. The first row has the world or the server with its players, and on a server ends with its load on a small
  meter. The strip has the visit's four numbers in four cells. The last row has the local time, and on a server ends
  with its restart or its next backup in words, whichever comes first. The delay to the server, the visit's length and
  the server's pack are no longer shown, and no fact has a sign before it; a server with another pack than the game's is
  named in amber.

### For Contributors

- A hidden test game can no longer take the pointer. A desktop of its own did not keep the pointer free, since Windows
  confines it for every desktop at once: DevSteps now tells a hidden game that its window is never active, and
  `mods/scripts/testclient.ps1` watches the pointer, frees it and stops the game if a hidden window confines it (exit
  code 3). `-SelfTest` tries the watch without a game.

## [1.12.6] - 2026-12-29

The parts at the window's edge keep one margin from it, and the pause menu has a deck of three drawn sections: the place
with a picture of the sky, a music player with a button for the mix, and the session, with a tip that changes at the
top. A web address in a chat message is a link, and a search typed in a block's own search bar stays out of EMI's. With
the CosmioCraft mod 0.2.28 and the server tools 0.3.10, which tell players of the server's next restart and backup.

### For Players

- **A web address in a chat message is a link.** A word that starts with `http://`, `https://` or `www.` is underlined
  in green for everyone, and a click opens it after the game's own question. A link's text is always the address it
  opens, and an address that hides its site (a name in front of an `@`, a letter of another alphabet in the site's name)
  stays text. **Web Links** and **Prompt on Links**, under Chat Settings, count as for any link.
- **A search typed in a block's own search bar stays there.** A search in an ME terminal no longer shows in EMI's search
  bar as well, with EMI's panel of items searched along with the network, and EMI's search no longer shows in the
  terminal; a Stock Keeper's search is kept to itself the same way. While a text field has the keyboard (the recipe
  book's search, Quark's search in a chest, any mod's), EMI's keys for the item under the mouse stay quiet, so a letter
  typed there no longer opens that item's recipes.
- **The parts at the window's edge keep one margin from it.** Jade's tooltip no longer touches the top edge, and the
  notes that slide in at the top right, the effects and FTB Quests' pinned quests stand as far from the edge as the
  minimap does: 10 pixels of the screen at every interface size. **Edge Margin**, on the pack's settings screen behind
  Mods, sets the margin, and 0 gives each part its own place back. The hotbar, the bars and the chat stay where the game
  puts them.
- **The pause menu has a deck of three drawn sections.** Over its buttons lies a strip in the menus' own look with three
  sections side by side. On the left, the place with a picture of the sky: the sun and the moon in its phase travel
  across it with the world's time, clouds drift, rain and snow fall, and a lunar event colors the moon and is named in
  the sky; under it stand the time, the day and how long until the night or the day. In the middle, a music player: the
  cover of what plays, which is the disc of one of the pack's tracks, its title and artist, bars that move while music
  plays, and buttons to skip, stop and play. On the right, the session: the way traveled, the blocks mined, the mobs
  defeated and the deaths since the join, each under an item, with the session's length and the local time. On a server
  it also shows how busy the server is, which pack it runs beside this game's where the two differ, and how long until
  its planned restart and its next backup.
- **A button for the music's mix.** In the Overworld the pause menu's music player has a button that turns the mix: the
  pack's tracks and the game's songs, the pack's only, or the game's only. A song the new mix leaves out is skipped at
  once.
- **A tip in the pause menu.** One of the pack's tips stands at the top of the pause menu, and another one follows every
  few seconds. **Tips**, on the pack's settings screen, switches it off.
- **The menus show the pack's name alone.** The main menu, the pause menu and the loading screens show "CosmioCraft" in
  its own letters without the block beside it. The pause menu has the name in the middle at the top, where the tip
  stands under it, in place of the block in its row of buttons.
- **The main menu's lines are shorter.** The song that plays is named after a note by its title and artist, without the
  words Now Playing, the versions stand side by side, and the last game is named with a colored square for a server's
  state.

### For Servers

- A new game rule, `chatWebLinks`, switches the web links in the chat. It is on at first, and the dashboard's World page
  lists it with the other rules.
- The players' pause menu shows the time until the server's planned restart and its next scheduled backup. The dashboard
  writes the next backup's time to `control.json` as `backupAt`, and the server tools hand both times to the CosmioCraft
  mod on the server, which sends them with its message of the tick times.

### For Contributors

- `tools/check-mods.py` reads every mod's classes for a search bar that reaches the recipe viewer's search text, and
  fails for a mod that does and isn't in `pack/search-bars.toml` with the setting that keeps the two apart
  (CONTRIBUTING.md, "Keeping Faults Out").
- `tools/check-hud.py` names a part of the HUD that stands nearer to the window's edge than the margin, 10 pixels of the
  screen. A part that keeps its place is listed under `edge` in `pack/hud.json` with the reason.
- Test games run out of sight: `mods/scripts/testclient.ps1` starts the game on a Windows desktop of its own, and a game
  that plays steps hides its window, turns its volume down and closes when the steps are done, unless its first step is
  `shown` (mods/README.md, "Out of Sight").

## [1.12.5] - 2026-12-28

MakeUp - Ultra Fast draws the Overworld with its own programs again and a picked-up item's note is no longer cut by the
chat, with the CosmioCraft mod 0.2.27. The Meteorite Compass quest says when new land is needed, a server can share its
firsts and Common Works with the app (the server tools 0.3.9 and app 0.7.18), and the repository's front page has a
short changelog.

### For Players

- **MakeUp - Ultra Fast draws the Overworld as itself again.** Since pack 1.10.5 the CosmioCraft mod made the
  Overworld's programs from MakeUp's simpler ones for worlds it doesn't know: nights were too bright and blue, the
  volumetric clouds were missing and the light on the ground was plain. MakeUp keeps the Overworld's programs in a
  folder of their own, and the mod now reads the folder Iris itself reads for a world. The star map stays MakeUp's stars
  there. The CosmioCraft mod 0.2.27 does it.
- **A line of chat no longer cuts a picked-up item's note.** On a small screen a note with a long name reaches the chat,
  and its start lay behind the chat's background: "12x Cobbled Deepslate" read as "2x". The CosmioCraft mod draws the
  notes, Jade's tooltip and FTB Quests' pinned quests in front of the HUD's layers.
- **Meteorite Compass**, in Applied Energistics: the quest says that the compass finds meteorites only in land that is
  already generated, and that a compass that only spins means new land has to be explored. Meteorites are only in land
  generated since the mod joined the pack, in pack 1.11.0.
- **The repository's front page has a changelog**: the newest release of the pack and of the app with one line for each
  change, marked as added, changed, fixed or removed and by who it is for. [Changes in Short](docs/changes.md) has every
  release from pack 1.6.4 and app 0.7.11 on in that form, each line with a link to its release's notes.

### For Servers

- **Milestones for the players**: the server's firsts and Common Works were only on the dashboard, which players never
  see. With `shareInStatus = true` under `[milestones]` in `config/cosmiocraft_server-common.toml`, the server adds the
  six newest firsts of each kind (the first player in a dimension, the first earner of an advancement, the first party
  to complete a quest chapter) and the Common Works scores to its status answer, and the app shows them on Home from
  version 0.7.18 on. The setting is off at first, because anyone who can reach the server's port can read that answer
  and the firsts name players and parties; no ids and no party members are in it. An answer that would get too long with
  the milestones is sent without them. The server tools 0.3.9 do it.

### For Contributors

- `tools/check-hud.py` finds a part of the HUD that lies behind another one: the test game's meter (`HudMeter`) forgets
  the depths after each part, so the start of a note behind the chat's background is measured too. The chat and the
  notes of picked-up items are accepted in `pack/hud.json` on the interfaces where they still share a place, with the
  reason.
- The short changelog, [docs/changes.md](docs/changes.md), is written by hand with a release's notes, and
  `tools/changes.py` holds it to one form and to the changelogs: `tools/check-docs.py` fails for a release without its
  section, for another date and for a line of another form, `tools/make-docs.py` writes the newest release of the pack
  and of the app into README.md, and `tools/build-release.py` refuses a version without its section (CONTRIBUTING.md,
  "Guides" and "Releases").

## [1.12.4] - 2026-12-28

The quest book is in the pack's night blue, each sky the pack draws and more of its own additions have a switch, the
chat ends above the bars and the oxygen left in a space suit is a row above the food, with the CosmioCraft mod 0.2.26. A
hanging sign of Vinery's dark cherry wood no longer crashes the game, and a rollback undoes an update that changed none
of the server's files.

### For Players

- **A line of chat no longer covers the armor.** The chat on the HUD ends above the hearts, the armor and the food; the
  game itself ends it in the armor's row. **Chat Above Bars**, under HUD on the CosmioCraft mod's settings screen
  (**Mods**, **CosmioCraft**, **Config**), switches this off. The CosmioCraft mod 0.2.26 does it.
- **The oxygen left in a space suit is a row above the food**, as the air is under water. Right of the hotbar, where
  Northstar draws it, a held gun's picture lay on the time on most screens. **Oxygen Row** on the same settings screen
  puts it back there.
- **The faces of a voice chat group stand in a row in the lower left corner**, beside the microphone icon. Below the
  minimap, where the pack had them, the minimap covered them on an interface set smaller than the game's own choice. The
  app sets the new place at the next update; a place chosen in the voice chat's own settings is kept.
- **More of the pack's own additions can be switched off**, each on its own, on the CosmioCraft mod's settings screen
  (**Mods**, **CosmioCraft**, **Config**): the pack's main menu, its pause menu and its loading screen, the item links
  in the chat, and the two lines the mod writes into the chat (after a pack update, and when voice chat doesn't
  connect). All are on.
- **Six more windows are dark:** the Bumblezone's honey cocoon and crystalline flower, the archeology table of Better
  Archeology, the cannon of Supplementaries, and Create's toolbox and redstone requester. They were orange, parchment,
  tan and brown, and the toolbox's title could not be read on its gold bar. The CosmioCraft mod 0.2.26 does it.
- **The quest book is in the pack's night blue.** The ground behind the quests is the night sky with its stars, and the
  chapter list and a quest's page are windows like the pack's others, a dark sky under a rim of grass. A quest's rim
  says where it stands: green when done, gold when begun, starlight when open, a dim blue when locked. The lines between
  quests are a calm blue; under the mouse, the ones a quest needs are starlight and the ones it opens are gold. It was
  gray, with pink lines. **Dark Look** on the CosmioCraft mod's settings screen switches it off with the windows. The
  book's search and a reward's choices, which FTB Library draws by itself, keep their gray-blue. The CosmioCraft mod
  0.2.26 does it.
- **Each sky the pack draws has a switch.** Under the new group Skies on the CosmioCraft mod's settings screen
  (**Mods**, **CosmioCraft**, **Config**): **The Overworld**, **Space**, **Mars**, **Venus**, **The Aether** and **The
  End**, and **Cube Suns and Planets** for the cubes in Northstar's skies. Off, a world keeps the sky of its own mod,
  from the next frame: the white stars of ATMOSPHERICS and Northstar, the one color of Northstar's fog on Mars and
  Venus, the Aether's white stars, flat squares for suns, planets and moons. All are on. The CosmioCraft mod 0.2.26 does
  it.
- **A hanging sign of Vinery's dark cherry wood no longer crashes the game.** With [Let's Do] Foundation 1.1.3 and
  Lithium, both in the pack, the world stopped with an error as such a sign was set. Foundation 1.1.5 has its authors'
  fix.

### For Servers

- An update that changes none of the server's files, as the one to 1.12.3, keeps a backup of what it replaces: the
  release's own files, the recorded version and the server list message. `--rollback` undoes it like any other update.
  Before, such an update kept none, and `--rollback` after it put back the files of the update before. `--rollback` now
  changes nothing where the newest backup is not of the installed release, and names the `--version` that goes back; the
  World page marks a backup as the one that undoing uses by the same rule.

### For Contributors

- A new check for the HUD, `tools/check-hud.py`: a test game of the pack measures what each part of the HUD draws (the
  DevSteps step `hudmap`) in five scenes at five window and interface sizes, and the check names every two parts that
  share a place and are not accepted in the new `pack/hud.json`. It found the chat on the armor and the oxygen display
  under a held gun's picture. The pairs that stay are in that file with their reasons. One of them is not solved: FTB
  Quests' pinned quests and what a held compass writes meet on a small interface, and the pack's settings can't write
  FTB Quests' file.
- The chapter list of the quest book has two rules, which `tools/build-quests.py --check` holds it to (docs/quests.md,
  "The Chapter List"): every chapter has a picture of its own, an item, and inside a group no quest needs a quest of a
  chapter listed below its own. The 40 chapters keep both as they are. `tools/draw-brand.py` draws the quest book's
  three pictures, its sky, its panels and their frame.
- The skies of the pack's own mod are one list (`client/sky/Skies` in `mods/cosmiocraft`): each world's sky is a class
  with a line there, and the hooks in the game, Northstar, ATMOSPHERICS and the Aether hand their place to the list,
  where each named its worlds before. A new world's sky is a class and a line, with the world in `planet_shaders.json`
  where the shader packs don't know it. The mod's unit tests hold the list against that file and against the switches'
  texts (mods/README.md, "The Skies").
- A new check for the windows, `tools/check-windows.py`: a test game of the pack sets one block of every kind that can
  have a window in a dark room (663 kinds among the pack's 15,391 blocks), opens it and measures how many of a thousand
  pixels inside the window are light (the DevSteps step `windowmap`). The check names every window over the limit that
  is not accepted in the new `pack/windows.json`. 207 windows opened, and nearly all have 10 to 30 light pixels of a
  thousand. Six were light or partly light and take the dark look now; four stay with their reasons: a cartography
  table's map, which is paper, and three dark windows whose light is their text or a film's edge. The run also found the
  hanging sign's crash above. Windows that no block opens (from an item, a mob or a key) and blocks that open only under
  conditions are not measured.

## [1.12.3] - 2026-12-28

The recipe book button of the inventory and the crafting table opens the game's recipe book, beside EMI's panels. App
0.7.17 sets it.

### For Players

- The recipe book button of the inventory and the crafting table opens the game's recipe book. Before, EMI used the
  button to switch its panel to the items that can be crafted. App 0.7.17 sets it as it installs or updates the pack,
  and an earlier app leaves it out; a player who wants the button for EMI's list sets **Recipe Book Action** in EMI's
  settings, and the pack keeps that choice.

### For Contributors

- `pack/settings.json` takes a new kind of entry in `client_other` and `client_low`, `css`: one key in one block of a
  file written as style-sheet rules, which is how EMI keeps its settings (`config/emi.css`). App 0.7.17 sets it; earlier
  apps leave it out.

## [1.12.2] - 2026-12-27

The main menu has a Continue button and the pause menu has music buttons. The game's other menus have the main menu's
band, the waits between worlds are the pack's loading screen, and an advancement's plaque is in the dark look, with the
CosmioCraft mod 0.2.25.

### For Players

- The main menu has a **Continue** button: it joins the server or opens the world played last, and a line over the
  copyright names it and says whether that server is online and how many players are on it ("Last Played: Friends,
  Online, 2 Players"). **Continue Button** on the mod's settings screen switches it off (CosmioCraft mod 0.2.25).
- The pause menu has music buttons: **Skip** and **Stop** after the name of the song that plays, and **Play** while none
  does. Skip starts another song at once, Stop ends the song until the next one comes by itself, and Play starts one
  without the wait. The line names the game's own songs too ("Now Playing: Sweden, by C418"), and in a world of one's
  own the music goes on while the pause menu is open. **Music Buttons** on the mod's settings screen switches them off
  (CosmioCraft mod 0.2.25).
- Options, the lists of worlds and servers and the game's other menus have the main menu's dark band behind their title
  and behind their buttons. **Menu Bands** on the mod's settings screen switches it off (CosmioCraft mod 0.2.25).
- While a world loads and between worlds, the game shows the pack's loading screen with its green bar, in place of the
  blurred menu picture. **World Loading Screens** on the mod's settings screen switches it off (CosmioCraft mod 0.2.25).
- An advancement's plaque is in the night blue of the dark look, with its copper, silver or gold rim, and its first line
  is light (CosmioCraft mod 0.2.25).

## [1.12.1] - 2026-12-27

Squids drop their ink sacs again, the crafting grid makes the game's stews, every creeper drops gunpowder and the game's
farm animals are back in forests, savannas and swamps, with the CosmioCraft mod 0.2.24. The dashboard searches the
Logbook, charts a week of load, names a crash's cause, shows who was online when and carries a note to the players who
join.

### For Players

- **Squids drop ink sacs again**, and glow squids glow ink sacs: one to three, and more with Looting, as in the game
  itself. With Cultural Delights a squid dropped whole and without them, and a sac came only from cutting the squid on a
  cutting board, half the time. The whole squid still drops and still cuts into calamari and, half the time, three more
  sacs; the quest **Squid Rings** says so. With the CosmioCraft mod 0.2.24.
- **Mushroom stew, beetroot soup, rabbit stew and the fermented spider eye are made in the crafting grid again**, with
  the game's own recipes. With Cultural Delights the stews came only from the cooking pot, and a fermented spider eye
  only from the vat, with vinegar; both still make them. The quests **Something's Cooking** and **The Vat** say so.
- **Every creeper drops gunpowder**: Creeper Overhaul's creepers of jungles' bamboo, savannas, snowy biomes and warm
  oceans dropped bamboo, acacia logs, white wool or fish and no gunpowder, in biomes where the game's own creeper no
  longer spawns. They drop none to two now, beside their own drops.
- **Farm animals are back in forests, savannas and swamps**: Naturalist takes the game's pigs out of forests and its
  cows, sheep, pigs and chickens out of savannas and swamps, for its own animals. They spawn there again, beside
  Naturalist's. Animals come with new land, so land a world already has keeps what it has.

### For Servers

- **The Logbook is searched**: a filter keeps the events that hold a text, in a name, an address, a file or the line's
  own words, and a chooser keeps one kind of them (players, deaths, quests and advancements, the server, sign-ins). Both
  look through the two months the logbook holds, not only the days on the page.
- **A week of load on Health**: the chart of the last day has a chooser, **Day** or **Week**, and a second chart under
  it with the players, the memory and the processor use, each as a share of its limit. A week draws the highest value of
  each ten minutes.
- **A crash's cause on Health**: where one of the pack's crash rules fits a crash report (out of memory, a mod added by
  hand that conflicts, a missing file of the pack, the wrong Java), the report's row names the cause and what to do
  about it on a server.
- **Who was online when**: Players has a third view, **Activity**, with a row for each player and a bar for each session
  of the last seven days. Its **Records** panel lists the three players with the most time played, the longest way
  traveled, the most mobs killed and the most deaths, and the parties with the most quests; the server's firsts, until
  now a panel of the Whitelist view, are there under **First**.
- **A note for players who join**: one line written on the Server page, such as the day of a planned reset. Each player
  gets it once, in chat, a few seconds after their next join, and a changed note goes to everyone again. It needs RCON.
- The Console's **Log File** opens the log being written or an earlier one as text, or downloads it, and the Server page
  sets out a release's notes with their headings and lists.

### For Contributors

- A crash rule can say what to do about the same failure on a server (`server_advice` in
  [`pack/crash-rules.toml`](pack/crash-rules.toml)). The dashboard reads the rules of the installed release for its
  Health page and the app passes the field over; `tools/check-crash-rules.py` checks the advice like a rule's other
  texts.
- `tools/check-mods.py` fails for what a mod takes away from the game: a copy of one of the game's loot tables that no
  longer gives an item of the game's own table (Cultural Delights' squids gave no ink sacs), a mod's own kind of one of
  the game's mobs that doesn't drop what that mob drops (four of Creeper Overhaul's creepers gave no gunpowder), another
  recipe under the name of one of the game's when nothing makes its item in the same place any more, and a biome
  modifier that takes a mob of the game out of biomes' spawns for no kind of its own (Naturalist's forests without
  pigs). The CosmioCraft mod gives each back, or [`pack/data-overrides.toml`](pack/data-overrides.toml) lists it under
  `[[lost_drop]]`, `[[lost_recipe]]` or `[[lost_spawn]]`.
- The checks restore their cache of the downloads before the test release build, and the Release workflow restores it
  before its build: the dashboard's pinned fonts are in it, so a build no longer fails when the fonts' host refuses a
  runner. A font that is missing or doesn't match its SHA-512 is downloaded as before.

## [1.12.0] - 2026-12-27

Venus, Mercury and the End have skies of their own, and the dark look has a switch in the game, with the CosmioCraft mod
0.2.23. The dashboard's Console offers the game's choices as a command is typed, with CosmioCraft server tools 0.3.8,
and its pages show more of what the server records: the world's time, the disk, the newest backup and what an action
changed.

### For Players

- **Venus has a sky**: the underside of its clouds, in square cells of pale yellow and dark amber that roll and drift
  with the wind, paler where the sun stands behind them, with lightning now and then and often in a storm. Before, it
  was one flat yellow by day and a dark olive at night. The game's option Hide Lightning Flashes leaves the lightning
  out.
- **Mercury's sun is large and has a corona**: 2.6 times its width from Earth, with seven turning cubes of pale gold
  around it. The sun also has its width over Venus, 1.4 times, and from Mars, two thirds.
- **The End has dust and a far galaxy in its sky**: clouds of dust in violet, magenta and teal that drift around the
  sky, and a spiral galaxy west of the middle island. A shader pack keeps the End sky it draws itself.
- **The dark look has a switch in the game**: Dark Look, under Windows on the CosmioCraft mod's settings screen (Mods,
  CosmioCraft, Config), from the next start of the game. Before, it was a line in a file of the game folder.

### For Servers

- **The dashboard's Console offers the game's choices as a command is typed**, as the game's chat does: the commands
  that begin with the typed letters, then what can follow, such as game modes, game rules, item names and selectors,
  from every mod on the server. Tab takes a choice and steps to the next one, Shift+Tab steps back, the arrow keys
  move through the list, Escape closes it and a click takes one. Where a value is expected the line names it, and a
  text that fits no command shows the game's fault before it is sent. It needs CosmioCraft server tools 0.3.8, which
  is in this pack version.
- **With the whitelist off, the dashboard's Players page lists every player the server knows.** Before, a player who
  was neither on the whitelist nor an operator had no row, even while online, and could not be kicked or banned from
  the page. Those who are not on the whitelist are marked, and each has **Add to Whitelist**.
- On the dashboard's Logbook, a name under Online opens that player on the Players page, and the notes about a server
  that stopped or fell behind have buttons to the Console and Health pages.
- The dashboard says where a list ends: the Addresses view names how many of its names, addresses and attempts it
  draws when there are more, and Health's warnings and errors by source say since when they are counted and how many
  sources there are beyond the twelve it lists. That panel said "Since the Last Start", which it was not on a server
  that had run for long: the dashboard holds the log's newest 4,000 lines.
- The dashboard uses one word for one thing: Health's button is **Check Again**, as on the Server page, the Pack panel
  names the **Newest Release**, and a request that needs the running server answers "The server is stopped." on every
  page.
- **The dashboard shows facts it already had.** The Logbook's head has the world's day and time, with CosmioCraft server
  tools 0.3.8, and the newest backup. Health has the disk's free room and, from a note of it once a day, about how many
  days the disk lasts at the pace of the last weeks. Players has the player limit and since when a player is online.
  Each signed-in session says when it ends, the Pack panel has a button to the release's page on GitHub, and a
  pregeneration's row has its radius.
- **The Logbook says what an action changed**: the backup that was kept or restored, a pregeneration's dimension and
  radius, a new world's seed, and the server list message before and after.

### For Contributors

- One thing has one word in English, in the app, the dashboard and the mods: [`tools/words.py`](tools/words.py) holds
  the pairs (**Retry** and not Try Again, the newest release and not the latest), and `tools/test-tools.py` reads every
  English text against them.
- `tools/build-dashboard.py` finds a dashboard text that no page shows, `tools/check-docs.py` finds a label of the app
  or the dashboard that a guide writes in other letters than the screen and a link whose address the end of a line cuts,
  and `tools/test-tools.py` finds a setting of the CosmioCraft mod's settings screen without its name or its
  explanation. [CONTRIBUTING.md](CONTRIBUTING.md#keeping-faults-out) lists them.

## [1.11.0] - 2026-12-27

Applied Energistics 2 joins the pack beside Sophisticated Storage, with a chapter of 27 quests. Mars has a sky of its
own, and Chipped's workbench and the windows of Applied Energistics 2 have the pack's dark look.

### For Players

- **Applied Energistics 2** is in the pack, beside Sophisticated Storage: a storage network that keeps items on storage
  cells, shows all of them in one terminal and crafts on request. A storage bus on a storage controller of
  Sophisticated Storage shows the chests and barrels linked to it in the same terminal, so the two work together.
- A new chapter, **Applied Energistics**, with 27 quests in English and Spanish: from the charger and the meteorites
  with their four presses to the first network, channels, crafting on request, wireless access and spatial storage.
- The mod has a guide of its own, drawn by its library GuideME: a book left in a charger becomes the guide, and holding
  G over one of the mod's items in a window opens the page about it.
- Its six keys have their places in the layout. Three open a wireless terminal or a portable cell from the inventory
  and have no key at first, as in the mod itself.
- Its windows have the pack's dark look, with the CosmioCraft mod 0.2.22.
- Mars has a sky, with the CosmioCraft mod 0.2.22: butterscotch by day and paler toward the horizon, with a blue glow
  around the sun at sunset and sunrise, as on Mars itself. At night it shows the stars in five colors and a faint Milky
  Way through the dust, in place of white dots. The pack's shader packs show the same stars and, all but Photon, the
  glow.
- Chipped's workbench has the pack's dark look, with the CosmioCraft mod 0.2.22: the window of its chisel, its other
  tools and its seven tables was tan, and is the night sky with dark slots now.

### For Servers

- Two new mods on the server and in the players' games: Applied Energistics 2 19.2.20 and its library GuideME 21.1.22.
  Its meteorites, which hold the four presses, appear only in land that is generated after the update.
- The spatial storage of Applied Energistics 2 keeps to what players store in it: no other mod's mobs spawn there,
  with the CosmioCraft mod 0.2.22.

## [1.10.6] - 2026-12-26

The Aether's night has a new sky: the colored stars and the Milky Way, a violet haze and an aurora in the north.

### For Players

- The Aether's night has a new sky, with the CosmioCraft mod 0.2.21. In place of white dots it shows the stars in
  five colors and a strong Milky Way, seen through the thin air above the clouds, and a violet haze lies around the
  horizon.
- An aurora stands in the Aether's north: curtains of mint rays up to the top of the sky and one of pale gold, low
  behind them. The curtains sway, their rays rise and fall, and the whole aurora grows and fades over about a minute.
- The same night shows with each of the pack's five shader packs, which draw it in place of their own stars.
- The Aether has no night until its Sun Spirit is beaten, so its new sky shows only after that fight.

## [1.10.5] - 2026-12-26

The Overworld's night has a new sky: the colored stars and the Milky Way that the Moon shows, seen through air.

### For Players

- The Overworld's night has a new sky, with the CosmioCraft mod 0.2.20: the stars in five colors and the Milky Way
  that the Moon shows, seen through air, so the Milky Way is faint and the stars twinkle. They fade with the daylight
  and in rain, and the shooting stars cross them as before.
- The same sky shows with each of the pack's five shader packs, which draw it in place of their own stars, under
  their own clouds and beside their own moon.
- In a rocket's flight the stars stay in view all the way up and reach their full light where the air ends.

## [1.10.4] - 2026-12-26

The Moon, Mercury and the orbits have a new sky of colored stars with the Milky Way, the sun, Earth and the Moon are
cubes in the planets' skies, and Solas Shader shows those skies again.

### For Players

- The Moon, Mercury and the orbits have a new sky, with the CosmioCraft mod 0.2.19: stars in five colors and the
  Milky Way across it, in place of white dots, without a shader pack and with each of the pack's five.
- Earth, the Moon and the sun are cubes in the skies of the planets, in place of flat squares. Earth and the Moon turn
  slowly and are lit from where the sun stands, so they have their phases.
- With Solas Shader, the skies of the Moon, Mars and the other planets show their stars, the sun and the planets again.
  They were empty since pack 1.6.5, which took Solas Shader 3.10.

## [1.10.3] - 2026-12-25

The recipe viewer's search bar stays off the open menu, the gun tables' menus have the pack's dark look, and the
pack's music starts without a line that names it.

### For Players

- The recipe viewer's search bar no longer lies over a menu, with the CosmioCraft mod 0.2.18. In a small window, or
  with a large backpack open, the bar at the foot of the screen covered the lowest row of the player's own slots.
  Where a menu reaches that far down, the bar now stands under the list of items at the right; everywhere else it
  stays in the middle.
- The menus of the gun tables (the Gun Smith Table and the tables of LesRaisins Tactical and Daffa's Arsenal) have
  the pack's dark look in place of their light gray panels.
- The pack's music starts without the line "Now Playing: ..." above the hotbar. The main menu and the pause menu
  still name the track that plays; **Name the Track** in the mod's settings brings the line back.

## [1.10.2] - 2026-12-25

The Moon behind the menus turns without borders, a new server's message in the server list names the pack, Minecraft
and NeoForge with their versions, and the dashboard learns of a new release within minutes.

### For Players

- The Moon that turns behind the menus shows no borders, with the CosmioCraft mod 0.2.17. Its six pictures did not
  meet: darker and lighter ground stood side by side along straight lines, most visibly behind the Multiplayer
  screen.

### For Servers

- The dashboard's Server page learns of a new release within minutes: it asks GitHub again when it is opened with
  an answer older than ten minutes, **Check Again** in the **Pack** panel asks at once, and **Checked** says when it
  last asked. The dashboard asked once an hour only, so a release could take an hour to show its **Show Changes** and
  update buttons.
- A new server's message in players' server lists names the pack, Minecraft and NeoForge with their versions
  ("CosmioCraft 1.10.2" over "Minecraft 1.21.1, NeoForge 21.1.267"). It was "A CosmioCraft server".
- An update keeps three versions current in the server list's message: the pack's as before, and now Minecraft's
  and NeoForge's ("Minecraft 1.21.1", "NeoForge 21.1.267"), also where formatting codes stand between the name and
  the number. A message that says "NeoForge 1.21.1" therefore reads "NeoForge 21.1.267" after the update. A version is
  still never added to a message without one.
- The dashboard's **Server List** panel has **Default Message**, which puts the new server's message with the
  installed versions into the two lines, and it names every version in the message that an update keeps current.

## [1.10.1] - 2026-12-25

A villager's trades take the dark look, the pause menu's Spanish addresses no one, and the server's installer and
uninstaller have their headings and labels in Title Case.

### For Players

- A villager's trades are dark rows in the dark look, with the CosmioCraft mod 0.2.16: the row under the mouse is the
  lightest. They stayed tan in a dark window, and pink under the mouse.
- In Spanish, the pause menu's playing time no longer addresses the reader, with the CosmioCraft mod 0.2.16:
  "Tiempo de juego: 12 min".

### For Servers

- The installer's and the uninstaller's headings and labels are in Title Case, on Linux and on Windows ("Ready to
  Install", "Server Folder:", "Whitelist: On"). Sentences stay as they are. The updater's own lines keep their form
  for now: a server's dashboard reads the step lines of the release it updates to, so they follow once dashboards
  in use read both forms, which they do from this release on.

## [1.10.0] - 2026-12-25

The pack has music of its own: six space ambient tracks by Stellardrone, in the menus, the Overworld and space, with a
disc for each. The pause menu says where and when, the loading screen says what loads, wild waystones stand in eight
more dimensions, and labels are in Title Case.

### For Players

- The pack has music of its own: six space ambient tracks by **Stellardrone** (In Time, Endeavour, Nightscape,
  Stardome, Oumuamua and Rendezvous With Rama), shared by the artist under CC BY 4.0. The main menu and its screens
  play only these. The Overworld plays them in turn with the game's own songs, about every second song, with the
  game's pauses between songs. Northstar's planets and orbits, which had no music, play only these. Every other
  dimension keeps its own music. When a track starts in a world, a line above the hotbar names it and its artist,
  and the main menu and the pause menu show that line while it plays. The volume is the game's **Music** slider;
  **Mods**, **CosmioCraft**, **Config** has the share in the Overworld and a switch for each place and for the
  line. [docs/music.md](docs/music.md) has the tracks, their pages and licenses.
- Six music discs, one for each track, with the CosmioCraft mod 0.2.15. They lie in the chests of Northstar's bases
  on the Moon and Mars and are among the vault rewards of the Luna and Martian chambers; a disc's **Info** page in
  EMI says so.
- The music is a mod of its own without code, **CosmioCraft Music** 1.0.0, in players' games only: a download of
  45 MB, once. Without it the game plays its own music everywhere, and a disc plays in silence.
- The pause menu says where and when: the dimension and the biome, the world's day and time of day, the local time,
  how long the session has lasted, and the world or the server with its players and the delay to it. **Place and
  Time** under **Mods**, **CosmioCraft**, **Config** turns it off.
- The loading screen says what loads: the stage and the percentage under the bar, and below them a short list of
  what loads now, such as **Mod Setup** with its count, **Textures**, **Models**, **Sounds** and the names of mods,
  at most five rows, with the rest counted in the last one. Stripes move along the bar while the game draws, in
  place of the ring of squares, so a bar that stands still means the game is busy. The note to leave the mouse and
  keyboard alone is at the foot of the window, in smaller letters.
- Labels are in Title Case, as the game writes its own: every key's name on the app's Controls page and in
  [docs/keys.md](docs/keys.md) (**Open Backpack**, **Voice: Push to Talk (Hold)**), and the pack's own lines in the
  game, such as **[What Changed]** after an update, **Now Playing**, the loading lines and the restart notices.
  Sentences stay sentences. English only.
- Wild waystones stand in the pack's other dimensions too, not only in the Overworld, the Nether and the End: the
  Aether, the Twilight Forest, the Undergarden, the Otherside, the Moon, Mars, Mercury and Venus, each in a stone
  that suits the place. They stand in land that is made from this version on; land already explored keeps what it
  has. The Bumblezone and the orbits have none. A waystone that a player places works in every dimension, those
  two included, as before, and a warp between two dimensions costs experience, as Waystones sets it.

### For Servers

- The dashboard's buttons, links, options, columns and statuses are in Title Case (**Back Up Now**, **Load Earlier
  Days**, **Add to Whitelist**), English only. The logbook's lines, which say what needs attention and what
  happened, and the problems it reports stay as written.
- The restart and stop notices and the lines of the status answer are in Title Case, with CosmioCraft server tools
  0.3.7 ("Restart in 5 Minutes", "Players Online: 3 of 20"). English only.
- The update empties `wildWaystonesDimensionAllowList` in `config/waystones-common.toml`, unless that value was
  changed by hand: wild waystones generate in every dimension whose biomes the tags name, in chunks made from then
  on.

### For Contributors

- The pack's music is listed in `pack/music.json`: each track with its page, license, the SHA-256 of the artist's
  file and its measured loudness. `tools/build-music.py` makes the music file from it, a mod without code, and writes
  the CosmioCraft mod's jukebox songs and disc models; `--check`, a step of the `Checks` workflow, needs neither the
  audio nor ffmpeg. Only CC0 1.0 and CC BY 4.0 are taken. `docs/music.md` is generated from the same list, and
  [CONTRIBUTING.md](CONTRIBUTING.md#music) has the rules for a new track.
- The Title Case rule covers labels: in the app, the dashboard and the mods, every English text that is not a
  sentence is one (a button, a link, a column, an option, a status), and so is a key's label in
  `pack/keybinds.json`. [`tools/titles.py`](tools/titles.py) tells a label from a sentence and from a piece of one
  (`is_label`), reads the texts of a script file (`script_texts`) and leaves a unit after a figure as written;
  `tools/test-tools.py` holds the labels to the rule. On a screen a sentence ends with a full stop.
  [CONTRIBUTING.md](CONTRIBUTING.md) has the rule.
- `tools/build-sources.py` reads a loot modifier whose conditions name any of a list of tables, with or without a
  chance: the discs and TaCZ's ammunition, which the pack adds to chests that way, have their page in EMI.

## [1.9.0] - 2026-12-25

EMI is the pack's recipe viewer in place of Just Enough Items, which ends the freeze at joining a world, and it says
where items come from. Names are in Title Case, each mod links its own wiki, one sleeper skips the night on a new
server, and dogs take no hits from players.

### For Players

- EMI is the pack's recipe viewer, in place of Just Enough Items. It reads the pack's 70,000 recipes beside the game
  instead of holding the game for them, so joining a world no longer freezes for ten seconds and more. The keys are
  the ones players know: R on an item for its recipes, U for its uses, A to keep it as a favorite; the search is at
  the bottom of the screen and the favorites are on the left. The recipes of mods that only speak to Just Enough
  Items (Create, The Aether, FTB Quests and others) show in EMI through TooManyRecipeViewers. Just Enough Items'
  bookmarks do not come along. The quest book and the keys' texts name EMI.
- EMI says where an item comes from other than a recipe, with the CosmioCraft mod 0.2.14: an **Info** page on the
  item names the mobs that drop it ("Dropped by: Stoneling" on the heart of diamond), and whether it is caught by
  fishing or brushed out of suspicious blocks. An item that no recipe makes also names the blocks that drop it and
  the mods whose structures hold it in their chests. The pages are read from the loot tables of the pack's mods:
  1,061 items have one. Twilight Forest's **Uncrafting** tab, which opened first on most items, comes after the
  other tabs.
- At the first join after a pack update, one chat line names the installed version, with **[What changed]**, which
  opens that release's page. A new install shows nothing.
- A player's hit no longer hurts a Doggy Talents dog (`all_player_cannot_attack_dog` in
  `config/doggytalents-server.toml`): a sword swing in a fight beside one's own dog, or a friend's, costs it no
  health. Mobs hurt dogs as before.
- Each mod's own wiki or documentation is linked beside its page, in the app's **Pack Guide** and in the
  [mod list](docs/mods.md): 83 of the pack's mods have one.
- Names are in Title Case, as the game writes its own: every quest, chapter and chapter group of the quest book
  ("Somewhere to Put It", "Storage and Travel"), the pack's own advancements, and the groups of the key layout. Only
  the English names change; quest progress is kept, since it goes by each quest's key.

### For Servers

- EMI is on the server in place of Just Enough Items and MezzConfig; the update takes the two old files out. With
  EMI there, its + button moves a recipe's ingredients in one step.
- A new server's first world lets one player in bed skip the night, with CosmioCraft server tools 0.3.6:
  `newWorld.gameRules` has `playersSleepingPercentage=1` by default. A world that exists keeps its rule: there it is
  **playersSleepingPercentage** among the dashboard's **Game Rules**, or `/gamerule playersSleepingPercentage 1`.
- Players' hits do not hurt Doggy Talents dogs on the server either: the update sets `all_player_cannot_attack_dog`
  in `config/doggytalents-server.toml`, unless that value was changed by hand.
- The dashboard's English names are in Title Case: its panels (**Needs Attention**, **Planned Restart**), views
  (**Game Rules**, **New World**), the tables' columns and the orbits among the dimensions (**Mars Orbit**).
- A claim's **Doors**, **Chests**, **Barrels** and **Ender_Chests** exceptions in Open Parties and Claims cover other
  mods' fence gates, wooden chests, barrels and ender chests too. The mod's own list names `#forge:` tags, which no
  block has on NeoForge 1.21; the pack sets the list with `#c:` tags, on the server and in singleplayer worlds.

### For Contributors

- A pack release's run on GitHub leaves out the app's checks on macOS, which held the releases of 1.8.0 and 1.8.1
  while no macOS runner was free. Pull requests, pushes to `main` and the app's release run them.
- [`tools/titles.py`](tools/titles.py) has the Title Case rule for English names. `tools/build-quests.py` fails on a
  quest book name that is not in it, and `tools/check-docs.py` on a heading or a table header of a guide. The
  changelogs' sections read "For Players", "For Servers" and "For Contributors"; the app reads either spelling. The
  tools' tests hold the app's and the dashboard's page names, views, headings and columns to the rule.
- `pack/settings.json` sets two `dependencyOverrides` in players' `config/fml.toml`: TooManyRecipeViewers answers to
  the id `jei` with an older version number than Polymorph and Sophisticated Core ask for. `tools/check-mods.py`
  leaves an overridden demand out, prints it, and fails on an override the set no longer needs.
- [`tools/build-sources.py`](tools/build-sources.py) writes where items come from other than a recipe, from the
  recipes and loot tables of the pack's mods, into the CosmioCraft mod
  (`assets/cosmiocraft/emi/sources.json`), which shows it as pages in EMI. The file is made, never edited:
  `--check` says whether it is out of date, and the `Checks` workflow runs that after the mods are read.
- An entry of `pack/mods.json` takes a `wiki`, the address of the mod's own wiki or documentation.
  `tools/build-release.py` refuses one that isn't a plain https address or that repeats the mod's page.

## [1.8.1] - 2026-12-25

Items are linked in chat by the pack's own mod, from any window that shows them and by name, and the hotbar's frame
is even in the dark look.

### For Players

- Items are linked in chat by the pack's own mod, with the CosmioCraft mod 0.2.13, in place of Quark's item sharing
  (`"Item Sharing"` in `config/quark-common.toml`, now off). **Shift+T** with the cursor over an item links it in any
  window that shows the item's description: an inventory, a chest, a backpack, the recipe book, Just Enough Items'
  list and recipes. An item out of a list need not be had. A **[** in the chat line lists the items whose names fit
  what is typed after it, with their pictures and mods: Tab or a click takes one, the arrow keys move through them.
  A link shows the item's small picture and name; the mouse over it shows the item, a click opens its recipes in
  Just Enough Items, and the other mouse button what it is used in. **Saying hello** (Welcome) names both ways.
- The hotbar's frame is the same from the first slot to the last in the dark look, with the CosmioCraft mod 0.2.13:
  the frame in one blue of the sky, and the frame around the slot in use in the stars' light.

### For Servers

- The server decides what a link shows, with the CosmioCraft mod 0.2.13: an item in a player's own slot is read
  there, as it is, and any other item comes as it is made, without enchantments, wear or a name of its own. Quark's
  item sharing is off on the server too (`"Item Sharing"` in `config/quark-common.toml`).

## [1.8.0] - 2026-12-24

The pack's own dark look for the windows of the game and its mods, in place of Mindful Darkness, items from the mobs
of Northstar's planets, Etched's bard's house in villages again, and five updated mods.

### For Players

- The windows of the game and its mods have the pack's own dark look, with the CosmioCraft mod 0.2.12: the night sky
  with a few stars under a rim of grass, like a face of the pack's block. It reaches the windows and buttons that
  stayed light gray until now (JEI's page arrows, settings and bookmark buttons, Waystones' buttons, the windows of
  mods nobody had listed), since a mod's windows are found by their grays. The tan rows and buttons of the enchanting
  table, the stonecutter, the loom and an anvil's name field are fields of the same sky, and the slot under the mouse
  has a thin light over it in place of a bright square. Mindful Darkness, which darkened the windows until now, is no
  longer in the pack. `"dark": false` in `config/cosmiocraft-look.json` brings the light gray windows back.
- The mobs of Northstar's planets drop items, with the CosmioCraft mod 0.2.12: slime, glowstone dust, titanium and
  tungsten nuggets, raw Martian iron, leather, bones, string and more, each by mob and planet, with a few rare ones
  (a lunar sapphire shard, a broken piece of an iron space suit, an echo shard) for a player's kill. Northstar ships
  its fifteen planet mobs with empty loot tables, so they left nothing.
- Villages build Etched's bard's house again, with the CosmioCraft mod 0.2.12, in plains, deserts, savannas, snow
  and taiga. Etched keeps the house's templates in a folder the game stopped reading in 1.21, so no village has had
  it. Villages that already stand are not changed.
- Updated: ModernFix 5.29.1, KotlinLangForge 2.22.0, Moonlight Lib 3.9.7, Open Together 21.1.3 and, of the optional
  mods, Distant Horizons 3.5.0. With Open Together 21.1.3, an explosion next to a double door or a pair of trapdoors
  moves one of them, not both. Distant Horizons 3.5.0 keeps its far terrain in about a third of the graphics memory
  and draws glass and water see-through.

### For Servers

- On Linux, uninstalling a server that ran as a system service also removes `/tmp/hsperfdata_<account>`, the folder
  Java keeps for the account that ran the dashboard and the updater. It stayed behind, owned by an account that no
  longer existed.

### For Contributors

- A test for the server scripts as a whole, `tools/test-server-install.py`, started by hand on GitHub (**Server
  install test**). On a fresh Linux machine it installs a release as a system service, updates it from the
  dashboard, uninstalls it, and fails when the machine is not what it was before. Its first run found the folder
  above.

## [1.7.0] - 2026-12-24

36 more optional quests, two more kinds of decree on the bounty boards, things of the pack's mods in the world's
chests and in the supply bags, a dark look that reaches more windows, and a search in Just Enough Items that no
longer freezes the game at each join.

### For Players

- The **Tortoise egg** quest says where tortoises lay their eggs, and that an egg drops only when a tool with Silk
  Touch breaks it.
- The dark look reaches more windows: Just Enough Items' recipe window and the recipe views other mods add to it,
  the Curios panel beside the inventory, and the Aether's altar, freezer and incubator. On the Aether's windows the
  labels were light gray on light gray and could not be read. The CosmioCraft app sets this in players' games at
  the update.
- Just Enough Items' search reads names and no longer the text of tooltips. Reading every item's tooltip froze the
  game for 2.0 to 2.8 seconds at each join; without it that step takes 0.3 seconds. The CosmioCraft app 0.7.13 sets
  this in players' games, and a search mode a player chose in JEI's own settings stays.
- Two more kinds of decree for bounty boards, with the CosmioCraft mod 0.2.11. **Cooking** posts jobs for Farmer's
  Delight's dishes, and **Carpentry** for furniture, windows and roofs. The optional quest **95 theses** asks for
  every kind of decree on one board, so it now needs these two as well.
- The **Town crier** quest names kinds of decree the pack has: it named mob hunting and masonry, which no decree
  covers.
- 33 more optional quests for five mods. **Simply Swords**: the runic weapon, the runic forge, the Sword on a
  Stick, four quests on reach and on one-handed and two-handed kinds, and five more collections of unique weapons.
  **Mutant Monsters**: the spider pig, the mutant snow golem, the fire that keeps a mutant zombie down, the creeper
  shard, the Endersoul Hand and a crossbow challenge. **Enderman Overhaul**: the seven special pearls, the three
  hoods and the corrupted shield. **Creeper Overhaul**: the tiny cactus and a hunt for six kinds of creeper.
  **Create: Dragons Plus**: liquid dye, dragon's breath as a fluid, and bulk coloring, ending and enchanting.
- A mutant enderman leaves its **Endersoul Hand** when it dies, with the CosmioCraft mod 0.2.11. Nothing in the
  game gave the item: Mutant Monsters ships an empty loot table for the mutant enderman.
- The **Creeper minion** quest and the **Mutant hunt** say what a broken creeper minion egg does: it leaves
  gunpowder or a creeper shard, and only an egg that lightning has struck explodes. Both said every egg explodes
  like TNT.
- The **large supply bag** and the **treasure bag** hold one more stack, from the pack's mods, with the CosmioCraft
  mod 0.2.11: Create parts, Waystones scrolls, dishes, wine and cheese, fishing hooks, a furnace augment, a
  backpack upgrade and the like. Both bags held only the game's own items.
- 32 quests pay with a thing of their own mod where they paid arrows, torches, golden apples or cooked meat: Biomes
  O' Plenty saplings for its forests, shard torches and roasted underbeans in the Undergarden, dark metal ingots
  from Born in Chaos, bloom berries, echo planks and soul dust in the Otherside, a honey compass and royal jelly
  in the Bumblezone, Waystones warp scrolls, corundum clusters for the beacon quest, and more. A party that had
  claimed one of these rewards can claim the new one.
- Chests in the world can hold things of sixteen mods that no chest held, with the CosmioCraft mod 0.2.11: wine,
  beer and cheese in village houses, outposts and mansions; crops and seeds of Cultural Delights and Rustic Delight
  in village houses and shipwrecks; sea food and fishing hooks in shipwrecks and ocean ruins; End's Delight dishes
  in end cities; Create parts in mineshafts, dungeons and the bases on the Moon and Mars; storage upgrades and
  furnace augments at village smiths; Waystones scrolls and a sleeping bag in strongholds, temples and ruined
  portals; dog treats at butchers and shepherds; ammunition in outposts, mansions and strongholds. One stack, in
  about one chest in four of those kinds, in chunks that generate from then on and chests nobody has opened.
- Five quests say what mods change in the game itself. Two new optional quests in Kitchen and vineyard, **The vat**
  and **The oven**: with Cultural Delights, fermented spider eyes are aged in the vat with vinegar and the game's own
  recipe is gone; apple pie, chocolate pie, sweet berry cheesecake and stuffed potatoes are baked in the oven and no
  longer crafted; pie crust takes wheat and butter. **Squid rings** says that a squid drops whole and its ink sacs
  come from cutting it on the cutting board. **Hive of variety** says that the game's own beehive takes oak planks
  only, and **Woodland mansion** that mansions share their places with illager manors. **In a pickle** names the
  vat.
- Quest texts write **Overworld** with a capital letter throughout, as the game does. Seven texts did not.
- Five quests name what Quark and Supplementaries add to the game's own advancements. **Adventuring time** also asks
  for the glimmering weald; **A balanced diet** for crab legs, enchanted fruit, candy, soap and a lumisene bottle;
  **Monsters hunted** for the forgotten, the foxhound, the wraith and the plunderer; **Two by two** for the crab, the
  foxhound and the shiba; **A furious cocktail** for Resilience. The texts named the vanilla lists alone.
- A new optional quest, **Galleon**, in Supplementaries: the ships that plunderers and pillagers sail on the oceans,
  with the Blast armor trim in their safes.
- Four things that mods lost to a folder name the game no longer reads work again, with the CosmioCraft mod 0.2.11.
  A **tiny skull** (Enderman Overhaul) drops itself when broken; it dropped nothing. Lava beside **Leteos compost**
  (My Nether's Delight) speeds it up as much as it is meant to. Create's hose pulley draws the Bumblezone's **honey**
  and **sugar water** without end from a large body, and sugar water washes items in front of an encased fan.
- Seven **ominous trial spawners** of Dungeons and Taverns, six in its shrine and the shulker boss spawner of its End
  castle, drop potions on players as the mod's other spawners do. They dropped nothing.

### For Servers

- With the server tools 0.3.5, an address counts as a name's own once the player has signed in to EasyAuth, not at
  the join before the password. A player who joins under a known name from a new address and leaves without the
  password adds no address, so the hold (`hold` in the server tools' settings) refuses that address later as it
  should.
- With the server tools 0.3.5, Chunky's pregeneration no longer stays paused after an update: when the last player
  left while the update's lock existed, the tasks stayed paused until the next join and leave.
- A planned restart that other work held back until it was too late (a start or stop, a world job, an update) is
  given up with a Logbook line that says so. It was logged as missed because the dashboard was not running.
- The dashboard waits up to five minutes for the game to confirm a full save before a backup, where it gave up
  after half a minute. A large world on a slow disk can take longer than that.
- The server guide says what the log's `Error sending packet clientbound/minecraft:disconnect` traces are: status
  requests that broke off, mostly from scanners. They concern no player.
- In a window about 1,000 to 1,200 pixels wide, the dashboard's **New world** view shows its game rules whole (the
  column was cut off, with a sideways scroll bar under it), and the Pack panel's list of what an update changes gives
  each file's name a line of its own (a name wrapped over four or five lines beside the kind of change and the size).

### For Contributors

- The guides were read through for wording and order. The privacy guide keeps its sections on the app together,
  before the game's and the server tools'; the players' guide lists the app's pages one by one; the quest guide
  lists what `tools/check-quests.py` fails for; the mods' guide lists the pack's data files by kind. No fact
  changed.
- CONTRIBUTING.md has a section **Keeping faults out**: a fault is fixed together with the check, the accepted
  list, the rule or the look that catches it the next time, with a table of what has gone wrong and what catches
  it now, and the looks in a running game or a browser with when each is due.
- Four standing checks. `tools/check-mods.py` fails for a loot table that a structure piece names and no mod has
  (the chest would be empty; `pack/missing-loot.toml` lists the ones in pieces that never generate), for an ore
  outside the block tag `c:ores`, which the Veinmine enchantment reads, and for a dimension of a mod that no
  `cosmiocraft:own_spawns` file of the CosmioCraft mod keeps to its own mobs. `tools/check-quests.py` fails for a
  quest that asks for an item players get only with a certain tool in hand (a knife, shears, Silk Touch) until
  `pack/quests/tool-drops.toml` names the quest, which it does once the quest's text says so.
- `python tools/check-mods.py old` lists the jars and zips in `downloads/` that nothing reads any more, and
  `old --delete` removes them.
- `mods\scripts\testserver.ps1 -ServerSet` starts the local test server with every mod a CosmioCraft server runs,
  and the CosmioCraft mod's data test reads only the jars that `pack/mods.json` pins.
- `pack/settings.json` takes a new kind of entry in `client_other` and `client_low`, `ini`: one key in one section
  of an INI file. App 0.7.13 sets it; earlier apps leave it out.
- The dashboard's World and Server pages are in parts. Each was one function with everything inside (World 767
  lines, Server 555); now `pages/world.js` and `pages/server.js` keep the page's frame, loading and shared state,
  and each view or panel is a module in `pages/world/` or `pages/server/`. The pages behave as before.
- The dashboard's `Dashboard.java` is in parts too: one class per page beside it (`LogbookPage`, `PlayersPage`,
  `ConsolePage`, `HealthPage`, `WorldPage`, `ServerPage`, each a `DashboardPart`) with what the page shows and does,
  and `Dashboard` keeps the wiring, the timed tasks and what the parts share.
- `tools/check-mods.py` fails for a data file of the server's set in a folder that the game read before 1.21 and no
  longer reads (`loot_tables`, `structures`, `recipes`, `advancements`, `tags/items` and the like), when the set has
  it nowhere under the new name and `pack/unread-data.toml` does not list it. The set has 83 such files; the game
  loses 31, of which the CosmioCraft mod 0.2.11 restores four. CONTRIBUTING.md has the rule.
- The check for loot tables that structure pieces name reads trial spawners too: their rewards and what they drop
  while ominous. It found two more tables that no mod has, 854 names read in all.

## [1.6.5] - 2026-12-24

The quest book opens with Y, three mods for performance join the pack, dimensions keep to their own mobs, 63
containers that were always empty hold loot, and the dashboard's Server page updates the pack.

### For Players

- Noisium is no longer part of the pack, in players' games or on servers. Nobody maintains it, and generating 2,401
  chunks took the pack the same time without it (27.8 chunks a second either way). Worlds are not affected: it added
  no blocks or items, and terrain comes out the same.
- Let's Do Vinery 1.5.7. Grapevine pots placed side by side join into one pot of any shape, which holds six grapes
  for each pot in it. Chorus Wine teleports forward, in the direction of the look. Fixed: Creeper's Crush exploded on
  every tick while its effect lasted and now explodes once, when the effect ends; the Experience effect of Mojang Noir
  gives bonus XP again; a potted dark cherry sapling drops its pot and its sapling; mobs no longer walk into pale
  stems.
- Create's own four keys are in the key list and on the app's Controls page, each on Create's default: Left Alt for
  the schematic tools, Left Ctrl and Left Shift with the scroll wheel, and an Alt key kept for add-ons. They work as
  before.
- Let's Do Foundation 1.1.3 joins the pack as a library: the shared code of the Let's Do mods, which Vinery carried
  inside its own file until now. Tooltips write an item's attributes out, each with its icon, and items that the Let's
  Do mods give a rarity get a framed tooltip. The mod also holds eight gift items that only a code from its authors
  gives (`/letsdo redeem`), and land claims of its own, which the pack keeps off: its claims are Open Parties and
  Claims.
- In a world played alone, Illager Invasion's invoker joins village raids and Moog's mega fortress is off, as on
  servers. The pack made both settings on servers only, so such a world had no invoker and no primal essence for the
  imbuing table, and its Nether had the mega fortress beside Better Fortresses. The fortress setting counts for
  chunks made from now on.
- Five quest texts say what they left out. **Squid rings**, **Roll of elder guardian** and **Stuffed hoglin** (Kitchen
  and vineyard) name the knife: tentacles, the elder guardian slab, and a hoglin's ham and hide drop only when a knife
  makes the kill. **Something's cooking** says that mushroom stew, beetroot soup and rabbit stew come from the cooking
  pot, since the crafting grid no longer makes them. **Looking it up** names Polymorph's button, which chooses between
  results where the same ingredients make more than one thing.
- The quest book opens with **Y**. It was on Alt+J, the most used screen of the pack behind two keys. The minimap's
  settings move from Y to Alt+Y, and showing or hiding the minimap, which was on Alt+Y, is done in those settings.
- Optimized Block Entities 1.3.4 and Ixeris 4.7.1 join players' games. With the first, chests, shulker boxes, signs,
  banners, bells and beds are drawn with the terrain while they stand still: a room of many chests ran at four times
  the frame rate, with the same picture. With the second, the game's window keeps responding while the game is
  busy, as at a join.
- Let Me Despawn 1.26.11.1 joins the pack, with its library Almanac: a mob that picked up an item can despawn again,
  and drops the item when it does. In the game such a mob stays for ever.
- **Saying hello** (Welcome) names Quark's item links: Shift+T with the cursor over an item puts it in chat.
- BSL Shaders 10.1.10 and Solas Shader 3.10, the newer files of two of the shader packs that come with Iris.
- A trident with Loyalty I comes back again. Northstar Structures changes the enchantment for its Medusa sword, and
  with it Loyalty I returned nothing and II and III each worked one level lower, on every trident. CosmioCraft mod
  0.2.10 puts the game's own count back; only the Medusa sword keeps the other.
- Carry On no longer lifts the blocks that hold a place's loot or its fight: Lootr's chests, barrels and shulker
  boxes, trial spawners and vaults, Quark's monster box, the Aether's treasure chest, and Cataclysm's altars and boss
  respawner. A plain monster spawner can still be carried.
- A dimension keeps to its own mobs. In the Aether, the Twilight Forest, the Undergarden, the Bumblezone, the
  Otherside and Northstar's moons and planets, mobs of other mods no longer spawn: Born in Chaos added 45 of its mobs
  to every biome there is, and Creeper Overhaul three creepers to the caves of the Moon and Mars. A wild monster no
  longer follows a player through a portal into those dimensions either, as a creeper did into the Aether. Animals,
  villagers and a monster with a name tag still travel, and mobs from spawners and structures are as before.
- 63 chests, barrels and pots that were always empty hold loot: in When Dungeons Arise's bandit towers, illager fort
  and hall, mushroom houses, giant mushrooms and greenwood towers, Dungeons and Taverns' illager hideout, Towns and
  Towers' forest ruins and two houses, Deep Aether's altar camp and a desert village house of Cataclysm. Their pieces
  named 26 loot tables that no mod has. A container opened before the update stays as it was.
- The Veinmine enchantment also works on Born in Chaos's two infected diamond ores and its dark metal deposit. Every
  other ore of the pack, in every dimension, worked already.
- Almanac's key for its settings is in the key list and on the app's Controls page, not bound: its own default is
  Ctrl+K, and K is the shader switch. The Mods list opens the same settings.

### For Servers

- Two new files on a server, Let Me Despawn and its library Almanac. The updater adds both.
- The dashboard's **Server** page updates the pack. With a newer release, **Show changes** compares it with the server
  and lists the files and settings an update would add, replace, remove or set, and changes nothing. **Update at next
  start** downloads the release while the server runs, to go in at its next start; **Update now** installs it while
  the server is stopped. Both run the release's own updater, the one `update.sh` and `update.bat` run, and show the
  step it is at and, when it stops, its reason; the logbook records the result. **Needs attention** leads to the page
  when a release is out. A system service set up by 1.2.1 or earlier, which lacks the updater's start step, keeps the
  terminal's command on the page.
- The server updater can require a signed release. Once a release lists a public key (`pack/release-keys.json`,
  inside the dashboard's jar), the updater installs a later release only when its `SHA256SUMS` carries a signature by
  that key (`SHA256SUMS.sig`), or is that of a release from before signing, and stops otherwise with nothing changed.
  The key is kept off GitHub, so access to the repository alone no longer publishes a release that servers install.
  No key is listed yet, and updates are checked against `SHA256SUMS` as before; `--from <file>` stays unchecked.
- A new server is set up with compact object headers (`-XX:+UseCompactObjectHeaders` in `user_jvm_args.txt`), a
  standard option of Java 25, which the server needs. The pack's server held 8% less memory in live objects with it
  (1,228 MB instead of 1,330 MB after 1,089 new chunks), with the same start and generation times. An existing
  server keeps its file: adding that line to it and restarting gives the same.
- Let's Do Foundation's land claims are off on a server (`enableClaims = false` in `config/foundation-common.toml`),
  as the mod ships them, so that Open Parties and Claims stays the one claim system. The mod adds the commands
  `/claims` and `/letsdo redeem`.

### For Contributors

- A new check before a release, `tools/check-upkeep.py`, asks Modrinth about every mod in use and lists the ones whose
  project was given up (archived, withdrawn, gone, or unlisted and unchanged for a year), the ones unchanged for a
  year, and files newer than the pinned ones.
- The server updater's code is in parts. `Update.java` keeps the options, the lock and `settings.conf`,
  and each part of an update has a class of its own beside it in `server/dashboard`: `UpdateFetch`, `UpdatePlan`,
  `UpdateApply`, `UpdateChecks`, `UpdateFiles`, `UpdateStartFiles`, `UpdateServer`, `UpdateRollback`, `UpdateOutput`,
  and `UpdateOutside` with `UpdateLive`. Every method moved as it was. The tests of single parts are in
  `UpdatePartsTests`, and whole updates stay in `UpdateTests`.
- `tools/check-mods.py` refuses a setting that `pack/settings.json` makes on servers and not in players' games, or
  with another value there: a world played alone would differ from the server. The settings that mean nothing in a
  game are named in the script (`SERVER_ONLY`).
- `tools/check-mods.py` also finds the data files that two mods ship under one name with different content, of which
  the game keeps one and says nothing: recipes, loot tables, enchantments, world generation. The 96 files of today's
  set are listed by namespace and mods in the new `pack/data-overrides.toml`, each group with what it changes; a
  pair that isn't listed fails the check, and so does a group that no longer replaces anything.
- A new check for the guides, `tools/check-docs.py`, reads every Markdown file and fails when a link leads to a file
  or a heading that isn't there, a path in a code span leads nowhere, a command names a script or an option that
  doesn't exist, or `npm run` names a script the app lacks. CI runs it. Today's 18 documents pass: 93 links, 98 paths
  and 42 commands. CONTRIBUTING.md has a section on the guides.
- A new check for keys, `tools/check-keys.py`, reads the keys a test game of the pack registers (the DevSteps step
  `keys`, which now also logs each key's own default and category) and lists the ones `pack/keybinds.json` leaves
  out and the ones that clash, by where each key works. It runs by hand after mods change, since it needs a game.
- Release signing: `tools/sign-release.py` makes and lists the key (`key new`, `key pin`), signs and publishes a draft
  release (`sign <tag>`, which first builds a pack release again from the tagged commit and compares the two file by
  file), and checks a published one (`verify <tag>`); `tools/ReleaseKey.java` does its Ed25519 work. The release
  workflows leave a release as a draft once `pack/release-keys.json` lists a key. The updater's side is
  `ReleaseKeys.java`, the app's `src/core/release-signature.ts` with `release-keys.ts`, a copy of the list that the
  checks compare. CONTRIBUTING.md has the steps under **Signed releases**.
- The dashboard runs the release's update script as a job of its own (`PackUpdate`). An apply writes its plan as
  JSON to the file that the environment variable `COSMIOCRAFT_REPORT` names (`UpdateReport`), which the Server page
  shows; a release whose updater writes none gives the page its printed lines instead.

## [1.6.4] - 2026-12-23

A player joining no longer freezes the server, the game starts sooner with less memory, and fixes for the server's
dashboard and updater from a review of the whole pack.

### For Players

- A player joining no longer freezes the server for about three seconds. Before, mobs and blocks stood still for
  everyone online while the server read more than 8,000 recipe advancements from the joining player's file. Quark
  unlocks every recipe at login, so they did nothing, and they are no longer loaded (CosmioCraft mod 0.2.9). Recipes
  stay unlocked.
- The game starts sooner and needs about 0.5 GB less memory at every graphics level: item and block models are loaded
  when they are first needed instead of all at the start (ModernFix's `mixin.perf.dynamic_resources`). Low has had
  this since 1.4.5; Medium and High now get it too, set by the CosmioCraft app with the update. In the pack's test
  the start took 61.0 seconds instead of 66.9 (the median of six starts each way) and a world needed 2.0 GB instead
  of 2.6, at the same frame rates. Every item and block model, and pictures of blocks from 13 mods, came out the
  same with and without it.
- The common works board has its title in the game's language. Before, every game showed it in English.
- Updated: ModernFix 5.29.0 and KotlinLangForge 2.21.1. Nothing changes in play. ModernFix's settings file,
  `config/modernfix-mixins.properties`, now lists every option with its description and default; the game
  rewrites it at the first start and keeps the settings that were changed.

### For Servers

- On Linux with a system service, a server that fails at every start stays stopped after five starts in half an
  hour, and the dashboard's **Needs attention** says that it stopped after repeated failed starts. Before, the service
  restarted it every 20 seconds without end, with a crash report each time. `<service>-update` and the dashboard's
  **Start** and **Restart** clear the count first. An installed server gets the limit when the release's installer
  runs again (`docs/server.md`, "Running the installer again").
- A scheduled world backup that fails with an unexpected error counts as failed: **Needs attention** shows it and
  the next try waits a quarter of an hour. Before, the dashboard started it again every minute, pausing the game's
  saving each time, and showed nothing. A world file dated before 1970 no longer causes such an error.
- A tracking run on **Health** that ends in an unexpected error shows as failed and can be started again. Before, it
  stayed in progress until the dashboard restarted.
- The dashboard holds at most 200 connections at once and closes a request that hasn't arrived in full after 30
  seconds. Before, a device on the network could open any number of connections, send a byte on each and hold them
  open, before any sign-in. The limits are in `dashboard.jar`, so every way of starting it has them.
- The updater and the dashboard write `server.properties`, the mods' settings they edit, `dashboard.conf`, a file
  put back by a rollback and the start files as a new file that then takes the old one's place, with its owner and
  permissions. Before, these were written in place, and a power cut or a full disk in that moment left half a file.
- After a power cut during an update, the next update and the dashboard no longer take the update for still
  running. The lock held only a process id, which another program has after a restart of the machine, and stood
  until `cosmiocraft/lock` was removed by hand; it now also holds a line that tells the two apart.
- The dashboard refuses to change a `whitelist.json` it can't read and leaves the file as it is. Before, with the
  server stopped, it took a damaged file for an empty list and wrote back only the new entry.
- The logbook records a console command once it was sent. A command typed while the server was stopped was recorded
  as run.
- The Console page's list of earlier commands is removed from the browser at sign-out, and a damaged list there no
  longer stops the page from opening.
- The calendars for a planned restart and the history start take their limits from the present each time they open.
  Before, a Server page left open kept the limits from when it was opened.
- An internal error answers a request without a sign-in with no detail; the dashboard's log has it. A signed-in page
  shows the detail as before.
- The dashboard asks systemd for the service's state at most every two seconds and adds up each update backup's size
  at most once a minute. Before, each refresh of a page did both.
- As root, the installer and the uninstaller also refuse a release that a group can write to, unless the group is
  root's or the one named after the account that runs `sudo`. Before, they refused files of another account and files
  every account can write, and accepted a release that a shared group such as `users` could change.
- A player's file in `world/advancements/` loses its recipe entries, which are most of the file, at the first save
  after the player's next join, and the log says how many were left out. The server's start log names the number of
  advancements it doesn't load. With Quark's Automatic Recipe Unlock or its "Filter Recipe Advancements" switched
  off in `config/quark-common.toml`, recipe advancements load as before.
- The update files Veinminer downloaded into `config/Veinminer/update/` under an earlier pack are removed when the
  server or the game starts (CosmioCraft mod 0.2.9). Nothing used them.
- The dashboard's **Health** page has a **Joins** list: each join of the last 24 hours with the longest tick around
  it and the time its login step took on the server thread, and the worst of them in the list's head. A tick of a
  second or more is marked. CosmioCraft server tools 0.3.4 times each join and writes it as a `join-time` event
  (`mods/cosmiocraft_server/docs/server-files.md`).
- The dashboard in a window about as wide as a small laptop's screen (1024 to 1340 pixels): a backup's row on **World**
  is one line, so the list shows several backups where it showed one, and the world's facts stand in three columns.
  The whitelist's rows on **Players** are one line. In a window under 1200 pixels the records and the quest progress
  stand under the whitelist, a backup's row leaves out who made it, and a line on **Console** has more room beside a
  shorter source column.
- A backup's **Kept** cell on **World** is a check box, in place of the **Keep** and **Stop keeping** buttons. A backup
  older than a week shows its date as "Dec 10, 3:00 AM".
- The dashboard's password can be changed on the page: **Dashboard password** in the Server page's **Dashboard** view
  shows when it was last changed, and **Change** asks for the current password and the new one twice. The change ends
  every other signed-in session and is in the logbook. A wrong current password counts as a wrong sign-in from that
  address does. Before, only the `password` command in a terminal on the server changed it. In a window under 1200
  pixels wide the view's panels stand one under the other.

## [1.6.3] - 2026-12-21

Updated mods with fixes for crashes and for lost or doubled items and mobs, and fixes for the server's dashboard.

### For Players

- 41 mods updated. The fixes that matter most in play:
  - Carry On: placing a carried block no longer crashes with mods that hook into placing, picking up a part of a
    multipart mob no longer doubles the mob, and stairs face the way they were placed.
  - Friends&Foes: no crash when a citadel generates in the Nether, or with a zombie horse trap on a server.
  - Sophisticated Storage, Core and Backpacks: machines no longer double the contents of storage that drops packed,
    crafting upgrades no longer leave empty results, magnet upgrades count all the experience of merged orbs, and
    closed storage screens no longer hold on to memory.
  - AmbientSounds: no crash when entering the Nether.
  - Supplementaries, Amendments and Moonlight: pulleys, pistons and the saving of blocks' contents fixed, and rare
    crashes.
  - Lootr: opened loot barrels look opened.
  - The Undergarden: no crash from cloggrum buckets with some other mods' fluids.
  - Distant Horizons (an extra): corrupted far terrain is deleted and built again, and far terrain loads faster.
  - Polymorph (a beta): a crafting grid filled from JEI makes the recipe picked in JEI again, when two recipes share
    the same ingredients. In 1.6.2 that part never loaded.
  - Simple Voice Chat (a beta): joining a group from another group no longer leaves the groups shown wrong, and bad
    data from a player no longer drops them from voice chat.
  - FTB Quests: the quest book shows a quest's prerequisites and the quests after it in side panels, and the pinned
    quests list can be moved while the book is open.
- New in some mods:
  - Joy of Painting 3.0: canvases in every painting size, painting straight on a wall, redo, and shortcuts that can be
    changed in its painting screen.
  - Daffa's Arsenal 4.0: the AKS-74U and a reworked AK47 family. Guns already made stay.
  - Cultural Delights: the oven works without a heat source below it, like Farmer's Delight's stove.
  - Ping Wheel: pinging a ping again keeps it from fading.

### For Servers

- The dashboard reads a player's chat as chat only. Chat that reads like a refused login no longer shows as one with
  the address it names, chat that reads like Chunky's progress no longer changes the pregeneration shown, and such a
  line with a very long number no longer stops the dashboard from starting.
- **Start** is refused while the server is still starting, so a second click or a second tab can't start it twice.
- An error inside the dashboard shows on the page as an error. Before, the page showed the server as unreachable.
- A world folder that is a link to another folder, on another disk for example, is backed up with what it holds, by
  the dashboard and by the updater. Before, such a backup held only the server's settings.
- A blank `BACKUP_DIR` in `cosmiocraft/settings.conf` is the default backup folder for the dashboard too. Before, the
  dashboard put the world's backups in the server folder, inside the world itself.
- Backups marked to keep stay marked while their folder is away, such as a backup disk that is not mounted.
- A planned restart is skipped only when the server reads as stopped three times in a row: one slow answer under
  heavy lag no longer skips it.
- An update run while the server is stopped changes nothing when the server was started during its downloads. It
  stops with a message, and run again it waits for the server's next start.

## [1.6.2] - 2026-12-21

A loading screen that shows the game is still working, and what other players are doing.

### For Players

- The loading screen has a turning ring of squares, so a game that is still loading is told apart from a stuck one,
  and a note to leave the mouse and keyboard alone until loading ends. Its progress line and the note show from the
  start of the first load.
- The game's window has the pack's icon in the taskbar, in place of the game's grass block.
- **What Are They Up To** shows what other players are doing: typing, looking at a screen such as their inventory or a
  chest, or idle and asleep, with "Zz" in the player list. Each player can turn off what their game shares in the
  mod's settings. Its library CoroUtil comes with it.

### For Servers

- What Are They Up To and CoroUtil are new on the server too: the server passes each player's state on to the others.
- A server without a `server-icon.png` of its own shows the pack's icon in the server list. A server's own icon stays,
  and the **Server list** section of the dashboard's **Server** page still replaces it.

## [1.6.1] - 2026-12-20

The pack's new icon and name, and ambient sounds that suit each dimension.

### For Players

- A new icon and name for the pack: a grass block whose sides are the night sky, and "CosmioCraft" in pixel letters
  with a grass top, in the game's menus and loading screen and, with app 0.7.9, in the app.
- No birds or crickets in the Undergarden: AmbientSounds now leaves it and the Bumblezone to their own ambient sounds,
  and the Otherside has the deep dark's drone and dripping water.

### For Servers

- The dashboard's tab shows the pack's new icon.

## [1.6.0] - 2026-12-20

The pack's own main menu, pause menu and loading screen, and twelve new mods for exploring.

### For Players

- The pack has its own main menu, pause menu and loading screen: the Moon base behind a dark band with the pack's
  name and the buttons. The other menus show the Moon turning behind them, and every button and slider is dark. Buttons
  that other mods add to the main menu and the pause menu are left out.
- Mindful Darkness gives inventories, containers and mod windows a dark look.
- The app turns on two resource packs that come with mods: Cultural Delights' models for beans on Supplementaries'
  ropes and sticks, which have none without it, and ATMOSPHERICS' sun and clouds. A pack the player turns off stays off,
  and the player's own resource packs stay as they are. This needs app 0.7.8. NeoForge's first loading window is dark.
- The title screen no longer shows the server's status line and its Join button. The multiplayer list and the app's
  Home show the server.
- Twelve new mods for exploring, with two libraries:
  - Moog's Voyager Structures, Moog's Ocean Structures, Moog's Nether Structures and Moog's End Structures add
    landmarks, ships, temples and towers to every dimension. Their mega fortress is turned off, since the Nether
    already has Better Fortresses.
  - Bygone Nether adds piglin manors, catacombs, bunkers, citadels and portlets to the Nether's biomes.
  - Better Archeology adds dig sites with artifact shards and fossils, the archeology table and three enchantments.
  - Illager Invasion adds forts, a labyrinth, towers and huts with new illagers, platinum, the hallowed gem and the
    imbuing table. Its invoker joins village raids in this pack, since no structure has one and the imbuing table
    needs its primal essence.
  - Mutant Monsters adds mutant zombies, skeletons, creepers and endermen, Chemical X and their gear.
  - Creeper Overhaul and Enderman Overhaul give biomes their own creepers and endermen.
  - More Armor Trims adds thirteen armor trim templates. Witness is in woodland mansion chests and Myth in trail ruins.
  - Structure Layout Optimizer makes structures with many pieces faster to generate.
- A new quest chapter, **Finds and digs**, in the exploration group, with 21 quests for Moog's landmarks, the sea
  floor and Better Archeology, and new quests in Structures, The Nether, The End, Gear and combat, Wildlife and
  Collections for the other mods.
- The creeper, enderman and illager hunts count every kind: the biome creepers and endermen, and every illager,
  among them Illager Invasion's. The pillager hunt is now **Wanted: illagers**. A new hunt, **Mutant hunt**, asks for
  two mutants. Partial progress on the three changed hunts starts over.
- Two quest texts corrected: **Resonarium** armor absorbs a quarter of a hit per piece and isn't quieter than other
  armor, and **Rocket fuel** names liquid hydrocarbons as the fuel with the most energy. Methane can't be obtained.

### For Servers

- The CosmioCraft mod is 0.2.6, and the new exploration mods run on both sides, so a game on 1.6.0 joins once the
  server runs 1.6.0 too. A world made before keeps working; the new structures appear in land generated after the
  update.

## [1.5.4] - 2026-12-20

Leaving a world no longer hangs on "Saving world", and each of Northstar's planets has its own sky.

### For Players

- Leaving a world right after fast travel over new land no longer hangs on "Saving world". Before, the game could wait
  forever for land it was still generating, and ending it there lost what had changed in the world since its last save.
- The worlds of other mods have their own skies again: the Moon has its stars and the Earth, and the Aether and the
  Twilight Forest have their own. The Overworld's night sky shows Northstar's planets again, and the sky turns dark with
  stars while a rocket leaves.
- The six shader packs draw each of Northstar's worlds as what it is. The Moon, Mercury and the orbits have a black sky
  with stars, no haze, no clouds and no moon; Mars and Venus have their own sky colors. Before, the packs drew all of
  them as the Overworld.
- The sun stands in the sky of Northstar's worlds. Rain and storms no longer reach the Moon, Mercury and the orbits, and
  AmbientSounds is silent there.

### For Servers

- The CosmioCraft mod is 0.2.5. Both sides need the same file, so a game on 1.5.4 joins once the server runs 1.5.4 too.
- The same fix applies to a server that stops while it generates land, since it runs the same code.

## [1.5.3] - 2026-12-16

The items shown on barrels are no longer black at Low graphics.

### For Players

- The items shown on Sophisticated Storage's barrels have their colors with **Smooth Lighting** off, which is how the
  Low graphics level sets it. Before, they were black on barrels facing east, west, up or down.

### For Servers

- The CosmioCraft mod is 0.2.4. Both sides need the same file, so a game on 1.5.3 joins once the server runs 1.5.3 too.

## [1.5.2] - 2026-12-16

A dashboard that works on a phone, and fixes found in a review of its pages.

### For Players

- Nothing changes in the game: the mods, quests, keys and settings are those of 1.5.1.

### For Servers

- The dashboard on a phone: all six pages are in view and stay at the top while the page scrolls, and buttons and
  fields have the size a finger needs. The language and **Sign out** are at the end of the page. Player lists, records
  and tables no longer run past the edge.
- Players: the line that adds a player is part of the **Whitelist** panel, above the list. Records show a day instead
  of a day and time.
- While the server starts or stops, the dashboard reads its state again after a moment, as it was meant to. Before,
  the old state could stay on the page for a while.
- Health: a crash report that was closed stays closed. It opened again the next time the page read its data.
- World: when the page cannot load, its head no longer says that it is loading.
- Server: **Save** for the server list's message is available once the message has changed.
- In Spanish, days and seconds are written "4d" and "12s" instead of "4dd." and "12seg.".
- The chosen view, check boxes, options and chosen rows are marked as in the CosmioCraft app: a green square, a square
  that fills, and a lit row.
- An opened row, form or report unfolds, and the green square moves to the chosen page or view. With reduced motion set
  in the system, both change at once.

## [1.5.1] - 2026-12-16

Every quest and advancement checked against the game, and fixes for the server and its dashboard.

### For Players

- The quest about Quark's variant picker (R) and its key on **Controls** say how to get full blocks again. A picked
  variant, such as stairs, stays for every block; a quick tap of R goes back to the full block.
- The notes of the keys on **Controls** start with a capital letter, in every language that has them.
- **Quests that could not be finished** can be now:
  - "Matrix enchanting", which "Ancient tomes" and "Color runes" wait for, asks for Quark's enchanting table to be
    opened. It asked for an item the game never gives.
  - "A weapon with a name" counts any of Simply Swords' unique weapons. It wanted a runic tablet.
  - "Hajimemashite, buddy" also gives the doggy charm that "Ah, what a fright" needs. Nothing else in the game does.
- The quests for Nature's Compass and the Explorer's Compass ask for those two compasses. A plain compass was enough.
- Every quest that follows an advancement says what it asks for; 86 of them showed only its name. The texts of 23 more
  quests are corrected where they left out a condition or had it wrong, such as how a visit to the Umvuthana grove
  counts.
- Seven quests open at the right point: the Valkyrie lance after the bronze dungeon, the clawdian after the Acropolis,
  the ender golem after the ruined citadel, the Spider Queen after the toxic lair, Lord Pumpkinhead after the
  transmuting elixir, the rainbow armor after the color runes, and the sniffer egg from the start.
- The cartographers of Dungeons and Taverns' taverns offer their quest maps after the first trade, and When Dungeons
  Arise's fishing hut and Thornborn Towers have their advancements again.

### For Servers

- The dashboard's World page shows the next backup only while the server runs, when backups are made. With the server
  stopped it showed the current time.
- A backup whose connection to the game breaks off turns the world's saving on again, with several tries. Before, the
  game could go on without saving the world until its next stop.
- A restore or a new world that fails and cannot put the world's folder back says where the folder is and leaves the
  server stopped. Before, the server started and made a new, empty world in its place.
- An update that finds another one at work leaves that one's downloaded files alone.
- **Back up now** and the server list's message wait while the server starts or stops, as the settings do.
- The uninstaller finds a world whose name has special characters (`Lets Go!`) and asks whether to keep it. Before, it
  was deleted without that question. It looks for a running server and a running update again right before it deletes
  anything, and removes the copies of `server.properties` and the server icon with the other backups.
- World backups and restored settings, which hold the RCON password, are readable only by the server's account.
- On the Players page and between pages, a page that loads slowly no longer goes on in the background after another
  one is opened.
- The dashboard says **Stopping** while a server with a system service stops, names the server's state on the Health
  page, and says that a setting waits for the next start when CosmioCraft server tools is not running.

## [1.5.0] - 2026-12-15

The Twilight Forest, a key layout checked again from end to end, and server settings in the dashboard.

### For Players

- **The Twilight Forest** joins the pack: a forest dimension with its own bosses, each opening the way to the next, and
  a portal made from a pool of water ringed with flowers and a diamond. Its bosses drop more of what the next step
  needs when several players fight together. No new world is needed.
- A quest chapter with 46 quests follows it from the portal to the final castle, and its bosses, mobs and finds are
  also in Boss rematches, Bounties, Supply runs and Collections.
- It needs app 0.7.5 or later, which downloads the mod from its team's own site. Update the app first, then the pack.
- **Keys:** every key in the layout was checked against every other, and these changed:
  - Create's toolbox wheel opens with `[`. It was on Left Alt, so near a toolbox no Alt + key shortcut worked.
  - Doors, chests and other blocks can be used with a gun in hand: `\`. The key wasn't set, and the game showed "Not
    bound" at every door.
  - Scope magnification on guns that have it: F6, which wasn't set.
  - The Bumblezone's beehemoth flies down with Left Ctrl instead of Caps Lock, which left capitals on in the chat.
  - The Traveller's Goggles and Belt of the Twilight Forest use `.`, `,`, `;` and Alt+`.`.
- Holding R with a block in hand picks the variant it is placed as, as its quest says: Quark ships that feature switched
  off, and the pack now switches it on.

### For Servers

- **Server settings in the dashboard:** the Server page has a Settings view with PvP, difficulty, the player limit, game
  mode, spawn protection, view distance and more. Changes are in use at once, without a restart (CosmioCraft server
  tools 0.3.2).
- The update sets three values on the server that only players' games had: the Aether's message with links after a boss
  fight is off, its wrong-tool hint shows above the hotbar instead of in the chat, and Quark's own double doors stay off
  in favor of Open Together's.

## [1.4.5] - 2026-12-15

A smoother game for everyone, and a lighter Low graphics level.

### For Players

- A short hitch every two seconds is gone. The CosmioCraft mod measured the game's processor use on the thread that
  draws the frames, which took about 30 ms on Windows; CosmioCraft mod 0.2.2 does it in a fraction of a millisecond.
- **Low graphics** (app 0.7.3 and later) now also thins out the weather, turns off haze, fireflies and other particles
  in the air, and loads models only when they are needed. In a test with 4 GB for the game, the frame rate rose by about
  a sixth, the game needed about 0.5 GB less memory, and it started about 10 seconds sooner. Medium and High are as
  before.
- Update the app first, then the pack. After an update with an older app, **Extras & graphics** offers **Apply** for
  Low.
- Session files, which the app's performance check reads, count every freeze by its cause.
- A 1.4.4 game updates in the app before it joins a 1.4.5 server, since the server compares the mods both sides need.

### For Servers

- No "a background task failed" in the log when the server stops with players online (CosmioCraft server tools 0.3.1).

## [1.4.4] - 2026-12-15

Shader packs that can be applied on a server, and the server dashboard in twelve languages.

### For Players

- Applying a shader pack no longer ends in "Timed out" on a server. The game stands still while the shaders build, and
  a server dropped a player whose game was silent for 15 seconds; the CosmioCraft mod 0.2.1 keeps answering.
- A 1.4.3 game updates in the app before it joins a 1.4.4 server, since the server compares the mods both sides need.

### For Servers

- The dashboard is in all twelve languages again: the texts of its redesign were in English and Spanish only.
- **Logbook:** adding a refused player to the whitelist offers an offline account only on a server with EasyAuth.
  Without it, that choice ended in "EasyAuth is not installed on the server".
- In a narrow window, a backup's buttons stay inside the list in every language, and a player's name stays on one line.

## [1.4.3] - 2026-12-15

Push-to-talk at its full range, keys that stay out of the way while text is written, JEI's recipe transfer on servers,
a performance check that finds freezes and their cause, and a redesigned server dashboard.

### For Players

- Push-to-talk (Z) speaks at the voice chat's full range, 48 blocks. Simple Voice Chat ignored the Alt in Alt+Z, the
  whisper key, so every Z was a whisper and reached 24. Alt+Z still whispers.
- Keys that write text don't act while text is written in the chat, a sign, a book or a text field: Z doesn't speak, B
  doesn't open a backpack in an anvil's name, and Delete no longer deletes the item under the mouse while JEI's search
  is in use. With an inventory open and no text field in use, they work as before.
- Announcements such as "Server stop in 10 seconds" fit the window, whatever its size.
- Dropping an item with Q no longer opens the quiver's choice of arrows, which is on Alt+Q.
- JEI's **+**, which moves a recipe's items into the crafting table, works on servers.
- The CosmioCraft mod is 0.2.0. With it and app 0.7.0, the performance check names freezes with their likely cause and
  the mod they point to, has a fixed test of one minute whose results can be compared, and lists everything else it
  finds, such as little free memory or a game on the weaker of two graphics cards.
- A 1.4.2 game updates in the app before it joins a 1.4.3 server, since the server compares the mods both sides need.

### For Servers

- JEI and MezzConfig, the library it needs, are now on the server too. The updater adds both.
- CosmioCraft server tools are 0.3.0. The server always exits when it stops: an RCON command that arrived in its last
  moments, such as the dashboard asking who is online, could keep it from ever exiting, with the world already saved.
- The dashboard is redesigned. Every action is a button, figures are labeled values, and lists, dates and times have
  pickers of their own. Its newer texts are in English and Spanish only for now.
- **World:** one list of the dashboard's and the updater's backups, each of which can be restored, downloaded, kept or
  deleted, with the schedule and the number kept set on the page. Every game rule, those of mods included, shows its
  default and can be changed or reset. The check of the biomes around a new world's spawn is gone.
- **Players:** the whitelist turns on and off there, and the page follows who joins and leaves by itself.
- **Logbook:** items under Needs attention can be dismissed, and kicks and bans keep their reason.
- **Server** has two views, the game server and the dashboard, and shows the pack's versions, which were on Health.
- The console no longer fills with "Luna Warm anchor scan skipped", a line Northstar Structures wrote every 10 seconds.
- The updater's pruning (`KEEP_BACKUPS`) leaves backups marked to keep, and counts only the others.

## [1.4.2] - 2026-12-14

Everything in twelve languages except the server dashboard's newer texts, zoom on C, no key that needs a mouse with
side buttons, and a trash slot that a stray T no longer hides.

### For Players

- The texts that were in English and Spanish only are in the other ten languages too: German, French, Italian,
  Polish, Brazilian Portuguese, Turkish, Russian, Simplified Chinese, Japanese and Korean. That covers the quest book
  (about 290 texts in each), the app (0.6.1), the crash advice, the key layout's names, lines and notes, and both
  CosmioCraft mods. The server dashboard's newer texts are still in English and Spanish only.
- Zoom (Ok Zoomer, an optional extra) is on C, Ok Zoomer's own key, and no key needs a mouse with side buttons. Zoom
  and a gun's melee strike did.
- The weapon abilities (Cataclysm, Simply Swords) and a gun's fire mode move from C to G, and Simply Swords' off-hand
  ability from Alt+C to Alt+G. A gun's melee strike is on Alt+N. A gun's attachments stay on Alt+C, which no longer
  switches the fire mode as well.
- The Curios slots move from G to Alt+H, beside the Accessories slots on H. The voice chat's groups, hidden icons and
  off switch have no key of their own anymore: all three are in the voice chat menu (V).
- A key a player changed stays as it is.
- The trash slot's show and hide key is Ctrl+T in inventory screens. On T alone, a press in the inventory hid the
  slot, which then looked missing. A slot hidden that way comes back with Ctrl+T.

### For Servers

- Two updates that find the same stale lock at once (left by a killed update) no longer both take it over: one at a
  time does, through `cosmiocraft/lock.takeover`, in the updater, `install.sh` and the Windows scripts.
- Work folders that a killed update left go at the next update: this server's own at once, and those in the
  system's temporary folder (now named `cosmiocraft-update-*`) once a day old.
- On Windows, `start.bat` starts the game with the checked Java when its folder has letters outside the console's
  code page (an accented user name, for example). It reads `java.txt` through `cosmiocraft\java-path.bat`, as UTF-8.
- On Windows, `dashboard.bat password` and `dashboard.bat setup` work while the dashboard runs, and no longer
  overwrite the running dashboard's copy of its program; a second `dashboard.bat` says the dashboard already runs.
- With a system service, an update at the service's start whose backup folder (`BACKUP_DIR`, changed since the
  install) the service may not write says so and what gives it access, and an update that waits for that start
  warns about it beforehand.

## [1.4.1] - 2026-12-14

Server commands: operators run the dashboard's work from the game and the server console with `/cosmiocraft`, and
every stop and restart counts down in each player's language.

### For Players

- Before a stop or a restart, players see a countdown in their own language, as a title and a chat line: 10 and 5
  minutes, 1 minute, 30 and 10 seconds before, and the time left at once when the warning is shorter. A stop or
  restart that is canceled says so. Before, only a planned restart showed titles, and other stops and restarts had
  an English chat line.
- The app's Help page names a shader crash on a built-in graphics chip only when shaders were on and the game ran on
  that chip. Before, any crash on a computer whose built-in chip was listed (a laptop with a second graphics card
  too) read as one, out-of-memory crashes included, and its fix replaced "give the game more memory".
- A hand-added mod counts as the cause of a crash only when the crash names its jar outside the crash report's list
  of every loaded mod. Before, any crash with a hand-added jar in the mods folder read as caused by it.
- The names of the pack's keys and key groups, and the keys' notes, are in Spanish too, and the app's Controls page
  shows them when the app is in Spanish, from app 0.6.0 on. Before, only the line on what each key does was in
  Spanish.
- The CosmioCraft mod is 0.1.2: a later Veinminer that changes its update check no longer stops the game at start,
  and on Windows a session file another program holds open for a moment is written again after a short wait instead
  of failing. A 1.4.0 game updates in the app before it joins a 1.4.1 server, since the server compares the mods both
  sides need.

### For Servers

- `/cosmiocraft` commands for operators (permission level 3), in the game, on the server console and over RCON:
  `status`, `restart` (after the warning, `in 1h30m` or `at 04:00`, and `restart cancel`), `stop` and `stop cancel`,
  `backup`, `backups`, `keep` and `unkeep`, `restore <backup> confirm`, `maintenance on|off`, `update` and `logbook`.
  The server dashboard carries them out with the same checks as its pages, one at a time in the order typed, and its
  logbook records who asked (a name in game, the server console or RCON). They need the dashboard running;
  `/cosmiocraft` alone lists them.
- The dashboard leaves the countdown to CosmioCraft server tools 0.2.0 and later; with an older mod or none, it keeps
  its English chat warning.
- A stop or restart canceled on the dashboard's page, or by a command, has ended when the answer comes, so the
  next start, stop or restart is not refused as one in progress.
- The dashboard's titles no longer draw "fi" as one letter, as the app's don't.
- On Windows, the updater and the dashboard work when the server folder or the user name has letters outside the
  code page Windows uses for programs that are not Unicode (Cyrillic or Chinese on a PC set to English, for
  example): Java received such paths with "?" in place of those letters, and the update stopped. The updater's copy
  of its program is kept in `cosmiocraft\updater-<id>` instead of the user's temporary folder, and a copy left by a
  window closed part-way goes a day later.
- On Windows, an update for a server that is still starting (its world not loaded yet) waits for the next start, as
  one for a running server does. Before, it could replace mods under the starting game.
- On Linux and macOS, the dashboard's setup writes `server.properties`, which holds the RCON password, readable by
  its owner only, and keeps the file's owner when root runs it. A folder the installer makes for a system service is
  closed to other accounts.
- A system service whose server folder has a space in its path starts: the installer quotes the folder in the
  service's settings. A folder or Java path with `%`, `$`, `"` or `\`, which systemd reads as its own syntax, is
  refused before anything changes.
- On Windows, the installer works when started from PowerShell 7. Before, it ran its later steps with a
  `powershell.exe` that PowerShell 7 doesn't have.
- A system service has `<service>-uninstall`, root's command to remove the server, which runs a copy of the
  uninstaller that only root can change. As root, `install.sh` and `uninstall.sh` run only from a release that no
  other account can change, such as one unpacked as root. Before, root ran them from the server folder, which belongs
  to the server's account, so that account could change what root ran. The updater's notes on running the installer
  as root point to the release's page.
- An update checks the free space before its first download: the downloads and the world's backup, with 512 MB to
  spare, on whichever disks they go to. An update that waits for the server's start checks the world's backup again
  then. The dashboard's world backup checks for the world's size and 256 MB before it pauses saving. Before, a full
  disk stopped them part-way, and a download read as a network problem.
- A download stops once it is larger than the size the release lists (256 MB for the NeoForge installer and a
  release's archive, which have none listed), instead of filling the disk before its checksum fails.
- An update's backup folder that an update left without its manifest (killed while it copied the world) goes with
  the next update's clean-up and with the uninstall: it now names its server from the start. A dashboard world
  backup's `.part` file, left by a backup that was killed, goes with the next backup's clean-up once it is an hour
  old.
- The dashboard's buttons, links, text fields and status squares come from the app's own style file, so the two
  match. Its links (Sign out, Cancel, Retry and the rest) use the page's typeface instead of the browser's, and its
  text fields and lists have the app's stronger edge.
- CosmioCraft server tools 0.2.0 and the CosmioCraft mod 0.1.2.
- The server updater is part of the dashboard's program (`dashboard.jar`): one updater for Linux, macOS and Windows
  in place of two scripts. `update.sh`, `update.bat`, `<service>-update` and the start step find Java and run it,
  with the same options as before, and the files in `cosmiocraft/` keep their form, so an update to this release
  and a rollback from it work as before.
- Whether the server runs is decided the same way on every system: the world's `session.lock` is held, or a Java
  program works in the server folder, or, on Windows, the game's log is open. Before, Windows looked only at the
  lock, and Linux and macOS only at the programs.
- Linux and macOS servers no longer need curl or wget, `sha256sum` or `shasum`, or diff: Java downloads and checks
  the files. A download is tried three times, and a mod's file name is checked the same way on every system.
- An uninstaller: `cosmiocraft/release/server/uninstall.sh` (Linux and macOS, as root with a system service) and
  `uninstall.ps1` (Windows), run from the server folder. It asks whether to keep the world and the backups (kept by
  default), lists what it deletes and asks once more, then deletes the server folder's contents. With a system
  service it also stops and removes what the installer made outside the folder: the services and their socket, the
  start step, the polkit rule, the commands in `/usr/local/sbin`, and, after asking, the account the installer made.
  A service, command or account that was there before the install stays. The installer now records what it made in
  `/var/lib/cosmiocraft/<service>.installed`; older installs are recognized by the installer's own files.
- `start.sh` and `start.bat` start the game with the Java the updater checked (named in `cosmiocraft/java.txt`)
  rather than the first one on the system's PATH, which may be older than the server needs.
- The installer's lock holds its process id like the updater's, so a lock left by an install that was stopped
  part-way is taken over by the next install or update instead of blocking it.
- The installer keeps the newest `KEEP_BACKUPS` copies of each file it replaced, like the updater's backups.
- On a terminal, the installer, updater and uninstaller show steps in cyan, warnings in yellow and stops in red on
  every system (none with `NO_COLOR` set), and the updater shows how far each download and the world's backup are on
  one line. In a file or a log, the lines stay plain.
- The installers' questions and notes are worded plainly ("Agree to the EULA?", "op <player name>").
- The dashboard's program carries the SIL Open Font License of its three typefaces beside them, as the license asks.
- Dashboard security:
  - A password set with the password command ends the running dashboard's sessions too. Before, they stayed valid
    until the dashboard restarted, and could be written back to the sessions file.
  - Sign-ins have a limit across all addresses: past 50 wrong passwords in an hour, every address waits. An IPv6
    device counts by its /64 network, since it can pick any address in it.
  - A world backup and a start, stop or restart never run together, so a backup never reads region files that the
    game is saving on its way down or starting up with. A planned restart waits for a running backup to end.
  - A start, stop or restart command that hangs ends at its time limit; before, it could keep the Server page busy
    until the dashboard restarted.
  - The logbook's Approve button for a held login names the address it shows, so a later attempt with the same name
    from another address is never the one let in. A name held from two addresses shows both.
  - A `/cosmiocraft` command the dashboard takes more than eight seconds after it was typed is not run: the server
    mod has told the asker by then that nobody took it. Before, such a command could still run up to a minute later.
- A step that fails unexpectedly stops the installer, updater or uninstaller with a `STOPPED:` line naming what
  failed and where, on every system, rather than ending without a word (bash) or with PowerShell's error block. Run
  from the repository instead of a release, they say so.

## [1.4.0] - 2026-12-14

Double doors that open together, also by redstone, and fixes for clouds drawn twice with shaders and for texts that
named the wrong zoom key and a ping wheel that doesn't exist.

### For Players

- New mod: Open Together. Matching doors, trapdoors and fence gates side by side open and close together, by hand
  and by redstone, so one button, lever or pressure plate opens both halves of a double door, iron doors included.
  Quark's own double door opening, which worked by hand only, is off. Open Together's key, which turns it off and
  back on, has no key by default.
- With shaders on, the sky shows one kind of cloud, the shader pack's. Better Clouds drew its clouds over BSL's own
  (the other shader packs turn the game's clouds off, BSL doesn't); it now draws them only with shaders off, through
  its Iris Support setting, which the app turns off at the next update.
- The loading screen tip and the key list no longer promise a ping wheel: Ping Wheel has none, and a held ping key
  (X) repeats the ping. Holding the player list key (Tab) shows who placed each ping.
- Ok Zoomer's description in the app names its key, the mouse's back side button, instead of C, which belongs to the
  weapon abilities.
- The CosmioCraft mod is 0.1.1: the new ping tip, and the Kotlin libraries no longer show as missing in the game's
  log, session files and crash reports. A 1.3.x game updates in the app before it joins a 1.4.0 server, since the
  server compares the mods both sides need.

### For Servers

- The server gets Open Together, Puzzles Lib (which it needs) and the CosmioCraft mod 0.1.1.

## [1.3.1] - 2026-12-13

A fix for the Linux server installer. The mods, the quest book and the settings are the same as in 1.3.0.

### For Servers

- The Linux installer (`install.sh`) no longer stops with "CHANGED: unbound variable" on a server set up as a system
  service. 1.3.0's installer stopped right after it wrote the service's start step: on a new server before the pack
  was installed, on an existing one before the dashboard's service was brought up to date. 1.3.1's installer, run
  again, finishes either. Windows, and Linux and macOS servers without a system service, were not affected.

## [1.3.0] - 2026-12-13

The pack's own two mods, the quest book in twelve languages, guns, two new dimensions and more new mods and chapters,
shader packs that come with Iris, and server updates that go in at the next start instead of stopping the server.

### For Players

- The pack has two mods of its own, CosmioCraft and CosmioCraft server tools (on the server only). CosmioCraft
  holds the mission log the new quests use, the loading screen tips, a line on the title screen about the server,
  the reason on screen when a server refuses a game of another pack version, and the fixes for other mods below;
  the server tools give the dashboard and the app facts only the game holds.
- The quest book is in the pack's twelve languages: English, Spanish, German, French, Italian, Polish, Brazilian
  Portuguese (also shown for European Portuguese), Turkish, Russian, Japanese, Korean and Simplified Chinese. A text a
  language lacks shows in English.
- A new chapter, Neighbors, in the Home life group: shops, mail, presents and waypoints shared between bases.
- A new chapter, Common works: repeatable hand-ins, each with a 30-minute wait, that add to goals the whole server
  shares (brass casings, titanium, meals, holystone and echo logs). The server announces each threshold reached.
- The English quest book never addresses the reader, and its names and facts match the game: Veinmine, the Oretoise,
  the Flamarang, the Package Frogport, the Soul Forge, the Axe of a Thousand Metals, four Aether dungeons, corundum
  for bending beacon beams, the seed pouch's 3 by 3 planting, and more. Sentences split across lines are joined.
  Every language carries the corrections.
- Waving hello ticks off when an Emotecraft emote plays with another player within 16 blocks, instead of being a
  checkbox (its progress starts over). New quests use the CosmioCraft mod's mission log: a Luna chamber vault, a
  night on Mercury, the grand tour of all four worlds, photographs from every orbit, inside a lunar base and of a
  warden in the Otherside, meals eaten on each world and a tree grown on Mars.
- Quests that stand for something done in the game complete when it happens, instead of being checkboxes (their
  progress starts over): a chat message or words over voice chat, a waypoint shared in chat, a voice group joined, a
  chunk claimed, a pickaxe with Veinmine, a waystone activated, an eye of ender placed in an End portal frame, a Blood
  Moon, Super Blood Moon or Super Harvest Moon lived through to its end, and an item enchanted under a Blue Moon or
  Super Blue Moon. The lunar event quests still come back every time.
- Quest rewards: most quests that gave only XP give an item for the next step instead (ingredients, tools, food,
  torches, Create parts, rocket materials), some give a small supply bag, and the chapters' milestone quests add a
  large supply bag or, for the end-game ones, a treasure bag. Big steps keep their XP levels.
- New mods for comfort and looks: Polymorph (a choice between recipes that share a pattern), TrashSlot (a bin beside
  the inventory), Pick Up Notifier (picked-up items listed at the bottom right), Emojiful (emoji in chat, from codes
  such as `:smile:`), Subtle Effects, ATMOSPHERICS, Particle Rain and Better Clouds. Ok Zoomer is an optional extra,
  with zoom on a side mouse button.
- New content: Iron Furnaces, Create: Power Loader (chunk loaders for bases, trains and train stations), Critters and
  Companions, and Born in Chaos. Born in Chaos has its own chapter in the Big mods group, with hunts and rematches;
  the others have quests in First days, Create and Wildlife.
- Two new dimensions, each with its own chapter in the Other worlds group: The Undergarden, a dark land below the
  world reached through a stone brick portal lit with a catalyst, and The Bumblezone, a world inside a giant beehive
  entered by throwing an ender pearl at a bee nest or beehive. The Undergarden's Forgotten Guardian has a rematch and
  its Rotspawn a hunt.
- Guns: Timeless and Classics Zero, with its Gun Smith Table, Ammo Assembly Table and Attachment Table, Daffa's
  Arsenal (57 more guns) and LR Tactical (grenades, melee weapons, medical items and a flash shield, made at their own
  smith table). A new chapter, Guns, in the Big mods group. Bullets, explosive ammo and grenades don't break blocks
  or set them on fire. The key layout puts reload on R and the fire mode on C (both act only with a gun in hand),
  attachments on Alt+C and the stock strike on a side mouse button. Pick Up Notifier's list starts higher, above
  the ammo count TaCZ shows in the bottom-right corner.
- Releases carry the pack's crash rules (`pack/crash-rules.json`, from `pack/crash-rules.toml`), which the
  CosmioCraft app's Help page uses to recognize known crashes and offer their fix.
- Releases can carry shader packs, which come with Iris on Extras & graphics, and gun packs for Timeless and Classics
  Zero. A release with them needs CosmioCraft app 0.5.0 or later.
- Colorwheel comes with Iris, so Create's moving machines show with shaders.
- Six shader packs come with Iris: Complementary Reimagined (on from the start), Complementary Unbound, BSL,
  Photon, Solas and MakeUp - Ultra Fast, from the lightest to the most demanding. Euphoria Patches adds a copy of
  each Complementary pack with extra optional effects. K still turns shaders on and off.
- Dynamic lights: with Sodium Dynamic Lights, a torch, lantern or other glowing item lights up the area around
  whoever holds it, and burning mobs light their surroundings. Its settings are a page in Sodium's video
  settings.
- The noon sky in clear weather is blue again: BadOptimizations leaves the sky color to ATMOSPHERICS.
- Loading screens (loading and saving a world, joining a server, moving between dimensions) show one tip at the
  bottom: one of the pack's own (the quest book, parties and claims, the map, pings, voice chat, recipes, the
  dimensions and more, with the keys as they are bound in that game) or one of the Aether's, which no longer have a
  line of their own over it. The pack's tips are in English and Spanish.
- With Distant Horizons on, the chunks nearby no longer sit under a white haze that ends in a wall where Distant
  Horizons' terrain begins: the CosmioCraft mod keeps the game's fog off where Distant Horizons turns it off, after
  ATMOSPHERICS has set its fog for the biome. ATMOSPHERICS' sky and fog colors stay.
- Lithium and Noisium also come in players' games, where they speed up singleplayer and LAN worlds, which run their
  own server: in the pack's benchmark the server tick while flying to new terrain went from 19.3 to 8.0 ms.
- Northstar's worm nests on Mars are no longer cut off at chunk borders, and the server log no longer gets an error
  line for each block the game refused there (about 350 for every 441 chunks of new Mars terrain).
- Structures take less work the first time each one generates after a start: the CosmioCraft mod lets them skip
  Brewin' and Chewin's own data fixer, which only renames that mod's own items. On the local test server, new Mars
  terrain generated in 15 s instead of 21 s, with 0.9 s of garbage collection pauses instead of 2.3 s.
- The game makes fewer web requests at start: NeoForge's update check is off, and so are the update checks of Iris,
  Distant Horizons, Euphoria Patches and Xaero's maps. Veinminer sends no usage reports and shows no update notices,
  and the CosmioCraft mod stops it from downloading its own newest jars at every start.
  Enhanced Celestials keeps to the translations in its own files instead of fetching others from its translation
  site, and no longer asks in chat at every join to set up translations or to install its Shader Support add-on.
  App 0.5.0 sets the values kept in JSON and plain config files (Veinminer, BadOptimizations, Iris, Xaero's maps and
  Enhanced Celestials); older apps set the TOML ones only.
- Explorer's and Nature's Compass show their search text at the right edge, under the status effect icons, instead
  of over the minimap, and the faces of a voice group show below the minimap. Food tooltips show AppleSkin's hunger
  and saturation icons alone, without Quark's second row and saturation line.
- Fewer chat interruptions: Distant Horizons no longer warns about the G1 garbage collector at every start, and in
  singleplayer the Aether no longer posts its Patreon message after a boss fight and shows the Slider's wrong-tool
  hint above the hotbar. Dying with the chat open no longer sends the unfinished message or command.
- A hanging lantern that falls when its block breaks no longer explodes and sets a fire where it lands. Rarity
  particles rise only from uncommon and rarer items on the ground, and a worn mob head tints the screen through
  Supplementaries alone instead of two mods at once. Emojiful leaves out emoji a server sends, whose pictures come
  from Discord's servers. Open Parties and Claims uses FTB Teams parties in singleplayer and LAN worlds too, as on
  the server.
- The Blue Moon quests say what the Blue Moon does in the pack: cheaper anvils, faster XP, luck and a longer beacon
  range. Its enchanting discount works only at the vanilla enchanting table, which Quark's Matrix Enchanting
  replaces. The other ten languages show these three texts in English until the next translation pass.
- The Veinmine enchantment also comes in players' games, so singleplayer and LAN worlds have it and the Veinmine
  quest completes there, and its name shows as text instead of a translation key.
- Enhanced Celestials 2: Shader Support comes with Iris, so the lunar events' moon and sky colors also show with
  shaders on.
- The Illager hunter quest can be completed: it counts YUNG's witch huts in place of the vanilla swamp hut, which
  YUNG's Better Witch Huts turns off. Bastion treasure chests hold My Nether's Delight's trophies again, and hoglin
  stable chests its other loot. JEI no longer lists the Iron Furnaces items the pack has no materials for (the
  silver, Million, Allthemodium, Vibranium and Unobtainium furnaces and their parts).

### For Servers

- An update no longer stops or restarts the server. While the server runs, `update.bat`, `update.sh` or
  `<service>-update` downloads and checks the update, and it goes in at the server's next start, before the game
  starts; while the server is stopped, it goes in right away. An update that doesn't go in at the start is undone,
  and the server starts with the files it had.
- On Windows, `start.bat` starts the server: its window reads "CosmioCraft server (updater)" while an update goes in,
  then "CosmioCraft server". `START_COMMAND` as the installer wrote it runs `start.bat` from 1.3.0 on, so the
  dashboard's start and restart put a waiting update in too. Without a system service on Linux and macOS,
  `./start.sh` starts the server.
- A system service gets the step that puts an update in at its start from a drop-in file the installer makes. For a
  service set up by 1.2.1 or earlier, the update to 1.3.0 goes in while the service is stopped, and then the
  installer of 1.3.0 runs once as root (`bash cosmiocraft/release/server/install.sh` in the server folder).
- `--rollback` (`-Rollback`) stops a running server, drops an update that waits for the next start, and leaves the
  server stopped. The dashboard shows an update that waits on Needs attention and Health, reads `START_COMMAND` and
  `STOP_COMMAND` at each start and stop, and restarts with the new release after an update at the start.
- The updaters download the pack's own two mods from its GitHub repository, where they are files of their own
  pre-releases, and take nothing else from GitHub but the pack's releases.
- On Windows, `update.bat` and `dashboard.bat` work when started from a PowerShell 7 window. Windows PowerShell no
  longer loads PowerShell 7's modules there, whose Expand-Archive stopped an update with "Cannot find an overload for
  ExtractToDirectory". The updater of 1.2.1 and earlier still stops that way, so the update to 1.3.0 is started by
  double-clicking `update.bat`, or from Command Prompt or Windows PowerShell.
- The updater puts a release's gun packs in the server's `tacz` folder and records them in `cosmiocraft/state`. A
  release that drops one moves it to the update's backup, `--rollback` puts it back, and gun packs the owner added
  stay.
- The updater also sets values in mods' JSON and plain config files (`pack/server-other-settings.tsv`, from
  `settings.json`'s `server_other`), with the same rule as the TOML ones: a value the owner changed stays. The server
  turns off NeoForge's update check and Veinminer's usage reports and update notices.
- The server's settings stop Amendments' falling lanterns from exploding and setting fires.
- The server no longer announces itself as a LAN world (NeoForge's `advertiseDedicatedServerToLan` is off). Its LAN
  entry could carry an IPv6 address the game can't reach, and joining it timed out.
- On Windows, the dashboard tries again for up to five seconds when another program (antivirus, the search indexer)
  holds a file it replaces, such as `server.properties` during its setup, instead of stopping. The installer makes
  `dashboard.bat` before the setup, so `dashboard.bat setup` runs a setup that didn't finish again.
- `update.sh` reads a setting at the top of a TOML file (no section) correctly.
- The server also runs YetAnotherConfigLib: Critters and Companions reads its settings through it on the server too,
  and a dedicated server without it stops at start.
- Timeless and Classics Zero and Daffa's Arsenal copy their gun packs into the server's `tacz` folder at start. The
  server's settings turn off block damage by TaCZ's explosive ammo and bullets, fire from its ammo, and block damage
  by LR Tactical's grenades.
- The dashboard has a World page in place of Backups: the world's name, seed, spawn, version, difficulty and size by
  dimension, and its game rules, changed ones first. Backups are labeled by world, a keep mark protects one from
  pruning, and a backup of this world restores while no one is online, after the current world is backed up. A new
  world (same seed by default) is checked for snowy, icy, savanna and beach biomes at spawn before it is kept.
  Chunky pregeneration runs per dimension from the page.
- A Server page: the server list message with a preview, the server icon (64 by 64 PNG), the dashboard's own
  certificate authority with a certificate that renews itself for every address (a `tls.p12` still takes its place),
  where the history the pages show starts, and the signed-in sessions. A restart can be planned there for a set time,
  from one minute to seven days ahead.
- Health shows tick time by dimension, a chart per dimension, memory and processor on one line, and a 10-second
  tracking run that names the entities and block entities that cost the most and where they are.
- Players has an Addresses view: the names and addresses from connection attempts, one sentence per attempt, address
  bans and unbans (IPv4), and the game's ban lists. Needs attention shows a login under a known name from a new
  address, and Add to whitelist shows the attempt's address and account type. Quest chapter titles follow the
  page's language.
- With CosmioCraft server tools on the server, the dashboard reads its files. Health shows tick times, chunks,
  entities and players by dimension. The logbook shows refusals with the reason and the mods that differ, logins held
  for approval with an Approve button, first arrivals and advancements, chapters, Common works thresholds, lag by
  dimension and pregeneration progress. Players shows Common works and the server's records, and a planned restart
  shows players a title 10, 5 and 1 minutes before.
- The logbook keeps runs that cross midnight together, says when a run ended without the game stopping, and records
  the dashboard's own actions. Refusals read neutrally and name the address they came from.
- The server scripts hold an update lock the dashboard reads, and keep the pack version in the server list message
  current at each update.
- The installer caps the dashboard's Java heap at 256 MB.
- A dashboard text not yet translated shows in English.
- The dashboard's record of its own actions keeps two months, as the logbook shows: older lines go at each start,
  so repeated wrong passwords no longer make the file grow without end.

## [1.2.1] - 2026-12-09

A line on what each key does, and a fix for the dashboard's sign-in page. The mods and the quest book are the
same as in 1.2.0.

### For Players

- Every key in the pack's layout has a line on what it does, in English and in Spanish, which app 0.4.0 and later show
  on the Controls page, under the key.

### For Servers

- The dashboard's sign-in page is one centered column, as wide as the name and password need, on wide and narrow
  windows alike.

## [1.2.0] - 2026-12-08

Space travel with Create: Northstar Redux, and add-ons for Create, Farmer's Delight and the Aether. An existing
world keeps working: the new biomes and structures appear in places no one has been to yet.

### For Players

- Create: Northstar Redux (0.6.6, a beta): rockets built as Create contraptions, oxygen and space suits, and the
  Moon, Mars, Venus and Mercury, each with its orbit. A new quest chapter, Space, goes from the first telescope to
  Mercury, and Monster hunts has a repeatable hunt on each planet. Create: Northstar Structures adds more places to
  explore on the planets.
- Create add-ons: Crafts & Additions (electricity: alternators, electric motors, wires, accumulators and a rolling
  mill), Create: Connected (more kinetic and logistics parts), and Create: Central Kitchen with Create Slice & Dice
  (Create machines cook Farmer's Delight food), with the library Create: Dragons Plus.
- Farmer's Delight add-ons: Brewin' And Chewin' (kegs, drinks and cheeses), Rustic Delight (cotton, bell peppers,
  coffee and their dishes), My Nether's Delight and End's Delight (a beta).
- Deep Aether: new Aether biomes, skyjade and stratus gear, and the brass dungeon with its boss, the Eye of the
  Storm, which also gets a rematch.
- Sophisticated Storage: upgradable chests, barrels and shulker boxes, and a storage controller.
- Every new mod has quests in the chapter it fits. Deep Aether's three abilities are on Alt+R (stratus dash), Alt+X
  (Slider eye slam) and Alt+O (skyjade armor see-through).
- Updated: Sophisticated Core 1.5.46 and Sophisticated Backpacks 3.26.25, which Sophisticated Storage needs.
- Every mod players see has a one-line description in English and Spanish, and the libraries are marked as
  libraries. The CosmioCraft app's Pack guide shows them.

### For Servers

- The Linux and macOS installer works on a server it installed before. Run from that server's own release
  (`bash <server folder>/cosmiocraft/release/server/install.sh`, as root for a system service), it offers the
  dashboard to a server that doesn't have it yet, and brings the commands it made for root up to date with the
  release: `<service>-update`, the dashboard's service, its polkit rule and `<service>-dashboard-password`. The
  server, its world and its settings stay as they are, the server may keep running, and every file it replaces is
  copied to the updater's backup folder first. Until now it refused such a folder, so a server installed before
  1.1.0 kept a `<service>-update` that doesn't restart the dashboard after an update, and had no dashboard service.
- The dashboard's system service counts Java's exit code 143, which is how Java ends when systemd stops it, as a
  normal stop. Until now every stop or restart of the dashboard, including the one after each update, was logged as
  "Failed with result 'exit-code'". Running the installer again as above updates the service.

### For Contributors

- `pack/mods.json` has `about` and `about_es`, a one-line description in English and Spanish, for every mod players
  see, and `"library": true` for libraries. The release build refuses a client or both mod that has neither.

## [1.1.1] - 2026-12-08

Fixes for the server dashboard, found on a real server. The mods and the quest book are the same as in 1.1.0.

### For Servers

- Everything the dashboard does through RCON works on a real server: the console, the players online and where
  they are, the whitelist, operators, kicks and bans, tick times, restart warnings and world backups. The game's RCON
  takes one read from the connection as one packet and hangs up when the read holds two; the dashboard sent each
  command with an end marker right behind it, so about half of all commands failed with "RCON is not responding",
  and so did scheduled backups. The marker now goes out once the answer has started.
- The dashboard answers other machines at once. Java's HTTPS server looked up the name of every visitor's address
  before the handshake, so on a server whose DNS leaves those lookups unanswered (a VPN on the server, for example)
  every new connection waited 10 seconds, and browsers often gave up. The dashboard no longer does reverse lookups.

## [1.1.0] - 2026-12-07

### For Players

- Players install and update the pack with the CosmioCraft app, for Windows, macOS and Linux, from the app's own
  releases. The release downloads no longer include the PowerShell menu.

### For Servers

- On Windows, a new server is installed from the unzipped release with `server\update.ps1 -Install`.
- A web dashboard for operating the server from any computer or phone on the local network, in the same 12
  languages as the app. Its home page is the server logbook: the players online and where they are, the items that
  need attention (a player the whitelist refused, a player whose game has no NeoForge, a crash, a missed backup, a
  new pack version) with a fix where one exists, and the server's history, one day at a time. It also manages the
  whitelist, operators and bans, shows the live console with colored addresses, paths, players and entities, takes
  commands, backs up the world on a schedule, shows tick times, memory use and crashes, and starts, stops and
  restarts the server. The installers offer to set it up; it runs on the server's own Java, on port 8443 by default.

### For Contributors

- The key layout's clash rules (`not_clashes` and `shared_keys`) are part of `pack/keybinds.json`.

## [1.0.2] - 2026-12-05

Fixes for the menu, the server installer and the server updater, found in a full review. The mods are the same as
in 1.0.1.

### For Players

- On a server, Open Parties and Claims now uses FTB Teams parties, so one party shares both land claims and quest
  progress.
- Problem reports no longer include the game's login token, which a Java crash file can contain. Benchmark logs
  hide it too.
- The menu downloads and checks NeoForge and every mod before it changes anything, so a failed download leaves the
  game as it was.
- The menu keeps your launcher's other installations and your own Java settings when it installs or updates the
  pack, and it asks before it moves mods it doesn't know out of another launcher's mods folder.
- The menu's self-update installs the new menu next to the old one and swaps them only when the new one is
  complete; if anything fails, the old menu keeps working.
- The menu notices a remembered game folder that no longer exists, and it no longer mistakes a Minecraft server
  running on the same PC for the game.
- The uninstaller keeps more of your things (schematics, maps and waypoints, resource packs, shader packs, photos and
  emotes, the server list), copies the launcher backups into the kept folder, and removes its own folder at the end.
- Jade's keys are listed in the key layout (`docs/keys.md`), on Jade's own defaults.
- The players' guide explains logging in on a server without a Microsoft account, skins and parties.

### For Servers

- The updater now sets the few settings the pack needs in mods' config files (`pack/settings.json`), starting with
  Open Parties and Claims' party system. A value you changed yourself is kept.
- An update that stops part-way, including after Ctrl+C, puts the old files back; one stopped while the players are
  being warned leaves the server running. The updater also looks again whether the server is running after its
  downloads, before it stops anything.
- Old backups are deleted only after a successful update, never the newest, and only this server's: servers that
  share a backup folder no longer delete each other's backups.
- Going back to a release with another NeoForge version installs that version again.
- A new major version is never installed without asking, and `--yes` skips it.
- Downloads come only from the sites the pack uses, over HTTPS, and a download that stalls is retried.
- `settings.conf` is checked value by value, and the updater says which value is wrong. `KEEP_BACKUPS` must be at
  least 1, since `--rollback` uses the newest backup. The commands in it run in the server folder.
- `--check` says "Nothing to change" when the server is already up to date.
- The installer creates the server folder only once every question is answered, picks up an install that stopped
  part-way, and won't hand another account's folder to the service account or reuse the name of any existing
  systemd unit.
- The server guide covers logins and accounts, the firewall, restoring the world, and removing a server.

### For Contributors

- The checks read each mod's NeoForge metadata and Java class versions, catch duplicate mod ids, clashing keys,
  unknown download sites and bad settings, and check this changelog. CI also checks the PowerShell scripts with
  Windows PowerShell 5.1.
- A release runs every check on the tagged commit, and the tag must be on `main`.

## [1.0.1] - 2026-12-05

A server-only fix: players' mods and settings are the same as in 1.0.0.

### For Servers

- The server updater replaces the quest book only when a release changes it. FTB Quests saves the book back in its
  own layout after the server starts, which made every update want to replace it and restart the server.

## [1.0.0] - 2026-12-05

The first public release.

### The Pack

- Minecraft 1.21.1 with NeoForge 21.1.267: 130 mods (74 on both the server and players' games, 26 for players only,
  30 for the server only) and 3 optional extras for players: Iris, Distant Horizons and Sodium Extra.
- A quest book (FTB Quests) of 30 chapters and 603 quests covering every content mod, with progress shared by
  FTB Teams parties.
- A key layout for every mod's keys with no clashes (`docs/keys.md`).
- Jade's tooltip is hidden while an advancement plaque is on screen, so the two no longer overlap.

### For Players

- The CosmioCraft menu for Windows: installs and updates the pack for the Minecraft Launcher, SKlauncher or any other
  launcher, checks every download, and keeps a player's own keys and settings on update.
- Optional extras, settings for low-end PCs, a problem report, a benchmark, and an uninstaller.
- The menu updates itself when a new release is out.

### For Servers

- An installer for Linux and Windows. On Linux, as root, it can make a sandboxed system service that runs as its
  own account, or use one that's already there. Updates then run as that account, never as root.
- An updater that backs up what it replaces, warns players, restarts the server, and undoes an update that doesn't
  start; `--rollback` undoes the last update.

[1.16.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.16.0
[1.15.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.15.1
[1.15.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.15.0
[1.14.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.14.0
[1.13.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.13.1
[1.13.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.13.0
[1.12.9]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.9
[1.12.8]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.8
[1.12.7]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.7
[1.12.6]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.6
[1.12.5]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.5
[1.12.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.4
[1.12.3]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.3
[1.12.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.2
[1.12.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.1
[1.12.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.0
[1.11.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.11.0
[1.10.6]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.6
[1.10.5]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.5
[1.10.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.4
[1.10.3]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.3
[1.10.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.2
[1.10.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.1
[1.10.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.10.0
[1.9.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.9.0
[1.8.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.8.1
[1.8.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.8.0
[1.7.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.7.0
[1.6.5]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.5
[1.6.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.4
[1.6.3]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.3
[1.6.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.2
[1.6.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.1
[1.6.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.6.0
[1.5.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.5.4
[1.5.3]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.5.3
[1.5.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.5.2
[1.5.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.5.1
[1.5.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.5.0
[1.4.5]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.5
[1.4.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.4
[1.4.3]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.3
[1.4.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.2
[1.4.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.1
[1.4.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.4.0
[1.3.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.3.1
[1.3.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.3.0
[1.2.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.2.1
[1.2.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.2.0
[1.1.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.1.1
[1.1.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.1.0
[1.0.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.2
[1.0.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.1
[1.0.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.0
