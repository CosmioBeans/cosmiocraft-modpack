# CosmioCraft App

The program players use to install, update, repair and remove the CosmioCraft pack, on Windows, macOS and Linux:
Electron, TypeScript and React. How players use it is in the [players' guide](../docs/players.md).

## Layout

| Path | What It Is |
| --- | --- |
| `src/core/` | The work: the pack's releases and data, installs, updates and repairs, launchers and game folders, keys and settings, the server's status, crashes and the crash rules, game sessions, performance readings, and the app's own updates. Plain Node, never Electron |
| `src/main/` | Electron's main process: opens the window, locks it down (`security.ts`), connects the core to the screens (`ipc.ts`), and shows the tray icon and the system's notices (`tray.ts`) |
| `src/preload/` | Gives the screens the requests in `src/shared/ipc.ts`, and nothing else |
| `src/renderer/` | The screens (React): the pages in `pages/`, the shell, the design tokens and parts in `design/`, and every text in `texts/` |
| `src/shared/` | What both sides use: the types, the list of requests (`ipc.ts`) and facts about the app and the pack |
| `tests/` | Vitest tests: the core against stand-in game folders, a stand-in GitHub and the real data in `pack/` |
| `scripts/` | `npm run dev`, `npm run build` and `npm run pages` (its made-up computer and named states are in `pages/`), how Vite builds each part (`targets.ts`), and the installer's THIRD-PARTY-NOTICES.txt from what the build bundles (`notices.ts`) |
| `build/` | The icons the installers use and the tray icon, which is built into the main process (all drawn by `tools/draw-brand.py`), and `installer.nsh`, the Windows uninstaller's own step |
| `electron-builder.yml` | The installers: a one-click Windows setup, a Mac `.dmg` and `.zip` for Apple Silicon and Intel, and a Linux AppImage |
| `CHANGELOG.md` | The app's own versions (tags `app-vX.Y.Z`) |

## Building

Node.js 24 or newer. In `app/`:

```sh
npm ci           # installs the build tools
npm run check    # type checks, style checks, formatting check and tests
npm run dev      # runs the app; a change to a screen shows at once, other changes need a restart
npm run pages    # serves the screens to a browser, on a made-up computer (see Sample pages)
npm run build    # builds the app into out/
npm run dist     # builds the app, then the installer for this system into release/
```

CI runs `npm run check`, the build and the installers on Windows, macOS and Linux for every push to `main` and every
pull request (`.github/workflows/check.yml`), and keeps the installers for 7 days under the run's *Artifacts*.
`app-vX.Y.Z` tags on `main` publish them (`app-release.yml`).

## Sample Pages

`npm run pages` serves the app's screens to a browser at `http://127.0.0.1:5273/sample/`, without Electron and
without the computer's own launcher, game folder or settings. The screens' requests are answered by the real core
(`src/core/service.ts`), which runs on a home folder in the system's temporary folder: what a screen changes, such
as a key, the server address or the game's memory, is changed there. The folder is removed when the server stops.

The stand-ins are in `scripts/pages/`:

- `computer.ts` is the made-up computer: the Minecraft Launcher's folder, a web with two pack releases, a server
  that answers as a state says, and Java and NeoForge's installer as already run. The releases are made from the
  zip `python tools/build-release.py` leaves in `dist/`, so the Pack Guide, Controls and Extras show the
  repository's pack; without a zip they are made from `tools/release-samples`. Every mod file is a few bytes with
  the checksum its release pins, so an install downloads, checks and places real files.
- `states.ts` has the named states the list offers: `first-start` (Setup and an install that runs with a pause
  before each file), `empty`, `up-to-date`, `update-available`, `offline`, `crashed` and `long-lists`. A state is
  the few files and answers that make it; the app's own code makes the rest. **Start over** in the list gives a
  state back as it was.
- `window.ts` is the browser's `window.cosmio`, in place of the preload: it sends each request to the server.

A page's address names its state and language (`/?state=crashed&lang=es`); the pages are reached through the app's
own sidebar. `tests/sample-pages.test.ts` builds every state and asks each page's first request, so a change to the
core that the sample can't follow fails `npm run check`.

The sample has no running game, so it shows no live figures and runs no performance check (`up-to-date` holds three
finished ones, at two graphics levels), and the app's own update is not part of it.

## Pictures of Worlds and Shader Packs

The Pack Guide's worlds and the shader packs on Extras & Graphics are shown with pictures taken in a game with the
pack's mods (`mods/README.md`, "With the Pack's Mods", with `--extras iris`): a window of 1,280 by 720, `hud off`, `fov
70`, spectator mode, clear weather and `gamerule doDaylightCycle false`, each saved as WebP. A world's picture is 640 by
360 and has no shader pack; `tests/worlds.test.ts` holds the folder to the list in `src/shared/worlds.ts`, and that list
to the pack's mods and quest chapters. The shader packs' pictures are 960 by 540 and show one view at one time of day,
`off.webp` without a shader pack and one file for each shader pack by its slug in `pack/mods.json`; They are taken in
the scripted game's own world (`singleplayer <name>`, which always has the same seed) from one spot: `execute positioned
50.5 0 -119.5 positioned over world_surface run tp @s ~ ~2 ~`, then `tp @s ~ ~ ~ 300 -4`, at `time set 9500` with `world
12`, and about half a minute after `shaders <file>`, once the shader pack's light has settled.
`tests/shader-pictures.test.ts` holds the folder to the pack's shader packs, so a new shader pack needs its picture.

## Rules

- **The core never uses Electron.** The screens reach the computer only through the requests in
  `src/shared/ipc.ts`, and the main process checks every argument again: the screens are never trusted.
- **Nothing to install for players, and never administrator rights.** The installers install for the current user,
  and the app touches only the player's own folders.
- **The pack data is the source of truth.** The app reads `mods.json`, `release.json`, `keybinds.json`, `settings.json`,
  the quest book and `crash-rules.json` from the release. It never hard-codes mod names or versions. The pictures of the
  worlds and of the shader packs are the app's own (`src/renderer/pages/guide/worlds/` and
  `src/renderer/pages/extras/shaders/`), as are the worlds' names and ways in, which are texts; the release decides what
  is shown: a world when the pack has the mod that adds it (`src/shared/worlds.ts`), and a shader pack's picture by its
  slug.
- **Every download is checked.** Only the hosts in `ALLOWED_HOSTS` (`src/core/http.ts`), over HTTPS; the main
  process refuses every other request, redirects included. Every file is checked against its hash before it is
  moved into place. Once `src/core/release-keys.ts` lists a key, a pack release and a newer app version are taken
  only when that key signed their `SHA256SUMS` (`src/core/release-signature.ts`); the list is a copy of
  `pack/release-keys.json`, written by `tools/sign-release.py`.
- **Never reads other programs' command lines.** Antivirus programs treat that as suspicious, and the game's holds
  the player's login. The app finds a running game by its open files. The programs it starts: Java for the NeoForge
  installer; `tasklist`, `ps` or `lsof` to see whether the game or a launcher runs; the player's launcher, from
  Home's button (its own program, through `explorer.exe` for the Microsoft Store one and `open` on macOS;
  `src/core/game/open-launcher.ts`); for a performance check, Windows PowerShell on Windows, `ps`, `ioreg` and
  `vm_stat` on macOS, and `nvidia-smi` on Linux; for its own update, the new setup on Windows, and `ditto` and
  `/bin/sh` on macOS; and `/bin/sh` to delete its data folder on macOS and Linux.
- **Every text a player sees** is in `src/renderer/texts/en.ts` and, in Argentine Spanish with *vos*, in `es.ts`,
  which has every text. The ten other languages may lack texts, which then show in English (`texts/all.ts`). For
  now, new texts are written in English and Spanish only.
- **The design rules:** no gradients, glows, cards, pills, badges, em dashes or Title Case; one strong idea and
  restraint; real content; empty, loading and error states on every page. Screens use only the tokens and parts in
  `src/renderer/design`, and lists, tables, logs and charts sit in a `Panel`. A page is listed only once it does
  what it says.
- **No telemetry.** Nothing about the player leaves the computer, except a cleaned game log the player chooses to
  upload from Help. [docs/privacy.md](../docs/privacy.md) lists every site the app talks to.
- **Tests never touch a real game folder.** Their stand-ins live in a temp folder.
