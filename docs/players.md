# Players' Guide

The **CosmioCraft app** installs CosmioCraft on Windows, macOS and Linux, keeps it up to date, explains crashes, and
repairs or removes it. It never asks for a password, downloads only from the sites in [privacy.md](privacy.md), and
checks every file against its checksum before using it. It starts in the system's language (one of 12); Settings
changes it.

## What Is Needed

- Windows 10 or 11 (64-bit), macOS 12 or later, or 64-bit Linux. Nothing else needs installing.
- Minecraft: Java Edition and a launcher: the Minecraft Launcher, SKlauncher, or one with its own instances, such as
  Prism Launcher.
- At least 8 GB of memory (16 GB is better), and about 900 MB of downloads for the first install.

## Installing the App

The app for each system is in the *Assets* of the newest **CosmioCraft app** release on the
[releases page](https://github.com/CosmioBeans/cosmiocraft-modpack/releases). The releases called just
**CosmioCraft** are the pack, which the app downloads itself.

- **Windows:** download and open **CosmioCraft-Setup.exe**. If Windows shows **Windows protected your PC**, click
  **More info**, check that it says *App: CosmioCraft-Setup.exe* and *Publisher: Unknown publisher*, then click
  **Run anyway**. Setup installs the app for the current Windows account only, in
  `%LOCALAPPDATA%\Programs\cosmiocraft`, with a Start menu entry. It never needs an administrator password: if a
  prompt asks to let the app make changes to the device, or asks for a password, click **No** and
  [report it](#reporting-a-problem).
- **macOS:** download `CosmioCraft-mac-arm64.dmg` (Apple Silicon, M1 and newer) or `CosmioCraft-mac-x64.dmg` (Intel),
  open it and drag **CosmioCraft** into **Applications**. The app isn't signed by Apple, so the Mac refuses it the
  first time: in **System Settings**, **Privacy & Security**, choose **Open Anyway** for CosmioCraft. App releases
  0.7.11 to 0.7.13 have no Mac files: the newest one before them is
  [CosmioCraft app 0.7.10](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.10).
- **Linux:** download `CosmioCraft-linux-x86_64.AppImage`, make it executable (in the file's properties, or with
  `chmod +x`) and open it. AppImages need FUSE 2, which Ubuntu 22.04 and newer leave out:
  `sudo apt install libfuse2t64` (`libfuse2` on 22.04).

### Browser Warnings

The app has no paid signing certificate and few downloads, so a browser may warn before keeping it. For a file from
the releases page above:

- **Microsoft Edge** (*isn't commonly downloaded*): point at the download, click **More actions (...)**, then
  **Keep**. In the next window, click **Show more**, then **Keep anyway**.
- **Google Chrome** (*Suspicious download blocked*): in the downloads list (Ctrl+J), choose **Download suspicious
  file** for the CosmioCraft file. The button's place varies between Chrome versions.

### Smart App Control

On some Windows 11 PCs, *Smart App Control* blocks the setup and offers no **Run anyway**. Windows has no exception
for a single app, only turning Smart App Control off for the whole PC
([Microsoft's FAQ](https://support.microsoft.com/en-us/windows/smart-app-control-frequently-asked-questions-285ea03d-fa88-4d56-882e-6698afdb7003)).
Leave it on and report the block instead.

### Antivirus Programs

An antivirus can flag a new unsigned program, even a clean one. If **360 Total Security** blocks or removes the setup
or the app:

1. **Restore the file.** In **Virus Scan**, open the quarantine list (**View Quarantine** or **Quarantine**), tick
   the CosmioCraft file and click **Restore**. If it offers to **add the file to the Trust List**, tick that too.
2. **Trust the app's folder.** In the main menu (top right), open **Settings**, **Trust List**, then **Add
   Directory**. Pick `C:\Users\<Windows user name>\AppData\Local\Programs\cosmiocraft` (`AppData` is hidden: type or
   paste the path) and click **OK**. Add only this folder, never the whole Downloads folder or drive.
3. **Report it,** with the file 360 flagged and the threat name it showed (a screenshot is best).

Button names vary a little between versions of 360. In other antivirus programs, restore the file from quarantine,
then add an exclusion for that one folder.

## Installing the Pack

Close Minecraft and the launcher before an install, update or repair; the app checks and names what is still open.

**Set Up** on Home starts the setup. When CosmioCraft is already on the computer (installed by an earlier app, the old
PowerShell menu or by hand), **Use This Installation** lets the app manage it where it is, with its keys, extras and
settings. Setup also lists the folders the pack was played in; installing into one of them keeps its worlds and
settings. Otherwise setup has three steps:

1. **Launcher:** the **Minecraft Launcher**, **SKlauncher** or **Another Launcher** (an instance it finds, or any
   instance folder).
2. **Server:** the server's address, from the server operator. **Skip** leaves it for later, in Settings; Home's
   server panel has a button that opens the field there.
3. **Install:** the optional mods (Iris Shaders, Distant Horizons, Sodium Extra and Ok Zoomer; Iris and Distant
   Horizons need a good graphics card and more memory), then **Install**. Mods from elsewhere already in the folder
   can be moved to a backup folder, since another pack's mods usually crash the game. A computer with no Java 21 also
   downloads the NeoForge installer's Java (about 50 MB), for the app's own use only.

The app then installs the mods and NeoForge, adds a **CosmioCraft** installation with its own game folder
(`instances/CosmioCraft` in the Minecraft folder) to the launcher, and adds the server to the game's server list.
Other installations and worlds stay as they are. To play, start **CosmioCraft** in the launcher; the first start
takes a few minutes. **Open the Launcher** on Home opens the launcher with CosmioCraft selected. The button is there
when the pack needs nothing first and the app finds the launcher's program: the Minecraft Launcher on Windows (from
the Microsoft Store, or the older one under Program Files), on macOS (`Minecraft.app`) and on Linux
(`minecraft-launcher`), and SKlauncher 3 on Windows. With another launcher, Home says how to start the game.

### SKlauncher

- Close SKlauncher completely first, including from the system tray (right-click its icon, **Exit**): it reads its
  installations only when it starts, and can drop a new one, or put an earlier version back in its name, when it
  saves. The app corrects the name the next time Home shows and SKlauncher is closed.
- **SKlauncher 3:** choose **SKlauncher**. After the install, pick **CosmioCraft** in SKlauncher's sidebar.
- **SKlauncher 4** imports instances as copies, which updates wouldn't reach. Create a NeoForge instance in
  SKlauncher and continue as for [another launcher](#another-launcher).

### Another Launcher

In that launcher, create an instance with the Minecraft and NeoForge versions the app shows, start it once and close
it. Then choose **Another Launcher** and pick the instance; the app says whether its NeoForge version is the one the
pack needs. The instance's memory is set in that launcher.

## The App's Pages

- **Home** shows the installed, newest and server versions with the next action (set up, update, or **Open the
  Launcher**; see [Updating](#updating)), and the server's status (see [On a Server](#on-a-server)).
- **Pack Guide** describes the pack's mods, quests and worlds. A mod's row opens its page in the browser, and its own
  wiki or documentation where the mod has one. The quest chapters are in the app's language where the pack has them in
  it, and in English otherwise. **Worlds** lists the Overworld, the Nether, the End and the worlds the pack's mods add
  (the Aether, the Twilight Forest, the Undergarden, the Bumblezone, the Otherside, the Moon, Mars, Venus and Mercury),
  each with a picture of it as the pack draws it, the way in, and a button that opens its quest chapter.
- **Extras & Graphics** sets the graphics level and the optional mods; a shader pack is chosen in the game, in Iris's
  shader pack menu. Under the optional mods, **Shader Packs** lists the shader packs that come with Iris and shows one
  place in the Overworld as the chosen one draws it, so two are compared by switching between them. Low also thins out
  the weather and turns off haze, fireflies and other particles in the air; Medium and High bring them back. At every
  level the pack has the game load item and block models only when they are needed, which saves about 0.5 GB of memory
  and shortens the start.
- **Controls** shows and changes the pack's keys. **Print Keys** and **Save as PDF** put the keys as they are now on one
  sheet of paper, by group; the saved sheet is `CosmioCraft Keys.pdf` on the desktop, or in the downloads folder where
  there is no desktop. An action without a key has no line on the sheet.
- **Performance** and **Help** are described below.
- **Settings** holds the launcher, game folder, game memory, server address, language, and Maintenance. **Server
  Notices**, off at first, has the system show a notice when the server is online again after it was down and when a
  player joins, by name where the server shares the names; none comes while the game runs on the same computer. With
  notices on, the app stays open after its window closes and looks at the server once a minute: on Windows and Linux its
  icon stays in the notification area or system tray, with **Open CosmioCraft** and **Quit** in its menu, and on macOS
  it stays in the Dock. The app does not start with the computer.

Under Maintenance, **Clean Up Old Files** moves what earlier installs left behind (downloaded releases, helper
scripts, temporary files, the old PowerShell menu, extra launcher installations, other game folders) to the Recycle
Bin or Trash. **Clean Reinstall**, for an install that **Check and Repair** can't fix, sets the game folder aside
(nothing is deleted), installs the pack fresh, and copies back worlds, screenshots, settings and keys.

### Performance

**Game Sessions** lists the last 10 sessions with their frame rate, freezes, memory and server tick; while the game
runs, **Now** shows the last two minutes. Both need the pack's CosmioCraft mod in the game. **Save**, in a session's
row, saves that session's figures to the Desktop or Downloads. Over the list, a small table gives the median start time
and the median server-join time of each pack version's sessions, with how many each is of, for the version played last
and the one before it. The page opens on the view it was left on.

**Performance Check** has two kinds:

- **Normal Play** records the processor, graphics card, memory and freezes for 2, 5 or 10 minutes of play.
- **Fixed Test** turns the view around the player for one minute without a frame rate limit. Results from the same
  place can be compared, such as before and after a change of settings. Moving, taking damage or opening a menu stops
  it.

The result names what limits the frame rate and the change that helps (such as a lower graphics level or more memory),
which the app can apply. Where the computer was checked before at another graphics level, the result also names what
those checks averaged there, as "At Medium, 2 earlier checks on this computer averaged 73 FPS, 21 more than this check."
A check counts for this only when it was made the same way: the same kind of check on the same computer, with shaders,
Distant Horizons and the battery as now, and a fixed test from the same place. **Also Found** lists what else the check
noticed: freezes and their likely cause, a game that runs on the weaker of two graphics cards, a laptop on its battery,
a processor slowed by heat. **Save Report** saves a check to the Desktop or Downloads.

### Help

After the game stops, Help shows how the last session ended and, for a crash, the cause it finds in the crash report
and the game's log, such as memory, mismatched mods, the wrong Java or the graphics driver. For known crashes it
offers a fix (for example **Move to a Backup Folder** or **Turn Shaders Off**) with an **Undo**. Under it are the last
start's time and, per pack version, the median start and server-join times of the recent sessions: one start says
little, since the starts of one version spread as widely as two versions differ.

Its tools:

- **Check and Repair:** **Check Files** compares every pack file and the launcher installation with the release;
  **Restore the Pack's Files** downloads only what's missing or damaged, and moves mods that aren't part of the pack
  to a backup folder in the game folder.
- **Problem Report:** **Create Report** saves `cosmiocraft-report-<date>.zip` to the Desktop or Downloads: the game's
  logs and crash reports, the pack's details and the app's log, without sign-in tokens, user names or folder names.
- **Upload Log:** **Clean Log** cleans the game's log and shows it; **Upload to mclo.gs** then uploads that text and
  gives a link to share (see [privacy.md](privacy.md#the-log-upload)).

## Updating

Home offers **Update Now** when a new pack version is out, or **Install** the server's version when the server runs
another published one (the server may refuse a different version), and lists what changes. Only changed mods are
downloaded. Replaced mods go to `backups/mods-<date>` in the game folder: the newest of those folders stays for
**Back to ...** (the version before the update), and older ones go to the Recycle Bin or Trash. Mods added by hand
stay. An open app looks for a new pack version again within a quarter of an hour, and when its window comes back to
the front.

The app updates itself: 10 seconds after it starts, and then every 6 hours, it downloads and checks any newer
**CosmioCraft app** release in the background, and installs it on **Restart to Update** in the sidebar or when it
closes. Settings and the pack stay. A Mac app outside Applications can't replace itself: the sidebar offers
**Download** instead.

## Keys and Settings

The pack's key layout has no clashes: push-to-talk Z, ping X, voice chat menu V, world map M, backpack B, weapon
abilities G, zoom C (an optional extra), quest book Y, shaders K, and rarer actions on Alt + a key. No key needs a
mouse with side buttons. The full list is in [keys.md](keys.md).

Keys that write text don't act while text is being written: in the chat, a sign, a book or a text field, Z is a
letter. With an inventory open and no text field in use, Z still speaks. Push-to-talk carries 48 blocks and whispering
(Alt+Z) 24, unless the server sets other ranges.

Each install or update sets the pack's keys and its few settings in mods' config files again, but keeps any key or
setting changed in the game or on **Controls**. **Reset All Keys to the Pack Layout** on **Controls** restores the
keys. The app copies every file it changes in the game folder to its `backups` folder first.

F7 opens the Guide, which answers questions about the pack: where something is found, what a mob drops or eats, which
key does something, how a machine is built. It searches the quests, the items, the mobs, the manuals, the keys and the
pack's own notes as the question is typed, and needs no internet. With the cursor over an item in a window, F7 opens that
item's page. The pause menu has it under **Guide**.

F10 opens the settings of the footstep sounds: the volume of the player's own steps, of other players', and of animals'
and monsters', and which of them have the sounds at all. Rain follows the game's **Weather** slider, and drops that
fall from a ceiling its **Ambient/Environment** slider.

The windows of the game and its mods (inventories, chests, machines, recipe views) are dark: the night sky under a rim
of grass, like the pack's block. The quest book has the same night: its quests stand on a sky with stars, and a quest's
rim is green when done, gold when begun, light when open and a dim blue when locked. The light gray windows and the
quest book's own colors come back with **Dark Look** turned off, under Windows on the CosmioCraft mod's settings screen
(**Mods**, **CosmioCraft**, **Config**), from the next start of the game.

Over the world, the chat ends above the hearts, the armor and the food, and the oxygen left in a space suit is a row
above the food. **Chat Above Bars** and **Oxygen Row**, under HUD on the same settings screen, put each back where the
game and Northstar draw them: the chat's lowest line on the armor, the oxygen right of the hotbar.

The same settings screen switches more of what the pack's own mod adds, each part on its own: the main menu and the
pause menu (**Pack's Main Menu**, **Pack's Pause Menu**), the loading screen (**Loading Screen**), the bands behind the
other menus and the screens between worlds, the item links in the chat (**Item Links**), and the three lines the mod
writes into the chat (**Update Note**, **Voice Chat Hint**, **Place of Death**). Off, each is the game's own or is left
out. The update note is the line after a pack update, and at a new install's first join the line with the quest book's
key.

The skies the mod draws have their switches under Skies on that screen: **The Overworld**, **Space** (the Moon, Mercury
and the orbits), **Mars**, **Venus**, **The Aether** and **The End**, and **Cube Suns and Planets** for the cubes in the
skies of Northstar's worlds. Off, a world keeps the sky of its own mod, at once: white stars in place of the pack's star
map, no aurora or meteor shower over the Overworld, one flat color over Mars and Venus and nothing in their air, flat
squares for suns, planets and moons.

The pack has music of its own, six space ambient tracks: the only music of the menus and of space, and about every
second song in the Overworld. A track starts unannounced; the main menu and the pause menu name the track that
plays and its artist. The volume is the game's **Music** slider, and **Mods**, **CosmioCraft**, **Config** in the
game sets where the tracks play, and whether a line names each track as it starts. [music.md](music.md) has the
tracks, their licenses and the settings.

## On a Server

- **Logging in.** Microsoft accounts are logged in automatically. A server with EasyAuth also lets in players without
  one: `/register <password> <password>` the first time, then `/login <password>` on each join. The password is for
  that server only and should be used nowhere else.
- **Skins.** Without an account: `/skin set web classic "<image URL>"` (or `slim`), or `/skin set mojang <name>` to
  copy a player's skin.
- **Parties** share quest progress and land claims. The **My Team** button in the inventory creates a party and
  invites friends (or `/ftbteams party create <name>` and `/ftbteams party invite <player>`).
- **Home's server panel** shows the server's status, and whether Simple Voice Chat connected in the last game. The
  address is set and changed in Settings, where the panel's **Enter Address** and **Change** buttons lead. A voice chat
  "No answer from the server" usually means the server's UDP voice port is closed, which only the server operator can
  open. Under it, **Milestones** lists the Common Works goals with their scores and the newest server firsts (who was
  first in a world, first to earn an advancement, the first party to complete a quest chapter), on a server whose
  operator shares them; on other servers the panel is not there.
- **The other players.** Every player has a color, on the name, the pings, the maps and the experience bar, where a mark
  shows the direction of each player of the same world: in the middle, the view is on them. **Players**, at the top
  right of the pause menu, opens the list of everyone online with health, position and connection, and the buttons
  **Message**, **Map**, which opens the world map at the player, and **Ping**, which marks the player in the world as the
  ping key does. **Change Color**, in a player's own row, picks the next free color. The world map shows everyone in the
  same world; who is outside its view stands at its edge, and a click there moves the view. A server's operator can turn
  the places off.
- **Coordinates in the chat.** `{` in the chat line opens a list with the current position, the place of the last death
  and the other players; picking one writes its coordinates. Typed ones work as well: `{120 64 -340}`, or `{120 -340}`
  without a height. In the sent message they are a link, and a click on it opens the world map there for everyone.
- **This week's quests.** Every Monday the server picks three quests that can be done again: a boss rematch, a hunt and
  a delivery. The first time a party finishes one, each of its players online gets extra levels. The first join of a day
  names the ones that are left, and `/cosmiocraft week` does at any time.
- **Links in the chat.** A web address in a message (a word that starts with `http://`, `https://` or `www.`) is a link
  for everyone, underlined in green. A click asks before it opens the page, and the link's text is always the address it
  opens. **Web Links** and **Prompt on Links**, under Chat Settings in the game's options, switch the links and the
  question off. A server's operator can leave addresses as text.
- **A join refused** because the packs differ shows both versions and the fix; **Details** lists the mods.

## When Something Goes Wrong

- **The game crashes or won't start.** Open **Help** for the cause and a fix. Take mods added by hand out of the
  game folder's `mods` folder, then use **Check Files** and **Restore the Pack's Files**. If the game still crashes,
  [report it](#reporting-a-problem).
- **The server says the mods don't match.** The pack version must match the server's: see [Updating](#updating).
- **An install, update or repair stops.** Close Minecraft and the launcher, then press the button on Home again. The
  app changes nothing in the game until all the downloads are in and checked.
- **Low frame rate.** Run a check on **Performance**, choose Low or Medium on **Extras & Graphics**, turn shaders off
  with K, and give the game the memory **Settings** suggests.

### Reporting a Problem

Report through the project's [issues page](https://github.com/CosmioBeans/cosmiocraft-modpack/issues), or to the
server's owner, with:

1. **What was done and what happened.** A screenshot helps.
2. **A problem report** from **Help**, **Create Report** (see [Help](#help) for what it holds).
3. The system and its version, the launcher, and the antivirus.

## Uninstalling

- **The pack:** **Settings**, Maintenance, **Uninstall CosmioCraft** removes the pack's launcher installation and
  moves its mods, the folders a clean reinstall set aside and the old mods kept by updates (`backups/mods-...`) to
  the Recycle Bin or Trash. With another launcher, only the pack's mods come out. Worlds and mods added by hand stay.
  Optionally the whole game folder goes too, after the worlds, screenshots and settings are moved to
  `Documents/CosmioCraft (kept)`. Minecraft, NeoForge and other installations stay.
- **The app:** on Windows, Settings, **Apps**, **Installed apps**, then **...** next to CosmioCraft, then
  **Uninstall** (on Windows 10: **Apps & features**, CosmioCraft, **Uninstall**). On macOS, move CosmioCraft from
  Applications to the Trash; on Linux, delete the AppImage. This removes the app, not the pack: to remove both,
  install the pack first. On Windows the uninstall also deletes the app's data folder and log, and Windows' record of
  whether the app's notices are allowed. On macOS and Linux,
  delete them before the app itself with **Settings**, Maintenance, **App Data**, which closes the app (what they hold
  is in [privacy.md](privacy.md#what-it-keeps-on-the-computer)).
