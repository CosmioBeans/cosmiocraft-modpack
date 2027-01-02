# Changelog

## 0.2.36

- The Guide: a window that answers questions about the pack, with F7 or from the pause menu. It searches the quest book,
  the items, the mobs, Create's scenes, the manual of Applied Energistics, the keys, the mods and the pack's own notes,
  all in the game itself, and shows the page with its picture, its items and buttons to the recipe, the quest, the scene
  or the manual (`client/guide`, `guide`). Over an item in a window, F7 opens that item's page.
- The server tells the game where each mob lives, for the Guide's pages, over the optional channels
  `cosmiocraft:ask_homes` and `cosmiocraft:homes`.

## 0.2.35

- Coordinates in braces in a chat message are a link that opens Xaero's World Map there, with a pin on the place
  (`links/PlaceText`, `links/PlaceLinks`, `client/map/PlaceClicks`). An opening brace in the chat line opens a list with
  the current position, the place of death and the other players (`client/links/PlaceRows`). The line after a death uses
  the same link.
- **Ping** in the pause menu's list of players is a ping of Ping Wheel on the player, with its mark and sound
  (`client/players/PlayerPings`). It wrote a line into the player's chat and rang a bell before; the channel
  `cosmiocraft:player_action` no longer carries it.
- Xaero's World Map shows the other players with faces in the size of the interface and their names, and those outside
  the view at its edge with the distance, where a click moves the view to them (`client/map/MapFaces`). Its own faces
  were 20 pixels of the window at every size of it.

## 0.2.34

- The main menu's line that named the last game and its server's state is gone, and the menu no longer asks the server.
  The Continue button stays (`client/menu/Continue`).
- The dots on Xaero's Minimap have a color per kind: monsters red, animals and villagers green, the player's own pets
  purple, items aqua, everything else dark gray. Every living thing but players was yellow. The colors are set once, in
  the map's own files, and a color a player picked stays (`client/map/MapColors`). The mod loads before the map for this.
- Every player has a color, given by the server and kept with the world (`players/PlayerColors`). It is on the name over
  the head, in the chat and in the list of players, on Ping Wheel's pings and on Xaero's maps.
- Xaero's maps show every player of the dimension, near or far, as a face in a frame of the player's color, from the
  places the server tells (`client/map/MapPlayers`, `client/map/MapFrames`).
- The experience bar shows where the other players of the same dimension are, a mark in each one's color
  (`client/players/PlayerMarks`). The setting **Player Marks** under HUD (`hud.playerMarks`) turns it off.
- The pause menu has a list of the players at its top right that opens and closes with a click and scrolls
  (`client/menu/PlayersPanel`): health, position and connection, and the buttons Message, Map, Ping and, for oneself,
  Change Color. The setting **Players** under Pause Menu (`pauseMenu.players`) leaves it out.
- The game rule `showPlayerPlaces`, on at first, decides whether the server tells where players are. Spectators and
  invisible players are never shown.
- Two optional channels, `cosmiocraft:players` and `cosmiocraft:player_action`. A server and a game of different
  versions still go together, without the colors.
- Buttons and sliders have one look in every menu (`client/menu/Controls`): an option's name on the left and its value on
  the right, a slider's field green up to its value, one green button per screen and one fade under the pointer. Tabs,
  checkboxes, the lists' bars and chosen rows match. The setting **Buttons and Sliders** under Game Menus
  (`gameMenus.controls`) turns it off.

## 0.2.33

