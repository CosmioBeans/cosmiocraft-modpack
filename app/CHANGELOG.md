# CosmioCraft App Changelog

Versions of the CosmioCraft app (tags `app-vX.Y.Z`). The pack's own versions are in
[the main changelog](../CHANGELOG.md). A version's section gets its date when it is released.

## [0.7.20] - 2026-12-30

- **The version in the launcher stays right.** The name of the pack's installation, such as "CosmioCraft 1.13.0", could
  stay at an earlier version with SKlauncher: open during an update, it writes its own list of installations back. The
  app corrects the name the next time Home shows and the launcher is closed. A name of the player's own stays.
- **An open SKlauncher is seen in every form.** On Windows the app saw only the one its setup installs, and now also a
  downloaded jar or program in any folder. An update asks to close it first, as before.
- The green square of a chosen option is centered together with its label.

## [0.7.19] - 2026-12-30

- **Set Up** says that the pack also plays without a server, whose address can be entered later on Home, and, after an
  install, that the first start of the game takes longer than later ones.

## [0.7.18] - 2026-12-28

- **Worlds in the Pack Guide**: a third view beside Mods and Quest Chapters lists the pack's worlds: the Overworld, the
  Nether, the End, the Aether, the Twilight Forest, the Undergarden, the Bumblezone, the Otherside, the Moon, Mars,
  Venus and Mercury. Each has a picture of it as the pack draws it, the way in, and a button that opens its quest
  chapter in the chapters' list. A world is listed when the pack has the mod that adds it.
- **The shader packs shown**: Extras & Graphics has a **Shader Packs** panel under the optional mods, in place of the
  line of names under Iris: the shader packs with what each is like, and beside the list one place in the Overworld as
  the chosen one draws it, starting without a shader pack. MakeUp - Ultra Fast is shown as pack 1.12.5 draws it.
- **Milestones on Home**: under the server's panel, on a server whose operator shares them (server tools 0.3.9 or newer,
  with `shareInStatus` on): the Common Works goals with their scores and next thresholds, and the newest server firsts,
  such as "First on Mars" or "First to Complete Getting Started", with who and when. On other servers the panel is not
  there. Advancement and chapter titles show as the server sends them, in English.
- **A notice when the server is up**: Settings has **Server Notices**, off at first. With it on, the system shows a
  notice when the server is online again after it was down, and when a player joins, by name where the server shares the
  names ("Alder Joined the Server"). No notice comes while the game runs on the same computer. The app then stays open
  after its window closes and looks at the server once a minute: on Windows and Linux with its icon in the notification
  area or system tray, whose menu has **Open CosmioCraft** and **Quit**, on macOS in the Dock. Starting the app again
  shows its window. The app does not start with the computer, and the Windows uninstall also removes Windows' record of
  whether the app's notices are allowed.
- **Advice after a measurement**: where the computer was checked before at another graphics level, a performance check's
  result names what those checks averaged there, next to its own frame rate: "At Medium, 2 earlier checks on this
  computer averaged 73 FPS, 21 more than this check." The level the result suggests comes first. Only checks made the
  same way count: the same kind of check on the same computer, with shaders, Distant Horizons and the battery as now, a
  fixed test from the same place, and none that ran at the game's own frame limit. The figure is the middle one of a
  level's five newest checks, and the saved report has it too.
- **The keys on one sheet**: Controls has **Print Keys** and **Save as PDF**. The sheet lists the keys as they are now,
  by group, on one landscape page in the app's language, Letter or A4 by the computer's country; an action without a key
  has no line. The saved sheet is `CosmioCraft Keys.pdf` on the desktop, or in the downloads folder where there is no
  desktop.

## [0.7.17] - 2026-12-28

- The pack's settings reach EMI's settings file: a release can set one key in one block of a file written as style-sheet
  rules (`config/emi.css`). Pack 1.12.3 uses it for the recipe book button, which opens the game's recipe book; a value
  the player chose in EMI's settings is kept.

## [0.7.16] - 2026-12-27

- **Pack Guide shows the quest book in the app's language**: the names of chapters and quests, their texts and the tasks
  with a title of their own, where the pack has them in that language, and the English text otherwise. Spanish has the
  whole book. Before, the book was English in every language. The app reads the installed version's release once more
  for it.
- Home shows the server's player limit beside the players online: "Online, 2 of 10 Players".
- Home counts the world's day as the game's pause menu and the dashboard do: the first day is Day 1. Before, the app was
  one day behind them.
