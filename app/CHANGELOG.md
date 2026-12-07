# CosmioCraft app changelog

Versions of the CosmioCraft app (tags `app-vX.Y.Z`). The pack's own versions are in
[the main changelog](../CHANGELOG.md). A version's section gets its date when it is released.

## [Unreleased]

## [0.2.3] - 2026-12-07

- Lists, tables and logs sit in framed panels that scroll inside the frame, and pages fit the window: only the area
  under the pointer scrolls.
- The texts in every language are reworded in a neutral, technical register. The Spanish translation is Argentine
  Spanish, and its names for the game's controls match the game's own Argentine Spanish.

## [0.2.2] - 2026-12-06

- The player's server is in the game's Multiplayer list, as "CosmioCraft", once the pack is installed or the
  address is saved. A corrected address replaces the app's own entry. The player's other servers stay as they are,
  and the old list is copied to the game folder's backups first.

## [0.2.1] - 2026-12-06

- Big downloads finish on a slow connection. Each download had 20 seconds in all, so a large mod or an update of
  the app could break off partway, and the install stopped with "GitHub couldn't be reached". Now only the start of a
  download has a time limit; after that it takes as long as it needs, and one that stops arriving for a minute is
  tried again.

## [0.2.0] - 2026-12-06

The app, rebuilt to run on Windows, macOS and Linux. It:

- sets the pack up on a first run: it finds the Minecraft Launcher, SKlauncher or another launcher's instance folder,
  asks for the server's address, and shows what the install will do before it starts;
- installs, updates and repairs the pack, downloading Java 21 for NeoForge's installer when the computer has none;
- shows whether the pack is installed and up to date, with what's new in the newest release, and updates it from Home;
- shows whether the player's server is online and who is playing, from an address the player types once;
- turns the optional mods on and off, and sets the game's graphics to Low, Medium or High;
- lists every key the pack sets, with search, groups, clashes and a reset;
- explains why the last game crashed, makes a problem report without personal details, and answers common problems;
- sets the game's memory, opens the game folder, and offers a clean-up of what earlier installs left behind, a clean
  reinstall that keeps worlds, settings and keys, and an uninstall;
- starts from the earlier Windows app's settings, so a player who used it sets nothing up again;
- updates itself: it downloads a new version in the background, checks it, and puts it in on a restart or when the
  player closes it, on Windows, macOS and Linux alike;
- takes the Minecraft Launcher's Quick Play shortcuts to the pack's installation out with it on uninstall and
  clean-up, and doesn't keep a second copy of what an earlier uninstall already kept;
- comes as a Windows setup, a Mac app (Apple Silicon and Intel) and a Linux AppImage;
- is in English, German, French, Spanish (neutral Latin American), Brazilian Portuguese, Italian, Polish, Turkish,
  Russian, Simplified Chinese, Japanese and Korean: it follows the computer's language, and Settings lists the others.

It isn't signed, so Windows and macOS ask before running it the first time. After that it updates itself.

## [0.1.0] - 2026-12-05

The first beta, for a few players. The app:

- installs, updates and repairs the pack for the Minecraft Launcher (Microsoft Store or standalone), SKlauncher, or
  another launcher's instance folder;
- finds a pack that is already installed and looks after it, with its keys, extras and settings;
- turns the optional mods on and off, sets the pack's keys (with a list of clashes and a reset) and the game's memory;
- offers a clean reinstall that keeps worlds, settings and screenshots, a clean-up of files earlier installs left
  behind, and an uninstall that asks what to keep;
- is in English and Spanish.

It isn't signed, so Windows warns before running it the first time.