- A grindstone moves enchantments from an item into a plain book (`enchanting/BookTransfer`, three mixins into the
  game's menu). The levels stay as they are, curses stay on the item, the item stays in its slot, and no experience is
  paid out. The enchantments are chosen in a list in the grindstone's window, which is the mod's own
  (`client/grindstone/GrindstoneWindow`), and a page in EMI shows it (`client/emi/GrindstonePage`).
- The advancement `cosmiocraft:tools/grindstone_book`, with the trigger `cosmiocraft:enchantments_moved`.
- A small star marks an item that is new in the inventory until it has been looked at (`client/found`). The setting
  **New Item Marks** under Windows (`windows.newItemMarks`) turns it off.
- The Blaze Forger of Create: Enchantment Industry goes by the caps of `EnchantmentCaps`, as the anvil does, and takes an
  enchantment off at its full level (`BlazeForgerMixin`).
- The game no longer ends while it loads when a text of the loading screen is measured at the moment Emojiful adds an
  emoji to its list (`EmojiListMixin`).
- Carry On leaves the machines of Northstar, Steam 'n' Rails, Slice & Dice and Trading Floor alone, as it does those of
  Create and its other add-ons (`CarriedBlocks`).
- A colored placard of Create Deco turns back into Create's plain one with white dye
  (`data/createdeco/recipe/placard.json`).

## 0.2.32

- The key **Sort Inventory** sorts the hotbar when the mouse is over it, in every window with slots; it sorted the three
  rows there. The rows and the hotbar are sorted each by itself. The channel `cosmiocraft:sort` names the hotbar with
  `SortPayload.HOTBAR`; a server with an older version of the mod sorts nothing for it. The item in the hand stays in
  its place while its own window is open, such as a filter's (`sorting/HeldWindows`).
- Over the list of an Applied Energistics 2 terminal, which the terminal keeps in order, the key leaves the player's
  inventory alone.
- Music plays again with Raise Sound Limit Simplified, and the pause menu's music player is back. That mod starts sounds
  on a thread of its own and counts a song as playing from the moment it is asked for. The first song is asked for
  while the game still loads, never started, and held the game's music player for the whole session. A song that has not
  started after two seconds of a running sound engine is let go now, and another starts (`MusicChoice.Unstarted`).
- The pause menu keeps its music player while a song is about to start (`MusicPanel`).
- The pause menu reads the sound engine's list of sounds with the list as the lock (`MusicPlayer`): the sound thread
  could change it in between, which would end the game.

## 0.2.31

- The key **Sort Inventory** (`client/keys/SortKey`, the middle mouse button) sorts what the mouse is over in every
  window with slots: a container's storage, or the player's three rows. The optional channel `cosmiocraft:sort`
  (`SortPayload`) names the open window and one of its slots, and the server works out the new contents before anything
  moves (`sorting/Sorting`), in the order of Quark's sort buttons (`integration/QuarkSorting`). Sophisticated Backpacks
  and Storage sort themselves. Slots with a purpose keep their items, and nothing moves when an item would be lost.
- An anvil's price is 39 levels at the most (`AnvilMenuMixin`), so it never refuses an item as too expensive; lower
  prices are the game's own.
- Enchantments go up to level X at an anvil (`enchanting/EnchantmentCaps`). Those with a single level keep it, and nine
  whose next level would do nothing or harm end sooner. Quark's ancient tomes go by the same caps
  (`AncientTomesModuleMixin`, `AncientTomeItemMixin`), and Quark leaves the work on items above an enchantment's own
  level to the anvil.
- The view cell slots of Applied Energistics 2's terminals are at the terminal's right edge
  (`integration/Ae2ViewCells`): the mod's own layout file is served with the strip's place changed, and nothing of the
  mod is copied.
- The loot modifier `budding_amethyst` drops budding amethyst for a pickaxe with Silk Touch.
- The Overworld's nights have an aurora over cold land in two of three nights and a meteor shower in one of eight
  (`Nights`, `Meteors`), worked out from the world's time, so every player of a server sees the same. A shader pack
  marked `aurora` in `planet_shaders.json` shows the mod's aurora; the others have their own.
- Mars has dust in its air and Venus ash (`BlownDust`), fewer with the game's Particles setting at Decreased and none at
  Minimal. The End's dust and far galaxy show with a shader pack marked `end`, BSL.
- A chat line names the place of a death (`client/map/DeathPlace`), and a click on it opens Xaero's World Map there
  (`WorldMapAt`). `deathPlace` under `chat` in the client settings leaves the line out.
- A new install's first join has a line with the quest book's key in place of the update note (`UpdateNote`), and the
  tip about recipes names its two keys (`Tips.isKey`, `LoadingTips.key`).
- The main menu and the pause menu keep their size in every language: the room beside the buttons' labels gives way
  before the menu's unit gets smaller (`MenuRow`).

## 0.2.30

- In the pause menu's deck the rows of words reach their section's edges: in the place (`SkyPanel`) and in the visit
  (`SessionPanel`) the first row's capitals begin at the section's top and the last row's words stand on its bottom
  (`MenuLine.topFrom`, `MenuLine.topOnto`), level with the music player's cover and its buttons, and the song's title
  (`MusicPanel`) begins at the top with them. The sky's picture and the strip of numbers have the same room over them as
  under them, 6 units (`SkyPanel.SPACE`), in place of 5 and 3. The sections are as high as before.

## 0.2.29

- The main menu's lines at the window's edge are words only (`client/menu/MenuWords`): a line of words in two tones with
  room between its facts, and no part that is a picture, a sign or a square in a color. The last game's line reads Last
  Played, the name, the server's state and its players (`Continue`), and the song's line the title and the artist
  (`MenuLook`). `MenuLine`, the deck's line, lost its squares, pictures and items and gained `warning`, words in amber;
  `MenuPictures` keeps the music player's three buttons.
- The pause menu's visit (`SessionPanel`) is built as the place at the deck's other end: a row of words, a framed strip
  as tall as the sky's picture and as wide as the section, and a row of words. The first row names the world or the
  server with its players and ends with the server's load on a bare `Meter`. The strip holds the visit's four numbers in
  cells as wide as each other with a line between them (`cellStart`), each under its item. The last row has the local
  time and ends with the one thing the server tells last (`PauseFacts.told`): its pack in amber where it is not the
  game's, and otherwise its planned restart or its next backup, whichever comes first (`PauseFacts.planned`), a restart
  within five minutes in amber. The delay to the server, the visit's length and a server's pack that is the game's are
  no longer shown.
- The texts `cosmiocraft.pause.restartIn` and `cosmiocraft.pause.backupIn` are new, in English and Spanish;
  `cosmiocraft.pause.ping`, `cosmiocraft.pause.underMinute` and the four `cosmiocraft.pause.label` texts for the
  session, the pack, the restart and the backup are gone.
- A hidden development client never takes the pointer (`DevSteps.guardPointer`): the game takes it only while it holds
  its window to be active, so a hidden game is told at every tick that its window is not, and the step `focused` has an
  effect only after `shown`. `WindowMeter` leaves the pointer where it is in a hidden game.

## 0.2.28

- A web address in a player's chat message is a link for every player (`links/WebLinks`, `links/WebText`): a word that
  starts with `http://`, `https://` or `www.`, underlined in the pack's link color, which opens its page the way the
  game opens any link and shows the whole address under the mouse. A link's text is always the address it opens; an
  address with a name in front of an `@` or with a letter of another alphabet in its site's name stays text. The game
  rule `chatWebLinks`, on at first, switches the links for a world. `ItemLinks` puts them into a message together with
  its item links.
- EMI's keys for the item under the mouse stay quiet while a text field of the open screen has the keyboard
  (`client/emi/EmiKeys`), so a letter typed into a mod's search no longer opens that item's recipes.
- The HUD's parts at the window's edge keep one margin from it. The setting `hud.edgeMargin` holds it in pixels of the
  screen, 10 at first as Xaero's minimap keeps and 0 for each part's own place; `HudPlace.margin` turns it into the
  interface's units the way the minimap does. It moves the game's effects and toasts (`ToastEdgeMixin`), Jade's tooltip
  (`client/hud/JadeEdge`) and FTB Quests' pinned quests (`PinnedQuestsEdgeMixin`).
- The pause menu has a deck on its band, a strip of the band's look with three sections as wide and as high as each
  other (`client/menu/PauseFacts`). The place (`SkyPanel`): the dimension and its biome, in the Overworld the sky as a
  picture with the sun or the moon in its phase on its way, the weather and the night's event (`SkyScene`), and the
  world's time with its day and how long until the night or the day. The music player (`MusicPanel`): the cover, which
  is a pack track's disc, the title and artist, level bars, and the buttons to the next song and stop, or play. The
  visit (`SessionPanel`): the world's or the server's name with its players and the delay, the way traveled, the blocks
  mined, the mobs defeated and the deaths since the join (`client/session/SessionNumbers`), each under an item, the
  visit's length and the local time. The setting `pauseMenu.facts` leaves only the music player.
- On a server the visit also shows what the server tells of itself (`client/session/ServerFacts`): its load on a meter,
  its pack's version, with this game's where the two differ, and the time until its planned restart and its next
  scheduled backup. The mod on the server takes the two times from the server tools (InterModComms, `schedule`;
  `network/Schedule`) and sends them with its message of the tick times as `restart_in_s` and `backup_in_s`.
- In the Overworld the music player has a button that turns the mix: the pack's tracks and the game's songs, the pack's
  only, or the game's only (`client/music/MusicChoice`). A song the new mix leaves out is skipped at once.
- A tip stands under the pack's name at the top of the pause menu and gives way to another one every few seconds
  (`client/menu/PauseTip`); the setting `pauseMenu.tips` switches it off.
- The main menu, the pause menu and the loading screens show the pack's name in its own letters without the block beside
  it. On the main menu the song that plays is named after a note by its title and artist, the versions stand side by
  side, and the last game is named with a colored square for a server's state.
- For the pack's checks, a game that plays steps hides its window, turns its volume down and closes when the steps are
  done, unless its first step is `shown` (`DevSteps`).

## 0.2.27

- A shader pack's programs for a world are made from the folder Iris itself reads for that world: the one the pack names
  for the world, else the one it names for every world, else its root (`ShaderPatches.folder`). MakeUp - Ultra Fast
  keeps the Overworld's programs in `world0` and names no folder for every world, so since 0.2.20 its Overworld was made
  from the simpler programs in its root, which are for worlds it doesn't know: nights too bright and blue, no volumetric
  clouds, plain light on the ground. The other shader packs name `world0` for every world and are drawn as before.
- What mods draw at the HUD's end (the notes of picked-up items, Jade's tooltip, FTB Quests' pinned quests) is drawn in
  front of the HUD's layers. NeoForge draws each layer nearer than the one before and tells of the end at the depth of
  the first, so a note that reached a line of chat lost its start behind the chat's background, and "12x" read as "2x".
  The mod forgets the depths before that event, as the game does once the HUD is done (`HudPlaces.inFront`).
- For the pack's checks, the step `hudmap` forgets the depths after each part it reads, so a part that the game draws
  behind another one is measured whole and counts as sharing that place (`HudMeter`).

## 0.2.26

- The chat on the HUD ends above the hearts, the armor and the food. The game puts the chat's lowest line in the armor's
  row, and at the game's own choice of interface size (427 pixels wide on a screen of 1280 by 720, 480 on one of 1920 by
  1080) the chat, 332 pixels wide, covers the armor. The mod moves the chat by NeoForge's event for its place, up to the
  highest row the bars have: a second row of hearts, a mount's hearts, the air under water. A chat too narrow to reach
  the bars and a game mode without bars keep the game's place, and so does the chat while a message is typed, which the
  game draws itself. A new setting, **Chat Above Bars** (`chatAboveBars` under `hud` in
  `config/cosmiocraft-client.toml`, on), switches it off.
