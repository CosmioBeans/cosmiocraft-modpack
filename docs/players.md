# Players' guide

Everything a player does with CosmioCraft goes through the **CosmioCraft menu**, a small Windows program that comes
in each release. It never asks for a password, and it only downloads from GitHub (its own updates), Modrinth and
FTB's Maven (the mods) and NeoForge's Maven (the loader). Every file is checked against its SHA-512 or SHA-256
before it goes into your game.

## Installing

1. Download `CosmioCraft-<version>.zip` from the
   [latest release](https://github.com/cosmiobeans/cosmiocraft-modpack/releases/latest) and unzip it.
2. Double-click `CosmioCraft.cmd`. The first time, the menu copies itself to
   `%LOCALAPPDATA%\Programs\CosmioCraft` and adds **CosmioCraft** to the Start menu. The unzipped folder can be
   deleted afterwards.
3. Choose **1, Install or update the pack**, and answer its questions:
   - **Launcher.** With the **Minecraft Launcher** or **SKlauncher**, the menu installs NeoForge and adds a
     *CosmioCraft* installation with its own game folder, `%APPDATA%\.minecraft\instances\CosmioCraft`, so your other
     installations and worlds aren't touched. With any other launcher (Prism, CurseForge, the Modrinth App...),
     create a NeoForge instance for the same Minecraft and NeoForge versions first, start it once, then pick it in
     the menu.
   - **Memory** for the game. The menu suggests an amount for your PC: 6 GB on a PC with 16 GB or more, 4 GB on an
     8 GB PC. More is not faster; leave the rest for Windows.
   - **Optional extras**, each yes or no (see below).
4. Start **CosmioCraft** in your launcher. The first start takes a few minutes.

Close Minecraft and the launcher before you install or update: the menu waits until they are closed.

## Updating

Open **CosmioCraft** from the Start menu. It checks GitHub for a new release each time it starts, and offers to
update itself and then the pack in your game. Only changed mods are downloaded. Mods it replaces, or that left the
pack, are moved to `backups\mods-<date>` in the game folder rather than deleted. Mods you added yourself are left
alone, with a warning, since a server only accepts players whose mods match its own.

## The menu

| Option | What it does |
|---|---|
| 1. Install or update the pack | See above |
| 2. Optional extras | Choose the extras again: **Iris** (shaders, K turns them on and off), **Distant Horizons** (terrain far past your render distance), **Sodium Extra** (more video settings). Iris and Distant Horizons need a capable graphics card and more memory |
| 3. Reset keys | Puts every key back to the pack's layout, including ones you changed. The layout is in [keys.md](keys.md) and in `KEYBINDS.txt` next to the menu |
| 4. Settings for a low-end PC | For 8 GB PCs and laptops: lowers the heaviest video settings (never raises one), trims sound and skin-layer effects, turns shaders off, sets the right memory, and on laptops with two graphics chips offers to run the game on the faster one. It lists every change and asks first |
| 5. Open the game folder | |
| 6. Problem report | For a game that crashes or won't start: puts the game's log, its newest crash reports, the mod list and your PC's specs in a zip on your desktop, to send to whoever helps you |
| 7. Benchmark | Records how the game runs while you play (see below) |
| 8. Install a server | See the [server guide](server.md) |
| 9. Uninstall | Removes the launcher installation, moves the game folder to the Recycle Bin (it can keep your worlds and screenshots in `Documents\CosmioCraft (kept)` first), and removes the menu. Minecraft and your other installations stay |

Everything the menu changes in your game folder is copied to its `backups` folder first.

## Keys and settings

The pack sets every mod's keys so that nothing clashes: talk Z, ping X, voice chat menu V, map M, backpack B, quest
book Alt+J, and rarer actions on Alt + a key. The full list is in [keys.md](keys.md).

After each install or update the menu sets the pack's keys again, but a key you changed in game stays the way you
set it. The same goes for the few settings the pack changes in mods' config files: for example, Jade's tooltip is
hidden while an advancement banner is on screen, so the two don't overlap.

## Benchmark

When the game runs poorly, a benchmark shows why. Get into the world or server you usually play on, then choose
**7** in the menu and play as usual for the time you choose (10 minutes gives a fair picture). Every two seconds it
notes how busy the processor, the game's main thread and the graphics card are, and how much memory is free. At the
end it asks what frame rate F3 showed, and saves `CosmioCraft-benchmark-<date>.zip` on your desktop with:

- `summary.txt`: what the numbers suggest (processor-bound, graphics-bound, short of memory), with the averages;
- `samples.csv`: every sample;
- `settings.txt`: the game's video settings and the Sodium, Iris and Distant Horizons settings;
- `mods.txt` and `latest.log`.

Send the zip to whoever helps you tune your game. Your Windows user name is replaced with `<you>` in everything it
saves; the log still shows your Minecraft name and the servers you joined.

## Troubleshooting

- **The menu won't start, or Windows says it protected your PC.** Unzip the whole release first; don't run it from
  inside the zip. If SmartScreen appears, choose *More info*, then *Run anyway*.
- **"Java 21 wasn't found".** Start plain Minecraft 1.21.1 once in your launcher (it downloads Java), close it, and
  run the install again.
- **The game crashes or won't start.** Make a problem report (6) and send it to your server's owner, or attach it to
  an [issue](https://github.com/cosmiobeans/cosmiocraft-modpack/issues/new/choose).
- **The server says your mods don't match.** Update the pack (1). The server and every player need the same release.
- **Low frame rate.** Try option 4, and turn shaders off with K. A benchmark (7) shows what limits the game on your PC.
