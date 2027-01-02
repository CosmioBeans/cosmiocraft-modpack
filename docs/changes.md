# Changes in Short

Every release of the pack and of the app, with one line for each change. A release's notes in full are in
[CHANGELOG.md](../CHANGELOG.md) and [app/CHANGELOG.md](../app/CHANGELOG.md), and on the release's page, which the
version at the end of a line opens. The list starts with pack 1.6.4 and app 0.7.11; the releases before them are in the
changelogs.

A line begins with the kind of change and who it is for. **Added** is new, **Changed** works or looks different,
**Fixed** was wrong or broken, and **Removed** is gone. **Players** is the game, **Servers** the server, its scripts and
the dashboard, **Contributors** the checks, the tools and the guides, and **App** the CosmioCraft app.

## The Pack

### Pack 1.16.0 (2027-01-02)

With the CosmioCraft mod 0.2.36.

- **Added** (Players): The Guide (F7, or the pause menu) answers questions about the whole pack, without the internet.
  [1.16.0]
- **Added** (Players): F7 over an item in a window opens that item's page in the Guide. [1.16.0]
- **Added** (Players): 79 notes of the pack's own on what nothing else in the pack explains. [1.16.0]
- **Added** (Players): The quest Asking the Guide in the chapter Welcome. [1.16.0]
- **Added** (Contributors): `tools/build-guide.py` checks the Guide's notes and writes them into the mod. [1.16.0]
- **Added** (Contributors): A test game's steps can use the Guide and switch the game's language. [1.16.0]

### Pack 1.15.1 (2027-01-01)

With the CosmioCraft mod 0.2.35.

- **Added** (Players): Coordinates in the chat, written after `{`, are a link that opens the world map there. [1.15.1]
- **Changed** (Players): Ping in the list of players marks the player in the world, as the ping key does. [1.15.1]
- **Changed** (Players): The world map shows the other players larger, with names, and at its edge when they are outside
  the view. [1.15.1]
- **Added** (Contributors): A test game's steps can ping a place, to try pings over a connection. [1.15.1]

### Pack 1.15.0 (2027-01-01)

With the CosmioCraft mod 0.2.34.

- **Added** (Players): A color for each player, on names, pings, maps, the experience bar and in the pause menu.
  [1.15.0]
- **Added** (Players): A list of the players in the pause menu, with health, position, Message, Map and Ping. [1.15.0]
- **Added** (Players): Marks on the experience bar show where the other players are. [1.15.0]
- **Added** (Players): Both maps show every player of the world, near or far. [1.15.0]
- **Changed** (Players): The minimap's dots have a color per kind: monsters, animals, pets and items. [1.15.0]
- **Changed** (Players): Buttons, sliders, tabs and lists have one look in every menu. [1.15.0]
- **Removed** (Players): The main menu's line on the last game and its server's state. [1.15.0]
- **Added** (Servers): The game rule `showPlayerPlaces` decides whether players see where the others are. [1.15.0]
- **Added** (Contributors): The HUD check counts the marks of other players, and a test game can bring sample players.
  [1.15.0]

### Pack 1.14.0 (2026-12-31)

With the CosmioCraft mod 0.2.33.

- **Added** (Players): A grindstone moves chosen enchantments from an item into a plain book. [1.14.0]
- **Added** (Players): A small star marks new kinds of items in the inventory until they are looked at. [1.14.0]
- **Added** (Players): Conductors, track switches, semaphores, more tracks and locomotive parts (Create: Steam 'n'
  Rails). [1.14.0]
- **Added** (Players): Liquid experience, and machines that enchant with it and copy books (Create: Enchantment
  Industry). [1.14.0]
- **Added** (Players): A depot that trades with villagers (Create: Trading Floor). [1.14.0]
- **Added** (Players): Catwalks, hulls, doors, lamps, decals and coins in Create's metals (Create Deco). [1.14.0]
- **Added** (Players): Sophisticated Storage and placed backpacks work on Create's contraptions. [1.14.0]
- **Added** (Players): Twenty-one quests on the add-ons and the grindstone. [1.14.0]
- **Changed** (Players): Carry On leaves the machines of Northstar and Slice & Dice in place. [1.14.0]
- **Changed** (Players): The quest Lunar Sapphire names Silk Touch. [1.14.0]
- **Fixed** (Players): The game could end while it loads, as Emojiful added an emoji to its list. [1.14.0]
- **Added** (Servers): The six add-ons for Create run on the server too. [1.14.0]
- **Added** (Contributors): Checks find recipes the game can't read and add-on machines that Carry On would lift.
  [1.14.0]

### Pack 1.13.1 (2026-12-30)

With the CosmioCraft mod 0.2.32.

- **Fixed** (Players): Music plays again, and the pause menu has its music player. [1.13.1]
- **Fixed** (Players): The pause menu could end the game while it read the list of sounds. [1.13.1]
- **Changed** (Players): The key Sort Inventory sorts the hotbar when the mouse is over it. [1.13.1]
- **Changed** (Players): Over an ME terminal's list, Sort Inventory leaves the player's inventory alone. [1.13.1]