- The oxygen left in a space suit of Northstar's is a row above the food, its right edge on the food's. Northstar draws
  it right of the hotbar, which on an interface under 516 pixels wide (those two screens, for a start) is where TaCZ
  draws a held gun: the gun's picture lay on the time. The mod draws Northstar's layer `northstar:remaining_oxygen`
  shifted and, while a suit of Northstar's is worn, counts the row into the height that the chat and the held item's
  name keep clear. A new setting, **Oxygen Row** (`oxygenRow` under `hud`, on), puts the display back where Northstar
  draws it.
- For the pack's check of the HUD (`tools/check-hud.py`), the DevSteps step `hudmap name` measures what each part of the
  HUD draws in one frame: it reads the picture before and after every layer and logs each part with its box, and every
  two parts whose shapes meet. The step `text Team One` types into the open screen's text field.
- Six more parts of the mod have a switch on its settings screen: **Pack's Main Menu** and **Pack's Pause Menu** (off,
  the game's own menus, or the one another mod picks), **Loading Screen** (off, NeoForge's and the game's own), and
  under the new group Chat **Item Links** (off, the key does nothing, brackets stay text and no list of names opens;
  links that others send still show), **Update Note** and **Voice Chat Hint**. In `config/cosmiocraft-client.toml`:
  `mainMenu.packMainMenu`, `pauseMenu.packPauseMenu`, `gameMenus.loadingScreen`, `chat.itemLinks`, `chat.updateNote` and
  `chat.voiceChatHint`, all `true`.
- Six windows that mods draw in colors of their own take the dark look, each as a window in a color of its own (the mark
  `~` in `LookSettings`): the Bumblezone's honey cocoon and crystalline flower in the orange of honey, Better
  Archeology's table on a sheet of parchment, the tan note in the window of Supplementaries' cannon, and Create's
  toolbox and redstone requester in browns. For Create's two, `OWN_COLORS` names a second color with the shade of the
  first that it becomes: the gold of the toolbox's title bar, on which the look's light title could not be read, and the
  tan of the requester's row of slots.
- The quest book takes the dark look. FTB Quests draws it from a theme file that it reads from every pack after its own,
  and the mod has one now (`assets/ftbquests/ftb_quests_theme.txt`): the ground behind the quests is the sky with its
  stars, the chapter list, a quest's page and the list of keys are windows of the look without stars, and the rims of
  quests and the lines between them have the look's green, gold and blues. `tools/draw-brand.py` draws the three
  pictures the file names. The two white shapes that fill a quest get the night's blues as the game reads them
  (`LookSettings.OWN_COLORS`). With the setting Dark Look off the mod's theme file is served empty (`QuestBookLook`),
  and a resource pack's own theme file still has the last word. FTB Library's own windows keep its colors, which are in
  its code.
- The skies the mod draws are one list (`client/sky/Skies`), and each has a switch. A sky is a class (`WorldSky`) that
  names its worlds, what `planet_shaders.json` calls them and the sun's width there, and takes up the places it draws
  in: the sky's color, before Northstar's stars and bodies, in place of Northstar's stars, after a frame's sky. The
  mixins hand each place to the list, which reaches the sky of the world in view; before, each hook named its worlds,
  and the worlds without air stood in a set of their own beside the shader file's. `OverworldSky` and `SpaceSky` are
  new, with what `StarSky` did for those worlds, and `StarSky` keeps the star map's drawing. Under the new group Skies
  on the settings screen: **The Overworld**, **Space**, **Mars**, **Venus**, **The Aether**, **The End** and **Cube Suns
  and Planets** (`overworldSky`, `spaceSky`, `marsSky`, `venusSky`, `aetherSky`, `endSky` and `skyCubes` under `skies`
  in `config/cosmiocraft-client.toml`, all `true`). Off, the world keeps the sky its own mod draws, from the next frame.
  With a shader pack on, the switch of the Overworld or of the Aether has Iris make the pack's programs again: a pack
  leaves out its own stars only where the map is drawn. What gives a world the sky of its own mod back has no switch:
  ATMOSPHERICS stepping aside, the sun and the missing weather in space, Northstar's planets over the Overworld. New
  unit tests (`SkiesTest`) hold the list against `planet_shaders.json` and the switches' texts.
- For the pack's check of the windows (`tools/check-windows.py`), the DevSteps step `windowmap blocks` sets one block of
  every kind that can have a window in front of the player, opens it and logs how light the window is, with its screen,
  its menu and the pictures loaded for it. `windowmap skip somemod:block` leaves a block out, `windowmap only
  somemod:block` keeps the run to named blocks, and `windowmap screen name` measures the screen that is open.

## 0.2.25

- The main menu has a green **Continue** button once a game was played: it joins the server or opens the world the
  player was in last. Over the copyright line the menu names that game and, for a server, what it answers: "Last Played:
  Friends, Online, 2 Players", or Checking, Offline or Other Version. The mod records the last game in
  `cosmiocraft/last-game.json` in the game folder as the player enters a world; LAN games and Realms are not recorded,
  and a world whose folder is gone gives no button. A new setting, **Continue Button** (`continueButton` under
  `mainMenu`, on), leaves the button, the line and the question to the server out.
- The pause menu has music buttons. Over the place and the time on the left, the line that names the song is followed by
  **Skip** and **Stop** while a song plays, and by **Play** while none does ("No Song Playing"). Skip ends the song and
  starts another of the place at once, a different one where the place has more. Stop ends it, and the next one follows
  after the pause the place keeps between songs. Play starts one without that wait. The buttons act on the game's own
  music player, so they work on the game's songs, the pack's and those that mods give their biomes; music that a mod
  plays by itself, a boss's theme for one, is named and left alone. With the Music slider or the Master Volume at
  nothing the row is not shown.
- The line names every song, not only the pack's tracks: the game's own by their titles and artists ("Now Playing:
  Sweden, by C418"; `assets/cosmiocraft/game_tracks.json`, the names the game gives them from 1.21.6), and a mod's by
  its file ("Now Playing: Ascending Dawn"). The main menu's line does the same. The line above the hotbar (`trackLine`)
  stays the pack's tracks' alone.
- In a world of one's own the music goes on while the pause menu is open, as it does on a server: the game pauses every
  sound there, and the mod takes the music out of that pause. The pause without a menu (F3 and Esc) pauses the music as
  before.
- A new setting, **Music Buttons** (`musicButtons` under `pauseMenu` in `config/cosmiocraft-client.toml`, on): off, the
  row is its line alone and the music pauses with the game.
- The game's other menus have the main menu's band: Options and its screens, the lists of worlds, servers and resource
  packs, Statistics, Advancements and a mod's settings have the band's dark ground behind their title and behind their
  buttons, each with its line toward the middle, and the lines above and below a list are the band's own. A screen takes
  part by how it is built, so a question in the middle of the window, the death screen and a screen that a mod builds
  its own way stay as they are. A field to type in, such as the search over the list of worlds, has the dark ground and
  the edge of the pack's sliders. A new setting, **Menu Bands** (`bands` under `gameMenus`, on), leaves the bands out.
- The waits between worlds are drawn as the pack's loading screen: the dark ground, the pack's name and the green bar. A
  world of one's own that loads has **Loading World** with the percentage in place of the map of chunks. **Loading
  Terrain** and the screens of one line, such as "Saving world", have a piece of the bar that travels, since the game
  can't tell how far it is. Through a Nether portal or an End portal the portal's own picture stays, and so does a
  screen that a mod puts in place of the game's. A new setting, **World Loading Screens** (`worldLoading` under
  `gameMenus`, on), gives the game's screens back.
- The dark look reaches the notes at the top of the window. An advancement's plaque (Advancement Plaques) has the sky's
  blue in place of its cream and keeps its copper, silver or gold rim. The dark text of a note turns light as a window's
  does: the first line of a plaque, and a new recipe's lines on the game's own toast.

## 0.2.24

- Squids drop ink sacs again, and glow squids glow ink sacs: one to three, and more with Looting, as in the game itself.
  Cultural Delights ships its own copies of both loot tables, which give its whole squid item and leave the sacs out, so
  a sac came only from cutting the squid on a cutting board, half the time. Two loot modifiers, `squid_ink_sac` and
  `glow_squid_ink_sac`, add the game's drop back to those tables (`loot_table/entities/squid` and `glow_squid`); they
  load only with Cultural Delights. The whole squid still drops, and still cuts into calamari and, half the time, three
  more sacs.
- Mushroom stew, beetroot soup, rabbit stew and the fermented spider eye are made in the crafting grid again, with the
  game's own recipes. Cultural Delights ships other recipes under the names of the game's five: the stews are turned off
  there, for Farmer's Delight's cooking pot, and the fermented spider eye is aged in its vat with vinegar. The mod ships
  the game's five again under its own name (`recipe/`), only with Cultural Delights; the pot and the vat make them as
  before.
- Every creeper drops gunpowder. Creeper Overhaul takes the game's creeper out of the biomes of its own, and four of
  those drop none: the bamboo creeper of jungles (bamboo), the savannah creeper (acacia logs), the snowy creeper (white
  wool) and the ocean creeper (cod and salmon). The loot modifier `creeper_gunpowder` adds the game's drop, none to two
  and more with Looting, beside what each of them drops (`loot_table/entities/creeperoverhaul/gunpowder`).
- The game's farm animals spawn where Naturalist takes them out: pigs in forests, and cows, sheep, pigs and chickens in
  savannas and swamps, beside Naturalist's own animals there. Naturalist removes them with three biome modifiers and has
  no setting for it. The mod ships a file of each name that does nothing (`data/naturalist/neoforge/biome_modifier`) and
  loads after Naturalist, so the game keeps the mod's files. Animals come with new land: land a world already has keeps
  what it has.

## 0.2.23

- Venus has a sky. Northstar gives it one flat yellow by day and a dark olive at night. Now the underside of its clouds
  is overhead: square cells, pale where the clouds are thin and a dark amber where they are thick, which roll, drift
  with the wind and melt into the air toward the horizon. The sun never shows there; the clouds are paler where it
  stands. Lightning lights a patch of them from above, now and then in clear weather and often in a storm. The game's
  option Hide Lightning Flashes, under Accessibility, leaves this lightning out too.
- Mercury's sun is large, 2.6 times its width from Earth, and has a corona: seven cubes of a pale gold around it, each
  turned against the next, which turn slowly and grow fainter and stronger. Northstar gives the sun nearly one size in
  every world; it also has its width over Venus now, 1.4 times, and from Mars, two thirds.
- The End has dust and a far galaxy in its sky, over the purple clouds that ATMOSPHERICS draws there: clouds of dust lit
  violet, magenta and teal, which drift once around the sky in an hour, and a spiral galaxy in clear sky west of the
  middle island.
- With a shader pack Venus has its clouds over the pack's own sky, in their colors with Complementary, BSL, MakeUp and
  Solas and faint under Photon's bright haze, and the lightning with them. Mercury's sun has the pack's glow in place of
  the corona. The End keeps the sky the shader pack draws for it, without the dust and the galaxy.
- The dark look has a setting: **Dark Look**, under Windows on the mod's settings screen, beside the music's and the
  pause menu's. It is read as the game starts, and the screen says so when it is changed. Before, the switch was the
  line `dark` in `config/cosmiocraft-look.json`; a file that says `false` there still turns the look off, and a new file
  no longer has the line.

## 0.2.22

- Mars has a sky. Northstar gives it one flat color behind the land and white stars at night. Now the sky is
  butterscotch and pales toward the horizon, a blue glow lies around the sun while it is low, at sunset and at sunrise,
  as on Mars itself, and the night shows the pack's star map through the dust: the stars in five colors at seven tenths
  of their light in space, and a faint Milky Way. Its moon Phobos is a cube, as before, and Deimos a dot.
- With a shader pack Mars has the same stars, and the glow with four of the pack's five: Complementary, BSL, MakeUp and
  Solas draw it over their own sky in the new color, and Photon's bright haze leaves little of it. The file of shader
  pack changes has a kind for it, `thin`: a world with air whose stars keep their colors.
- Chipped's workbench has the dark look: the window of its chisel, its other tools and its seven tables. Chipped draws
  it in tan in place of the game's grays, which the look took for wood and left as it was. Its panel is the night
  sky with the grass along the top, its fields are as dark as slots, and its buttons and slots take the same blues.
- A slot that a mod draws itself, such as the blocks to choose from in Chipped's workbench, has the look's thin
  starlight under the mouse, as every other slot has, in place of the game's half white.
- The list of pictures has a mark for such a window, `~`: a window in a color of its own, or a part of one. The
  shades of the color that fills the most of the picture take the look, and its other colors stay.
- The windows of Applied Energistics 2 have the dark look: its terminals, drive, inscriber and the rest, 38 pictures.
  The mod draws them in blue-grays of its own, lighter than the game's grays, on which the look found no panel and
  only turned the labels light. Each of those colors is now set to the game's gray for the same part first, and the
  window then takes the look as one of the game's own; its buttons, scrollers and sheet of signs get the look's blues.
- The spatial storage of Applied Energistics 2 keeps to what players store in it: no other mod's mobs spawn there. The
  rule for a dimension's own mobs has an option for it, `monsters_enter`, so a stored room still takes the monsters
  that stand in it.

## 0.2.21

- The Aether's night has a new sky. In place of the game's white stars it shows the pack's star map through the thin
  air above the clouds: the stars in five colors, more of the faint ones than space shows, and a strong Milky Way. A
  violet haze lies around the horizon, and an aurora stands in the north: curtains of mint rays up to the top of the
  sky and one of pale gold, low behind them. The curtains sway, their rays rise and fall, and the whole aurora grows
  and fades over about a minute. The stars come out at sunset as before; the Milky Way, the haze and the aurora
  follow as the sky turns dark. The Aether has no night before its Sun Spirit is beaten, so none of this shows until
  then.
- With a shader pack the Aether shows the same night: each of the pack's five draws it in place of its own stars,
  as over the Overworld.
- Complementary gets a color that changes from corner to corner for what the mod draws as the stars. It gave every
  triangle the color of one corner, which split a square that fades from one side to the other in two.

## 0.2.20

- The Overworld's night sky is the pack's star map, seen through air: the stars in five colors and the Milky Way
  that the Moon shows, in place of white dots. The Milky Way is faint there and the stars twinkle, each at its own
  pace, and all of it fades with the daylight and in rain. ATMOSPHERICS' shooting stars cross it as before. In a
  rocket's flight the stars stay in view all the way up: where the air thins they keep the light they had on the
  ground, and as it ends they stop twinkling and the Milky Way gains the rest of its light.
- With a shader pack the Overworld shows the same map: each of the pack's five draws it in place of its own stars,
  under its own clouds and beside its own moon, at a brightness set for each pack. With Solas the map's Milky Way
  takes the place of the pack's own; its aurora and its shooting stars stay.
- The changes to shader packs know the Overworld as a pack's home: only what names it counts there, the pack is not
  read a second time for it, and a change can be marked as depending on an option of the pack that a player can
  switch off, so the log does not name it as a change the pack has outgrown.

## 0.2.19

- The worlds without air have a new sky: the Moon, Mercury and the four orbits. In place of Northstar's white dots
  they show the pack's own star map: nine thousand stars in five colors, from blue-white to red, most of them faint,
  and the Milky Way as a band of square cells across the sky, with its bright middle, a dark lane of dust and clouds
  of pink gas. The map is the same in every game and turns with the time of day.
- The suns, planets and moons in Northstar's skies are cubes. Northstar draws each as a flat square; it is now a
  cube with the same picture on its faces, three of which show. A planet or a moon turns once in two of the game's
  days, and the sun lights the faces it reaches, so Earth seen from the Moon and the Moon seen from an orbit have
  their phases from where the sun stands. The sun is a pale cube, without a shader pack with its light around it
  in three fainter steps. The far planets stay dots, and the planet below an orbit stays the one face it is.
- The pack's five shader packs show the map in its colors in those worlds: their star programs, which drew every
  star white, pass each star's color on there, at a brightness set for each pack. With Complementary, only the sun
  glows: the Moon's lightest pixels no longer shine like it.
- Solas Shader 3.10 shows the stars, the sun, the planets and the moons of Northstar's worlds again. Its update
  rewrote the line where the mod keeps them in its sky, so those skies were empty with it since pack 1.6.5, which
  took that version. The log now names a change that fits none of a shader pack's programs ("... has other code than
  its changes were written for ..."), which is how the next such update is noticed.

## 0.2.18

- EMI's search bar no longer lies over a menu. EMI puts the bar in the middle of the screen's foot whatever is
  there, so a menu that reaches down to it (a large backpack, any tall menu in a small window) had the bar across
  the player's own slots. Where the two would meet, the bar moves under EMI's panel of items at the side; where
  they do not, it stays in the middle. A panel narrower than three items takes no bar.
- The menus of the gun tables take the dark look: Timeless and Classics Zero's Gun Smith Table and the tables that
  LesRaisins Tactical, Daffa's Arsenal and other gun packs add, which are all drawn from the same two pictures. The
  rest of that mod stays as it is: its display over the world and the screen that fits a gun are dark already.
- The pack's music starts unannounced: the line above the hotbar that named a track and its artist as it started
  ("Now Playing: In Time, by Stellardrone") is off. The main menu and the pause menu still name what plays, which
  is the credit the tracks' license asks for. The setting **Name the Track** turns the line back on; in the file
  it is `trackLine` in place of `nowPlaying`, so games that had the old setting start with the line off as well.

## 0.2.17

- The title panorama, the Moon that turns behind the menus, shows no borders between its six faces. They were six
  ordinary screenshots: taken while flying, which widens the view by a tenth, so that neighbouring faces repeated
  each other's rims; with the shader pack's vignette, which darkens every face toward its corners; and two of them
  before the light had settled. The faces are now one view from one spot, made by `scripts/make-panorama.py`, and
  a test holds the rows on both sides of each of the cube's twelve edges to be as alike as rows inside a face.

## 0.2.16

- A villager's trades are dark rows in the dark look. Amendments draws them with a tan picture of its own, which
  the look's list did not name, so they stayed tan in a dark window, and pink under the mouse.
- The pause menu's playing time in Spanish reads "Tiempo de juego: 12 min". It was written with "vos" ("Llevás 12
  min jugando"), and the mod's Spanish is one impersonal text for every Spanish locale.

## 0.2.15

- The pack's music. With the mod CosmioCraft Music in the game (a file of sounds without code, made by the pack's
  `tools/build-music.py`), the main menu and its screens play only its tracks, Northstar's planets and orbits play
  only its tracks, and the Overworld plays them in turn with the game's own songs. The game's own music player
  plays them, so the Music slider and the pauses between songs are the game's. When a track starts in a world, a
  line above the hotbar names it and its artist; the main menu and the pause menu show that line while the track
  plays. Without the music file nothing changes. English and Spanish.
