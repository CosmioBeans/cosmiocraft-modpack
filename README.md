# CosmioCraft

A Minecraft **1.21.1** modpack for **NeoForge**, made for playing together on a server: exploration and dungeons,
building and home life, farming and cooking, Create, the Aether, the Twilight Forest, space travel, a quest book that
covers every content mod, and proximity voice chat.

[![Latest release](https://img.shields.io/github/v/release/CosmioBeans/cosmiocraft-modpack)](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest)
[![Checks](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml/badge.svg)](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml)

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
- **[Quest Book](docs/quests.md)**: FTB Quests, 39 chapters in seven groups, from the first night to space travel,
  boss rematches and Common Works, goals the whole server shares. Members of a party (FTB Teams) share quest progress
  and land claims.
- **[Music](docs/music.md)**: six space ambient tracks by Stellardrone under CC BY 4.0, in the menus, in the Overworld
  and in space, each with a music disc; generated from [`pack/music.json`](pack/music.json).
- **[Privacy](docs/privacy.md)**: what the app, the pack's mods and the server tools send, and where.

## Changelog

The newest release of the pack and of the app, with one line for each change. [Changes in Short](docs/changes.md) has
every release this way, and [CHANGELOG.md](CHANGELOG.md) and [app/CHANGELOG.md](app/CHANGELOG.md) have the notes in
full.

<!-- changes:start (tools/make-docs.py writes this block from docs/changes.md) -->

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

### App 0.7.17 (2026-12-28)

- **Added** (App): The pack's settings reach EMI's settings file. [app 0.7.17]

[1.12.4]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.4
[app 0.7.17]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.17

<!-- changes:end -->

## Repository Layout

| Path | Contents |
|---|---|
| `pack/` | The pack itself: the mod list, the key layout, the settings the pack sets in mods' config files, the crash rules the app recognizes, the server's starting `server.properties`, the quest book's source with its translations, the crafting recipes known to take the same ingredients (`recipe-clashes.toml`), the data files that mods replace (`data-overrides.toml`), the loot tables that structures name and no mod has (`missing-loot.toml`), the data files in folders the game no longer reads (`unread-data.toml`), the keys releases are signed with (`release-keys.json`), and the facts that programs in several languages share (`facts.conf`) |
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