### Pack 1.13.0 (2026-12-30)

With the server tools 0.3.12.

- **Added** (Players): Footsteps differ by block, pace and boots (The Sound of Walking); F10 opens the settings.
  [1.13.0]
- **Added** (Players): Rain has its own sound on metal, glass, leaves, wool, water and lava (Cool Rain Reforged).
  [1.13.0]
- **Added** (Players): Water and lava that drip are heard where they land (Drip Sounds). [1.13.0]
- **Added** (Players): More sounds play at the same time (Raise Sound Limit Simplified). [1.13.0]
- **Added** (Players): Players are seen eating, drinking, reading a map, climbing and rowing (Not Enough Animations).
  [1.13.0]
- **Added** (Players): Doors, gates, levers and buttons turn smoothly, and lanterns swing (Fancy World Animations).
  [1.13.0]
- **Added** (Players): An optional quest, Mob Catcher, for the backpack upgrade of that name. [1.13.0]
- **Added** (Servers): Cool Rain Reforged runs on the server too. [1.13.0]
- **Fixed** (Servers): The square of a chosen option on the dashboard is centered together with its label. [1.13.0]
- **Fixed** (Servers): A join and its timing have the same time in the server tools' event files. [1.13.0]
- **Added** (Contributors): A check fails for a mod for players' games only whose tags a server would have to send.
  [1.13.0]

### Pack 1.12.9 (2026-12-30)

With the CosmioCraft mod 0.2.31 and the server tools 0.3.11.

- **Added** (Players): A chapter, The Voyage, leads from the first tree to the last world in 24 steps, each pointing to
  a quest and its chapter. [1.12.9]
- **Added** (Players): Three quests of the week on a server, a boss rematch, a hunt and a delivery, with extra levels
  for a party's first finish. [1.12.9]
- **Added** (Players): One key, the middle mouse button at first, sorts what the mouse is over in every window. [1.12.9]
- **Changed** (Players): An anvil costs 39 levels at the most and never refuses an item as too expensive. [1.12.9]
- **Changed** (Players): Enchantments go up to level X at an anvil, with a few that end sooner. [1.12.9]
- **Added** (Players): A line in the chat names the place of a death, and a click on it opens the world map there.
  [1.12.9]
- **Added** (Players): An aurora over cold land in two of three clear nights, and a meteor shower in one night of eight.
  [1.12.9]
- **Added** (Players): Dust in the air of Mars and ash in that of Venus; the End's dust and far galaxy show with the BSL
  shaders too. [1.12.9]
- **Changed** (Players): Silk Touch takes budding amethyst. [1.12.9]
- **Fixed** (Players): An ME terminal's view cell slots stand beside the terminal, not off the screen. [1.12.9]
- **Changed** (Players): A new install's first join says how to open the quest book, and the Welcome chapter fits the
  window. [1.12.9]
- **Changed** (Players): 24 quests that are ticked off by hand show what they are about in place of a check mark.
  [1.12.9]
- **Fixed** (Players): The tip about recipes names its keys, R and U. [1.12.9]
- **Fixed** (Players): The pause menu and the main menu keep their size in languages with long labels. [1.12.9]
- **Fixed** (Servers): The dashboard's Logbook has no green bar down the page while a player is online. [1.12.9]
- **Fixed** (Servers): The choices under the dashboard's command line leave out words that the console may not use.
  [1.12.9]
- **Added** (Contributors): A check fails when a released quest is gone from the book. [1.12.9]
- **Added** (Contributors): The server dashboard is tried on the running test server. [1.12.9]
- **Added** (Contributors): Checks for a mod's window part far from its window, for a renamed class of another mod, and
  for the menus' colors. [1.12.9]
- **Added** (Contributors): The front page shows the pack in pictures. [1.12.9]
- **Fixed** (Contributors): The dashboard compiles with JDK 23 and newer. [1.12.9]

### Pack 1.12.8 (2026-12-29)

With the CosmioCraft mod 0.2.30.

- **Changed** (Players): The pause menu's rows of words in its left and right sections reach the section's top and
  bottom, level with the music player's cover and buttons. [1.12.8]

### Pack 1.12.7 (2026-12-29)

With the CosmioCraft mod 0.2.29.

- **Changed** (Players): The main menu's lines at the window's edge are words only, without a square in a color or a
  note. [1.12.7]
- **Changed** (Players): The pause menu's right section is a row of words, a framed strip with the visit's four numbers,
  and a row of words. [1.12.7]
- **Removed** (Players): The pause menu no longer shows the delay to the server, the visit's length and a server's pack
  that is the game's. [1.12.7]
- **Fixed** (Contributors): A hidden test game can no longer take the pointer; the test script watches the pointer and
  has a self-test. [1.12.7]

### Pack 1.12.6 (2026-12-29)