- Settings for it, the mod's first: `config/cosmiocraft-client.toml`, section `music` (`menus`, `overworldShare`,
  `space`, `nowPlaying`), with NeoForge's settings screen behind **Mods**, **CosmioCraft**, **Config**.
- Six music discs, the mod's first items: `cosmiocraft:music_disc_in_time`, `_endeavour`, `_nightscape`,
  `_stardome`, `_oumuamua` and `_rendezvous_with_rama`, each with a jukebox song of the mod whose sound is the music
  file's. They are in `#c:music_discs` and in the creative inventory's Tools and Utilities. Two loot modifiers add
  one at a chance to the chests of Northstar's bases on the Moon and Mars (15 of 100) and to the vault rewards of
  Northstar Structures' Luna and Martian chambers (25 of 100).
- The pause menu says where and when the player is, above its band: the dimension and the biome, the world's day
  and time of day and the track that plays on the left; the local time, the length of the session and the world or
  the server, with its players and the delay to it, on the right. The pack's dimensions have names in English and
  Spanish (`cosmiocraft.dimension.*`). `facts` under `pauseMenu` in the client settings turns it off.
- The loading screen says what loads. Under the bar, the stage is on the left (**Loading Mods**, **Loading
  Resources**) and the percentage on the right, and below them a list of at most five rows names what loads now:
  NeoForge's steps while it sets the mods up, each with its count, and the parts of the resource reload that are
  working, the game's by what they load (**Textures**, **Models**, **Sounds**) and a mod's by the mod. A green
  square marks a row that is worked on, a grey one a row whose turn comes next, and the last row counts the rest when
  more is loading than fits. The ring of squares beside the line is gone: slanted stripes run along the bar's filled
  part with every frame the game draws, so the bar itself tells whether the game still draws, and the percentage
  stands at the bar's right edge, above the counts. The note to leave the mouse and keyboard alone is at the foot of
  the window, dimmer and, in a window 1,080 pixels high or more, in smaller letters. English and Spanish.
