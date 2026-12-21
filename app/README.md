# CosmioCraft app

The program players use to install, update, repair and remove the CosmioCraft pack, on Windows, macOS and Linux:
Electron, TypeScript and React. How players use it is in the [players' guide](../docs/players.md).

## Layout

| Path | What it is |
| --- | --- |
| `src/core/` | The work: the pack's releases and data, installs, updates and repairs, launchers and game folders, keys and settings, the server's status, crashes and the crash rules, game sessions, performance readings, and the app's own updates. Plain Node, never Electron |
| `src/main/` | Electron's main process: opens the window, locks it down (`security.ts`) and connects the core to the screens (`ipc.ts`) |
| `src/preload/` | Gives the screens the requests in `src/shared/ipc.ts`, and nothing else |
| `src/renderer/` | The screens (React): the pages in `pages/`, the shell, the design tokens and parts in `design/`, and every text in `texts/` |
| `src/shared/` | What both sides use: the types, the list of requests (`ipc.ts`) and facts about the app and the pack |
| `tests/` | Vitest tests: the core against stand-in game folders, a stand-in GitHub and the real data in `pack/` |
| `scripts/` | `npm run dev` and `npm run build`, how Vite builds each part (`targets.ts`), and the installer's THIRD-PARTY-NOTICES.txt from what the build bundles (`notices.ts`) |
| `build/` | The icons the installers use (drawn by `tools/draw-brand.py`), and `installer.nsh`, the Windows uninstaller's own step |
| `electron-builder.yml` | The installers: a one-click Windows setup, a Mac `.dmg` and `.zip` for Apple Silicon and Intel, and a Linux AppImage |
| `CHANGELOG.md` | The app's own versions (tags `app-vX.Y.Z`) |

## Building

Node.js 24 or newer. In `app/`:

```sh
npm ci           # installs the build tools
npm run check    # type checks, style checks, formatting check and tests
npm run dev      # runs the app; a change to a screen shows at once, other changes need a restart
npm run build    # builds the app into out/
npm run dist     # builds the app, then the installer for this system into release/
```

CI runs `npm run check`, the build and the installers on Windows, macOS and Linux for every push to `main` and every
pull request (`.github/workflows/check.yml`), and keeps the installers for 7 days under the run's *Artifacts*.
`app-vX.Y.Z` tags on `main` publish them (`app-release.yml`).

## Rules

- **The core never uses Electron.** The screens reach the computer only through the requests in
  `src/shared/ipc.ts`, and the main process checks every argument again: the screens are never trusted.
- **Nothing to install for players, and never administrator rights.** The installers install for the current user,
  and the app touches only the player's own folders.
- **The pack data is the source of truth.** The app reads `mods.json`, `release.json`, `keybinds.json`,
  `settings.json`, the quest book and `crash-rules.json` from the release. It never hard-codes mod names or
  versions.
- **Every download is checked.** Only the hosts in `ALLOWED_HOSTS` (`src/core/http.ts`), over HTTPS; the main
  process refuses every other request, redirects included. Every file is checked against its hash before it is
  moved into place.
- **Never reads other programs' command lines.** Antivirus programs treat that as suspicious, and the game's holds
  the player's login. The app finds a running game by its open files. The programs it starts: Java for the NeoForge
  installer; `tasklist`, `ps` or `lsof` to see whether the game or a launcher runs; for a performance check,
  Windows PowerShell on Windows, `ps`, `ioreg` and `vm_stat` on macOS, and `nvidia-smi` on Linux; for its own
  update, the new setup on Windows, and `ditto` and `/bin/sh` on macOS; and `/bin/sh` to delete its data folder on
  macOS and Linux.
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