With the CosmioCraft mod 0.2.28 and the server tools 0.3.10.

- **Added** (Players): A web address in a chat message is a link, opened after the game's own question. [1.12.6]
- **Fixed** (Players): A search typed in an ME terminal or a Stock Keeper stays out of EMI's search bar, and EMI's keys
  stay quiet while a text field has the keyboard. [1.12.6]
- **Changed** (Players): Jade's tooltip, the notes at the top right, the effects and the pinned quests keep the
  minimap's margin from the window's edge. [1.12.6]
- **Changed** (Players): The pause menu has a deck of three drawn sections: the place with a picture of the sky, a music
  player and the session. [1.12.6]
- **Added** (Players): The pause menu's music player has a button for the music's mix. [1.12.6]
- **Added** (Players): A tip that changes stands at the top of the pause menu. [1.12.6]
- **Changed** (Players): The menus and the loading screens show the pack's name without the block beside it. [1.12.6]
- **Changed** (Players): The main menu's lines are shorter. [1.12.6]
- **Added** (Servers): The game rule `chatWebLinks` switches the web links in the chat. [1.12.6]
- **Added** (Servers): The players' pause menu shows the time until the server's planned restart and its next backup.
  [1.12.6]
- **Added** (Contributors): A check finds a mod whose search bar reaches the recipe viewer's. [1.12.6]
- **Changed** (Contributors): The check of the HUD names a part nearer to the window's edge than the margin. [1.12.6]
- **Changed** (Contributors): Test games run out of sight, on a Windows desktop of their own. [1.12.6]

### Pack 1.12.5 (2026-12-28)

With the CosmioCraft mod 0.2.27 and the server tools 0.3.9.

- **Fixed** (Players): MakeUp - Ultra Fast draws the Overworld with its own programs again: its nights, clouds and
  light. [1.12.5]
- **Fixed** (Players): A line of chat no longer cuts the start of a picked-up item's note. [1.12.5]
- **Changed** (Players): The Meteorite Compass quest says that a compass that only spins needs new land. [1.12.5]
- **Added** (Servers): A server can share its firsts and Common Works in its status answer, for the app's Home page.
  [1.12.5]
- **Added** (Contributors): The repository's front page and Changes in Short list every release's changes, one line
  each. [1.12.5]
- **Changed** (Contributors): The check of the HUD finds a part that lies behind another one. [1.12.5]

### Pack 1.12.4 (2026-12-28)

With the CosmioCraft mod 0.2.26.

- **Fixed** (Players): The chat no longer covers the armor: it ends above the hearts, the armor and the food. [1.12.4]
- **Changed** (Players): The oxygen left in a space suit is a row above the food, clear of a held gun's picture.
  [1.12.4]
- **Changed** (Players): The faces of a voice chat group stand in the lower left corner, clear of the minimap. [1.12.4]
- **Added** (Players): Switches for the pack's main menu, pause menu, loading screen, item links and its two chat notes.
  [1.12.4]
- **Changed** (Players): Six more windows are dark: the Bumblezone's two, Better Archeology's table, Supplementaries'
  cannon, Create's toolbox and redstone requester. [1.12.4]
- **Changed** (Players): The quest book is drawn in the pack's night blue. [1.12.4]
- **Added** (Players): A switch for each sky the pack draws, and one for the cube suns and planets. [1.12.4]
- **Fixed** (Players): A hanging sign of Vinery's dark cherry wood no longer crashes the game ([Let's Do] Foundation
  1.1.5). [1.12.4]
- **Fixed** (Servers): An update that changes none of the server's files keeps a backup, so a rollback undoes that
  update and not the one before it. [1.12.4]
- **Added** (Contributors): A check of the HUD, `tools/check-hud.py`, names parts that share a place. [1.12.4]
- **Added** (Contributors): A check holds the quest book's chapter list to a picture per chapter and one order inside a
  group. [1.12.4]
- **Changed** (Contributors): The mod's skies are one list: a new world's sky is one class and one line. [1.12.4]
- **Added** (Contributors): A check of the windows, `tools/check-windows.py`, measures how light every block's window
  is. [1.12.4]

### Pack 1.12.3 (2026-12-28)

- **Changed** (Players): The recipe book button opens the game's recipe book, beside EMI's panels. [1.12.3]
- **Added** (Contributors): `pack/settings.json` can set a key in EMI's settings file (a new `css` kind of entry).
  [1.12.3]

### Pack 1.12.2 (2026-12-27)

With the CosmioCraft mod 0.2.25.

- **Added** (Players): The main menu has a Continue button and a line that names the last game and its server's state.
  [1.12.2]
- **Added** (Players): The pause menu has music buttons: Skip, Stop and Play. [1.12.2]
- **Changed** (Players): Options, the world and server lists and the game's other menus have the main menu's dark band.
  [1.12.2]
- **Changed** (Players): The waits between worlds show the pack's loading screen. [1.12.2]
- **Changed** (Players): An advancement's plaque is in the dark look. [1.12.2]