- English labels are in Title Case: **[What Changed]** and the release's page after an update, **Now Playing**, the
  loading lines, the title of the screen for a pack that does not match the server, the lines of the performance
  test, and the lines of an item's Info page that say where it comes from.
- Wild waystones for the pack's other dimensions: seven of Waystones' biome tags (`waystones:has_structure/...`)
  get the biomes of the Aether, the Twilight Forest, the Undergarden, the Otherside, the Moon, Mars, Mercury and
  Venus, each in a kind of stone that suits the place. Every entry is optional. They generate there with the pack's
  setting that empties Waystones' own list of dimensions.

## 0.2.14

- Item links work with EMI, the pack's recipe viewer in place of Just Enough Items: Shift+T links the item under the
  mouse in EMI's list, its favorites and its recipes, and a click on a link in chat opens the item's recipes in EMI,
  the other mouse button what it is used in. The loading tip about recipes names EMI's keys. The mod no longer has
  a part for Just Enough Items.
- Pages in EMI on where an item comes from other than a recipe: the mobs that drop it, fishing, brushing, and for an
  item without a recipe the blocks that drop it and the mods whose structures hold it in their chests. The data is
  the mod's `assets/cosmiocraft/emi/sources.json`, which the pack's `tools/build-sources.py` writes from the loot
  tables of the pack's mods; a game without EMI never loads the pages. English and Spanish. Twilight Forest's
  Uncrafting tab comes after EMI's other tabs (`assets/emi/category/properties/cosmiocraft.json`).
- One chat line at the first join after a pack update: the installed version and **[What changed]**, which opens
  that release's page on GitHub. The version last told about is kept in `cosmiocraft/pack-seen.json` in the game
  folder. A new install, an earlier pack put back and a game that does not know its pack version show nothing.
  English and Spanish.
- Names are in Title Case, as the game writes its own: the pack's advancements ("Night Shift on Mercury"), the
  Bountiful decrees of the pack, and the key **Link Item in Chat**. English only.

## 0.2.13

