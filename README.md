# CosmioCraft

A Minecraft **1.21.1** modpack for **NeoForge**, made for playing together on a server: exploration and dungeons,
building and home life, farming and cooking, Create, the Aether, a quest book that covers every content mod, and
proximity voice chat.

[![Latest release](https://img.shields.io/github/v/release/CosmioBeans/cosmiocraft-modpack)](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest)
[![Checks](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml/badge.svg)](https://github.com/CosmioBeans/cosmiocraft-modpack/actions/workflows/check.yml)

## Playing

You need Windows, Minecraft: Java Edition, and a PC with at least 8 GB of memory (16 GB is better).

1. Download `CosmioCraft-<version>.zip` from the
   [latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest).
2. Unzip it and double-click `CosmioCraft.cmd`. It adds itself to the Start menu as **CosmioCraft**.
3. Choose **1** to install the pack, then start the game from your launcher and join your server.

The CosmioCraft menu installs NeoForge and every mod (each file checked against its SHA-512), sets up a key layout
where nothing clashes, and tells you when a new version is out. It also has optional extras (shaders and distant
terrain), lighter settings for low-end PCs, a problem report, a benchmark, and an uninstaller. The
[players' guide](docs/players.md) covers launchers, memory and troubleshooting, and how to set the pack up by hand
on macOS or Linux.

## Running a server

Each release includes an installer and an updater for servers on Linux, macOS and Windows. On Linux, download
`CosmioCraft-<version>.tar.gz` from the latest release onto the server, then run:

```sh
tar xzf CosmioCraft-<version>.tar.gz
bash CosmioCraft/server/install.sh
```

On Windows, choose **8, Install a server** in the menu; it can also install a server on a Linux machine over SSH.

After that, `update.sh` (or `update.bat`) in the server folder, or `<service>-update` with a system service, brings
the mods, NeoForge and the quest book up to the newest release. It backs up what it replaces, and when it can
restart the server itself, it undoes the update if the server doesn't start. See the
[server guide](docs/server.md).

## What's in it

- **[Mods](docs/mods.md)**: the full list with versions and licenses, generated from [`pack/mods.json`](pack/mods.json).
- **[Keys](docs/keys.md)**: the key layout, generated from [`pack/keybinds.json`](pack/keybinds.json).
- **[Quest book](docs/quests.md)**: FTB Quests, 30 chapters in seven groups, from the first night to boss rematches.
  Members of a party (FTB Teams) share quest progress and land claims.

## Repository layout

| Path | Contents |
|---|---|
| `pack/` | The pack itself: the mod list, the key layout, the settings the pack sets in mods' config files, the server's starting `server.properties`, and the quest book's source |
| `client/` | The Windows menu for players (Windows PowerShell 5.1, which is built into Windows) |
| `server/` | The server installer and updater (`install.sh` and `update.sh` for Linux and macOS, `update.ps1` for Windows) |
| `tools/` | Python scripts that check the mods and quests against the real jar files, generate the docs, and build releases |
| `docs/` | Guides for players and server owners, and the generated mod and key lists |

Releases are built by GitHub Actions from a version tag; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The scripts, tools and documents in this repository are under the [MIT License](LICENSE). The mods are not part of
this repository or its releases: they are downloaded from where their authors publish them (Modrinth, and FTB's
Maven for the FTB mods), each under its own license, as listed in [docs/mods.md](docs/mods.md).

CosmioCraft is not affiliated with Mojang or Microsoft.