### Pack 1.12.1 (2026-12-27)

With the CosmioCraft mod 0.2.24.

- **Fixed** (Players): Squids drop ink sacs again, and glow squids glow ink sacs. [1.12.1]
- **Fixed** (Players): Mushroom stew, beetroot soup, rabbit stew and the fermented spider eye are crafted again.
  [1.12.1]
- **Fixed** (Players): Every creeper drops gunpowder. [1.12.1]
- **Fixed** (Players): Farm animals are back in forests, savannas and swamps. [1.12.1]
- **Added** (Servers): Dashboard: the Logbook has a search and a chooser by kind of event. [1.12.1]
- **Added** (Servers): Dashboard: Health charts a week of load. [1.12.1]
- **Added** (Servers): Dashboard: Health names a crash's cause and what to do about it. [1.12.1]
- **Added** (Servers): Dashboard: Players has an Activity view of who was online when. [1.12.1]
- **Added** (Servers): Dashboard: a note for players who join, written on the Server page. [1.12.1]
- **Added** (Servers): Dashboard: the Console opens or downloads a log file, and the Server page sets out a release's
  notes. [1.12.1]
- **Added** (Contributors): A crash rule can say what to do about the same failure on a server. [1.12.1]
- **Added** (Contributors): `tools/check-mods.py` fails for what a mod takes away from the game: drops, recipes and
  spawns. [1.12.1]
- **Fixed** (Contributors): The checks and the Release workflow read the dashboard's fonts from a cache, so a refusing
  host no longer fails a build. [1.12.1]

### Pack 1.12.0 (2026-12-27)

With the CosmioCraft mod 0.2.23 and the server tools 0.3.8.

- **Added** (Players): Venus has a sky: the underside of its clouds, with lightning. [1.12.0]
- **Added** (Players): Mercury's sun is large and has a corona. [1.12.0]
- **Added** (Players): The End has dust and a far galaxy in its sky. [1.12.0]
- **Added** (Players): The dark look has a switch in the game. [1.12.0]
- **Added** (Servers): Dashboard: the Console offers the game's choices as a command is typed. [1.12.0]
- **Fixed** (Servers): Dashboard: with the whitelist off, Players lists every player the server knows. [1.12.0]
- **Changed** (Servers): Dashboard: a name under Online opens that player, and the notes about a stopped or slow server
  have buttons to the Console and Health. [1.12.0]
- **Fixed** (Servers): Dashboard: a list says where it ends and since when it counts. [1.12.0]
- **Fixed** (Servers): Dashboard: one word for one thing (Check Again, Newest Release, "The server is stopped.").
  [1.12.0]
- **Added** (Servers): Dashboard: the Logbook's head shows the world's day and time and the newest backup. [1.12.0]
- **Added** (Servers): Dashboard: the Logbook says what an action changed. [1.12.0]
- **Added** (Contributors): `tools/words.py` holds one word for one thing across the app, the dashboard and the mods.
  [1.12.0]
- **Added** (Contributors): Checks for a dashboard text that no page shows and for a label a guide writes otherwise than
  the screen. [1.12.0]

### Pack 1.11.0 (2026-12-27)

With the CosmioCraft mod 0.2.22.

- **Added** (Players): Applied Energistics 2 is in the pack, beside Sophisticated Storage, with its guide library
  GuideME. [1.11.0]
- **Added** (Players): A new chapter, Applied Energistics, with 27 quests. [1.11.0]
- **Added** (Players): Its six keys have their places in the key layout. [1.11.0]
- **Changed** (Players): Its windows and Chipped's workbench have the dark look. [1.11.0]
- **Added** (Players): Mars has a sky: butterscotch by day, with a blue glow around the sun at sunset. [1.11.0]
- **Changed** (Servers): No other mod's mobs spawn in Applied Energistics' spatial storage. [1.11.0]

### Pack 1.10.6 (2026-12-26)

With the CosmioCraft mod 0.2.21.

- **Added** (Players): The Aether's night has a sky: the star map, a violet haze and an aurora, with each of the five
  shader packs too. [1.10.6]

### Pack 1.10.5 (2026-12-26)

With the CosmioCraft mod 0.2.20.

- **Added** (Players): The Overworld's night has the star map with a faint Milky Way, with each of the five shader packs
  too. [1.10.5]
- **Fixed** (Players): In a rocket's flight the stars stay in view all the way up. [1.10.5]

### Pack 1.10.4 (2026-12-26)

With the CosmioCraft mod 0.2.19.

- **Added** (Players): The Moon, Mercury and the orbits have the star map in place of white dots. [1.10.4]
- **Changed** (Players): Earth, the Moon and the sun are cubes in the planets' skies, in place of flat squares. [1.10.4]
- **Fixed** (Players): With Solas Shader, the planets' skies show their stars, the sun and the planets again. [1.10.4]