- Item links in chat. Shift+T with the mouse over an item links it: in an inventory, a chest, a backpack, the recipe
  book, Just Enough Items' list and recipes, and anywhere else the game shows an item's description. An item out of a
  list need not be had. In the chat line, an opening bracket lists the items whose names fit what is typed after it,
  with their pictures and mods; Tab or a click takes one, the arrow keys move through them. A link is the item's name
  in brackets with its small picture in front: the mouse over it shows the item, a click opens its recipes in Just
  Enough Items, the other mouse button what it is used in. The server decides what a link shows: an item in a
  player's own slot is read there, as it is, and any other item comes as it is made, without enchantments, wear or a
  name of its own. The key is `key.cosmiocraft.link_item`, the channel `cosmiocraft:item_links` (optional: a game
  joins a server without it, and links stay text there).
- The hotbar's frame is the same from the first slot to the last. The dark look read some of the frame's grays as a
  drawing and painted only those light, which left the frame in pieces: a corner here, half a line there. The hotbar,
  the slot of the other hand beside it and the frame around the slot in use now have a painter of their own
  (`NightLook.bar`, the mark `=` in the look's list): the frame in one blue of the sky, the slots' inside without the
  game's dark olive, and the frame around the slot in use in the stars' light in place of the game's faint green.

## 0.2.12

- The windows of the game and its mods have the pack's own dark look: the night sky with a few stars under a rim of
  grass, like a face of the pack's block. The mod repaints the windows' pictures as the game reads them from its
  resource packs, so a window is dark whichever mod draws it: the panels' gray becomes the sky, the white top edge
  grass, slots darker fields, and gray arrows and flames a light blue. Colors stay, but for the tan and brown of the
  game's rows and buttons (the enchanting table, stonecutter, loom, an anvil's name field, and mods' rows in the same
  colors), which become lighter and darker fields of the sky. Dark text in a screen turns to the menus' cream, the box
  around an item's description has the night's colors, and the slot under the mouse has a thin light over it in place of
  a bright square. A mod's windows in the usual folder (`textures/gui`) are found by their grays without being named;
  the list in `LookSettings` names the rest and what stays light (books' pages, signs). `config/cosmiocraft-look.json`
  turns the look off (`"dark": false`) and adds entries. With Mindful Darkness in the game the look stays off.
- The fifteen mobs of Northstar's planets drop items. Northstar 0.6.6 ships an empty loot table for each of them, so
  a fight on the Moon, Mars, Mercury or Venus left nothing. Each mob now leaves what fits it and its planet, with
  Looting counting as for the game's own mobs:
  - **Moon.** Moon snail: slime balls, rarely a lunar sapphire shard. Moon eel: glowstone dust, a bone. Lunargrade:
    titanium nuggets, rarely a lunar sapphire shard. Frozen zombie: rotten flesh, ice, and rarely one broken piece of
    an iron space suit.
  - **Mars.** Cobra: leather, a spider eye. Devil moth: string, gunpowder. Root toad: slime balls, a Mars sprout
    seed, sometimes a Martian strawberry. Echo worm: raw Martian iron, rarely an echo shard.
  - **Mercury.** Raptor: bones, leather. Roach: tungsten nuggets. Tortoise: tungsten nuggets, a turtle scute.
  - **Venus.** Mimic: one raw ore or gem (titanium, gold, copper, quartz, seldom a diamond). Scorpion: spider eyes,
    titanium nuggets. Stone bull: leather, beef (cooked when it burns), volcanic ash. Vulture: feathers, a bone,
    rotten flesh.

  The rare drops (a sapphire shard, a suit piece, an echo shard) need a player's kill. The drops are added to
  Northstar's tables, so a later Northstar with drops of its own keeps them.
- Villages build Etched's bard's house again. Etched 5.1.0 keeps the five templates of that house in the folder the
  game read before 1.21 (`data/etched/structures`), so the game found none of them and no plains, desert, savanna,
  snowy or taiga village had the house. The mod gives the game those templates from Etched's own file under the
  name it reads now; nothing of Etched is copied. It stops by itself when an Etched update moves the files.

## 0.2.11

- Two more decrees for Bountiful's bounty boards. **Cooking** posts jobs for Farmer's Delight's dishes and pays with
  kitchen tools, rich soil and feasts; **Carpentry** asks for furniture, windows and roofs of Handcrafted, Another
  Furniture and Macaw's mods, and pays with logs, timber frames, the furniture hammers, Chipped's carpenter's table
  and axes. Bountiful's own chef and carpenter pools for Farmer's Delight, Supplementaries and Cooking for
  Blockheads had no decree that used them, and are part of these two.
- A mutant enderman leaves its Endersoul Hand when it dies. Mutant Monsters 21.1.1 ships an empty loot table for
  the mutant enderman, so nothing in the game gave the item.
- The large supply bag (`quest_bag_rare`) and the treasure bag (`quest_bag_epic`) roll one more stack, from a table
  of the pack's mods: Create and Crafts & Additions parts, Waystones scrolls and warp dust, food and drink of
  Farmer's Delight, Brewin' and Chewin' and Let's Do Vinery, Aquaculture hooks and neptunium nuggets, an Iron
  Furnaces augment, a Sophisticated Backpacks stack upgrade, Quark's torch arrows and diamond heart, and Exposure
  film. Loot modifiers add the two tables (`quest_bag_rare_mods`, `quest_bag_epic_mods`), which load only with
  those mods; the bags themselves still name only the game's own items. No item in them is one a quest asks for.
- Chests in the world can hold items of sixteen of the pack's mods, which no chest held. Nine tables
  (`cosmiocraft:chests/world/...`) hold them by kind: wine, beer and cheese (Let's Do Vinery, Brewin' and Chewin');
  crops and seeds (Cultural Delights, Rustic Delight); sea food, hooks and bobbers (Ocean's Delight, Aquaculture);
  End's Delight dishes; Create and Crafts & Additions parts; Sophisticated Storage and Backpacks upgrade bases and
  Iron Furnaces augments; Waystones scrolls and warp dust with Comforts' sleeping bag; Doggy Talents Next treats;
  and Timeless and Classics Zero ammunition. Loot modifiers (`world_*`) add one stack from a table to some of the
  chests of a fitting kind, 15 to 50 in a hundred: village houses and workshops, shipwrecks and ocean ruins,
  mineshafts, dungeons, strongholds, outposts, mansions, end cities, and the matching chests of When Dungeons Arise,
  Northstar's bases and YUNG's Better Strongholds and Better Desert Temples. Each file loads only with the mods it
  names.
- Four data files that other mods ship in a folder the game no longer reads are there under the name it reads. A
  tiny skull of Enderman Overhaul 2.0.3 drops itself when broken, where it dropped nothing. Lava beside the Leteos
  compost of My Nether's Delight 1.10.4.1 is its booster again. The honey and sugar water of the Bumblezone 7.20.2
  are fluids that Create's hose pulley draws without end from a large body, and sugar water washes items in front
  of an encased fan.
- Two more stand-in loot tables, for Dungeons and Taverns 4.4.4: six trial spawners of its shrine and the shulker boss
  spawner of its End castle name a table that does not exist for what they drop on players while ominous, so they
  dropped nothing. They drop the potions of the shrine and of the End castle now.

## 0.2.10

- A trident with Loyalty I comes back again. Northstar Structures replaces the game's Loyalty enchantment so that its
  Medusa sword can take it, and counts the return speed from zero: Loyalty I returned nothing, II worked as I and III
  as II, on every trident. The mod ships the enchantment again and loads after Northstar Structures, so its copy is
  the one the game keeps: every thrown weapon returns as in the game itself, one step of speed for each level, and
  only the Medusa sword keeps Northstar Structures' count (the entity types in the tag
  `cosmiocraft:loyalty_from_zero`). Loyalty goes on tridents and on what Northstar Structures lists for it (the item
  tag `cosmiocraft:enchantable/loyalty`), and costs in the anvil what it costs in the game.
- Carry On no longer lifts the blocks that hold a place's loot or its fight: Lootr's chests, barrels, shulker boxes
  and brushable blocks, Quark's chests in their Lootr form, trial spawners and vaults, Quark's monster box, the
  Aether's treasure chest, and Cataclysm's four altars and its boss respawner (the block tag
  `carryon:block_blacklist`). A plain monster spawner can still be carried.
- The Veinmine enchantment works on Born in Chaos's three ores: both infected diamond ores and the dark metal
  deposit join the block tag `c:ores`, which VeinMiner's group of ores is. Every other ore of the pack, in every
  dimension, is in that tag already (131 blocks).
- A dimension keeps to its own mobs. In the biomes of the Aether, the Twilight Forest, the Undergarden, the
  Bumblezone, the Otherside and Northstar's moons and planets, only mobs of that dimension's own mods spawn, and
  the game's own where the dimension lists them itself (a new kind of biome modifier, `cosmiocraft:own_spawns`).
  Born in Chaos adds 45 of its mobs to every biome there is and limits about half of them to the Overworld in its
  code, and Creeper Overhaul added three of its creepers to the caves of the Moon and Mars. Mobs from spawners and
  structures are not affected. The log says at each start how many spawns were taken out.
- A wild monster of another mod no longer walks into those six dimensions through a portal either. A portal takes
  any mob that steps into it, so a creeper that follows a player into the Aether's portal arrived there: no mod gives
  the game's creeper a spawn in the Aether. A monster that never despawns, as one with a name tag, still travels, and
  so do animals, villagers and every other mob that is not a monster.
- 63 chests, barrels and pots in the pieces of other mods' structures, always empty until now, hold loot. Structures of
  When Dungeons Arise (the bandit towers, illager fort and hall, mushroom houses, giant mushrooms, greenwood towers),
  Dungeons and Taverns (the illager hideout), Towns and Towers (the forest ruins and two houses), Deep Aether (the altar
  camp) and Cataclysm (a desert village house) name 26 loot tables that no mod has: misspelled, renamed or left behind.
  The game fills such a container with nothing. The mod ships each of the 26 as a stand-in that rolls the table that was
  meant, or the nearest table of the same structure, and loads only with its mod.

## 0.2.9

- A player joining no longer holds the server for about three seconds. Advancements that only unlock recipes are
  not loaded while Quark unlocks every recipe at login: its Automatic Recipe Unlock and its "Filter Recipe
  Advancements", both on by default (in Quark 4.1-490 that filter changes nothing). The pack has more than 8,000 of
  them, every player had completed each one, and the game read them from the joining player's file on the server
  thread, in a step whose time grows with the square of their number. Their entries are also taken out of a player's
  file before the game reads it, so the first join after the update does not wait for them one last time. An
  advancement that another one hangs from stays, and so does one that rewards a recipe on Quark's "Ignored Recipes"
  list.
- The common works board (the scoreboard objective `cc_works` of the server tools mod) has its title in the game's
  language. The server tools mod names it with the text key `cosmiocraft.common_works`, which no language file had, so
  every game showed the English title.
- The update files Veinminer downloaded into `config/Veinminer/update/` before the mod stopped its update checker
  are removed as the mod loads, on the server and in players' games, and the folder with them once it is empty. A
  file there that is not a jar stays.

## 0.2.8

- The loading screen has a ring of squares that turns as long as the game draws frames, so a game that is still loading
  is told apart from one that is stuck, and a note to leave the mouse and keyboard alone until loading ends. Its line
  with the progress and the note show from the start of the first load, drawn with the game's font pictures before the
  game's own font has loaded.
- The game's window has the pack's icon in place of the game's grass block: in the taskbar, the window's corner and a
  Mac's dock.
- A server without a server-icon.png of its own shows the pack's icon in the server list.

## 0.2.7

- The menus and the loading screen show the pack's new icon and name: a grass block whose sides are the night sky,
  and the name in pixel letters with a grass top. tools/draw-brand.py draws them.
- AmbientSounds is silent in the Undergarden and the Bumblezone, which have ambient sounds of their own. It played the
  Overworld's there by biome name, so forest birds could sing in the Undergarden's forests. The Otherside has the deep
  dark's drone and dripping water.
- With the shader packs, the glow of the Noctilume mod's mineral pools is rose and that of its caves star white, as they
  are without them.

## 0.2.6

- The pack's own main menu, pause menu and loading screen. The main menu shows the Moon base behind a dark band with the
  pack's name, Singleplayer, Multiplayer, Mods, Options and Quit Game, and the pack and game versions above it. The
  pause menu has the same band over the blurred world, with Back to Game in green. Buttons that other mods add to these
  two menus are left out. Both keep their proportions at any window size and GUI scale.
- The game's buttons and sliders are dark in every menu, and the panorama behind the other menus is the Moon.
- The title screen's server line and its Join button are gone, with the reading of the server tools' object in a
  server's status answer that only the line used. The multiplayer list and the app's Home show the server.
- More Armor Trims' Witness and Myth templates can be found. Witness comes from a block that Minecraft 1.21.1 doesn't
  have, the creaking heart of the pale garden, and Myth had no source at all, so the advancement for using every trim
  couldn't be completed. Witness is now in a third of woodland mansion chests, the dark forest's own structure, and Myth
  among the rare finds of suspicious gravel in trail ruins.
- Two mob tags for the quest book's monster hunts: `cosmiocraft:creepers` holds the creeper and Creeper Overhaul's
  creepers, and `cosmiocraft:endermen` the enderman, Enderman Overhaul's endermen and Bygone Nether's warped enderman.
  Enderman Overhaul takes the plain enderman out of most biomes, so a hunt that counted only it would hardly move.

## 0.2.5

- Leaving a world no longer hangs on "Saving world". When a world closed right after fast travel over new land,
  Minecraft could wait forever for chunks it was still generating, and ending the game there lost what had changed in
  the world since its last save. The same fix covers a server that stops while it generates land.
- The worlds of other mods have their own skies again. ATMOSPHERICS drew its sky over them: the Moon had the
  Overworld's sky, without stars or the Earth, and the Aether and the Twilight Forest lost theirs. The Overworld's night
  sky shows Northstar's planets again, and the sky turns dark with stars while a rocket leaves.
- The six shader packs treat each of Northstar's worlds as what it is. The Moon, Mercury and the orbits have a black sky
  with stars, no haze, no clouds and no moon of the pack's own; Mars and Venus have their own sky colors. Before, the
  packs drew all of them as the Overworld.
- The sun stands in the sky of Northstar's worlds, which left it out. Venus stays under its clouds.
- Rain and storms no longer dim the Moon, Mercury and the orbits, and AmbientSounds is silent there.
- The Noctilume mod's dimension has its own sky with the shader packs, and its glow keeps the color of the place: teal
  in the meadows, blue in the forest.

## 0.2.4

- The items shown on Sophisticated Storage's barrels are no longer black with smooth lighting off, which is how the Low
  graphics level of the CosmioCraft app sets it. Barrels facing north or south were right before; those facing east,
  west, up or down took the light from inside the barrel.

## 0.2.3

- **Stop check** in the CosmioCraft app also ends a fixed test that still waits for the game to come to the front.
  Before, it started anyway once the player was back in the game.
- The fixed test's line in the game says what stops it: moving, attacking or using something.
- Goals for two quests that couldn't be finished: opening Quark's matrix enchanting table, and holding any of Simply
  Swords' unique weapons.
- The tavern cartographers of Dungeons and Taverns offer their quest maps after the first trade, and When Dungeons
  Arise's fishing hut and Thornborn Towers have their advancements again. The game left these out because their mods
  name two parent advancements they don't have; this mod adds both, without showing them.

## 0.2.2

- A short hitch every two seconds is gone. On Windows, asking Java for the game's processor use took about 30 ms, and
  the mod asked on the thread that draws the frames, for its session file. It now works the figure out from the
  processor time, which takes a fiftieth of a millisecond.
- All programs' processor use is known on Windows computers whose performance counters don't answer.
- Session files count every freeze by its cause, not only the 20 longest, and say how often Java had to clean all of
  its memory at once.

## 0.2.1

- A server no longer drops a player ("Timed out") whose game stands still while a shader pack builds. Minecraft held
  back its answers to the server for as long as its window was stuck, and the server waits 15 seconds for one. The
  game now answers for up to two minutes; a window stuck for longer has hung, and the server drops the player as
  before.
- The texts of the fixed performance test are in all twelve languages.

## 0.2.0

- Session files name the freezes of a session: every frame of 250 ms or more, with its likely cause (computer memory,
  garbage collection, loading, the graphics driver, the window, waiting or the game itself) and, where the render
  thread's stack shows one, the mod it was in.
- A fixed test for the CosmioCraft app: the view turns around the player for a minute without a frame rate limit, so
  results from the same place can be compared.
- Session files name the computer's memory, the graphics card, its driver and the display's refresh rate. The live
  lines add free memory, the computer's processor use, video memory, the game's settings and how far the graphics card
  trails the game, which tells its load on computers where the system doesn't report it.
- Simple Voice Chat's push to talk and whisper wait for their modifier. With push to talk on Z and whisper on Alt+Z,
  a plain Z whispered, so speech reached half as far as the server allows.
- Keys that write text no longer act while text is being written in the chat, a sign, a book or any text field: push to
  talk and whisper don't speak, TrashSlot's Delete doesn't delete the item under the mouse (in the inventory it did,
  with JEI's search in use), and the open keys of Sophisticated Backpacks and the Aether's accessories and Quark's
  inventory keys stay out. With an inventory open and no text field in use, they work as before.
- Supplementaries' quiver key waits for its modifier, so dropping an item with Q no longer opens the choice on Alt+Q.
- The comparison with the release data finds a mod whose file only wraps it, as MezzConfig's does. Such a mod counted
  as missing in the log, session files and crash reports.
- Titles and subtitles too wide for the window, such as a server's stop and restart warnings, are drawn smaller
  instead of running past its edges.
- Northstar Structures no longer writes a line to the log every 10 seconds about its Luna Warm search.

## 0.1.3

- Every text is in all twelve languages. Before, the texts added in English and Spanish only (the title screen's
  server line, the advancements, the refusal screens, the voice chat note and the loading tips) showed in English in
  the other ten.

## 0.1.2

- Veinminer's update check is matched by its whole signature, so a later Veinminer that changes it starts with its
  own check instead of stopping the game at start.
- On Windows, a session file another program holds open for a moment (the app reading it, a virus scanner) is
  written again after a short wait, up to five times, instead of failing. When the last write of a session failed,
  a game that closed normally was recorded as having stopped without a clean exit.

## 0.1.1

- The loading screen tip about pings no longer promises a ping wheel: Ping Wheel has none, and a held ping key repeats
  the ping. The tip names the ping key and the player list key, which, held, shows who placed each ping.
- Language providers and libraries that NeoForge loads as plugins, such as Kotlin for Forge and KotlinLangForge, count
  as loaded for the pack fingerprint. They were reported as missing in the log, the session files and crash reports
  on every side, though they were loaded; joins were not affected, since both sides counted them the same way.

## 0.1.0

- A refused join names both pack versions and what fixes it; the channel `cosmiocraft:pack` compares the mods both
  sides need. The title screen shows whether the CosmioCraft server is online, who plays and a Join button.
- Session files with frame times, memory, join and startup times for the CosmioCraft app, a CosmioCraft section in
  crash reports, and a chat line when voice chat does not connect.
- Advancements: a mission log tab for each Northstar orbit and landing, a night on Mercury, the grand tour, tungsten,
  the Martian steel suit, the abandoned bases, Luna and Martian chambers and the first When Dungeons Arise and
  L_Ender's Cataclysm structures; Exposure photos in orbit, in a lunar base and of a Warden; Delight meals on each
  body; a Biomes O' Plenty tree grown on Mars; and a hidden one for an Emotecraft emote played near another player.
- Hidden advancements that quests use as tasks, with the mod's own triggers: a chat message or speech over Simple Voice
  Chat (`cosmiocraft:spoke`, which also tells a Xaero's Minimap waypoint shared in chat), a voice group joined, an
  Open Parties and Claims chunk claimed, an Enhanced Celestials lunar event lived through or enchanted under, a
  pickaxe with Veinmine and an eye of ender placed in an End portal frame. When a repeatable FTB Quests quest that
  needs one of the mod's advancements completes, the advancement is revoked from the party's members online, so the
  next time counts again.
- A tip at the bottom of the game's loading screens, another each time one opens: one of 22 about the pack, in
  English and Spanish, each shown only with the mod it is about and with the keys as they are bound, or, about one
  time in three when the Aether is loaded, one of the Aether's own tips.
- With Distant Horizons, the game's fog stays off where Distant Horizons turns it off, also when a mod sets the fog
  distances after it (ATMOSPHERICS does, per biome): the mod asks Distant Horizons' own check after every fog setup
  and sets Distant Horizons' distances again.
- Northstar's Mars worm nests stay within the area a feature may change, so they are no longer cut at chunk borders
  and no longer log an error for each block the game refuses (about 350 for every 441 chunks of Mars).
- Structures from mods skip Brewin' and Chewin's own data fixer, which renames two of its 2024 items and recipes and
  ran over every structure the first time it loaded after a start: Mars generates in 15 s instead of 21 s and with
  0.9 s of garbage collection pauses instead of 2.3 s, on the local test server.
- Veinminer's update checker no longer asks Modrinth for the newest version and no longer downloads that version's
  jars into `config/Veinminer/update/` at every start (Veinminer 2.14.1 did so whatever its settings said, even when
  it was current): the check answers that the installed version is the newest.
- My Nether's Delight's trophies show up in bastion treasure chests again, and its other loot in hoglin stable
  chests: its own loot modifiers for them don't load in 1.10.4.1, so the mod adds working copies.
- A hidden advancement, `cosmiocraft:world/illager_structures`, for every illager and witch structure of Dungeons and
  Taverns, with YUNG's witch huts in place of the vanilla swamp hut, which YUNG's Better Witch Huts turns off. The
  advancement Dungeons and Taverns has for this needs the vanilla hut and can't be completed in the pack.
- JEI no longer lists the Iron Furnaces items that can't be made in the pack, which has no silver and no
  Allthemodium: the silver, Million, Allthemodium, Vibranium and Unobtainium furnaces, their upgrades, the rainbow
  plating, the rainbow core and rainbow coal (item tag `c:hidden_from_recipe_viewers`).
- Four quest loot bags, `cosmiocraft:chests/quest_bag_common`, `_uncommon`, `_rare` and `_epic`, with vanilla items.
- Brewin' and Chewin' spirits burn as Northstar rocket fuel at half of biofuel's energy, and Bountiful has decrees for
  Northstar, the Aether and Deeper and Darker. Each part loads only when the mods it uses are present.
- Born in Chaos' common overworld monsters and its corpse fish spawn half as often, so they make up about a fifth of
  the night's monsters instead of two fifths; its bosses keep their rates. A biome modifier type,
  `cosmiocraft:scale_spawns`, multiplies the spawn weight of the mobs in an entity tag.
- Leaving a world no longer stops the game when a mod checks for ladders while the server settings unload (LR
  Tactical's idle animations do): NeoForge's ladder check answers with its default setting until they load again.
- First version.
