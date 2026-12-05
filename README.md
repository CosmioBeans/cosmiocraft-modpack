# CosmioCraft

A Minecraft **1.21.1** mod pack for **NeoForge**, made for playing together on a server: exploration and dungeons,
building and home life, farming and cooking, Create, the Aether, a quest book that covers every mod, and proximity
voice chat.

[![Latest release](https://img.shields.io/github/v/release/cosmiobeans/cosmiocraft-modpack)](https://github.com/cosmiobeans/cosmiocraft-modpack/releases/latest)
[![Checks](https://github.com/cosmiobeans/cosmiocraft-modpack/actions/workflows/check.yml/badge.svg)](https://github.com/cosmiobeans/cosmiocraft-modpack/actions/workflows/check.yml)

## Playing

You need Windows, Minecraft: Java Edition, and a PC with at least 8 GB of memory (16 GB is better).

1. Download `CosmioCraft-<version>.zip` from the [latest release](https://github.com/cosmiobeans/cosmiocraft-modpack/releases/latest).
2. Unzip it and double-click `CosmioCraft.cmd`. It adds itself to the Start menu as **CosmioCraft**.
3. Choose **1** to install the pack, then start it from your launcher and join your server.

The CosmioCraft menu installs NeoForge and every mod (each file checked against its SHA-512), sets up a key layout
where nothing clashes, and tells you when a new version is out. It also has optional extras (shaders, distant
terrain), lighter settings for low-end PCs, a problem report, a benchmark, and an uninstaller.
The [players' guide](docs/players.md) covers launchers, memory and troubleshooting.

## Running a server

The release includes an installer and an updater for Linux and Windows servers. On Linux, download
`CosmioCraft-<version>.tar.gz` from the latest release onto the server, then:

```sh
tar xzf CosmioCraft-<version>.tar.gz
bash CosmioCraft/server/install.sh
```

On Windows, choose **8, Install a server** in the menu; it can also install on a Linux machine over SSH.

Afterwards, `update.sh` (or `update.bat`) in the server folder, or `<service>-update` with a system service, updates
the mods, NeoForge and the quest book to the newest release. It backs up what it replaces, restarts the server, and
undoes the update if the server doesn't start.
See the [server guide](docs/server.md).

## What's in it

- **[Mods](docs/mods.md)**: the full list with versions and licenses, generated from [`pack/mods.json`](pack/mods.json).
- **[Keys](docs/keys.md)**: the key layout, generated from [`pack/keybinds.json`](pack/keybinds.json).
- **[Quest book](docs/quests.md)**: FTB Quests, 30 chapters in seven groups, from a first night to boss rematches.
  Parties (FTB Teams) share progress.

## Repository layout

| Path | Contents |
|---|---|
| `pack/` | The pack itself: the mod list, key layout, settings fixes, the server's starting `server.properties`, and the quest book's source |
| `client/` | The Windows menu for players (PowerShell 5.1, built into Windows) |
| `server/` | The server installer and updater (`install.sh`, `update.sh` for Linux; `update.ps1` for Windows) |
| `tools/` | Python scripts that check the mods and quests against the real jar files, generate the docs, and build releases |
| `docs/` | Guides for players and server owners, and the generated mod and key lists |

Releases are built by GitHub Actions from a version tag; see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The scripts, tools and documents in this repository are under the [MIT License](LICENSE). The mods are not part of
this repository or its releases: they are downloaded from their authors' own pages (Modrinth, and FTB's Maven for the
FTB mods), each under its own license, listed in [docs/mods.md](docs/mods.md).

CosmioCraft is not affiliated with Mojang or Microsoft.