### Pack 1.10.3 (2026-12-25)

With the CosmioCraft mod 0.2.18.

- **Fixed** (Players): The recipe viewer's search bar no longer lies over a menu. [1.10.3]
- **Changed** (Players): The gun tables' menus have the dark look. [1.10.3]
- **Removed** (Players): The line "Now Playing" above the hotbar as the pack's music starts. [1.10.3]

### Pack 1.10.2 (2026-12-25)

With the CosmioCraft mod 0.2.17.

- **Fixed** (Players): The Moon that turns behind the menus shows no borders. [1.10.2]
- **Fixed** (Servers): Dashboard: the Server page learns of a new release within minutes, and Check Again asks at once.
  [1.10.2]
- **Added** (Servers): A new server's message in server lists names the pack, Minecraft and NeoForge with their
  versions. [1.10.2]
- **Changed** (Servers): An update keeps those three versions current in the message. [1.10.2]
- **Added** (Servers): Dashboard: Default Message on the Server List panel. [1.10.2]

### Pack 1.10.1 (2026-12-25)

With the CosmioCraft mod 0.2.16.

- **Changed** (Players): A villager's trades are dark rows in the dark look. [1.10.1]
- **Fixed** (Players): In Spanish, the pause menu's playing time no longer addresses the reader. [1.10.1]
- **Changed** (Servers): The installer's and the uninstaller's headings and labels are in Title Case. [1.10.1]

### Pack 1.10.0 (2026-12-25)

With the CosmioCraft mod 0.2.15 and the server tools 0.3.7.

- **Added** (Players): The pack has music of its own: six space ambient tracks by Stellardrone (CC BY 4.0), as the mod
  CosmioCraft Music 1.0.0. [1.10.0]
- **Added** (Players): Six music discs, one for each track. [1.10.0]
- **Added** (Players): The pause menu says where and when: dimension, biome, day and time, session, server and players.
  [1.10.0]
- **Added** (Players): The loading screen says what loads, and stripes move along its bar in place of the ring of
  squares. [1.10.0]
- **Changed** (Players): Labels are in Title Case: every key's name and the pack's own lines in the game. [1.10.0]
- **Added** (Players): Wild waystones stand in the pack's other dimensions too. [1.10.0]
- **Changed** (Servers): Dashboard: buttons, links, options, columns and statuses are in Title Case. [1.10.0]
- **Changed** (Servers): The restart and stop notices and the status answer are in Title Case. [1.10.0]
- **Added** (Contributors): `pack/music.json` lists the music with its license, checksums and loudness. [1.10.0]
- **Changed** (Contributors): The Title Case rule covers labels in the app, the dashboard and the mods. [1.10.0]
- **Changed** (Contributors): `tools/build-sources.py` reads loot that the pack adds to chests by a list of tables.
  [1.10.0]

### Pack 1.9.0 (2026-12-25)

With the CosmioCraft mod 0.2.14 and the server tools 0.3.6.

- **Changed** (Players): EMI is the pack's recipe viewer, in place of Just Enough Items. [1.9.0]
- **Removed** (Servers): Just Enough Items and MezzConfig are out of the pack; the update takes their files out. [1.9.0]
- **Added** (Players): EMI says where an item comes from other than a recipe: mobs, blocks, chests and fishing. [1.9.0]
- **Added** (Players): At the first join after an update, a chat line names the version, with a link to what changed.
  [1.9.0]
- **Fixed** (Players): A player's hit no longer hurts a Doggy Talents dog. [1.9.0]
- **Added** (Players): Each mod's own wiki is linked in the app's Pack Guide and in the mod list (83 mods). [1.9.0]
- **Changed** (Players): Names are in Title Case: every quest, chapter and the pack's advancements. [1.9.0]
- **Added** (Servers): A new server's first world lets one player in bed skip the night. [1.9.0]
- **Changed** (Servers): Dashboard: its English names are in Title Case. [1.9.0]
- **Fixed** (Servers): A claim's door, chest and barrel exceptions cover other mods' kinds too. [1.9.0]
- **Changed** (Contributors): A pack release's run on GitHub leaves out the app's Mac checks, which had held two
  releases. [1.9.0]
- **Added** (Contributors): `tools/titles.py` holds the Title Case rule. [1.9.0]
- **Changed** (Contributors): Two settings let Polymorph and Sophisticated Core load beside EMI's bridge for Just Enough
  Items' add-ons. [1.9.0]
- **Added** (Contributors): `tools/build-sources.py` writes where items come from, for the recipe viewer. [1.9.0]
- **Added** (Contributors): An entry of `pack/mods.json` takes the address of the mod's own wiki. [1.9.0]

### Pack 1.8.1 (2026-12-25)

With the CosmioCraft mod 0.2.13.

- **Added** (Players): Items are linked in chat by the pack's own mod, in place of Quark's item sharing. [1.8.1]
- **Fixed** (Players): The hotbar's frame is the same from the first slot to the last. [1.8.1]
- **Changed** (Servers): The server decides what an item link shows. [1.8.1]