- Pack Guide and Performance open on the view they were left on, for as long as the app is open. Before, each
  showed its first view again after a visit to another page.
- On Performance, every game session's row has **Save Report**. Before, only the newest session could be saved.
- On Extras, the Optional Mods panel stands while its list loads, and a list that could not be read has
  **Retry**. Before, the panel appeared only once the list had arrived.
- One word for one thing: the chooser of a page's views is named View for a screen reader, as on the dashboard, and the
  texts say "newest" and "the server is stopped" throughout.

## [0.7.15] - 2026-12-25

- English labels are in Title Case: buttons and links (**Check Again**, **Mod Page**, **Clean Up Old Files**,
  **Open the Launcher**), options, the names of keys and of the game's own controls (**Left Click**, **Walk
  Forwards**), and statuses and values ("Online, No Players", "12 Quests"). A short label in front of a sentence
  takes it too, and the sentence starts with a capital ("Voice Chat: Connected in the last game session."). A unit
  stays as written ("12 s"). Sentences stay sentences, and each finding under a performance check ends with a full
  stop.

## [0.7.14] - 2026-12-25

- **Pack Guide** has a **Wiki** button in the row of a mod with a wiki or documentation of its own, beside **Mod
  page**. It opens in the browser. The address comes with the pack's release, so a release from before them shows
  none.
- English names are in Title Case, as the game writes its own: the pages (**Pack Guide**, **Extras & Graphics**),
  their views and headings (**Check and Repair**, **Recent Sessions**) and the tables' columns. Buttons, single
  labels and sentences are unchanged, and so are the other languages.
- A clean reinstall keeps what a player set in EMI, the pack's recipe viewer from pack 1.9.0: the favorites, chosen
  recipes and hidden items (`emi.json`) and its settings and keys (`config/emi.css`). An uninstall offers to keep
  them with the player's other things.
- The app is built for the Mac again: a release has the `.dmg` and `.zip` for Apple Silicon and Intel beside the
  Windows and Linux files. Releases 0.7.11 to 0.7.13 have none.

## [0.7.13] - 2026-12-24

- The pack's settings reach INI files that have sections: a release can set one key in one section, which is how
  Just Enough Items keeps its settings. The first such setting turns off its search through tooltips.

## [0.7.12] - 2026-12-24

- **Open the launcher** on Home, once the pack is installed and up to date: it starts the launcher the pack is
  installed in, with the CosmioCraft installation selected, so that Play there starts the game. The app marks the
  installation as the last one used only while no launcher is open, and starts nothing while an install or update
  runs. The button shows where the app finds the launcher's program: the Minecraft Launcher on Windows (the Microsoft
  Store one or the older one), macOS and Linux, and SKlauncher 3 on Windows. Elsewhere Home says how to start the
  game, as before.
- The app can require signed releases. Once it is built with a public key (`src/core/release-keys.ts`), it installs a
  pack release only when the release's `SHA256SUMS` carries a signature by that key, or is that of a release from
  before signing, and it updates itself only to a signed version; a newer version without that signature is left
  alone, and the foot of the sidebar says so. The key is kept off GitHub. No key is listed yet, and downloads are
  checked against `SHA256SUMS` as before.
- Three packages of the build tools with open advisories (`tar`, `minimatch`, `semver`) are pinned to fixed
  versions. None of them is part of the app that players run.

## [0.7.11] - 2026-12-23

- The newest pack release and the app's own update are found beyond the newest 50 releases on GitHub. The pack, the
  app and the pack's mods share one list of releases, and the app read only its first page: after 50 releases of
  the other kinds, an install or update found no pack release, or the app showed itself as up to date.
- A settings file that can't be read (cut short by a full disk or a power cut) is kept as `settings.json.damaged`,
  and the setup says why it is back. Before, the app started the setup again without a word and replaced the file
  at the first change.
- The performance check on Windows measures the game the pack's mod names. Before, with two games open, it took the
  one that used the most memory.
- The start time on **Help** skips an archived log that unpacks to more than 64 MB, instead of unpacking it whole.
- A mod's page opens only on Modrinth or GitHub.
- The server's address is set and changed in one place, **Settings**. Home's server panel shows the address and the
  server's state; its **Change** button, and **Enter address** when none is saved, open Settings with the field ready
  for typing. Before, Home and Settings each had the same form.
