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

[1.12.6]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.12.6
[app 0.7.18]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/app-v0.7.18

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