### Pack 1.8.0 (2026-12-24)

With the CosmioCraft mod 0.2.12.

- **Added** (Players): The windows of the game and its mods have the pack's own dark look: the night sky under a rim of
  grass. [1.8.0]
- **Fixed** (Players): The mobs of Northstar's planets drop items. [1.8.0]
- **Fixed** (Players): Villages build Etched's bard's house again. [1.8.0]
- **Changed** (Players): Updated: ModernFix 5.29.1, KotlinLangForge 2.22.0, Moonlight Lib 3.9.7, Open Together 21.1.3
  and Distant Horizons 3.5.0. [1.8.0]
- **Fixed** (Servers): Uninstalling a Linux server also removes the folder Java keeps for the service's account. [1.8.0]
- **Added** (Contributors): A test of the server scripts as a whole, started by hand on GitHub. [1.8.0]

### Pack 1.7.0 (2026-12-24)

With the CosmioCraft mod 0.2.11 and the server tools 0.3.5.

- **Changed** (Players): The Tortoise Egg quest says where tortoises lay their eggs and how an egg drops. [1.7.0]
- **Changed** (Players): The dark look reaches the recipe window, the Curios panel and the Aether's altar, freezer and
  incubator. [1.7.0]
- **Fixed** (Players): The recipe search reads names and no longer the text of tooltips. [1.7.0]
- **Added** (Players): Two more kinds of decree for bounty boards. [1.7.0]
- **Fixed** (Players): The Town Crier quest names kinds of decree the pack has. [1.7.0]
- **Added** (Players): 33 more optional quests for five mods. [1.7.0]
- **Fixed** (Players): A mutant enderman leaves its Endersoul Hand when it dies. [1.7.0]
- **Fixed** (Players): Two quests say what a broken creeper minion egg really does. [1.7.0]
- **Changed** (Players): The large supply bag and the treasure bag hold one more stack, from the pack's mods. [1.7.0]
- **Changed** (Players): 32 quests pay with a thing of their own mod. [1.7.0]
- **Added** (Players): Chests in the world can hold things of sixteen mods that no chest held. [1.7.0]
- **Changed** (Players): Five quests say what mods change in the game itself. [1.7.0]
- **Changed** (Players): Quest texts write Overworld with a capital letter throughout. [1.7.0]
- **Added** (Players): Five quests name what Quark and Supplementaries add to the game's advancements. [1.7.0]
- **Added** (Players): A new optional quest, Galleon, in Supplementaries. [1.7.0]
- **Fixed** (Players): Four things that mods lost to a folder name the game no longer reads work again. [1.7.0]
- **Fixed** (Players): Seven ominous trial spawners of Dungeons and Taverns drop potions as the mod's others do. [1.7.0]
- **Fixed** (Servers): An address counts as a name's own only once the player has signed in to EasyAuth. [1.7.0]
- **Fixed** (Servers): Chunky's pregeneration no longer stays paused after an update. [1.7.0]
- **Changed** (Servers): A planned restart that other work held back too long is given up, with a Logbook line. [1.7.0]
- **Changed** (Servers): The dashboard waits up to five minutes for a full save before a backup. [1.7.0]
- **Added** (Servers): The server guide says what the log's broken-off status requests are. [1.7.0]
- **Fixed** (Servers): Dashboard: in a window 1,000 to 1,200 pixels wide, New World shows its game rules whole. [1.7.0]
- **Changed** (Contributors): The guides were read through for wording and order. [1.7.0]
- **Added** (Contributors): CONTRIBUTING.md has the section Keeping Faults Out: a fault is fixed together with what
  catches it the next time. [1.7.0]
- **Added** (Contributors): Four standing checks, among them a loot table that a structure piece names and no mod has.
  [1.7.0]
- **Added** (Contributors): `tools/check-mods.py old` lists and removes downloads that nothing reads any more. [1.7.0]
- **Added** (Contributors): The local test server can start with every mod a CosmioCraft server runs. [1.7.0]
- **Added** (Contributors): `pack/settings.json` can set a key in one section of an INI file. [1.7.0]
- **Changed** (Contributors): The dashboard's code is in parts, one class per page. [1.7.0]
- **Added** (Contributors): `tools/check-mods.py` fails for a data file in a folder the game no longer reads. [1.7.0]
- **Changed** (Contributors): The loot table check reads trial spawners too. [1.7.0]

### Pack 1.6.5 (2026-12-24)

With the CosmioCraft mod 0.2.10.

- **Removed** (Players): Noisium is out of the pack, in players' games and on servers. [1.6.5]
- **Changed** (Players): Let's Do Vinery 1.5.7: grapevine pots placed side by side join into one. [1.6.5]
- **Added** (Players): Create's own four keys are in the key list and on the app's Controls page. [1.6.5]
- **Added** (Players): Let's Do Foundation 1.1.3 joins the pack as the Let's Do mods' library. [1.6.5]
- **Changed** (Players): In a world played alone, the invoker joins village raids and Moog's mega fortress is off, as on
  servers. [1.6.5]
