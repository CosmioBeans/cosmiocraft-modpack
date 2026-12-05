# Players' guide

Players install, update and set up CosmioCraft with the **CosmioCraft menu**, a Windows program that comes with
each release. The menu never asks for a password. It downloads only from GitHub (its own updates), Modrinth and
FTB's Maven (the mods), and NeoForge's Maven (the loader), and it checks every file against its SHA-512 or SHA-256
before the file goes into your game.

## Installing

1. Download `CosmioCraft-<version>.zip` from the
   [latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest) and unzip it.
2. Double-click `CosmioCraft.cmd`. The first time, the menu copies itself to
   `%LOCALAPPDATA%\Programs\CosmioCraft` and adds **CosmioCraft** to the Start menu. You can delete the unzipped
   folder afterwards.
3. Choose **1, Install or update the pack**, and answer its questions:
   - **Launcher.** With the **Minecraft Launcher** or **SKlauncher**, the menu installs NeoForge and adds a
     *CosmioCraft* installation with its own game folder, `%APPDATA%\.minecraft\instances\CosmioCraft`, so your
     other installations and worlds aren't touched. With any other launcher (Prism Launcher, CurseForge, the
     Modrinth App and others), first create an instance with the Minecraft and NeoForge versions the menu shows,
     give it the memory the menu suggests, and start it once; then pick it in the menu. The first install moves any
     mods already in that instance to `backups\mods-<date>` in its folder.
   - **Memory** (Minecraft Launcher and SKlauncher only; other launchers set it themselves). The menu suggests 6 GB
     on a PC with 16 GB or more, 5 GB with 12 GB, and 4 GB with 8 GB. More isn't faster: leave the rest for Windows.
   - **Optional extras**, each yes or no (see [The menu](#the-menu)).
4. Start **CosmioCraft** in your launcher. The first start takes a few minutes.

Close Minecraft and the launcher before you install or update: the menu waits until they are closed.

The menu runs only on Windows. On macOS or Linux you can set the pack up by hand: create a NeoForge instance in a
launcher such as Prism Launcher, with the Minecraft and NeoForge versions in [mods.md](mods.md), and add every mod
listed there for both sides and for players, at exactly those versions.

## Updating

Open **CosmioCraft** from the Start menu. Each time it starts, it checks GitHub for a new release and offers to
update itself, then the pack in your game. Only changed mods are downloaded. Mods that are replaced, or that left
the pack, are moved to `backups\mods-<date>` in the game folder, not deleted. Mods you added yourself stay where
they are, and the menu lists them: if the game crashes, remove those first.

## The menu

| Option | What it does |
|---|---|
| 1. Install or update the pack | See [Installing](#installing) |
| 2. Optional extras | Choose the extras again: **Iris** (shaders; K turns them on and off), **Distant Horizons** (terrain far past your render distance) and **Sodium Extra** (more video settings). Iris and Distant Horizons need a capable graphics card and more memory |
| 3. Reset keys | Puts every key back to the pack's layout, including keys you changed. The layout is in [keys.md](keys.md) and in `KEYBINDS.txt` in the menu's folder |
| 4. Settings for a low-end PC | For 8 GB PCs and laptops: lowers the heaviest video settings (it never raises one), trims sound and skin-layer effects, turns shaders off, sets the right memory, offers to remove Distant Horizons on an 8 GB PC, and on a laptop with two graphics chips offers to run the game on the faster one. It lists every change and asks first |
| 5. Open the game folder | Opens the game folder in File Explorer |
| 6. Problem report | For a game that crashes or won't start: puts the game's log, its newest crash reports, the mod list and your PC's specs in a zip on your desktop, to send to whoever helps you |
| 7. Benchmark | Records how the game runs while you play (see [Benchmark](#benchmark)) |
| 8. Install a server | See the [server guide](server.md) |
| 9. Uninstall | Asks before each step. Removes the launcher installation, moves the game folder to the Recycle Bin (after moving your worlds and screenshots to `Documents\CosmioCraft (kept)`, if you want to keep them), and removes the menu. Minecraft and your other installations stay. With another launcher, it moves only the pack's mods to the Recycle Bin; delete the instance in that launcher |

Everything the menu changes in your game folder is copied to its `backups` folder first.

## Keys and settings

The pack gives every mod's keys a layout where nothing clashes: push-to-talk Z, ping X, voice chat menu V, world map
M, backpack B, quest book Alt+J, and rarer actions on Alt + a key. The full list is in [keys.md](keys.md).

After each install or update, the menu sets the pack's keys again, but a key you changed in game stays the way you
set it. The same goes for the few settings the pack changes in mods' config files: for example, Jade's tooltip
hides while an advancement plaque is on screen, so the two don't overlap.

## On a server

- **Logging in.** Players with a Microsoft account are logged in automatically. A server can also let in players
  without one (EasyAuth): the first time, such a player types `/register <password> <password>`, and after that
  `/login <password>` when they join. The password is for that server only; choose one you don't use anywhere else.
- **Skins.** A player without an account can pick a skin with `/skin set web classic "<image URL>"` (or `slim`), or
  `/skin set mojang <name>` to copy a player's skin.
- **Parties.** Party members share quest progress and land claims. Make a party with the **My Team** button in the
  inventory (or `/ftbteams party create <name>`), then invite friends from there (or
  `/ftbteams party invite <player>`).

## Benchmark

When the game runs poorly, a benchmark helps find the cause. Join the world or server you usually play on, then
choose **7, Benchmark** in the menu and play as usual for the time you choose (10 minutes gives a fair picture). To
stop early, come back to the menu's window and press Q. Every 2 seconds it notes how busy the processor, the game's
main thread and the graphics card are, and how much memory is free. At the end, it asks what frame rate F3 showed
and saves `CosmioCraft-benchmark-<date>.zip` on your desktop, with:

- `summary.txt`: what the numbers suggest (processor-bound, graphics-bound or short of memory), with the averages;
- `samples.csv`: every sample;
- `settings.txt`: the game's video settings, and the Sodium, Iris and Distant Horizons settings;
- `mods.txt` and `latest.log`.

Send the zip to whoever helps you tune your game. Your Windows user name is replaced with `<you>` in everything it
saves; the log still shows your Minecraft name and the servers you joined.

## Troubleshooting

- **The menu won't start, or Windows says it protected your PC.** Unzip the whole release first; don't run it from
  inside the zip. If SmartScreen appears, choose *More info*, then *Run anyway*.
- **"Java 21 wasn't found".** Start plain Minecraft 1.21.1 once in your launcher (it downloads Java), close it, and
  run the install again.
- **The game crashes or won't start.** Make a problem report (option 6) and send it to your server's owner, or
  attach it to an [issue](https://github.com/CosmioBeans/cosmiocraft-modpack/issues/new/choose).
- **The server says your mods don't match.** Close the menu, open **CosmioCraft** from the Start menu again, and
  accept the update it offers. Your mods must match the server's.
- **Low frame rate.** Try option 4, Settings for a low-end PC, and turn shaders off with K. A benchmark (option 7)
  shows what limits the game on your PC.
