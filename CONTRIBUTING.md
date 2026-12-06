# Contributing

Suggestions and fixes are welcome: open an [issue](https://github.com/CosmioBeans/cosmiocraft-modpack/issues) to
suggest a mod or report a problem, or open a pull request with a fix. The maintainer decides what goes into the
pack.

## Setting up

You need Git and Python 3.11 or newer. The tools use only Python's standard library. (On Linux and macOS, the
command may be `python3`.) Working on the app also needs Windows and the .NET SDK 8 or later (see
[The CosmioCraft app](#the-cosmiocraft-app)).

```sh
python tools/check-mods.py           # reads every mod jar's own metadata: conflicts, missing or wrong-version dependencies
python tools/check-quests.py         # checks every id in the quest book against the jars, and that every mod is covered
python tools/build-quests.py --check # checks the quest book's source
python tools/make-docs.py            # regenerates docs/keys.md and docs/mods.md
python tools/build-release.py dev    # builds a test release in dist/
```

The first run of `check-mods.py` and `check-quests.py` downloads every jar (about 600 MB) into `downloads/`, which
git ignores; later runs reuse it.

## Adding or changing a mod

Every mod is an entry in [`pack/mods.json`](pack/mods.json):

| Field | Meaning |
|---|---|
| `name`, `slug`, `page` | The mod's name, its Modrinth slug (or another unique id), and its page |
| `source`, `project_id`, `version_id`, `version`, `version_type` | Where the file comes from (`modrinth` or `ftb-maven`), its ids there, and its version |
| `filename`, `url`, `sha512`, `size` | The exact file. Players' games and servers download exactly this, and refuse anything whose SHA-512 doesn't match |
| `side` | `both` (the server and every player's game), `client` (players' games only) or `server` (the server only) |
| `status` | `included` (in the pack), `optional` (players choose it on the app's Extras page), `proposed` (suggested, not decided yet) or `rejected` (left out; the reason is in `notes`) |
| `requires` | Slugs of other entries it needs |
| `license`, `notes` | The mod's license, and anything worth knowing about it. Players see an optional mod's `notes` on the app's Extras page |

Rules:

1. **Minecraft 1.21.1 and NeoForge only.** The file must be a NeoForge build whose metadata accepts 1.21.1.
2. **Pin exact files.** Copy `version_id`, `filename`, `url`, `sha512` and `size` from the source's API; never write
   "latest" or edit a URL by hand.
3. **Modrinth first.** Mods come from Modrinth, whose links are permanent and checksummed. The only exceptions are
   FTB Library, FTB Teams and FTB Quests, which aren't on Modrinth: they come straight from FTB's own Maven
   (`maven.ftb.dev`), checked against the Maven's own SHA-512. Nothing is ever re-hosted. A new download site also
   goes in `MOD_HOSTS` in `tools/check-mods.py` and `server/lib.sh`, in `$AllowedHosts` in `server/Common.ps1`, in
   the app's `Downloader` (`app/src/CosmioCraft/Net/Downloader.cs`), and in [docs/privacy.md](docs/privacy.md).
4. **Get `side` right.** Content mods (blocks, items, mobs, dimensions) are `both`: the server refuses players who
   don't have them.
5. **Every content mod gets quests,** in the same change. Libraries and mods with nothing to quest on go in
   `pack/quests/no-quests.toml`, with the reason. See [docs/quests.md](docs/quests.md).
6. **Every key gets a place** in [`pack/keybinds.json`](pack/keybinds.json): either a key no other in-game action
   uses, or *not bound*, with the reason in `note`. Check the key names against a real `options.txt`.
7. **Keep rejected entries,** with the reason in `notes`, so the same mod isn't tried twice.

Then run the checks above until they pass, run `tools/make-docs.py`, and test the change in a real game and on a
server (see [Testing a build](#testing-a-build)) before it goes into a release.

## Keys and settings

[`pack/keybinds.json`](pack/keybinds.json) lists every key the pack sets. Each entry has the key's `name` in
`options.txt` (without `key_`), the `key` itself (`key.keyboard.unknown` for *not bound*), an optional `modifier`
(`ALT`), the `group` and `label` it is listed under in [docs/keys.md](docs/keys.md), and a `note`. Two more fields
decide what counts as a clash, both in the release checks and on the app's Controls page: `not_clashes`, a pattern
for keys that only work inside their own screens (JEI's, the quest book's), and `shared_keys`, keys the layout shares
on purpose. The app keeps a copy of both, which its tests compare with this file.

[`pack/settings.json`](pack/settings.json) lists the settings the pack changes in mods' TOML config files: under
`client`, the ones the app sets in players' games, and under `server`, the ones the server updater sets in the server
folder. Each entry has the `file` (relative to the game or server folder), the `[section]`, the `key`, the `value` as
it is written in TOML (a string in quotes: `"\"ftb_teams\""`), and `why`, which is shown when it is set. A value
someone changed themselves is kept: only a value that is missing, or still what the pack last set, is changed.

## Server scripts

- `server/*.sh` must run on bash 3.2 and with both GNU and BSD tools.
- `server/*.ps1` run on Windows PowerShell 5.1: plain ASCII only (5.1 misreads other files), and no PowerShell 7
  syntax. CI parses them with Windows PowerShell 5.1.
- They must never ask for or store a password, must check every download, must back up before replacing anything, and
  must leave alone files the pack doesn't own.
- `.gitattributes` fixes the line endings: CRLF for `.ps1`, LF for everything else.

## The CosmioCraft app

[`app/`](app/README.md) is the Windows program players use to install and update the pack. It needs Windows and the
.NET SDK 8 or later; `dotnet test app/tests/CosmioCraft.Tests` builds it and runs its tests. Its rules:

- **.NET Framework 4.8 (`net48`) and nothing else.** It is part of Windows 10 1903 and later. No runtime NuGet
  packages: the app ships as `CosmioCraft.exe` and `CosmioCraft.exe.config` only. Compile-time packages (PolySharp)
  are fine.
- **Never needs administrator rights.** It touches only the player's own folders.
- **Every text a player sees is in both languages:** English in `app/src/CosmioCraft/Ui/Texts.English.cs`, Spanish
  (Argentina, with *vos*) in `Texts.Spanish.cs`. A new text is a `required` member of `Texts`, so a missing
  translation doesn't compile. `Texts.Spanish.cs` is UTF-8; every other source file is plain ASCII, which CI checks.
- **Nothing an antivirus would flag.** The app never starts PowerShell, `cmd`, `reg.exe` or a script host, never
  hides a window, never reads other programs' command lines, never copies itself or renames its own folder, never
  runs anything from `%TEMP%`, and is never packed or obfuscated. The only program it starts is `java.exe`, for the
  NeoForge installer.
- **Every download is checked** against its hash before it is used, and comes only from the sites in
  [docs/privacy.md](docs/privacy.md). A new site goes in that page and in `Downloader`'s list.
- **No telemetry.** Nothing about the player leaves their PC.
- **Tests never touch a real game folder.** They build stand-in folders and a stand-in GitHub in a temp folder.
- Warnings are errors, and nullable reference types are on.

## Testing a build

`python tools/build-release.py dev` builds `dist/CosmioCraft-dev.zip` and `dist/CosmioCraft-dev.tar.gz`.

- **A server:** unpack the tar.gz and run `bash CosmioCraft/server/install.sh <test folder>`. To test an update on a
  server that is already installed, run `./update.sh --from <path to CosmioCraft-dev.tar.gz>` in its folder. On
  Windows, unzip the zip and run `powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install` in the
  `CosmioCraft` folder; `update.bat -From <path to CosmioCraft-dev.zip>` tests an update.
- **The app:** `dotnet test app/tests/CosmioCraft.Tests` runs its tests against stand-in game folders, a stand-in
  GitHub and the real data in `pack/`. Every CI run also builds `CosmioCraft-Setup.exe`, installs and uninstalls it,
  and keeps it for 14 days under the run's *Artifacts*, so a change can be tried on a real PC before it is released.

## Releases

1. Rename the `## [Unreleased]` section at the top of [CHANGELOG.md](CHANGELOG.md) to `## [x.y.z] - YYYY-MM-DD` (or
   add that section), and add its link
   (`[x.y.z]: https://github.com/CosmioBeans/cosmiocraft-modpack/releases/tag/vx.y.z`) at the bottom.
2. Commit, then tag and push: `git tag vx.y.z && git push origin main vx.y.z`.
3. The release workflow runs every check, builds the zip, the tar.gz and `SHA256SUMS`, and publishes them as the
   GitHub release, with the changelog section as its notes.

The CosmioCraft app has its own versions, separate from the pack's:

1. Set `<Version>` in `app/src/CosmioCraft/CosmioCraft.csproj`, and add a dated `## [x.y.z] - YYYY-MM-DD` section at
   the top of [app/CHANGELOG.md](app/CHANGELOG.md).
2. Commit, then tag and push: `git tag app-vx.y.z && git push origin main app-vx.y.z`.
3. The app release workflow runs every check, builds `CosmioCraft-Setup.exe` and its `SHA256SUMS`, and publishes them
   as a separate release that is never marked "latest" (0.x versions are pre-releases). The newest pack release
   stays "latest", because the server updaters look for that one.

Versions follow [Semantic Versioning](https://semver.org/) as it applies to a modpack: a new major version for a
change that needs a new world (new world generation everywhere, a new Minecraft version), a minor version for added
or removed mods and quests, and a patch version for fixes and updated mod versions.