- **Changed** (Players): Five quest texts say what they left out. [1.6.5]
- **Changed** (Players): The quest book opens with Y. [1.6.5]
- **Added** (Players): Optimized Block Entities 1.3.4 and Ixeris 4.7.1 join players' games. [1.6.5]
- **Added** (Players): Let Me Despawn joins the pack: a mob that picked up an item can despawn again. [1.6.5]
- **Changed** (Players): The Saying Hello quest names the item links. [1.6.5]
- **Changed** (Players): BSL Shaders 10.1.10 and Solas Shader 3.10. [1.6.5]
- **Fixed** (Players): A trident with Loyalty I comes back again. [1.6.5]
- **Fixed** (Players): Carry On no longer lifts the blocks that hold a place's loot or its fight. [1.6.5]
- **Fixed** (Players): A dimension keeps to its own mobs: other mods' mobs no longer spawn in the Aether and the other
  dimensions, or follow a player there. [1.6.5]
- **Fixed** (Players): 63 chests, barrels and pots that were always empty hold loot. [1.6.5]
- **Added** (Players): The Veinmine enchantment works on three ores of Born in Chaos. [1.6.5]
- **Added** (Players): Almanac's key is in the key list. [1.6.5]
- **Added** (Servers): Dashboard: the Server page updates the pack: Show Changes, Update at Next Start and Update Now.
  [1.6.5]
- **Added** (Servers): The server updater can require a signed release. [1.6.5]
- **Added** (Servers): A new server is set up with compact object headers. [1.6.5]
- **Changed** (Servers): Let's Do Foundation's land claims are off on a server, so Open Parties and Claims stays the one
  claim system. [1.6.5]
- **Added** (Contributors): A check before a release, `tools/check-upkeep.py`, lists mods that were given up or have
  newer files. [1.6.5]
- **Changed** (Contributors): The server updater's code is in parts. [1.6.5]
- **Added** (Contributors): `tools/check-mods.py` refuses a setting made on servers and not in players' games. [1.6.5]
- **Added** (Contributors): `tools/check-mods.py` finds data files that two mods ship under one name. [1.6.5]
- **Added** (Contributors): A check of the guides, `tools/check-docs.py`: links, paths and commands. [1.6.5]
- **Added** (Contributors): A check of the keys, `tools/check-keys.py`. [1.6.5]
- **Added** (Contributors): Release signing: `tools/sign-release.py` makes the key and signs a release. [1.6.5]
- **Changed** (Contributors): The dashboard runs the release's update script as a job of its own. [1.6.5]

### Pack 1.6.4 (2026-12-23)

With the CosmioCraft mod 0.2.9 and the server tools 0.3.4.

- **Fixed** (Players): A player joining no longer freezes the server for about three seconds. [1.6.4]
- **Changed** (Players): The game starts sooner and needs about 0.5 GB less memory. [1.6.4]
- **Fixed** (Players): The common works board has its title in the game's language. [1.6.4]
- **Changed** (Players): Updated: ModernFix 5.29.0 and KotlinLangForge 2.21.1. [1.6.4]
- **Fixed** (Servers): A Linux server that fails at every start stays stopped after five starts, and the dashboard says
  so. [1.6.4]
- **Fixed** (Servers): A scheduled world backup that fails with an unexpected error counts as failed. [1.6.4]
- **Fixed** (Servers): A tracking run on Health that ends in an error shows as failed and can be started again. [1.6.4]
- **Changed** (Servers): The dashboard holds at most 200 connections and closes a request that takes over 30 seconds to
  arrive. [1.6.4]
- **Changed** (Servers): The updater and the dashboard write settings as a new file that takes the old one's place.
  [1.6.4]
- **Fixed** (Servers): After a power cut during an update, the next update no longer takes it for still running. [1.6.4]
- **Fixed** (Servers): The dashboard refuses to change a `whitelist.json` it can't read. [1.6.4]
- **Changed** (Servers): The Logbook records a console command once it was sent. [1.6.4]
- **Removed** (Servers): The Console's list of earlier commands is removed from the browser at sign-out. [1.6.4]
- **Fixed** (Servers): The calendars for a planned restart take their limits from the present each time they open.
  [1.6.4]
- **Changed** (Servers): An internal error answers a request without a sign-in with no detail. [1.6.4]
- **Changed** (Servers): The dashboard asks systemd and adds up backup sizes less often. [1.6.4]
- **Changed** (Servers): As root, the installer and the uninstaller refuse a release that a group can write to. [1.6.4]
- **Changed** (Servers): A player's advancements file loses its recipe entries, which were most of the file. [1.6.4]
- **Removed** (Servers): Veinminer's downloaded update files are removed at the start. [1.6.4]
- **Added** (Servers): Dashboard: Health has a Joins list with the longest tick around each join. [1.6.4]
- **Changed** (Servers): Dashboard: World and its backups fit a small laptop's window. [1.6.4]
- **Changed** (Servers): Dashboard: a backup's Kept cell is a check box. [1.6.4]
- **Added** (Servers): Dashboard: the password can be changed on the page. [1.6.4]

