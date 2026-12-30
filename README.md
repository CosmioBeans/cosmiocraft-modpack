# CosmioCraft

A Minecraft **1.21.1** modpack for **NeoForge**, made for playing together on a server: exploration and dungeons,
building and home life, farming and cooking, Create, the Aether, the Twilight Forest, space travel, a quest book that
covers every content mod, and proximity voice chat.

[![Latest release](https://img.shields.io/github/v/release/CosmioBeans/cosmiocraft-modpack)](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest)
[![Checks](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml/badge.svg)](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml)

## In Pictures

| The Night Sky Over Cold Land | The Main Menu |
|---|---|
| ![An aurora over a snowy forest](docs/pictures/aurora.webp) | ![The main menu, with a rocket on Mars at sunset](docs/pictures/main-menu.webp) |

| The Pause Menu | The Quest Book |
|---|---|
| ![The pause menu with the sky, the music and the visit in numbers](docs/pictures/pause-menu.webp) | ![The Voyage, the chapter that leads through the whole pack](docs/pictures/quest-book.webp) |

| The CosmioCraft App | The Server Dashboard |
|---|---|
| ![The app's Home page](docs/pictures/app.webp) | ![The dashboard's Logbook](docs/pictures/dashboard.webp) |

The app and the dashboard are shown with made-up players and a made-up server.

## Playing

Requirements: Minecraft: Java Edition, and Windows 10 or 11, macOS or Linux with at least 8 GB of memory (16 GB is
better).

1. Download the CosmioCraft app from the newest **CosmioCraft app** release on the
   [releases page](https://github.com/CosmioBeans/cosmiocraft-modpack/releases): **CosmioCraft-Setup.exe** for
   Windows, the `.dmg` for a Mac (Apple Silicon or Intel), or the AppImage for Linux. App releases 0.7.11 to 0.7.13
   have no Mac files: the newest one before them is
   [CosmioCraft app 0.7.10](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.10).
2. Open it and press **Set Up** on Home: pick the launcher, enter the server's address, choose the extras and install.
3. Press **Open the Launcher** on Home, start the **CosmioCraft** installation there and join the server.

The app installs NeoForge and every mod (each file checked against its SHA-512) with a key layout where nothing
clashes, and offers optional extras: shader packs, distant terrain, more video settings and a zoom key. It updates the
pack or installs the version the server runs, repairs damaged files, explains crashes and uninstalls the pack. It works
with the Minecraft Launcher, SKlauncher and launchers with instances of their own, in twelve languages. The
[players' guide](docs/players.md) covers installing, the app's pages and troubleshooting.

## Running a Server

Each pack release includes an installer, an updater and an uninstaller for servers on Linux, macOS and Windows.

- Linux and macOS: download `CosmioCraft-<version>.tar.gz` from the
  [latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest) onto the server, then run:

  ```sh
  tar xzf CosmioCraft-<version>.tar.gz
  bash CosmioCraft/server/install.sh
  ```

- Windows: unzip `CosmioCraft-<version>.zip`, open a command prompt in the unzipped `CosmioCraft` folder, and run:

  ```bat
  powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install
  ```

After that:

- **Updates**: `update.sh` (`update.bat` on Windows) in the server folder, or `<service>-update` with a system
  service, brings the mods, NeoForge and the quest book up to the newest release. It never stops or starts the
  server: while the server runs, the update goes in at the next start. `--rollback` undoes the last update.
- **Dashboard**: an optional web page for the local network, with the logbook of events and who is online, the
  players and their addresses, the console, world backups and restores, pregeneration, the server's health and
  planned restarts. Operators run the same work from the game or the console with `/cosmiocraft`.
- **Removing**: `cosmiocraft/release/server/uninstall.sh` (`uninstall.ps1` on Windows), or `<service>-uninstall` as
  root with a system service, removes what the installer added, services included. The world and the backups stay
  unless the answers say otherwise.

The [server guide](docs/server.md) covers each of these.

## What's in It

- **[Mods](docs/mods.md)**: the full list with versions and licenses, generated from [`pack/mods.json`](pack/mods.json).
- **[Keys](docs/keys.md)**: the key layout, generated from [`pack/keybinds.json`](pack/keybinds.json).
- **[Quest Book](docs/quests.md)**: FTB Quests, 41 chapters in seven groups, from the first night to space travel,
  boss rematches and Common Works, goals the whole server shares. One chapter, The Voyage, leads through all of it in
  one line. Members of a party (FTB Teams) share quest progress and land claims.
- **[Music](docs/music.md)**: six space ambient tracks by Stellardrone under CC BY 4.0, in the menus, in the Overworld
  and in space, each with a music disc; generated from [`pack/music.json`](pack/music.json).
- **[Privacy](docs/privacy.md)**: what the app, the pack's mods and the server tools send, and where.

## Changelog

The newest release of the pack and of the app, with one line for each change. [Changes in Short](docs/changes.md) has
every release this way, and [CHANGELOG.md](CHANGELOG.md) and [app/CHANGELOG.md](app/CHANGELOG.md) have the notes in
full.

<!-- changes:start (tools/make-docs.py writes this block from docs/changes.md) -->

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

### App 0.7.19 (2026-12-30)

- **Changed** (App): Set Up says that the pack also plays without a server, and that the first start of the game takes
  longer. [app 0.7.19]

[1.12.9]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.9
[app 0.7.19]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.19

<!-- changes:end -->

## Repository Layout

| Path | Contents |
|---|---|
| `pack/` | The pack itself: the mod list, the key layout, the settings the pack sets in mods' config files, the crash rules the app recognizes, the server's starting `server.properties`, the quest book's source with its translations, the crafting recipes known to take the same ingredients (`recipe-clashes.toml`), the data files that mods replace (`data-overrides.toml`), the loot tables that structures name and no mod has (`missing-loot.toml`), the data files in folders the game no longer reads (`unread-data.toml`), the mods whose search bar reaches the recipe viewer's (`search-bars.toml`), the keys releases are signed with (`release-keys.json`), and the facts that programs in several languages share (`facts.conf`) |
| `app/` | The CosmioCraft app for Windows, macOS and Linux (Electron, TypeScript and React) |
| `server/` | The server's install, update, uninstall and dashboard scripts, and the dashboard and updater (`server/dashboard/`, Java) |
| `mods/` | The pack's own two mods, `cosmiocraft` (both sides) and `cosmiocraft_server` (server tools) |
| `tools/` | Python scripts that check the pack against the real mod files, build the quest book and the dashboard, generate the docs and check the guides, and build and sign releases |
| `docs/` | Guides for players and server owners, the short changelog, and the generated mod, key and music lists |

Releases are built by GitHub Actions from version tags; see [CONTRIBUTING.md](CONTRIBUTING.md). Security problems
are reported privately: see [SECURITY.md](SECURITY.md).

## License

The app, scripts, tools and documents in this repository are under the [MIT License](LICENSE). The mods are not part
of this repository or its releases: they are downloaded from where their authors publish them (Modrinth, FTB's Maven
for the FTB mods, and the Twilight Forest team's own), each under its own license, as listed in
[docs/mods.md](docs/mods.md). The two CosmioCraft mods, the pack's own (MIT), are files of their own pre-releases in
this repository. The pack's music is its artists' work under the licenses named in [docs/music.md](docs/music.md): the
repository holds the list of tracks, and the music file made from it is a pre-release of its own.

CosmioCraft is not affiliated with Mojang or Microsoft.
