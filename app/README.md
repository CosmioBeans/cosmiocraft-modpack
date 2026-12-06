# CosmioCraft app (Windows)

A Windows program for players. It installs, updates, repairs and removes the
CosmioCraft pack, and replaces the PowerShell menu in `client/`. The plan
and the research behind it are in [docs/windows-app](../docs/windows-app/plan.md).
Players testing the beta follow [docs/app-beta.md](../docs/app-beta.md)
([en español](../docs/app-beta.es.md)).

## Layout

| Path | What it is |
| --- | --- |
| `src/CosmioCraft/` | The app: one WinForms program on .NET Framework 4.8 |
| `tests/CosmioCraft.Tests/` | xUnit tests: the core against stand-in game folders and a stand-in GitHub, every page and dialog drawn in both languages, and the PowerShell menu's scripts run next to the app on the same folders (keys, settings and the mods plan must come out the same) |
| `installer/` | The Inno Setup script that makes `CosmioCraft-Setup.exe` |
| `CHANGELOG.md` | The app's own versions (tags `app-vX.Y.Z`) |

## Building

You need Windows and the .NET SDK (8 or later). No Visual Studio is needed.

```powershell
dotnet test app/tests/CosmioCraft.Tests
dotnet build app/src/CosmioCraft -c Release -o artifacts/app
```

To keep build output out of the source tree (for example on a network
share), add `--artifacts-path <some local folder>`. With the environment
variable `COSMIOCRAFT_SCREENSHOTS` set to a folder, the UI tests save a
picture of every page and dialog there.

The installer needs [Inno Setup](https://jrsoftware.org/isinfo.php) 7:

```powershell
ISCC /DAppVersion=0.1.0 /DAppBin=$PWD\artifacts\app /O$PWD\artifacts\installer app\installer\CosmioCraft.iss
```

CI does all of this on every push (`.github/workflows/check.yml`), and
`app-vX.Y.Z` tags publish the installer (`app-release.yml`). Each CI run also
installs and uninstalls the setup it built, then keeps it for 14 days under the
run's *Artifacts*, so a branch can be tried before a release.

## Rules for this project

- **Nothing to install for players.** .NET Framework 4.8 ships with Windows 10
  1903+ and Windows 11. No runtime NuGet packages: the app is
  `CosmioCraft.exe` plus `CosmioCraft.exe.config`. PolySharp is compile-time only.
- **Never needs administrator rights.** Everything the app touches belongs to
  the player: `%LOCALAPPDATA%`, `%APPDATA%\.minecraft`, the Start menu.
- **The pack data is the source of truth.** The app reads `mods.json`,
  `release.json`, `keybinds.json` and `settings.json` from the release. It
  never hard-codes mod names or versions.
- **Every download is checked.** Only known hosts, and every file is checked
  against its hash before it is moved into place.
- **Never reads other programs' command lines.** Antivirus programs treat that
  as suspicious. The app finds a running game by its locked files.
- **English and Spanish.** Every text the player sees comes from `Ui/Texts.cs`,
  with both languages in `Texts.English.cs` and `Texts.Spanish.cs`.
- **No telemetry.** [docs/privacy.md](../docs/privacy.md) lists every site the
  app talks to.
- **No UI code in the core.** The window collects the player's choices first.
  The core then runs with no questions and reports progress.
- Warnings are errors. Nullable reference types are on.