## The App

### App 0.7.20 (2026-12-30)

- **Fixed** (App): The name of the pack's installation in the launcher no longer stays at an earlier version. [app
  0.7.20]
- **Fixed** (App): On Windows, a downloaded copy of SKlauncher that is open is seen too. [app 0.7.20]
- **Fixed** (App): The square of a chosen option is centered together with its label. [app 0.7.20]

### App 0.7.19 (2026-12-30)

- **Changed** (App): Set Up says that the pack also plays without a server, and that the first start of the game takes
  longer. [app 0.7.19]

### App 0.7.18 (2026-12-28)

- **Added** (App): Pack Guide has a Worlds view: twelve worlds, each with a picture, the way in and its quest chapter.
  [app 0.7.18]
- **Added** (App): Extras & Graphics shows one place with each shader pack and without one. [app 0.7.18]
- **Added** (App): Home shows the server's firsts and Common Works where the server shares them. [app 0.7.18]
- **Added** (App): A system notice when the server is online again or a player joins, with the app in the tray. [app
  0.7.18]
- **Added** (App): A performance check's result names what earlier checks averaged at the other graphics levels. [app
  0.7.18]
- **Added** (App): Controls prints the keys on one sheet or saves it as a PDF. [app 0.7.18]

### App 0.7.17 (2026-12-28)

- **Added** (App): The pack's settings reach EMI's settings file. [app 0.7.17]

### App 0.7.16 (2026-12-27)

- **Added** (App): Pack Guide shows the quest book in the app's language. [app 0.7.16]
- **Added** (App): Home shows the server's player limit beside the players online. [app 0.7.16]
- **Fixed** (App): Home counts the world's day as the game and the dashboard do. [app 0.7.16]
- **Changed** (App): Pack Guide and Performance open on the view they were left on. [app 0.7.16]
- **Added** (App): Performance: every game session's row has Save Report. [app 0.7.16]
- **Fixed** (App): Extras: the Optional Mods panel stands while its list loads, and a failed list has Retry. [app
  0.7.16]
- **Changed** (App): One word for one thing, as on the dashboard. [app 0.7.16]

### App 0.7.15 (2026-12-25)

- **Changed** (App): English labels are in Title Case: buttons, links, options and the names of keys. [app 0.7.15]

### App 0.7.14 (2026-12-25)

- **Added** (App): Pack Guide has a Wiki button beside Mod Page. [app 0.7.14]
- **Changed** (App): English names are in Title Case: pages, views, headings and columns. [app 0.7.14]
- **Changed** (App): A clean reinstall keeps what a player set in EMI. [app 0.7.14]
- **Fixed** (App): The app is built for the Mac again. [app 0.7.14]

### App 0.7.13 (2026-12-24)

- **Added** (App): The pack's settings reach INI files that have sections. [app 0.7.13]

### App 0.7.12 (2026-12-24)

- **Added** (App): Open the Launcher on Home, once the pack is installed and up to date. [app 0.7.12]
- **Added** (App): The app can require signed releases. [app 0.7.12]
- **Fixed** (App): Three packages of the build tools with open advisories are pinned to fixed versions. [app 0.7.12]

### App 0.7.11 (2026-12-23)

- **Fixed** (App): The newest pack release and the app's own update are found beyond the newest 50 releases on GitHub.
  [app 0.7.11]
- **Fixed** (App): A settings file that can't be read is kept aside, and the setup says why it is back. [app 0.7.11]
- **Fixed** (App): The performance check on Windows measures the game the pack's mod names. [app 0.7.11]
- **Fixed** (App): The start time on Help skips an archived log that unpacks to more than 64 MB. [app 0.7.11]
- **Changed** (App): A mod's page opens only on Modrinth or GitHub. [app 0.7.11]
- **Changed** (App): The server's address is set and changed in one place, Settings. [app 0.7.11]
- **Added** (App): Help and Performance give the start and server-join times as medians per pack version. [app 0.7.11]
- **Added** (App): For development, `npm run pages` serves the app's screens to a browser in named states. [app 0.7.11]
- **Changed** (App): Electron 45.8.2, with Chromium's security fixes. [app 0.7.11]
- **Removed** (App): No Mac build in this version: GitHub's Mac machines took no job that day. [app 0.7.11]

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
[app 0.7.20]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.20
[app 0.7.19]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.19
[app 0.7.18]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.18
[app 0.7.17]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.17
[app 0.7.16]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.16
[app 0.7.15]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.15
[app 0.7.14]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.14
[app 0.7.13]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.13
[app 0.7.12]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.12
[app 0.7.11]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.11
