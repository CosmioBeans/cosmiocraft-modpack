# Changelog

All notable changes to CosmioCraft are recorded here. Versions follow [Semantic Versioning](https://semver.org/) as
described in [CONTRIBUTING.md](CONTRIBUTING.md#releases).

## [1.0.1] - 2026-12-05

A server-only fix: players' mods and settings are the same as in 1.0.0.

### Fixed

- The server updater replaces the quest book only when a release changes it. FTB Quests saves the book back in its
  own layout after the server starts, which made every update want to replace it and restart the server.

## [1.0.0] - 2026-12-05

The first public release.

### The pack

- Minecraft 1.21.1 with NeoForge 21.1.267: 130 mods (74 on both the server and players' games, 26 for players only,
  30 for the server only) and 3 optional extras for players: Iris, Distant Horizons and Sodium Extra.
- A quest book (FTB Quests) of 30 chapters and 603 quests covering every content mod, with progress shared by
  FTB Teams parties.
- A key layout for every mod's keys with no clashes (`docs/keys.md`).
- Jade's tooltip is hidden while an advancement banner is on screen, so the two no longer overlap.

### For players

- The CosmioCraft menu for Windows: installs and updates the pack for the Minecraft Launcher, SKlauncher or any other
  launcher, checks every download, and keeps a player's own keys and settings on update.
- Optional extras, settings for low-end PCs, a problem report, a benchmark, and an uninstaller.
- The menu updates itself when a new release is out.

### For servers

- An installer for Linux and Windows. On Linux, as root, it can make a sandboxed systemd service that runs as its
  own account, or use one that's already there. Updates then run as that account, never as root.
- An updater that backs up what it replaces, warns players, restarts the server, and undoes an update that doesn't
  start; `--rollback` undoes the last update.

[1.0.1]: https://github.com/cosmiobeans/cosmiocraft-modpack/releases/tag/v1.0.1
[1.0.0]: https://github.com/cosmiobeans/cosmiocraft-modpack/releases/tag/v1.0.0
