# CosmioCraft app (Windows)

A Windows program for players. It installs, updates, repairs and removes the
CosmioCraft pack, and replaces the PowerShell menu in `client/`. The plan
and the research behind it are in [docs/windows-app](../docs/windows-app/plan.md).

## Layout

| Path | What it is |
| --- | --- |
| `src/CosmioCraft/` | The app: one WinForms program on .NET Framework 4.8 |
| `tests/CosmioCraft.Tests/` | xUnit tests for everything that is not UI |
| `installer/` | The Inno Setup script that makes `CosmioCraft-Setup.exe` |

## Building

You need Windows and the .NET SDK (8 or later). No Visual Studio is needed.

```powershell
dotnet test app/tests/CosmioCraft.Tests
dotnet build app/src/CosmioCraft -c Release
```

To keep build output out of the source tree (for example on a network
share), add `--artifacts-path <some local folder>`.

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
- **English and Spanish.** Every string the player sees comes from `Strings`.
- **No UI code in the core.** The window collects the player's choices first.
  The core then runs with no questions and reports progress.
- Warnings are errors. Nullable reference types are on.