- **Help** and **Performance** give the start and server-join times as medians per pack version, with how many
  sessions each is of, for the version played last and the one before it: Help in a line each ("Version 1.6.3: start
  84.2 s (median of 9 starts), server join 41.0 s (median of 7 joins)"), Performance in a small table over the
  sessions. Before, Help set the last start beside one start of the version before, which said nothing about the
  versions: the starts of one version spread as widely as two versions differ. Without the pack's session files, Help
  shows the two starts from the logs as before.
- For development, `npm run pages` serves the screens to a browser on a made-up computer, in named states (first
  start, up to date, update available, offline, crashed, long lists), with the real core behind them.
- Electron 45.8.2, with Chromium's security fixes.
- This version has no Mac build: GitHub's Mac build machines took no job on the release day. The newest version for
  a Mac is 0.7.10.

## [0.7.10] - 2026-12-21

- The green square moves from the last choice to the new one again. Since 0.7.7 it jumped there at once.
- Offline, with the installed version's details not saved on the computer, **Repair**, **Extras**, **Check files**
  and changes to keys and graphics wait for a connection. Before, they used the details of the newest saved version,
  which can be another version than the installed one.
- A clean reinstall keeps the settings of What Are They Up To: what the game shares with players nearby.
- Two settings saved at the same moment are both kept.

## [0.7.9] - 2026-12-20

- The app's icon and the name at the top of its sidebar are the pack's new ones: a grass block whose sides are the
  night sky, and "CosmioCraft" in pixel letters with a grass top.

## [0.7.8] - 2026-12-20

- The pack can turn resource packs that come with mods on or off, as it does with Cultural Delights' models for
  Supplementaries' ropes. The player's own resource packs stay as they are, and a pack the player turns the other way
  stays so.
- A quest that counts every mob of a kind, such as the creeper hunt with Creeper Overhaul's creepers, names that kind
  in **Pack guide**. Before, it named a zombie.

## [0.7.7] - 2026-12-16

- **Home** shows the points under a change in the release notes as a list of their own. Before, they ran together in
  one paragraph.
- The memory slider in **Settings** names its lowest, highest and suggested amount.
- An install that was already running when the window opened shows its progress at the foot of the page list on every
  page. On its own page it showed nothing.
- The spaces between titles and sections are the same on every page, and the buttons in **Help** have the size of
  those in **Settings**.
- Opened answers, chapters and questions unfold, and the green square moves to the chosen page, key group or graphics
  level. With reduced motion set in the system, they change at once.

## [0.7.6] - 2026-12-16

- The window opens at the size and place it had when it was last closed. The app saved them in the background while it
  closed, and often ended before they were written, which also left small `.tmp` files in its data folder. The next
  start removes those.
- A download that cannot be written to the disk ends with an error. Before, the progress stood still for good.
- The app's record in the game folder (`cosmiocraft-installer.json`) is never replaced while another program holds it
  closed. The app tries again for about a second, then says that the file cannot be read; before, it could start an
  empty record and lose track of the files it had installed.
- A clean reinstall that keeps the player's settings no longer chooses a graphics level over them.
- **Clean up** only ticks the launcher installation that the NeoForge installer makes. One with a game folder of its
  own may belong to another modpack, so it is listed unticked.
- A performance check cannot be started twice at once, and one that fails to start stops reading the computer.
- Memory being moved to the disk during a performance check is recognized on Windows, where only every second reading
  says it. On Linux, a graphics card that reports no figure is shown as unknown, not as idle.
- Without an internet connection, the app looks for one every 15 seconds and shows sooner that it is back.

## [0.7.5] - 2026-12-15

- The app downloads mods from the Twilight Forest team's own site (`maven.tamaized.com`) too, checked against the
  pack's SHA-512 like every other file. Pack 1.5.0 needs this version; an older app asks to be updated first.

## [0.7.3] - 2026-12-15

- The Low graphics level is lighter. Besides the video settings, it now thins out the weather, turns off haze,
  fireflies and other particles in the air, and has the game load models only when they are needed. In the test of pack
  1.4.5, the frame rate rose by about a sixth and the game needed about 0.5 GB less memory. Medium and High bring
  everything back, and a setting changed in a mod's own menu is kept. This needs pack 1.4.5.
- A game already at Low gets these settings with the update to pack 1.4.5. If that update was made with an older app,
  **Extras & graphics** offers **Apply** for Low again.

## [0.7.2] - 2026-12-15

- On macOS and Linux, where deleting the app leaves its settings, downloads and log behind, **App data** in Settings,
  Maintenance, deletes them and closes the app. On Windows the uninstall already does.
- Actions such as **Change**, **Check again**, **Cancel** and **Uninstall** are buttons on every page, as on
  Performance since 0.7.0. Underlined text only opens another page. In Set up, each instance and folder found has a
  **Select** button.
- The texts that app 0.7.0 added to the Performance page are in all twelve languages.
- French: four texts, on Performance and Help, showed "00a0" in place of a space.

## [0.7.1] - 2026-12-15

- A pack release that comes out while the app is open shows on Home without a restart: within a quarter of an hour, or
  when the window comes back to the front. Before, Home asked for the newest release only when the app started.
- After an update, Home offers the next release below that update's result. Before, the result stayed in the button's
  place until the app was closed.
- A server version that wasn't published when Home first asked is asked about again.

## [0.7.0] - 2026-12-15

- The performance check records freezes (every stop of a quarter of a second or more) with their likely cause, such
  as computer memory, Java's memory cleanup, world loading or the graphics driver, and the mod they point to. This
  needs the pack's CosmioCraft mod 0.2.0 (pack 1.4.3); with an older one, the check works as before.
- The check names more than one problem. Beside what limits the frame rate, **Also found** lists freezes, moments well
  under the usual frame rate and the part behind them, little free memory, a game that runs on the weaker of two
  graphics cards, a laptop on its battery, a processor slowed by heat or a power saving mode, and slow server ticks.
- New results: the game froze, and the game reaches the highest frame rate its settings allow (the frame rate limit or
  vertical sync), which needs no change.
- A fixed test: one minute in which the view turns around the player without a frame rate limit. A result names the
  test before it from the same place, so a change of settings can be judged.
- The graphics card's load is estimated from the game's own frames on computers where the system doesn't report it.
  Before, such a check had no figure for it. A reading that fails is tried again, and a gap in a chart names its
  reason.
- Readings adds memory read back from the disk, the processor's speed and the conditions of the check: render
  distance, frame rate limit, shaders and graphics card.
- Save report has all of this as text, with every reading and the session's figures, without server names. Game
  sessions has a Freezes column and saves the newest session the same way.
- The actions on Performance are buttons, not links.

## [0.6.1] - 2026-12-14

- Controls shows each key's name, line and note, and each key group, in the app's language whenever the pack release
  has them, in all twelve languages; before, only Spanish. A missing text shows in English, marked as English.
- The texts that were in English and Spanish only (about a hundred, on Help, Performance, Install, Guide and the
  server's voice chat check) are in all twelve languages.

## [0.6.0] - 2026-12-14

- Electron 45.7.0, with Chromium's security fixes.
- The installed app has THIRD-PARTY-NOTICES.txt in its resources folder: the licenses of the packages it bundles
  (React and the three typefaces), which the build lists from what it actually bundles.
- Help's log upload and problem report hide the signed-in account in every case: its name and account id come from
  the starts of latest.log, debug.log and the log rolled at midnight, so a log begun after midnight, which has no
  sign-in line of its own, is cleaned too. The account id was never hidden before. Ids given as uuid values (Simple
  Voice Chat's player lines) are hidden, and a player named in a chat line is hidden in every chat line, such as
  "Teleported Name to Other", not only in chat messages and join lines.
- The Guide links only to mod pages on Modrinth, GitHub and CurseForge.
- Help's crash rules look for a hand-added jar outside the crash report's mod list, which names every jar the game
  loaded.
- The installed app's Electron can't be run as a plain Node.js, takes no NODE_OPTIONS or debugger arguments, and
  loads the app only from its app.asar (Electron's fuses, set when the installer is built).
- Controls shows each key's name and note, and each key group, in Spanish when the app is in Spanish and the pack
  release has them, and in English, marked as English, otherwise. A clash names the other key as the page shows it,
  and the search matches the words shown. Home's list of new keys before an update is in Spanish too.
- On a short window, such as a laptop's with display scaling, the sidebar shows every page and the versions without
  scrolling, and Pack guide, Screenshots, Controls and Performance's sessions fit the window, with only their lists
  scrolling. Home keeps the server's panel beside the pack down to a window 1000 px wide.
- Page titles no longer draw "fi" as one letter ("Configuración" read as "ConAguración"). A chart's scale sits at its
  right, the top value level with the top line, instead of under it like a time axis. A status that wraps keeps its
  square on the first line. Text in a script the app's typeface lacks, such as Cyrillic, is no heavier than the rest.
- Pack guide's "Mod page" buttons name their mod to screen readers.
- Uninstall CosmioCraft also takes the copy of the release data in the game folder (cosmiocraft/release/pack) to the
  Trash with the pack's mods; the CosmioCraft mod's sessions stay.
- When the uninstall also removes the whole game folder, the pack's own shader packs and gun packs go to the Trash
  with it instead of moving to Documents/CosmioCraft (kept) with the player's things.
- Uninstalling the app on Windows also deletes its data folder (settings, logs, the downloaded Java, updates) and the
  copy of the setup the installer keeps in %LOCALAPPDATA%\cosmiocraft-updater. An update keeps both.
- Uninstall CosmioCraft also sends the folders a clean reinstall set aside ("CosmioCraft (before reinstall ...)")
  to the Trash, and says so before it starts, and takes the mods the pack's updates set aside (backups/mods-...) with
  the pack's mods. The other copies in backups, of the player's settings, keys and server list, stay.
- Uninstall CosmioCraft leaves the launcher's CosmioCraft installation, and its Quick Play shortcuts, when the
  installation is for another game folder that still has the pack. Before, uninstalling the pack from another
  launcher's instance also removed the Minecraft Launcher's installation of a game folder the pack was still in.

## [0.5.0] - 2026-12-13

- The memory suggestion for computers with less than 12 GB is 4 GB (it was 3 GB under 8 GB): the pack keeps about
  2.7 GB in use after a full collection, 3 GB with Distant Horizons.
- Home shows the installed version, the newest release and the server's, with a planned restart, maintenance and the
  server icon; when the server runs another published version, the app installs that one and says why. An update
  first lists what it changes, and the previous version stays one click away.
- Help's Check and repair compares every mod file with the release's pinned list and names the missing, changed,
  switched-off and added files, and a NeoForge other than the pack's. The repair moves added files to a backup folder.
  Every install runs the same check.
- Help recognizes known crashes from the pack's crash rules and offers the fix with an undo: move a hand-added jar
  such as OptiFine to a backup folder, restore the pack's files, give the game more memory, or turn shaders off.
  After a crash or a game that stopped without closing, a line says where the game was.
- Help can upload the cleaned game log to mclo.gs after showing it, and shows how long the game took to start.
- Performance: a Game sessions view lists the last 10 game sessions the pack's CosmioCraft mod recorded, side by
  side: average and 1% low FPS, slowest frame, memory peak, join time and server tick, with sessions that stopped
  without closing and where. While the game runs, a Now panel shows the frame rate of the last two minutes, memory,
  processor and server tick. With the mod in the game, a check also records the frame rate and reads the render
  thread and Java heap from the game.
- The server panel shows the voice chat state and the push-to-talk key, and What's new shows the whole release note.
- The pack's installation in the launcher carries the pack's version in its name, such as "CosmioCraft 1.3.0", and
  each update renames it in place. A name given to it by hand stays.
- Every install, update, repair and way back copies the release data into the game folder for the pack's
  CosmioCraft mod.
- The pack's shader packs and gun packs: shader packs come with Iris and go in the game's `shaderpacks` folder while
  Iris is on; gun packs go in `tacz`. A mod such as Colorwheel can come with Iris the same way. Extras & graphics
  names what comes with each extra, and the Pack guide marks shader packs and gun packs. Check and repair, the
  update preview, the way back and the uninstall cover these files. Shader packs and gun packs added by hand stay.
  The app reads release format 3.
- The pack's settings can be in JSON config files (one value, found by the names that lead to it) and in plain
  `key: value` or `key=value` files, as well as TOML files. Only the value changes; the rest of the file stays as
  written, and a value the player changed stays. A JSON file that isn't valid is left alone.
- A release that can't be used says why, downloads resume where they stopped, long jobs keep going from page to
  page, and the app asks before closing during one or changing the game while Minecraft may be running.
- The app finds the pack where it is already installed, and checks another launcher's NeoForge.
- The app's own update shows as it goes, with Check now. Problem reports hide the player's name everywhere.
- A text a language lacks shows in English.

## [0.4.0] - 2026-12-09

- Pack guide: a quest chapter opens to its quests in the book's order, each with its text, what it asks for, whether
  it is optional or repeatable, and the quests it needs first. A search finds quests by title, text or task.
- Controls: a key changes from its row. The next key or mouse button pressed, with Ctrl, Shift or Alt held or not,
  becomes the key; Esc cancels, and "No key" leaves the action without one. A changed key stays the player's through
  pack updates.
- Controls: every key has a line on what it does under its name (in Spanish when the app is), and the search finds
  keys by it. Pack guide: a library names the mods that need it.
- Every page has one column, centered beside the sidebar, so the title stays in place from page to page. On Home the
  server panel sits beside the pack, at the column's right edge.
- The labels in a row of options sit in the middle of their box whether the green square shows or not, and the
  search fields in Controls and the Pack guide are wide enough for their hints.

## [0.3.0] - 2026-12-08

- Pack guide: every mod in the installed version (or the newest release, before an install), with a line on what it
  adds, a search, and a link to its page; libraries are hidden until asked for. The quest book's chapters are listed
  by group, with their quest counts. Mods and chapters the release before did not have are marked new.
- Screenshots: the game's screenshots in a grid, newest first. One opens large, with the arrow keys for the previous
  and next; it can be copied to the clipboard, opened, shown in its folder or moved to the Recycle Bin or Trash.
- Performance: a check records the processor, the graphics card and memory for 2, 5 or 10 minutes while the game is
  played, then names what limits the frame rate (the processor, the graphics card or the computer's memory) and
  the change that helps, applied with one button. The readings are drawn as charts, and a check saves as a text
  report for whoever runs the server. The last 12 checks are kept.
- Help's answer on a low frame rate starts with the performance check.

## [0.2.3] - 2026-12-07

- Lists, tables and logs sit in framed panels that scroll inside the frame, and pages fit the window: only the area
  under the pointer scrolls.
- The texts in every language are reworded in a neutral, technical register. The Spanish translation is Argentine
  Spanish, and its names for the game's controls match the game's own Argentine Spanish.

## [0.2.2] - 2026-12-06

- The player's server is in the game's Multiplayer list, as "CosmioCraft", once the pack is installed or the
  address is saved. A corrected address replaces the app's own entry. The player's other servers stay as they are,
  and the old list is copied to the game folder's backups first.

## [0.2.1] - 2026-12-06

- Big downloads finish on a slow connection. Each download had 20 seconds in all, so a large mod or an update of
  the app could break off partway, and the install stopped with "GitHub couldn't be reached". Now only the start of a
  download has a time limit; after that it takes as long as it needs, and one that stops arriving for a minute is
  tried again.

## [0.2.0] - 2026-12-06

The app, rebuilt to run on Windows, macOS and Linux. It:

- sets the pack up on a first run: it finds the Minecraft Launcher, SKlauncher or another launcher's instance folder,
  asks for the server's address, and shows what the install will do before it starts;
- installs, updates and repairs the pack, downloading Java 21 for NeoForge's installer when the computer has none;
- shows whether the pack is installed and up to date, with what's new in the newest release, and updates it from Home;
- shows whether the player's server is online and who is playing, from an address the player types once;
- turns the optional mods on and off, and sets the game's graphics to Low, Medium or High;
- lists every key the pack sets, with search, groups, clashes and a reset;
- explains why the last game crashed, makes a problem report without personal details, and answers common problems;
- sets the game's memory, opens the game folder, and offers a clean-up of what earlier installs left behind, a clean
  reinstall that keeps worlds, settings and keys, and an uninstall;
- starts from the earlier Windows app's settings, so a player who used it sets nothing up again;
- updates itself: it downloads a new version in the background, checks it, and puts it in on a restart or when the
  player closes it, on Windows, macOS and Linux alike;
- takes the Minecraft Launcher's Quick Play shortcuts to the pack's installation out with it on uninstall and
  clean-up, and doesn't keep a second copy of what an earlier uninstall already kept;
- comes as a Windows setup, a Mac app (Apple Silicon and Intel) and a Linux AppImage;
- is in English, German, French, Spanish (neutral Latin American), Brazilian Portuguese, Italian, Polish, Turkish,
  Russian, Simplified Chinese, Japanese and Korean: it follows the computer's language, and Settings lists the others.

It isn't signed, so Windows and macOS ask before running it the first time. After that it updates itself.

## [0.1.0] - 2026-12-05

The first beta, for a few players. The app:

- installs, updates and repairs the pack for the Minecraft Launcher (Microsoft Store or standalone), SKlauncher, or
  another launcher's instance folder;
- finds a pack that is already installed and looks after it, with its keys, extras and settings;
- turns the optional mods on and off, sets the pack's keys (with a list of clashes and a reset) and the game's memory;
- offers a clean reinstall that keeps worlds, settings and screenshots, a clean-up of files earlier installs left
  behind, and an uninstall that asks what to keep;
- is in English and Spanish.

It isn't signed, so Windows warns before running it the first time.
