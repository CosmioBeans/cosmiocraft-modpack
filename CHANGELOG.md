# Changelog

All notable changes to CosmioCraft are recorded here. Versions follow [Semantic Versioning](https://semver.org/) as
it applies to a modpack: a new major version for a change that needs a new world (new world generation everywhere, a
new Minecraft version), a minor version for added or removed mods and quests, and a patch version for fixes and
updated mod versions.

## [1.2.1] - 2026-12-09

A line on what each key does, and a fix for the dashboard's sign-in page. The mods and the quest book are the
same as in 1.2.0.

### For players

- Every key in the pack's layout has a line on what it does, in English and in Spanish, which app 0.4.0 and later show
  on the Controls page, under the key.

### For servers

- The dashboard's sign-in page is one centred column, as wide as the name and password need, on wide and narrow
  windows alike.

## [1.2.0] - 2026-12-08

Space travel with Create: Northstar Redux, and add-ons for Create, Farmer's Delight and the Aether. An existing
world keeps working: the new biomes and structures appear in places no one has been to yet.

### For players

- Create: Northstar Redux (0.6.6, a beta): rockets built as Create contraptions, oxygen and space suits, and the
  Moon, Mars, Venus and Mercury, each with its orbit. A new quest chapter, Space, goes from the first telescope to
  Mercury, and Monster hunts has a repeatable hunt on each planet. Create: Northstar Structures adds more places to
  explore on the planets.
- Create add-ons: Crafts & Additions (electricity: alternators, electric motors, wires, accumulators and a rolling
  mill), Create: Connected (more kinetic and logistics parts), and Create: Central Kitchen with Create Slice & Dice
  (Create machines cook Farmer's Delight food), with the library Create: Dragons Plus.
- Farmer's Delight add-ons: Brewin' And Chewin' (kegs, drinks and cheeses), Rustic Delight (cotton, bell peppers,
  coffee and their dishes), My Nether's Delight and End's Delight (a beta).
- Deep Aether: new Aether biomes, skyjade and stratus gear, and the brass dungeon with its boss, the Eye of the
  Storm, which also gets a rematch.
- Sophisticated Storage: upgradable chests, barrels and shulker boxes, and a storage controller.
- Every new mod has quests in the chapter it fits. Deep Aether's three abilities are on Alt+R (stratus dash), Alt+X
  (Slider eye slam) and Alt+O (skyjade armor see-through).
- Updated: Sophisticated Core 1.5.46 and Sophisticated Backpacks 3.26.25, which Sophisticated Storage needs.
- Every mod players see has a one-line description in English and Spanish, and the libraries are marked as
  libraries. The CosmioCraft app's Pack guide shows them.

### For servers

- The Linux and macOS installer works on a server it installed before. Run from that server's own release
  (`bash <server folder>/cosmiocraft/release/server/install.sh`, as root for a system service), it offers the
  dashboard to a server that doesn't have it yet, and brings the commands it made for root up to date with the
  release: `<service>-update`, the dashboard's service, its polkit rule and `<service>-dashboard-password`. The
  server, its world and its settings stay as they are, the server may keep running, and every file it replaces is
  copied to the updater's backup folder first. Until now it refused such a folder, so a server installed before
  1.1.0 kept a `<service>-update` that doesn't restart the dashboard after an update, and had no dashboard service.
- The dashboard's system service counts Java's exit code 143, which is how Java ends when systemd stops it, as a
  normal stop. Until now every stop or restart of the dashboard, including the one after each update, was logged as
  "Failed with result 'exit-code'". Running the installer again as above updates the service.

### For contributors

- `pack/mods.json` has `about` and `about_es`, a one-line description in English and Spanish, for every mod players
  see, and `"library": true` for libraries. The release build refuses a client or both mod that has neither.

## [1.1.1] - 2026-12-08

Fixes for the server dashboard, found on a real server. The mods and the quest book are the same as in 1.1.0.

### For servers

- Everything the dashboard does through RCON works on a real server: the console, the players online and where
  they are, the whitelist, operators, kicks and bans, tick times, restart warnings and world backups. The game's RCON
  takes one read from the connection as one packet and hangs up when the read holds two; the dashboard sent each
  command with an end marker right behind it, so about half of all commands failed with "RCON is not responding",
  and so did scheduled backups. The marker now goes out once the answer has started.
- The dashboard answers other machines at once. Java's HTTPS server looked up the name of every visitor's address
  before the handshake, so on a server whose DNS leaves those lookups unanswered (a VPN on the server, for example)
  every new connection waited 10 seconds, and browsers often gave up. The dashboard no longer does reverse lookups.

## [1.1.0] - 2026-12-07

### For players

- Players install and update the pack with the CosmioCraft app, for Windows, macOS and Linux, from the app's own
  releases. The release downloads no longer include the PowerShell menu.

### For servers

- On Windows, a new server is installed from the unzipped release with `server\update.ps1 -Install`.
- A web dashboard for operating the server from any computer or phone on the local network, in the same 12
  languages as the app. Its home page is the server logbook: the players online and where they are, the items that
  need attention (a player the whitelist refused, a player whose game has no NeoForge, a crash, a missed backup, a
  new pack version) with a fix where one exists, and the server's history, one day at a time. It also manages the
  whitelist, operators and bans, shows the live console with colored addresses, paths, players and entities, takes
  commands, backs up the world on a schedule, shows tick times, memory use and crashes, and starts, stops and
  restarts the server. The installers offer to set it up; it runs on the server's own Java, on port 8443 by default.

### For contributors

- The key layout's clash rules (`not_clashes` and `shared_keys`) are part of `pack/keybinds.json`.

## [1.0.2] - 2026-12-05

Fixes for the menu, the server installer and the server updater, found in a full review. The mods are the same as
in 1.0.1.

### For players

- On a server, Open Parties and Claims now uses FTB Teams parties, so one party shares both land claims and quest
  progress.
- Problem reports no longer include the game's login token, which a Java crash file can contain. Benchmark logs
  hide it too.
- The menu downloads and checks NeoForge and every mod before it changes anything, so a failed download leaves the
  game as it was.
- The menu keeps your launcher's other installations and your own Java settings when it installs or updates the
  pack, and it asks before it moves mods it doesn't know out of another launcher's mods folder.
- The menu's self-update installs the new menu next to the old one and swaps them only when the new one is
  complete; if anything fails, the old menu keeps working.
- The menu notices a remembered game folder that no longer exists, and it no longer mistakes a Minecraft server
  running on the same PC for the game.
- The uninstaller keeps more of your things (schematics, maps and waypoints, resource packs, shader packs, photos and
  emotes, the server list), copies the launcher backups into the kept folder, and removes its own folder at the end.
- Jade's keys are listed in the key layout (`docs/keys.md`), on Jade's own defaults.
- The players' guide explains logging in on a server without a Microsoft account, skins and parties.

### For servers

- The updater now sets the few settings the pack needs in mods' config files (`pack/settings.json`), starting with
  Open Parties and Claims' party system. A value you changed yourself is kept.
- An update that stops part-way, including after Ctrl+C, puts the old files back; one stopped while the players are
  being warned leaves the server running. The updater also looks again whether the server is running after its
  downloads, before it stops anything.
- Old backups are deleted only after a successful update, never the newest, and only this server's: servers that
  share a backup folder no longer delete each other's backups.
- Going back to a release with another NeoForge version installs that version again.
- A new major version is never installed without asking, and `--yes` skips it.
- Downloads come only from the sites the pack uses, over HTTPS, and a download that stalls is retried.
- `settings.conf` is checked value by value, and the updater says which value is wrong. `KEEP_BACKUPS` must be at
  least 1, since `--rollback` uses the newest backup. The commands in it run in the server folder.
- `--check` says "Nothing to change" when the server is already up to date.
- The installer creates the server folder only once every question is answered, picks up an install that stopped
  part-way, and won't hand another account's folder to the service account or reuse the name of any existing
  systemd unit.
- The server guide covers logins and accounts, the firewall, restoring the world, and removing a server.

### For contributors

- The checks read each mod's NeoForge metadata and Java class versions, catch duplicate mod ids, clashing keys,
  unknown download sites and bad settings, and check this changelog. CI also checks the PowerShell scripts with
  Windows PowerShell 5.1.
- A release runs every check on the tagged commit, and the tag must be on `main`.

## [1.0.1] - 2026-12-05

A server-only fix: players' mods and settings are the same as in 1.0.0.

### For servers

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
- Jade's tooltip is hidden while an advancement plaque is on screen, so the two no longer overlap.

### For players

- The CosmioCraft menu for Windows: installs and updates the pack for the Minecraft Launcher, SKlauncher or any other
  launcher, checks every download, and keeps a player's own keys and settings on update.
- Optional extras, settings for low-end PCs, a problem report, a benchmark, and an uninstaller.
- The menu updates itself when a new release is out.

### For servers

- An installer for Linux and Windows. On Linux, as root, it can make a sandboxed system service that runs as its
  own account, or use one that's already there. Updates then run as that account, never as root.
- An updater that backs up what it replaces, warns players, restarts the server, and undoes an update that doesn't
  start; `--rollback` undoes the last update.

[1.2.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.2.1
[1.2.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.2.0
[1.1.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.1.1
[1.1.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.1.0
[1.0.2]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.2
[1.0.1]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.1
[1.0.0]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/v1.0.0
