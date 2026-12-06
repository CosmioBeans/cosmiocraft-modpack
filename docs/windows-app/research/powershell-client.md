# CosmioCraft Windows client: behavioral spec for a 1:1 C# rewrite

Written while planning the Windows app, from the PowerShell client as it stood at 1.0.2. References are `file:line`; client files are relative to `client\`.

**Scope boundary to know first.** `server\update.ps1` dot-sources `client\Common.ps1` (`server\update.ps1:36`). It uses `Write-Step/Note/Warn`, `Stop-Script`, `Read-YesNo`, `Read-Number`, `Read-Text`, `Write-Text`, `Read-Json`, `Read-Lines`, `Save-Lines`, `Get-Stamp`, `Invoke-Program`, `Invoke-PowerShellFile`, `Test-FileHash`, `Get-CheckedFile`, `Get-PackRelease`, `Get-JavaMajor` and `Find-Java`. The menu's option 8 also launches `server\update.ps1 -Install`. If the C# program replaces the client scripts, `Common.ps1` must still ship in releases (or the server updater must be ported too).

---

## 0. Architecture and conventions

### Process model
- `CosmioCraft.cmd` starts `powershell.exe`, which runs `CosmioCraft.ps1` (the menu).
- The menu runs each tool as a **separate `powershell.exe` in the same console** and waits for it: `Invoke-PowerShellFile` (`Common.ps1:114-118`) calls `Invoke-Program` (`Common.ps1:101-110`).
- The menu ignores every child's exit code except Uninstall's code `2` (`CosmioCraft.ps1:257-258`).
- `Install-Pack.ps1` runs `Set-PackDefaults.ps1` the same way (`Install-Pack.ps1:391`).

### Global settings applied by Common.ps1 to every script (`Common.ps1:5-9`)
- `Set-StrictMode -Version 2.0`: reading a missing property of a parsed JSON object throws. That is why the code checks `PSObject.Properties[...]` everywhere.
- `$ErrorActionPreference='Stop'`.
- `$ProgressPreference='SilentlyContinue'`. Comment: `Invoke-WebRequest` is very slow with its progress bar on.
- TLS 1.2 is OR-ed into `ServicePointManager.SecurityProtocol`.
- `Remove-TypeData System.Array`. Comment: this keeps `ConvertTo-Json` from mangling arrays.

### Constants
- `$Utf8` = UTF-8 **without** BOM (`:11`).
- `$UserAgent='cosmiocraft-tool'` (`:12`).
- `$AllowedHosts = github.com, api.github.com, cdn.modrinth.com, maven.neoforged.net, maven.ftb.dev` (`:14`).
- `$PackMarkers` (`:17-18`): `key_key.pingwheel.`, `key_gui.xaero_pac_`, `key_key.sophisticatedbackpacks.`, `key_key.cataclysm.`, `key_key.simplyswords.`, `key_key.deeperdarker.`, `key_key.aether.`

### Console output primitives (`Common.ps1:22-29`)
- `Write-Step`: a blank line, then `== <text>` in Cyan.
- `Write-Note`: `   <text>` (3 spaces).
- `Write-Warn`: `   ! <text>` in Yellow.
- `Stop-Script`: a blank line, then `STOPPED: <text>` in Red, then `exit 1`.
  - The menu overrides it (`CosmioCraft.ps1:23-28`): it also waits on `Read-Host 'Press Enter to close'`.
- Every `Read-Host "x"` shows as `x: ` (PowerShell appends `: `).

### Input primitives
**`Read-Choice(question, options)`** (`Common.ps1:31-40`)
- Prints a blank line, the question in Cyan, then each option as `  N) text`.
- Prompts `Type a number from 1 to N` and loops silently until it gets an integer in range. There is no default. It returns a 1-based index.

**`Read-YesNo(question, default)`** (`:42-50`)
- Prompt: `<question> [Y/n]` (default yes) or `<question> [y/N]` (default no).
- Input is trimmed and lower-cased. Empty returns the default. `y`/`yes` returns true and `n`/`no` returns false. Anything else re-asks silently.

**`Read-Number(q, default, min, max)`** (`:52-61`)
- The default is first clamped into `[min,max]`.
- Prompt: `<q> [<default>]`. Empty returns the default.
- An out-of-range or non-integer answer gives the warning `Type a whole number from <min> to <max>.` and re-asks.

**`Select-Folder(description)`** (`:63-77`)
- Shows a WinForms `FolderBrowserDialog` with the description. Its owner is a new `Form` with `TopMost=true`; comment: otherwise it can open behind the console. The owner is disposed afterwards.
- Returns `SelectedPath`, or `$null` on cancel.
- If anything throws, it falls back to `Read-Host 'Paste the folder path'`. The answer is trimmed of whitespace and `"`, and if longer than 3 characters, trailing `\` and `/` are removed.

### File helpers (`:81-97`)
- `Read-Text`: `File.ReadAllText(path, UTF8)`. A BOM is detected and stripped.
- `Write-Text`: `File.WriteAllText(path, text, UTF-8 no BOM)`.
- `Read-Json`: `ConvertFrom-Json`.
- `Save-Json`: `ConvertTo-Json -Depth 32`, then Write-Text. The output is Windows PowerShell 5.1's JSON formatting; the rewrite only needs valid JSON.
- `Read-Lines` (`:87-94`):
  - A missing file gives `''`.
  - The text is split on `\r?\n` and trailing empty lines are dropped.
  - `Nl` is CRLF if the text contains CRLF anywhere, else LF.
  - Returns `{Lines: List<string>, Nl, Orig: original text}`.
- `Save-Lines` (`:95`): `join(Lines, Nl) + Nl`. A file that didn't exist is written with LF.
- `Get-Stamp` (`:97`): local time `yyyy-MM-dd_HH-mm-ss`.

### Process helpers
**`Invoke-Program(file, args, wd)`** (`:101-110`)
- `ProcessStartInfo` with `UseShellExecute=false`, no redirection (shares the console). `WorkingDirectory` is set only if non-empty.
- Waits with `WaitForExit()` and returns `ExitCode`.
- Comment: not `Start-Process -Wait`, which also waits for programs the child leaves running (for example a server).

**`Invoke-PowerShellFile(script, args[])`** (`:114-118`)
- Runs `<$PSHOME>\powershell.exe -NoProfile -ExecutionPolicy Bypass -File <script> <args...>`.
- Each argument goes through `ConvertTo-Argument`.
- Comment: a new process (rather than `&`) so the child's output goes to the screen and not into the caller's return value.

**`ConvertTo-Argument`** (`:122-125`)
- A non-empty argument with no whitespace and no `"` is returned as-is.
- Otherwise it is wrapped in `"…"`. Backslashes before a `"` are doubled and the `"` becomes `\"`. Trailing backslashes are doubled. These are the MSVCRT/CommandLineToArgvW rules.

### PowerShell semantics to reproduce exactly (they affect behavior)
- `-eq`, `-ne`, `-contains`, `-notcontains`, `-match`, `-replace`, `-like` and `switch` are **case-insensitive**.
- Hashtable keys (`@{}`) and `PSObject.Properties[name]` lookups are **case-insensitive**. This applies to key names in options.txt, mod filenames, slugs, and the profile key `cosmiocraft`.
- .NET `.Contains`, `.StartsWith` and `.Replace` are **case-sensitive**. They are used in `Test-PackOptions`, `Get-Setting` and `Hide-User`.
- `[math]::Round` is banker's rounding (to even).
- A `[int]` cast of a double **rounds half-to-even**. It does not truncate.
- Under StrictMode 2, reading a missing JSON property throws.

---

## 1. Common.ps1: the shared logic

### Downloads

**`Test-FileHash(path, expected, alg)`** (`:129-131`)
- Uses `Get-FileHash`. The comparison is case-insensitive.

**`Get-CheckedFile(url, dest, hash, alg, [-NoStop])`** (`:135-155`)
- **Host check:** the URL must use `https` and its host must be exactly one of `$AllowedHosts`.
  - Otherwise it warns or stops with `Refusing to download from <url> (not an allowed site).` and returns `$false` with `-NoStop`.
  - Only the initial URL is checked. Redirects (for example GitHub assets going to a CDN) are followed by `Invoke-WebRequest` without a check.
- **Up to 3 tries:** `Invoke-WebRequest -Uri url -OutFile dest -UseBasicParsing -UserAgent cosmiocraft-tool -TimeoutSec 300`, then a hash check.
  - On a hash mismatch, the problem is `the file doesn't match its <alg> checksum`. On an exception, it is the exception message.
  - After each failure, `dest` is deleted and the code sleeps `2*try` seconds (2, 4, 6; it also sleeps after the last try).
- **Final failure:**
  - With `-NoStop`: warning `Couldn't download <url> (<problem>).` and returns `$false`.
  - Otherwise: `Stop-Script "Couldn't download <url> (<problem>). Nothing was changed. Check the internet connection and run this again."`

### Redaction

**`Hide-Secrets(text)`** (`:159-162`) applies two regex replacements in order:
1. `(?i)(--(?:accessToken|uuid|xuid|clientId)["']?[\s,=:"']+)[^\s,\]"']+` → `${1}<hidden>`
2. `(?i)(["']?access_?token["']?\s*[:=]\s*["']?)[^\s,}\]"']+` → `${1}<hidden>`

### Release lookup

**`Get-PackRelease(repo, packName, version)`** (`:166-190`). Any exception returns `$null`. There are no retries.
1. **Tag:**
   - If `version` is given: tag = `'v' + version.TrimStart('v')`.
   - Else: `Invoke-RestMethod https://api.github.com/repos/<repo>/releases/latest` (UA, `-TimeoutSec 15`, no auth, no Accept header) and take `.tag_name`.
2. `ver = tag.TrimStart('v')` (this removes **all** leading `v`).
3. `base = https://github.com/<repo>/releases/download/<tag>`.
4. GET `<base>/SHA256SUMS` with `Invoke-WebRequest` (UA, `-TimeoutSec 30`).
   - If `.Content` is a `byte[]` (GitHub serves octet-stream), it is decoded as ASCII.
   - This file is **not** host-checked and **not** hash-checked.
5. Parse the lines (split on `\r?\n`) with `^([0-9a-fA-F]{64})\s+\*?(.+)$`.
   - The name is compared (case-insensitively) to `<packName>-<ver>.zip` and `<packName>-<ver>.tar.gz`.
6. If there is no zip hash, return `$null`.
7. Returns `{Version, Tag, Zip: <base>/<zip>, ZipSha256, TarGz: <base>/<tgz>, TarGzSha256 (may be null)}`.

**`Compare-Version(a, b)`** (`:192-200`) returns -1, 0 or 1.
- Everything from the first `-` or `+` is stripped, then `System.Version.TryParse` is applied.
- If both fail to parse: 0. If only `a` fails: -1. If only `b` fails: 1. Comment: `dev` builds count as older than any release.
- Note: `System.Version` needs at least `major.minor`, and `1.2` < `1.2.0`.

### Java

**`Get-JavaMajor(java)`** (`:204-213`)
- Sets `$ErrorActionPreference='Continue'` locally. Comment: `java -version` writes to stderr.
- Runs `& java -version 2>&1`.
- Matches `version "(\d+)(\.(\d+))?`. If the major is 1 and a minor exists, the minor is used (`1.8` → 8). No match gives 0.

**`Find-Java(min, minecraftDir)`** (`:216-240`). Candidates, in order:
1. `%JAVA_HOME%\bin\java.exe`
2. `java.exe` on PATH (`Get-Command`)
3. A recursive search (`-Depth 6`, files named `java.exe`, errors ignored) under:
   - `%LOCALAPPDATA%\Packages\Microsoft.4297127D64EC6_8wekyb3d8bbwe\LocalCache\Local\runtime` (Microsoft Store launcher)
   - `%APPDATA%\sklauncher`
   - `<minecraftDir>\runtime` (if minecraftDir is given)
   - `%ProgramFiles(x86)%\Minecraft Launcher\runtime` (if that variable exists)
   - `%ProgramFiles%\{Java, Eclipse Adoptium, Microsoft, Zulu, BellSoft, Amazon Corretto}`

After `Select-Object -Unique` and an existence check, it runs `Get-JavaMajor` on each candidate and returns the **highest** major ≥ `min`. On a tie the first found wins. Returns `$null` if none qualifies.

### Game and launcher detection

**`Get-GameJava`** (`:247-252`): processes named `java`/`javaw` where either:
- `MainWindowTitle` matches `(?i)minecraft` and is not exactly `(?i)^minecraft server$`, or
- any loaded module name matches `(?i)^(lwjgl|glfw)`. If reading `.Modules` throws, that process counts as "not the game".

Comment: a server never loads LWJGL or GLFW, and the game's command line is never read because it holds the login token.

**`Test-GameOpen`** (`:253`) is true if `Get-GameJava` finds anything.

**`Test-LauncherOpen`** (`:258-270`) is true when any of these hold:
- The game is open.
- Any process has `ProcessName` in `MinecraftLauncher`, `Minecraft` or `SKlauncher`.
- A java/javaw process has `"<MainWindowTitle> <Path>"` matching `(?i)sklauncher`.
- A CIM `Win32_Process` query (`Name='java.exe' OR Name='javaw.exe'`, properties `ProcessId, CommandLine`) finds a CommandLine matching `(?i)sklauncher`. Only a boolean is kept. Comment: SKlauncher can be hidden in the system tray.

**`Wait-GameClosed([-Launchers])`** (`:272-280`) loops:
- If nothing is open, return.
- With `-Launchers`, warn `Minecraft or a launcher is still open. Close the game and the launcher completely (check the system tray too).`
- Without it, warn `Minecraft is still running. Quit the game first: it saves its own settings over the new ones.`
- Then `Read-Host 'Press Enter once they are closed (or type skip if they really are)'`. Typing `skip` returns; anything else re-checks.

### Game folder discovery

**`Test-PackOptions(dir)`** (`:282-287`): `<dir>\options.txt` exists as a file and its text contains at least **4** of the 7 `$PackMarkers` (case-sensitive `Contains`).

**`Find-GameDirs(minecraftDir)`** (`:291-319`). Candidates:
- `minecraftDir` itself.
- `minecraftDir\instances\CosmioCraft` (the literal name, not `$PackName`).
- Every non-empty `profiles.*.gameDir` in `launcher_profiles.json` and `launcher_profiles_microsoft_store.json` (unparseable files are skipped).
- Every subfolder of `minecraftDir`, `minecraftDir\instances`, `%USERPROFILE%\curseforge\minecraft\Instances` and `%APPDATA%\ModrinthApp\profiles`.
- For each folder `d` in `%APPDATA%\PrismLauncher\instances`: `d\minecraft` and `d\.minecraft`.

Each candidate is kept if `Test-PackOptions` passes. It is normalized with `Get-FullPath` and de-duplicated. Exceptions are swallowed (comment: a launcher entry pointing at a folder that's gone or unreadable).

**`Get-FullPath`** (`:323-327`)
- Uses `Resolve-Path(...).ProviderPath`. This throws if the path doesn't exist. Comment: this avoids the `Microsoft.PowerShell.Core\FileSystem::` prefix on `\\server` paths.
- Trailing `\` is trimmed unless the length is ≤ 3 (`D:\`).

**`Resolve-GameDir(gameDir, minecraftDir, known)`** (`:331-345`), in order:
1. If `gameDir` is given: return its full path, using the parent if the leaf is `mods`. It is not validated against the pack markers.
2. Else if `known` is set and `known\mods` exists: return `known`.
3. Else run `Find-GameDirs`:
   - one result: return it;
   - more than one: `Read-Choice 'The pack has been played from more than one folder on this PC. Which one do you play from now?'` with the paths as options;
   - none: `$null`.

---

## 2. CosmioCraft.cmd (`CosmioCraft.cmd:1-10`)

The release build copies it to the **release root** (`build-release.py:274`).
- If `%~dp0client\CosmioCraft.ps1` exists, it runs `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0client\CosmioCraft.ps1" %* & exit /b`. All arguments are passed through, for example `-Portable`.
- Otherwise it prints these lines, `pause`s, and does `exit /b 1`:
  - `This has to run from the unzipped CosmioCraft folder, next to its client, server and pack folders.`
  - `Unzip the whole zip first (right-click it, Extract All), then run CosmioCraft.cmd in the new folder.`
  - a blank line

---

## 3. CosmioCraft.ps1: the menu

### Parameters (`:14-20`)
- `-Portable`: run in place, without copying itself. Data goes in `<root>\data`, there is no update check, and Uninstall's ToolDir is the root.
- `-NoUpdateCheck`
- `-UpdatePack`
- `-MinecraftDir` (default `%APPDATA%\.minecraft`; not documented in the help text)

### Startup (`:21-44`)
- Dot-sources Common, then overrides `Stop-Script` (`:23-28`).
- `trap` (`:29-34`): prints `Something went wrong: <message>` in Red, then `Press Enter to close`, then `exit 1`.
- `[Environment]::CurrentDirectory = %TEMP%` (`:37`). Comment: Windows can't rename or remove a folder that a running program has as its current folder, and older shortcuts started the menu there.
- Paths:
  - `$Root` = the parent of `client\`
  - `$Release` = `pack\release.json`; `$PackName = release.name`
  - `$InstallDir = %LOCALAPPDATA%\Programs\<PackName>`
  - `$DataDir = Portable ? <Root>\data : %LOCALAPPDATA%\<PackName>`
  - `$StatePath = <DataDir>\state.json`
- Window title: `<PackName> <version>`.

### `Read-State` and `state.json` (`:46-49`)
- If `state.json` exists and parses, it is returned. Otherwise the default is `{launcher:'', gameDir:'', minecraftDir:<MinecraftDir>}`.
- Schema: `{ "launcher": ""|"official"|"sklauncher"|"other", "gameDir": "<path>", "minecraftDir": "<path>" }`.
- Writers: Show-Header (`:150`) and Install-Pack's `-ToolState` (`Install-Pack.ps1:381-385`).
- `minecraftDir` is **written but never read**.

`Wait-Key` (`:51`): `Read-Host 'Press Enter to go back to the menu'`.

### `Install-Tool(from)`: atomic install and swap (`:56-88`)
1. `$new="<InstallDir>.new"`, `$old="<InstallDir>.old"`. Both are removed if present, ignoring errors.
2. If `.new` still exists, throw `Couldn't clear <new> (is a file in it open?).`
3. If `.old` still exists, use `<InstallDir>.old-<stamp>` instead. Comment: the old one is still in use and will be removed another time.
4. Create `.new` and copy **every child** of `from` into it (`Get-ChildItem -Force`, `Copy-Item -Recurse -Force`).
5. If `.new\client\CosmioCraft.ps1` is missing, throw `<from> isn't a whole <PackName> release.`
6. If `InstallDir` exists, rename it to `.old`. Then rename `.new` to `InstallDir`. If that fails, rename `.old` back and rethrow. On any failure, delete `.new` and rethrow.
7. Delete sibling folders matching `^<InstallLeaf>\.old(-[0-9_-]+)?$` (errors ignored).
8. **Start menu shortcut:** `[Environment]::GetFolderPath('Programs')\<PackName>.lnk`, made with the `WScript.Shell` COM object:
   - `TargetPath = %SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`
   - `Arguments = -NoProfile -ExecutionPolicy Bypass -File "<InstallDir>\client\CosmioCraft.ps1"`
   - `WorkingDirectory = %LOCALAPPDATA%`. Comment: not the install folder, which couldn't be swapped or removed while open.
   - `Description = <PackName>: install, update and set up the Minecraft modpack`
   - `IconLocation = <InstallDir>\pack\icon.ico`, only if it exists. **It is never shipped** (see §13).
   - On failure: warning `Couldn't add the Start menu shortcut: <msg>`.
   - No other shortcuts and no Programs-and-Features registration exist.

`Restart-Installed(args)` (`:90-92`): `exit (Invoke-PowerShellFile <InstallDir>\client\CosmioCraft.ps1 args)`. The parent stays alive, waits, and exits with the child's code.

### First run from a downloaded folder (`:96-108`)
This runs if not `-Portable` and `Root.TrimEnd('\') -ne InstallDir` (case-insensitive).
1. `newer` = `<InstallDir>\pack\release.json` exists and its version is greater than this one.
2. If not newer:
   - `Write-Step "Setting up <PackName> <version>"`, then `Install-Tool <Root>`.
   - Notes: `It's now in the Start menu as '<PackName>': open it from there next time. (This downloaded folder` and `can be deleted.)`
3. **Always** `Restart-Installed @()`. A same-version download is re-copied; a newer installed copy is simply launched.

### Self-update (`:110-141`)
This runs unless `-NoUpdateCheck` or `-Portable`.
1. Prints DarkGray `Looking for a newer <PackName>...`, then calls `Get-PackRelease <repository> <PackName> ''`.
2. If that returns null: DarkGray `Couldn't reach GitHub to look for updates; carrying on.`
3. If `latest > current`:
   - `Write-Step "<PackName> <latest> is out (this is <current>)"`
   - Note `What changed: https://github.com/<repo>/releases/tag/<tag>`
   - `Read-YesNo 'Update now?'` (default **Y**). On No, it carries on silently.
4. On Yes:
   - Create `%TEMP%\cosmiocraft-update-<8 hex>`.
   - `Get-CheckedFile <zip url> <tmp>\release.zip <sha256> SHA256 -NoStop`.
   - `Expand-Archive` into the temp folder.
   - `$new = <tmp>\<PackName>` (the zip's top folder must equal the **current** pack name).
   - If `$new\client\CosmioCraft.ps1` exists, run `Install-Tool $new`. Otherwise warn `The download is not a release of this pack.`
   - On an exception: warning `The update didn't work: <msg>`. The temp folder is always deleted.
5. Success: note `Updated to <latest>.`, then `Restart-Installed @('-NoUpdateCheck','-UpdatePack')`.
6. Failure: warning `Nothing was changed: carrying on with <PackName> <current>. Try the update again another time.`, then `Read-Host 'Press Enter to go on'`.

### Header (`Show-Header`, `:145-168`), redrawn every loop
1. `dir = Resolve-GameDir '' MinecraftDir state.gameDir`. This can show the multi-folder `Read-Choice`.
2. If `dir` differs from `state.gameDir`: create `DataDir` and save `{launcher: state.launcher, gameDir: dir, minecraftDir}`. Comment: so the menu asks only once.
3. `Clear-Host`, then `  <PackName> <version>` in Green on the same line as `   Minecraft <release.minecraft>, NeoForge <release.neoforge.version>`.
4. If `dir` is set:
   - Read `<dir>\cosmiocraft-installer.json` `.version` if present. **There is no try/catch: a corrupt file trips the trap and closes the menu.**
   - Print DarkGray `  Game folder: <dir>`.
   - If there is no version, or it is older, print Yellow `  The game has <PackName> <v> | an earlier version of the pack: choose 1 to update it to <version>.`
5. Else print DarkGray `  The pack isn't installed in a game on this PC yet: choose 1.`

### `Get-LauncherArgs([-Ask])` (`:172-191`)
1. Base args: `-MinecraftDir <dir> -ToolState <StatePath>`.
2. If `state.launcher=='other'` and `gameDir` is gone: warning `The game folder used last time isn't there any more (<dir>): choose it again.`, and the folder is forgotten.
3. With `-Ask` and a known launcher:
   - Names: official = `the Minecraft Launcher`, sklauncher = `SKlauncher`, other = `another launcher`.
   - Prints a blank line, then note `Last time: <name>[, game folder <dir>]`.
   - `Read-Host 'Press Enter to use them again, or type C to choose the launcher and folder again'`. `c`/`C` forgets the launcher; any other input keeps it.
4. Adds `-Launcher <l>`, plus `-GameDir <dir>` only when the launcher is `other`.

`Test-GameInstalled(dir)` (`:193-198`): if there is no dir, warn `Install the pack first (1).`, call Wait-Key, and return false.

### `Install-RemoteServer` (`:200-217`)
1. If `ssh.exe` is not on PATH: warning `Windows' SSH client isn't installed. Add it in Settings > System > Optional features > OpenSSH Client.`
2. Notes:
   - `The Linux machine needs bash, curl or wget, tar, and Java 25 or newer. You sign in to it with your own`
   - `SSH password or key; the menu never sees it. The installer then runs there and asks its questions here.`
3. `Read-Host 'The machine, as user@address (for example you@192.168.1.50)'`. It must match `^[A-Za-z0-9._-]+@[A-Za-z0-9.:_-]+$`, else warning `That should look like user@address.`
4. `Get-PackRelease <repo> <PackName> <this menu's version>`. This is **pinned** to the menu's version, not the latest. If there is no tar.gz hash: warning `Couldn't get <PackName> <version> from GitHub; check the internet connection.`
5. Remote command (no double quotes, by design: PS 5.1 passes them to ssh badly, `:211`):
   ```
   t=$(mktemp -d) || exit 1; cd $t && { curl -fsSL -o p.tgz <TarGzUrl> || wget -qO p.tgz <TarGzUrl>; } && h=$(sha256sum p.tgz 2>/dev/null || shasum -a 256 p.tgz) && [ ${h%% *} = <sha256 lowercase> ] && tar xzf p.tgz && bash ./<PackName>/server/install.sh; s=$?; cd /; rm -rf $t; exit $s
   ```
6. Runs `& ssh.exe -t <target> <remote>` interactively. On a non-zero exit: warning `The install on <target> stopped (exit code N); see above.`

### `-UpdatePack` (`:219-223`)
If a game dir resolves: `Write-Step "Updating the pack in your game to <version>"`, then Install-Pack with `Get-LauncherArgs` (no `-Ask`), then Wait-Key.

### Main loop (`:225-265`)
The menu text, exactly:
```
  1  Install or update the pack
  2  Optional extras (shaders, distant terrain, more video settings)
  3  Reset keys to the pack's layout
  4  Settings for a low-end PC
  5  Open the game folder
  6  Make a problem report (the game crashes or won't start)
  7  Benchmark: record how the game runs, for tuning
  8  Install a server
  9  Uninstall
  0  Exit
```
Prompt: `Read-Host 'Choose'` (trimmed).

| Choice | Action |
|---|---|
| 1 | `Install-Pack.ps1 (Get-LauncherArgs -Ask)`; Wait-Key |
| 2 | `Install-Pack.ps1 (Get-LauncherArgs) -ChooseExtras`; Wait-Key. No installed check, so on a fresh PC this is a full install |
| 3 | needs a game: `Set-PackDefaults.ps1 -GameDir <g> -ResetKeys`; Wait-Key |
| 4 | needs a game: `Optimize-Game.ps1 -GameDir <g> -MinecraftDir <m>`; Wait-Key |
| 5 | needs a game: `explorer.exe "<g>"` (no wait) |
| 6 | needs a game: `New-ProblemReport.ps1 -GameDir -MinecraftDir`; Wait-Key |
| 7 | needs a game: `Measure-Game.ps1 -GameDir -MinecraftDir`; Wait-Key |
| 8 | see below |
| 9 | see below |
| 0, q (any case) | `exit 0` |
| anything else | redraw |

Choice 8: `Read-Choice 'Where should the server run?'` with `On this PC`, `On a Linux machine, over SSH`, `Back to the menu`.
- 1 runs `<Root>\server\update.ps1 -Install`.
- 2 runs Install-RemoteServer.
- Wait-Key follows unless the answer was 3.

Choice 9: runs `Uninstall-Pack.ps1 -MinecraftDir <m> -ToolDir <Portable ? Root : InstallDir> -DataDir <DataDir> -MenuPid <$PID> [-GameDir <g>]`. Exit code 2 leads to `exit 0`; anything else to Wait-Key.

---

## 4. Install-Pack.ps1

### Parameters (`:27-37`)
| Parameter | Values / default |
|---|---|
| `-Launcher` | ValidateSet `official`, `sklauncher`, `other` |
| `-GameDir` | |
| `-ChooseExtras` | switch |
| `-ToolState <file>` | |
| `-MemoryGB` | ValidateRange 2..32 |
| `-Optional` | `ask` (default), `all`, `none` |
| `-MinecraftDir` | default `%APPDATA%\.minecraft` |
| `-SkipOpenCheck` | switch |
| `-DryRun` | switch |

There is **no trap**: an unexpected error prints PowerShell's red error and exits 1.

### Manifest (`:44-58`)
- If `pack\mods.json` is missing: Stop `pack\mods.json is missing. Unzip the whole release and run it from there.`
- Also reads `pack\release.json`.
- `loader = manifest.loader`. If `loader.name != 'neoforge'`: Stop `The menu only supports NeoForge, but mods.json asks for '<name>'.`
- `VersionId = "neoforge-<loader.version>"`.
- `required` = side ∈ {client, both} and status `included`. `extras` = side ∈ {client, both} and status `optional`. Both keep mods.json order.
- Each of these entries must have `filename` matching `^[^\\/:*?"<>|]+\.jar$` (case-insensitive) and `sha512` matching `^[0-9a-fA-F]{128}$`, else Stop `mods.json has a bad entry for '<name>'.`

Header (Green): `<PackName> <version>: Minecraft <manifest.minecraft>, NeoForge <ver>, <required.Count> mods`. With DryRun, Yellow `DRY RUN: nothing will be downloaded or changed.`

### Launcher question (`:66-73`)
Asked only if `-Launcher` is absent: `Read-Choice 'Which launcher do you play Minecraft with?'`
1. `Minecraft Launcher (the official one from Mojang / Microsoft)` → `official`
2. `SKlauncher` → `sklauncher`
3. `Another launcher (Prism, MultiMC, CurseForge, Modrinth App, ATLauncher, ...)` → `other`

`LauncherName`: `the Minecraft Launcher`, `SKlauncher`, `your launcher`.

### RAM (`:75-76`)
- `totalGB = [int]Round(Win32_ComputerSystem.TotalPhysicalMemory / 1GB)`.
- `suggestGB`: ≥16 → 6, ≥12 → 5, ≥8 → 4, else 3.

### Game folder for `other` (`:79-127`)
**`Find-Instances`** lists, in this order:
- `%APPDATA%\PrismLauncher\instances\*` that contain `instance.cfg` (existence check only; the file is never read or written). The game folder is `<d>\minecraft`, or `<d>\.minecraft` if `minecraft` is missing. Label `Prism Launcher: <name>`.
- `%USERPROFILE%\curseforge\minecraft\Instances\*`. Label `CurseForge: <name>`.
- `%APPDATA%\ModrinthApp\profiles\*`. Label `Modrinth App: <name>`.
- MultiMC and ATLauncher are **not** auto-listed.

Flow:
1. If `-GameDir` is given but missing: warning `The game folder used last time isn't there any more (<dir>): choose it again.`, and it is cleared.
2. If there is no GameDir:
   - `Write-Step 'Make the instance in your launcher first'`, with notes:
     - `1. Create a new instance (profile) for Minecraft <mc> with NeoForge <ver>.`
     - `2. Give it about <suggestGB> GB of memory (this PC has <totalGB> GB).`
     - `3. Start it once until the main menu appears, then quit the game.`
   - `Read-Host 'Press Enter when that is done'`.
   - `Read-Choice 'Which instance is it?'` with the instance labels plus `Choose the folder myself`. The last option opens `Select-Folder "Choose the instance's game folder (the one with, or for, the 'mods' folder)"`.
   - If nothing was chosen: Stop `No folder chosen.`
3. If it is not a directory: Stop `The folder <dir> doesn't exist.`
4. `Get-FullPath`, then use the parent if the leaf is `mods`.
5. **`mmc-pack.json`** in the *parent* of the game folder (Prism/MultiMC) is checked, as a warning only:
   - no `components[].uid=='net.neoforged'`: warning `That instance doesn't have NeoForge. Add NeoForge <ver> to it in your launcher.`
   - a different version: warning `That instance has NeoForge <v>. The pack uses <ver>; change it in your launcher.`

### Game folder for `official` and `sklauncher` (`:128-133`)
- `GameDir = <MinecraftDir>\instances\<PackName>` (not normalized; any `-GameDir` is ignored).
- If `MinecraftDir` is missing: Stop `There's no Minecraft folder at <dir>. Start <LauncherName> once, sign in, and close it. Then run this again.`

Then the note `Game folder: <GameDir>`.

### State and profiles file (`:138-147`)
- `statePath = <GameDir>\cosmiocraft-installer.json` (Read-Json, no try).
- **`isUpdate`** = the state exists **and has an `installed` property**. Comment: a state with no mod list (made by Set-PackDefaults) means a first install.
- `profilesPath = <MinecraftDir>\launcher_profiles.json`. If the launcher is `official`, that file is missing, and `launcher_profiles_microsoft_store.json` exists, the Store file is used. Comment: older Microsoft Store launchers.

### Memory (`:148-164`)
This runs only for official or sklauncher, and only if `-MemoryGB` wasn't given.
1. `current` = the existing `profiles.cosmiocraft.javaArgs` matched against `-Xmx(\d+)G` (G only).
2. `maxGB = min(32, max(2, totalGB-2))`.
3. **Update with a current value:** `MemoryGB = clamp(current, 2, 32)`. No question. Comment: an update keeps the player's memory setting.
4. **Otherwise:**
   - default = `min(maxGB, max(2, current or suggestGB))`
   - prints Cyan `Memory for Minecraft: this PC has <totalGB> GB. <suggestGB> GB suits this pack; leave the rest for Windows.`
   - `Read-Number 'How many GB?' default 2 maxGB`
5. Comment: values are kept in 2..32 because the parameter's ValidateRange would stop the script.

### Optional extras (`:168-186`)
1. On an update:
   - `lastExtras` = `state.extras`, or if that is absent, the slugs of extras whose filename is in `state.installed`.
   - `seen` = `state.extras_offered`, or if that is absent, all current extra slugs.
2. For each extra, in mods.json order (currently `distanthorizons`, `iris`, `sodium-extra`):
   - `ask = ChooseExtras or not isUpdate or slug not in seen`.
   - `-Optional all` → yes; `none` → no.
   - Otherwise, if `ask`: `Read-YesNo "Optional: <name>. <notes> Install it?"` with default = `slug in lastExtras` (**No** on a first install).
   - If not asked, the last choice is kept.
3. Dependency check: for each wanted mod, each slug in `requires` must be wanted, else Stop `<name> needs '<r>', which isn't in the list.`

### NeoForge presence (`:190-198`), official and sklauncher only
- `versionJson = <MinecraftDir>\versions\neoforge-<v>\neoforge-<v>.json`
- `clientJar = <MinecraftDir>\libraries\net\neoforged\neoforge\<v>\neoforge-<v>-client.jar`
- `needNeoForge` = not both present.
- If the launcher is `official` and the profiles file is missing: Stop `The Minecraft Launcher hasn't been set up on this PC yet. Start it once, sign in, and close it. Then run this again.` This happens **after** the memory and extras questions.

### Close check and temp folder (`:200-208`)
- `Wait-GameClosed -Launchers` unless DryRun or SkipOpenCheck.
- `work = %TEMP%\cosmiocraft-install-<8 hex>`.
- `oldMods = <GameDir>\backups\mods-<stamp>`.
- Unless DryRun: delete **every** `%TEMP%\cosmiocraft-install-*` folder (comment: left by a run whose window was closed part-way), then create `work`.

### Downloads first (`:214-273`)
Comment: nothing in the game or launcher changes until every download is here and checked.

1. **NeoForge installer** (official/sklauncher):
   - `Write-Step "NeoForge <v>"`.
   - Not needed: note `Already installed.` In DryRun: `Would download the NeoForge installer and install it.`
   - Else `java = Find-Java 21 <MinecraftDir>` (the 21 is hard-coded). If none: Stop `Java 21 wasn't found. In <LauncherName>, play plain Minecraft <mc> once (it downloads Java), close it, then run this again.`
   - Note `Downloading the installer...`, then `Get-CheckedFile loader.installer_url <work>\neoforge-<v>-installer.jar loader.installer_sha256 SHA256` (stops on failure).
2. **Mods:**
   - `Write-Step 'Mods'`. `modsDir=<GameDir>\mods`. `ours = state.installed` on an update.
   - Every wanted mod whose `mods\<filename>` exists **and** matches SHA-512 counts as kept. Every other one goes to `toGet`.
   - `present` = `mods\*.jar` files only.
   - Classify each present file, in this order (`:245-252`):

| Condition | Result |
|---|---|
| filename is in `toGet` (a wrong copy of a needed file) | `toMove` |
| filename is wanted (and up to date) | skip |
| update, and filename not in `ours` (the player added it) | `theirs`: left alone |
| first install, launcher `other` | `foreign` |
| otherwise (first install in our own folder, or an old pack file on an update) | `toMove` |

   - If there are foreign files:
     - note `The mods folder already has <N> mods that aren't part of <PackName> (another pack's, or ones you added).`
     - unless DryRun, `Read-YesNo "Move them to the game folder's backups folder? (Mods from another pack can make the game crash.)"` (default **No**). Yes moves them to `toMove`; No (or DryRun) makes them `theirs`.
   - Note `<keep> already up to date, <N> to download (<MB> MB), <M> to move to the backup folder.` MB = `Round(sum(size)/1MB)`.
   - DryRun lists `  + <file>` and `  - <file>`.
   - Otherwise, for each mod: note `[i/N] <name> <version>`, then `Get-CheckedFile url <work>\<i>.jar sha512 SHA512`.

### Launcher file (`:277-352`), official and sklauncher
1. **Backups** (not DryRun):
   - If the profiles file is missing, create `{"profiles":{}}`. Comment: SKlauncher, first time.
   - Create `<GameDir>\backups`.
   - Copy the profiles file to `backups\launcher_profiles-original.json` **only if absent**, and to `backups\launcher_profiles-previous.json` (overwritten each run).
   - `before = Read-Json(previous copy)`.
   - The backup names are the same even when the Store file is the one in use.
2. **NeoForge install** (if needed, not DryRun):
   - `Write-Step "Installing NeoForge <v>"`, note `This takes a minute or two...`.
   - Snapshot the `%TEMP%\neoforge_installer*` folders.
   - `Push-Location <work>`, `$ErrorActionPreference='Continue'`.
   - **Command:** `& <java> -jar <work>\neoforge-<v>-installer.jar --install-client <MinecraftDir> *> <work>\neoforge-install.log`. All streams go to the log; PowerShell 5.1 writes it as UTF-16 LE.
   - `code=$LASTEXITCODE`, restore Stop, `Pop-Location`.
   - Delete the **new** `%TEMP%\neoforge_installer*` folders. Comment: the installer leaves one behind each time.
   - **Success check:** `code == 0` **and** `versionJson` exists. The client jar isn't re-checked.
   - On failure: print the last 15 log lines with a 5-space indent, copy the log to `%TEMP%\cosmiocraft-neoforge-install.log`, and Stop `NeoForge didn't install (exit code <code>). The full log is <path>`.
3. **Profile edit:**
   - `Write-Step "The '<PackName>' installation in <LauncherName>"`. DryRun: note `Would add/update it: version <VersionId>, game folder above, <N> GB of memory.`
   - Otherwise read the profiles file and add `profiles` if it is missing.
   - **Every other profile is reverted** to its value in `before`. A profile not in `before` whose `lastVersionId == VersionId` is **deleted**. Comment: the NeoForge installer adds its own "NeoForge" installation or repoints one; ours replaces it.
   - **Our profile, key `cosmiocraft`:**
     - If it is absent or null, create it as `{name:<PackName>, created:<now>, icon:'Crafting_Table'}`.
     - `now` = UTC `yyyy-MM-ddTHH:mm:ss.fffZ`.
     - `javaArgs`, from the existing value (trimmed):
       - if it contains `-Xmx\d+[KkMmGg]?`, replace every match with `-Xmx<N>G`;
       - if it is non-empty otherwise, prepend `-Xmx<N>G `;
       - if it is empty, use `-Xmx<N>G -XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:MaxGCPauseMillis=50 -XX:G1HeapRegionSize=32M`.
     - Always set (overwrite): `type='custom'`, `lastVersionId=VersionId`, `gameDir=GameDir`, `lastUsed=now`, `javaArgs`. Comment: everything else the player changed in it stays.
   - `Save-Json`, then re-read it to validate. There is no rollback if that fails.
   - Note `Done: version <VersionId>, <N> GB of memory. Copies of the launcher's old settings are in <backups>`.

### Placing mods and saving state (`:354-376`), not DryRun
1. `Write-Step 'Putting the mods in place'`. Create `mods`.
2. Move each `toMove` file to `backups\mods-<stamp>\` (`-Force`), then note `Old mods moved to <dir>`.
3. Move each `<work>\<i>.jar` to `mods\<filename>` (`-Force`), then note `<N> added or updated, <keep> already up to date.`
4. Write **`cosmiocraft-installer.json`**: `{pack, version, launcher, updated: local 'yyyy-MM-ddTHH:mm:ss', installed: [wanted filenames], extras: [chosen slugs], extras_offered: [all extra slugs]}`. `defaults` is copied from the old state **only if `isUpdate`**.
5. If there are `theirs` files: warning `These mods aren't part of <PackName>; they were left in place. If the game crashes, remove them first:` followed by `  <file>` lines.
6. `finally`: delete `work`.

### After the install (`:381-413`)
1. **ToolState** (if given, not DryRun): create its parent folder and save `{launcher, gameDir, minecraftDir}`.
2. **Defaults:** `Set-PackDefaults.ps1 -GameDir <GameDir> -SkipOpenCheck [-DryRun]`. `ok = exit code 0`.
3. `Write-Step 'Finished'`. In DryRun: `Dry run: nothing was changed.` and exit 0.
4. Launcher-specific notes:
   - official: `Open the Minecraft Launcher, pick the '<PackName>' installation next to the Play button, and press Play.`
   - sklauncher:
     - `Open SKlauncher and pick the '<PackName>' installation.`
     - `If it isn't listed, add one: version 'NeoForge <mc> <v>', and set Game Directory to`
     - `  <GameDir>`
     - `Check its memory in Edit installation > More Options: <N> GB.`
   - other: `Start the instance in your launcher. Make sure it has NeoForge <v> and about <suggestGB> GB of memory.`
5. On a first install: `The first start takes a few minutes because of the number of mods.`
6. If the defaults failed: warning `The pack's keys and settings weren't all applied (see above). The mods are installed.` and `exit 1`. Otherwise `exit 0`.

---

## 5. Set-PackDefaults.ps1: keys and settings

### Parameters (`:18-24`)
`-GameDir`, `-MinecraftDir`, `-ResetKeys`, `-DryRun`, `-SkipOpenCheck`.

### Inputs
- `pack\keybinds.json`: `options_version`, `keys[]`.
- `pack\settings.json`: `.client`.
- `pack\release.json`.

### Clash rules (`:34-35`). These two lines are **parsed by `build-release.py:189-197`** with regexes, so keep them in a parseable form.
- `$NotClashes = '^(key\.)?(jei|sophisticatedcore|ponder|simplytooltips|ftbquests\.gui)|xaero_quick_confirm|quark\.keybind\.back'`. Comment: menu keys only work inside their own screens.
- `$SharedKeys = key.keyboard.c, key.keyboard.left.alt, key.keyboard.left.control, key.keyboard.left.shift, key.keyboard.space`. Comment: keys every player knows, shared on purpose.

### Key value format (`:37`)
`key` alone, or `key:MODIFIER` (for example `key.keyboard.z:ALT`). In options.txt: `key_<name>:<value>`.

### TOML editing (`:49-84`), one key in one `[section]`
**`Find-TomlKey(lines, section, key)`**
- Lines are trimmed before matching.
- A header matches `^\[\s*([^\]]+?)\s*\]$`. Section names compare **case-insensitively**. `[[array]]` headers are not recognized as headers.
- For section `''`, only lines before the first header count.
- Within the section, the **last** line matching `^<key>\s*=` wins.

**`Get-TomlValue`** returns the text after the first `=`, trimmed. **An inline `# comment` is included in the value.**

**`Set-TomlValue`**
- If the key line exists, it is replaced by `<indent><key> = <value>`, which drops any comment.
- Else, if the section header exists, `<header indent>\t<key> = <value>` is inserted right after the header.
- Else, a blank line is appended (if the last line isn't blank), then `[section]` (if the section is non-empty), then `key = value`.

### Per folder: `Set-Defaults(dir)` (`:88-180`)
`Write-Step "Pack keys and settings in <dir>"`. `last` = `state.defaults.keys` and `.settings` from `<dir>\cosmiocraft-installer.json`, as case-insensitive maps.

**1. Keys** (`:96-115`)
1. Read `options.txt`. If it has no lines, add `version:<options_version>` (currently 3955).
2. Index the lines matching `^key_([^:]+):(.*)$` by name. The last duplicate wins.
3. For each layout key:
   - Record `record[name]=want`.
   - **Missing:** append `key_<name>:<want>`; counts as changed.
   - Otherwise `now` = the text after the first `:`, with a trailing `:NONE` removed (case-insensitive).
   - **`now == want`** (case-insensitive): counts as same.
   - **Change** the line if `-ResetKeys`, **or** the pack never recorded this key, **or** `now == last.keys[name]`.
   - **Else** keep the player's value and add the key's label to `kept`.
4. Note `Keys: <changed> set, <same> already right[, <k> of your own kept].`
5. If any were kept: `  Yours: <first 8 labels joined '; '>[; ...]. (Reset keys in the menu puts them back.)`

**2. Settings** (`:117-132`), for each `settings.client` entry
1. `id = "<file>|<section>|<key>"` (the file as written in settings.json, with `/`). Record `setRecord[id]=value`.
2. `path = <dir>\<file with / turned into \>`. Read-Lines is cached per path.
3. Skip if `now == value`.
4. **Skip (the player's choice)** if `now` is not null **and** a recorded value exists **and** `now != recorded`.
5. Otherwise `Set-TomlValue`, mark the file changed, and print `Setting: <why>`.
6. **`-ResetKeys` does not affect settings.** A missing file is created.

**3. Clash report** (`:134-147`)
1. Look at every `key_` line in options.txt (vanilla included), skipping names matching NotClashes and values starting with `key.keyboard.unknown`.
2. Group by value (`:NONE` stripped). Report groups with more than one name whose value isn't in SharedKeys, sorted.
3. Warning `These keys do more than one thing:`, then one line per group: `  <value without key.keyboard./key.mouse.>: <names joined ', '>`.

**4. Write** (`:148-165`)
1. DryRun: `Dry run: nothing was changed.` and return true.
2. Create `<dir>\backups` if anything changed.
3. If keys changed: copy `options.txt` (if it exists) to `backups\options-<stamp>.txt`, then Save-Lines.
4. Each changed settings file: if it exists, copy it to `backups\settings-<stamp>\<path relative to dir>`; otherwise create its parent folder. Then Save-Lines.

**5. Record** (`:167-171`)
1. `state.defaults = {keys: record, settings: setRecord}`. These are the pack's values for **every** layout key and setting, including ones kept as the player's.
2. If there is no state, it starts as `{pack:<PackName>}`.
3. The state is **always saved** (outside DryRun).

**6. Verify** (`:173-179`)
1. Re-read options.txt. Every layout key name must appear as a `key_` line, else warning `Checked options.txt: <N> keys didn't stick. Is the file read-only?` and return false.
2. If anything changed: note `Checked. Copies of the old files are in <backups>`.

### Folder choice (`:184-201`)
1. With `-GameDir`: `Resolve-GameDir(GameDir)`.
2. Without it: `Find-GameDirs` (every folder where the pack has been played).
   - **None found:**
     - warnings `Couldn't find a folder where the pack has been played. Install it first (menu option 1), or choose` and `its game folder in the window that opens (SKlauncher: right-click the installation > 'Open installation directory').`
     - `Select-Folder "Choose the game folder (the one with 'mods' and 'options.txt' in it)."`
     - nothing chosen: Stop `No folder chosen.`
   - **More than one:** note `The pack has been played from <N> folders on this PC; setting the keys in all of them.`
3. `Wait-GameClosed` (the game only, not launchers) unless DryRun or SkipOpenCheck. Header comment: Minecraft saves its own copy of options.txt over the new one.
4. With `-ResetKeys`, success, and not DryRun:
   - `Check in game: Options > Controls > Key Binds. The full list of the pack's keys:`
   - `  https://github.com/<repo>/blob/main/docs/keys.md`
5. Exit 1 if any folder failed, else 0.

---

## 6. Optimize-Game.ps1: "Settings for a low-end PC"

### Parameters (`:24-31`)
`-GameDir`, `-MinecraftDir`, `-DryRun`, `-SkipOpenCheck`, `-RamGB` (1..1024; pretend RAM for testing), `-GpuKey` (default `HKCU:\Software\Microsoft\DirectX\UserGpuPreferences`).

### Setup
1. `GameDir = Resolve-GameDir(GameDir)`. None: Stop `Couldn't find a folder where the pack has been played. Install it first, start it once, then run this again.`
2. `Write-Step "Optimizing CosmioCraft in <dir>"`. DryRun: Yellow `   DRY RUN: nothing will be changed.`
3. No `options.txt`: Stop `There's no options.txt yet. Start CosmioCraft once (to the title screen), quit, then run this again.`
4. PC info (`:102-109`):
   - RAM: `Round(TotalPhysicalMemory/1GB)`.
   - CPU: `Win32_Processor[0]`, its `Name` and `NumberOfLogicalProcessors`.
   - GPUs: `Win32_VideoController.Name`, excluding `(?i)basic (display|render)|remote|virtual|parsec|citrix|displaylink|mirage|indirect|meta virtual|vmware|hyper-v`.
   - Notes `This PC: <RamGB> GB of memory[ (pretend; really <real>)], <cpu> (<n> threads)` and `Graphics: <a + b | unknown>`.
5. Thresholds (`:111-113`):
   - `lowRam = RamGB <= 9`. Comment: "8 GB" PCs report 7-8 GB.
   - `targetView = lowRam ? 8 : 10`.
   - `targetHeap`: ≤6 → 3, ≤9 → 4, ≤13 → 5, else 6.

### Planned changes (collected first; files are written only after the question)

**options.txt** (`key:value`; first line starting with `name:`, case-sensitive). Values are only ever **lowered**.

| Key | Condition | New value | Change text |
|---|---|---|---|
| `renderDistance` | > targetView | targetView | `Render distance: <cur> -> <to> chunks` |
| `entityDistanceScaling` | > 0.75 | `0.75` | `Entity distance: <cur*100>% -> 75%` |
| `biomeBlendRadius` | > 1 | `1` | `Biome blend: <cur> -> 1` |
| `mipmapLevels` | > 2 | `2` | `Mipmap levels: <cur> -> 2` |
| `particles` | < 1 | `1` | `Particles: All -> Decreased` |
| `graphicsMode` | > 1 | `1` | `Graphics: Fabulous -> Fancy` |
| `renderClouds` | is `"true"` | `"fast"` | `Clouds: Fancy -> Fast` |
| `entityShadows` | is `true` | `false` | `Entity shadows: off` |

Numbers are parsed invariant, with surrounding `"` trimmed. Code comments: particles 0=all, 1=decreased, 2=minimal; graphicsMode 0=fast, 1=fancy, 2=fabulous.

**`config\sound_physics_remastered\soundphysics.properties`** (`key=value`), each lowered only if above the target:
- `environment_evaluation_ray_count` → 16 (label `reverb rays`)
- `environment_evaluation_ray_bounces` → 2 (`bounces`)
- `max_occlusion_rays` → 8 (`occlusion rays`)
- Change text: `Sound Physics: <label> <cur> -> <to>, ...`

**`config\iris.properties`**: if `enableShaders=true` and `shaderPack` is non-empty, set `enableShaders=false`. Text: `Shaders: off (the pack stays chosen; press K in game to turn them back on)`.

**JSON files, edited as text** (`Set-JsonValue`, `:176-185`). Comment: this keeps the file's layout.
- The first match of `("<key>"\s*:\s*)([^,\r\n}]+)` has its group 2 replaced, unless the wanted-test on the trimmed value already passes.
- `config\skinlayers.json`: `renderDistanceLOD` → `8` if its numeric value is > 8. Text: `3D Skin Layers: full 3D skins within 8 blocks (was <n>)`.
- `config\sodium-options.json`: `animate_only_visible_textures`, `use_entity_culling`, `use_fog_occlusion` and `use_block_face_culling` → `true`; `chunk_build_defer_mode` → `"ALWAYS"`. Text: `Sodium: speed-ups back on (<keys>)`.

**Memory** (`:205-224`): only `<MinecraftDir>\launcher_profiles.json`, never the Store file, and only profile `cosmiocraft`.
1. `heapNow` from `-Xmx(\d+)([GgMm])`. An `M` value is divided by 1024 with `Round`.
2. Change if `heapNow < targetHeap` **or** (`heapNow > targetHeap` **and** `RamGB <= 13`).
3. New args: replace `-Xmx\d+[GgMm]` with `-Xmx<target>G`, or prepend it.
4. Text: `Memory for the game: <n GB | not set> -> <t> GB (this PC has <RamGB> GB)`.

**Distant Horizons:** `mods\*.jar` whose name matches `(?i)^distant.?horizons`.

**Hybrid graphics** (`:231-232`), all three must hold:
- at least 2 GPUs remain after the filter;
- at least one matches `(?i)nvidia|geforce|rtx|gtx|radeon|amd|arc`;
- at least one matches `(?i)intel|uhd|iris|vega|radeon\(tm\) graphics|amd radeon graphics`.

If hybrid:
- `Find-GameJavas` (`:36-54`) searches recursively (depth 6) for `java.exe` and `javaw.exe` under:
  - `<MinecraftDir>\runtime` and `<MinecraftDir>\sklauncher`
  - `%APPDATA%\sklauncher`
  - the Store runtime path
  - `%APPDATA%\PrismLauncher\java`
  - `%APPDATA%\ModrinthApp\meta\java_versions`
  - `%ProgramFiles(x86)%\Minecraft Launcher\runtime`
  - `%ProgramFiles%\{Java, Eclipse Adoptium, Microsoft, Zulu, BellSoft}` (no Corretto here)
- `gpuTodo` = the found Javas whose registry value isn't `GpuPreference=2;`.

### Listing and questions (`:239-267`)
1. `Write-Step 'Changes'`.
2. With no changes: `The game settings are already optimized.` Otherwise each change as `- <text>`.
3. Extra lines:
   - DH present: `- Distant Horizons is installed: you will be asked about it next.`
   - hybrid with Javas to set: `- This PC has two graphics chips: you will be asked about it next.`
   - hybrid with all Javas already set: `- Graphics chip: Minecraft already runs on the faster one.`
   - hybrid with no Java found: `- Two graphics chips, but Minecraft's Java wasn't found: see the tips at the end.`
4. `Kept: smooth lighting, Fancy graphics, leaves, the mods' visuals, your keys and your own other settings.`
5. DryRun: `Dry run: nothing was changed.` and exit 0. Nothing at all to do: Show-Tips and exit 0.
6. `Wait-GameClosed -Launchers` unless SkipOpenCheck.
7. Questions:
   - `Read-YesNo 'Make these changes?'` (Y).
   - If DH is present, notes `Distant Horizons draws land far past the normal view distance. It looks great but needs a lot of memory,` and `and on an 8 GB PC it is often the reason the game stutters. Removing it changes nothing else.`, then `Read-YesNo 'Remove Distant Horizons? (option 2, Optional extras, can put it back)'` with default = **lowRam**.
   - If there are Javas to set: note `This PC has two graphics chips (<gpus>). Laptops often run Minecraft on the slower one.`, then `Read-YesNo 'Tell Windows to run Minecraft on the faster one?'` (Y).

### Applying (`:269-338`)
Backups go **flat** into `<GameDir>\backups\settings-<stamp>\<leaf name>` (`Backup-File`).

**Settings:** for each file with a change:
1. If its current text differs from the text read earlier: warning `<path> changed while this was running, so it was left alone. Close everything and run this again.` (comment: the game or another script changed it while the question was up).
2. Otherwise back it up and write it:
   - lines files: Save-Lines;
   - JSON text: UTF-8 without BOM, then re-parse to validate;
   - profiles: Save-Json, then re-parse.
3. `Write-Step 'Settings changed'`, the backup path, and if memory changed: `Memory is set in the launcher's CosmioCraft installation. Check it there too (see the tips).`

**DH removal:**
1. Move the jars to `<GameDir>\backups\mods-<stamp>\`.
2. If `cosmiocraft-installer.json` exists: back it up, remove the DH filenames from `installed`, and remove `distanthorizons` from `extras`. `extras_offered` is left as is. Comment: so the installer doesn't count it as ours.
3. `Write-Step 'Distant Horizons removed'`, note `The file is in <dir>. To put it back, choose 2 (Optional extras) in the menu.`
4. If `<GameDir>\Distant_Horizons_server_data` exists: `Its saved far-away land is in <dir>; delete that folder if you want the disk space back.`

**GPU:**
1. Create the registry key if it is missing.
2. For each Java: `New-ItemProperty <GpuKey> -Name <full java path> -Value 'GpuPreference=2;' -PropertyType String -Force`. The value type is REG_SZ.
3. Write `settings-<stamp>\graphics-preference-before.txt` (UTF-8, CRLF): `Windows graphics preference (<GpuKey>) before:` followed by lines `<path> = <old | (not set)>`.
4. Notes:
   - `Set <N> Java program(s) to High performance (Windows Settings > System > Display > Graphics lists them).`
   - `Check in game: press F3; the right side should name the faster chip under "Display".`
   - `NVIDIA laptops: if it still names the Intel/AMD chip, set javaw.exe to the NVIDIA processor in NVIDIA Control Panel.`

If nothing was done: `Nothing was changed.` Then Show-Tips and `Done. Start CosmioCraft from the launcher as usual.`

**Show-Tips** (`:56-68`):
- `- Memory: give CosmioCraft <t> GB (<t*1024> MB) on this PC, no more. SKlauncher: edit the CosmioCraft` / `  installation > More Options. Prism, CurseForge, Modrinth App: the instance's memory setting.`
- `- Laptops: plug in the charger, and set Windows power mode to Best performance.`
- `- Close Chrome, Discord's overlay and other big programs while playing; 8 GB is tight with mods.`
- `- Still choppy? Lower Render Distance to 6 in Options > Video Settings. F3 shows FPS and memory use.`
- `- The first minutes after joining are always slower while the world loads around you.`
- Hybrid with no Javas found: `- Two graphics chips: in Windows Settings > System > Display > Graphics, add javaw.exe from your` / `  launcher's Java folder and set it to High performance.`

**Undo:** there is **no undo function**. Restoring means copying files back from `backups\settings-<stamp>\` by hand. Shaders come back with K in game, and DH through menu option 2. The GPU values are only recorded in `graphics-preference-before.txt`. **Uninstall does not remove them.**

---

## 7. Measure-Game.ps1: benchmark

### Parameters (`:20-26`)
`-GameDir` (mandatory), `-MinecraftDir`, `-OutDir` (save there and don't open Explorer), `-Minutes` (1..120), `-ProcessId`.

### Helpers
- **`Hide-User`** (`:32-35`):
  1. replace `%USERPROFILE%` (both `\` and `/` forms; .NET Replace, case-sensitive) with the literal `%USERPROFILE%`;
  2. then the regex `(?i)\b<escaped USERNAME>\b` → `<you>`.
- **Percentile** (`:36-41`): nearest rank. `index = clamp(ceil(P/100*n) - 1, 0, n-1)` on the sorted values.
- **Game process** (`:42-46`): `-ProcessId`, or else the java/javaw with a `(?i)minecraft` title and the largest `WorkingSet64`. Unlike `Get-GameJava`, there is no server-window exclusion and no LWJGL check.
- **Quit key** (`:49-51`): `[Console]::KeyAvailable && ReadKey(true).Key=='Q'`. Other keys are consumed. An exception (redirected input) gives false.

### Flow
1. `Write-Step "Benchmark: how <name> runs on this PC"`.
2. Until the game is found: note `Start the game and get into the world or server you usually play on. Then come back here.`, then `Read-Host 'Press Enter when you are in the game (or type q to go back)'`. `q` exits 0.
3. `Read-Number 'How many minutes should it record? (10 gives a fair picture)' 10 1 120`.
4. Performance counters:
   - `\Processor(_Total)\% Processor Time`
   - `\Memory\Pages Input/sec`
   - `\GPU Engine(pid_<pid>_*engtype_3D)\Utilization Percentage`
   - `\GPU Process Memory(pid_<pid>_*)\Dedicated Usage`
   - `useCounters` is true if a one-sample probe of the first counter succeeds.
5. Green `Recording for <N> minutes. Go back to the game and play as you normally do.` and DarkGray `To stop early, come back to this window and press Q.`
6. **Each loop** (until the end time):
   1. Q stops early.
   2. With counters: `Get-Counter <all> -MaxSamples 1`. The GPU engine and GPU memory values are **summed** over instances. Without counters: sleep 1 s.
   3. Sleep 1000 ms (about 2 s per sample).
   4. `Refresh()`. If the game has exited, mark it closed and stop.
   5. Game CPU % = `Δ TotalProcessorTime / Δ ms * 100 / ProcessorCount`.
   6. Busiest thread = the largest `Δ thread TotalProcessorTime / Δ ms * 100`, capped at 100. Only threads seen before count; exceptions are skipped.
   7. Free memory = `Win32_OperatingSystem.FreePhysicalMemory / 1024`.
   8. The sample is added (columns below) and the progress line `\r   m:ss left, N samples   ` is printed.
7. Fewer than 5 samples: Stop `Too few samples to say anything (the game closed, or it was stopped right away). Try again.` If the game closed: warning `The game closed after <m> minutes; the report covers the time until then.`
8. Questions (`Write-Step 'A few questions'`):
   - `Read-Host 'What frame rate did F3 show most of the time? (a number, or Enter to skip)'` (free text)
   - `Read-YesNo 'Did it stutter or freeze for a moment now and then?'` (N)
   - `Read-Host 'Anything else worth knowing? (one line, or Enter to skip)'`

### Sample columns (CSV order)
`Seconds` ([int] of the elapsed seconds, rounded), `PcCpuPercent`, `GameCpuPercent`, `BusiestThreadPercentOfCore`, `GameMemoryMB` (WorkingSet64/1MB), `FreeMemoryMB`, `SwapInPerSecond`, `GpuPercent` (capped at 100), `GpuMemoryMB`.
- Percentages are rounded to 1 decimal and MB values to integers.
- A counter that is unavailable gives `''`.

### Statistics and findings (`:134-156`)
For each column: Avg (rounded to 1 decimal), Median (P50), P95, Min, Max, over its non-empty values.

| # | Condition | Finding text |
|---|---|---|
| 1 | BusiestThread median ≥ 85 | `The processor limits the frame rate: the game's main thread was at or near a full core most of the time. Lower Render Distance and Simulation Distance, Entity Distance, and Max Shadow Distance with shaders; Distant Horizons adds load too.` |
| 2 | GPU median ≥ 90 | `The graphics card limits the frame rate: it was busy almost all the time. Turn shaders off (K), lower Render Distance, set Graphics to Fast or lower the window size, and leave clouds off.` |
| 3 | FreeMemory min < 700 **or** SwapIn median > 30 | `The PC ran short of memory and Windows swapped to disk, which causes stutters. Close other programs (browsers, Discord's overlay), and on an 8 GB PC give the game no more than 4 GB and remove Distant Horizons.` |
| 4 | PC CPU median − Game CPU median ≥ 30 | `Other programs used a lot of the processor while the game ran. Check Task Manager for what else is busy.` |
| — | none of the above | `Nothing stands out as the limit: the processor, graphics card and memory all had room to spare. If the frame rate still feels low, compare it with Max Framerate and VSync in Video Settings.` |

### Output (`:160-247`)
The work folder is `%TEMP%\<name>-benchmark-<stamp>\`, deleted in `finally`. The zip goes to `<Desktop or OutDir>\<name>-benchmark-<stamp>.zip` (`Compress-Archive work\*`).

**`summary.txt`** (CRLF, Hide-User):
1. `<name> benchmark, <yyyy-MM-dd HH:mm>, menu version <v>`
2. `Recorded <min N1> minutes, <n> samples[ (stopped early)][ (the game closed)]`
3. a blank line
4. `PC:        <OS Caption>, <GB N1> GB memory, <CPU> (<cores> threads)`
5. `Graphics:  <Name (driver DriverVersion)>; ...`
6. `Pack:      <state.version|unknown>, extras: <list|none recorded>`
7. `Memory for the game: <-Xmx value from profiles.cosmiocraft.javaArgs | not found (set in the launcher)>`
8. a blank line, `The player says:`, then `  F3 frame rate: ...`, `  Stutters:      yes|no`, `  Notes:         ...`
9. a blank line, `What the numbers suggest:`, then `  - <finding>` lines
10. a blank line, `Numbers (Avg / Median / 95th percentile / Min / Max):`, then rows formatted `'  {0,-38} {1,8} {2,8} {3,8} {4,8} {5,8}'` with these labels: `Whole PC processor %`, `Game processor % (all cores)`, `Busiest game thread, % of one core`, `Game memory MB`, `Free PC memory MB`, `Swapped in from disk, pages/s`, `Graphics card busy %`, `Graphics memory used by the game MB`
11. If counters were unavailable: `  (Windows' performance counters were not available, so the graphics card and swapping were not measured.)`

**`samples.csv`**: `Export-Csv -NoTypeInformation -Encoding ASCII`. It is not redacted (numbers only).

**`settings.txt`** (Hide-User):
- `options.txt (video):`, then the `  <line>` lines for keys `renderDistance, simulationDistance, graphicsMode, maxFps, enableVsync, biomeBlendRadius, entityDistanceScaling, mipmapLevels, particles, renderClouds, entityShadows, ao, fullscreen, guiScale, fov`.
- Then, for `config\sodium-options.json`, `config\iris.properties` and `config\DistantHorizons.toml` if present: a blank line, `<relpath>:`, and the text, cut at 20000 characters with `\r\n(cut)`.

**`mods.txt`** (not redacted, no trailing newline):
- `<N> mods in the game folder:`, then `'{0,-70} {1,6:N1} MB'` per `*.jar`, sorted.
- `   <- not part of the pack` if the file isn't a pack file (side ≠ server and status ≠ rejected; so `proposed` counts as part of the pack).

**`latest.log`**: `logs\latest.log`, opened with `FileShare.ReadWrite`. The last 8 MB of characters, through `Hide-Secrets` then `Hide-User`.

Final output:
1. `Write-Step 'What the numbers suggest'` with the findings.
2. `Write-Step 'Saved'`, then `<In <OutDir> | On your desktop>: <name>.zip`.
3. `Send it to whoever helps you tune the game. It holds no passwords; your Windows user name is hidden in it.`
4. Unless `-OutDir`: `explorer.exe /select,"<zip>"`.
5. `exit 0`.

---

## 8. New-ProblemReport.ps1

### Parameters (`:15-19`)
`-GameDir` (mandatory), `-MinecraftDir`, `-OutDir`.

### Work folder and redaction
- The work folder is `%TEMP%\<name>-problem-report-<stamp>\`.
- **Everything** written goes through `Add-Text`, which applies `Hide-User(Hide-Secrets(text))`. Hide-User is the same as in §7.

### `Add-Log(path, as, [-JavaCrash])` (`:39-51`)
1. The file is opened with `FileShare.ReadWrite` (comment: the game may still have it open).
2. With `-JavaCrash`, the text is cut before the first match of `(?m)^-{3,}\s+[A-Z](?: [A-Z])+\s+-{3,}` (for example `---  S U M M A R Y ---`, or `T H R E A D` on old Javas).
   - If there is no match, only the lines starting with `#` are kept.
   - It then appends `(The rest of the file is left out: it holds the game's command line and login details.)`
   - Comment: the left-out sections hold the command line with the login token, and the environment variables.
3. The text is truncated to its last 8 MB of characters.

### Collected files (`Write-Step 'Collecting'`)
**`about.txt`**:
- `Report made <yyyy-MM-dd HH:mm> by the <name> <v> menu`
- `Windows:  <Caption> <Version>`
- `Memory:   <GB N1> GB`
- `CPU:      <Name>`
- `Graphics: <Name (driver X)>; ...`
- `Game folder: <GameDir>`
- From the installer state, if present: `Pack version: …`, `Pack launcher: …`, `Pack updated: …`, `Optional extras: a, b`
- From `launcher_profiles.json` `profiles.cosmiocraft.javaArgs`: `Launcher Java settings: <args>`

**`mods.txt`**:
- `Files in mods\ (<N>):`, then **every** file (not only jars), sorted, as `'  {0,-70} {1,10:N0} bytes'`.
- `   <- not part of the pack` unless the file is a pack file (side ≠ server and status included/optional).
- A blank line, `Pack mods missing from the folder (<N>):`, then `  <filename>` for each missing mod. Only required mods are checked, by name only, not by hash.

**Logs:**
- `logs\latest.log` → `latest.log`
- the 2 newest `crash-reports\*.txt` (by LastWriteTime) → `crash-report-<name>`
- the newest `hs_err_pid*.log` in the GameDir root → `java-crash-<name>`, with JavaCrash trimming

### Output
1. The zip goes to `<Desktop|OutDir>\<name>.zip`. The work folder is deleted in `finally`.
2. `Write-Step 'Done'`, then `Saved <in <OutDir> | on your desktop>: <name>.zip`.
3. `Send it to whoever helps you (your server owner, or attach it to an issue on the pack's GitHub page).`
4. `Your Windows user name and login details are hidden in it; the log still shows your Minecraft name and the` / `servers you joined.`
5. `explorer.exe /select,"<zip>"` unless OutDir. `exit 0`.

---

## 9. Uninstall-Pack.ps1

### Parameters (`:13-19`)
`-GameDir`, `-MinecraftDir`, `-ToolDir` (mandatory), `-DataDir` (mandatory), `-MenuPid`.
- Loads the `Microsoft.VisualBasic` assembly.
- `KeepItems` (`:26-27`): `saves, screenshots, schematics, xaero, XaeroWaypoints, XaeroWorldMap, resourcepacks, shaderpacks, emotes, exposures, servers.dat`.

### Helpers
**`Send-ToRecycleBin(path)`** (`:48-58`)
- Uses `Microsoft.VisualBasic.FileIO.FileSystem.DeleteDirectory` or `DeleteFile` with `(path, UIOption.AllDialogs, RecycleOption.SendToRecycleBin)`. Comment: with Windows' own dialogs, something too big for the Recycle Bin is asked about instead of being deleted outright.
- `OperationCanceledException` is ignored. Other errors give the warning `Couldn't move <path> to the Recycle Bin: <inner message>`.
- Returns whether the path is gone.

**`Get-FreePath(dir, name)`** (`:61-65`): `dir\name`, or `dir\<name without extension>-<stamp><ext>` if that is taken.

### Steps
**0.** `Write-Step "Uninstall <PackName>"`, then `Wait-GameClosed -Launchers`. There is no skip switch.

**1. Launcher installation** (`:72-89`). For each of `launcher_profiles.json` and `launcher_profiles_microsoft_store.json` in MinecraftDir that has `profiles.cosmiocraft`:
1. `Read-YesNo "Remove the '<PackName>' installation from the launcher?"` (Y). **No `break`s out of the loop**, so the second file isn't offered.
2. If GameDir exists, copy the file to `<GameDir>\backups\<file>-before-uninstall`.
3. Remove the `cosmiocraft` profile and Save-Json.

**2. Game folder** (`:92-149`). `ownFolder` = `GameDir.TrimEnd('\') == (<MinecraftDir>\instances\<PackName>).TrimEnd('\')` (case-insensitive).

**Own folder:**
1. Notes `Game folder: <dir>` and `(the mods, your settings, and any single-player worlds made with the pack)`.
2. `Read-YesNo 'Move the game folder to the Recycle Bin?'` (Y). On Yes:
   1. `keep` = the KeepItems with any content (`Get-ChildItem -Force` count > 0). If there are any: note `Yours in it: <list>`.
   2. `Read-YesNo "Keep them? (They go to Documents\<PackName> (kept).)"` (Y). On Yes:
      - Move each item to `MyDocuments\<PackName> (kept)\<free name>` with `FileSystem.MoveDirectory` or `MoveFile`. Comment: `Move-Item` can't move a folder to another drive.
      - A failure counts and gives the warning `Couldn't move <from> to <to>: <msg>`.
      - Then copy the launcher-file copies from step 1 into the same folder.
   3. If any move failed: warning `So the game folder was left where it is: <dir>`.
   4. Otherwise `Send-ToRecycleBin(GameDir)`.

**Another launcher's folder, or `.minecraft` itself:**
1. Note `The pack is in <dir>, which belongs to another launcher (or to Minecraft itself).`
2. If the state has `installed` and `Read-YesNo "Move the pack's mods out of its mods folder (to the Recycle Bin)?"` (Y):
   1. Move each `mods\<installed file>` into `<GameDir>\<PackName> mods (uninstalled)\`, counting moved and stuck files.
   2. Move `cosmiocraft-installer.json` in too (no try).
   3. Send that one folder to the Recycle Bin. Comment: one trip and at most one Windows question.
3. Otherwise note `Delete that instance in its launcher.`

**3. The menu itself** (`:152-158`)
1. `Read-YesNo "Remove this <PackName> menu too (its Start menu shortcut and its folder)?"` (Y).
2. On Yes: delete `Programs\<PackName>.lnk`, and `Remove-Item DataDir -Recurse -Force` (no try).

**Summary**
1. `Write-Step 'Done'`, then each action done, or `Nothing was changed.`.
2. `Minecraft, your other installations and NeoForge <v> were left alone.`

The `$did` messages, in order of appearance:
- `Removed the '<PackName>' installation from the launcher.`
- `Kept your <items> in <dir>`
- `The game folder was not removed (not all of your things could be moved out): <dir>`
- `Moved the game folder to the Recycle Bin.`
- `The game folder was not removed: <dir>`
- `Moved the pack's <n> mods to the Recycle Bin. Delete the instance itself in its launcher.`
- `Took the pack's <n> mods out of the mods folder, but they were not removed: they are in <out>`
- `<n> of the pack's mods are still in <mods> (see above).`
- `Removed this menu (its folder goes once this window is closed).`

### Hidden cleanup process (`:163-184`), only if the menu is being removed
1. `dirs = [ToolDir]`. If ToolDir equals `%LOCALAPPDATA%\Programs\<PackName>`, sibling folders matching `^<PackName>\.(old|new)(-[0-9_-]+)?$` are added. Only existing folders are kept.
2. `ids = [$PID] + [MenuPid if > 0]`.
3. A script is generated from the template (`:29-38`):
   ```
   Wait-Process -Id <ids> -ErrorAction SilentlyContinue
   foreach ($i in 1..20) { $left = existing <dirs>; if none: break; Remove-Item each -Recurse -Force (silent); Start-Sleep -Milliseconds 500 }
   Remove-Item $PSCommandPath -Force
   ```
   - `<ids>` becomes a comma-separated list.
   - `<dirs>` becomes PowerShell single-quoted literals (with `'` doubled), comma-separated.
4. The script is written to `%TEMP%\cosmiocraft-remove-<8 hex>.ps1` **as UTF-8 with a BOM**. Comment: the paths may not be ASCII.
5. Started with `Start-Process <PSHOME>\powershell.exe "-NoProfile -ExecutionPolicy Bypass -File <file>" -WorkingDirectory %TEMP% -WindowStyle Hidden`.
6. Then `Read-Host 'Press Enter to close'` and **`exit 2`**. The menu then exits 0.
7. Without step 3, the script ends with `exit 0`.

**Not removed:** NeoForge versions and libraries, `launcher_profiles-original/previous.json`, the GPU registry values, `Documents\<PackName> (kept)`, and a non-own instance's configs, options and backups.

---

## 10. Pack data the client reads

**`pack\release.json`** (generated, `build-release.py:283-289`):
```json
{ "name": "CosmioCraft", "version": "1.2.0", "repository": "OWNER/NAME", "minecraft": "1.21.1",
  "neoforge": { "version": "21.1.267", "installer_url": "https://maven.neoforged.net/.../neoforge-21.1.267-installer.jar", "installer_sha256": "<hex>" },
  "client_java": "21", "server_java": "25" }
```
- The client reads `name`, `version`, `repository`, `minecraft` and `neoforge.version`.
- `client_java` is **unused** (21 is hard-coded at `Install-Pack.ps1:221`).
- `version` may be `dev`.

**`pack\mods.json`**
- Top level: `name, minecraft, loader{name, version, installer_url, installer_sha256}, java{client, server}, status_meanings, side_meanings, mods[]`.
- Mod fields: `name, slug, source (modrinth|ftb-maven), project_id, version_id, version, version_type, filename, url, sha512 (128 lowercase hex), size (int bytes), side (client|server|both), status (included|optional|proposed|rejected), requires [slugs], license, page, notes`.
- Who uses what:
  - Install-Pack uses `loader.*` and `minecraft`, and for each mod `name, slug, filename, url, sha512, size, side, status, requires, notes, version`.
  - Measure and ProblemReport use `side, status, filename`.
- Optional extras: status `optional` with side client or both. Their `notes` text appears in the question.
- Current counts: 137 entries; 100 included for players (about 486 MB); 3 optional; 4 rejected; 30 server-only.
- Example: `{"name":"FerriteCore","slug":"ferrite-core","source":"modrinth","project_id":"uXXizFIs","version_id":"x7kQWVju","version":"7.0.3-neoforge","version_type":"release","filename":"ferritecore-7.0.3-neoforge.jar","url":"https://cdn.modrinth.com/data/uXXizFIs/versions/x7kQWVju/ferritecore-7.0.3-neoforge.jar","sha512":"19af…b417","size":121559,"side":"both","status":"included","requires":[],"license":"MIT","page":"…","notes":"…"}`
- Example optional: `{"name":"Iris Shaders","slug":"iris",…,"filename":"iris-neoforge-1.8.14-beta.1+mc1.21.1.jar","url":"https://cdn.modrinth.com/…/iris-neoforge-1.8.14-beta.1%2Bmc1.21.1.jar",…,"side":"client","status":"optional","requires":["sodium"],"notes":"Shaders; K turns them on and off. Costs frame rate, so it needs a capable graphics card."}`. The URL is percent-encoded but the filename is not.

**`pack\keybinds.json`**
- `{about, options_version: 3955, keys:[{name, key, modifier: ""|"ALT"|"CONTROL"|"SHIFT", group, label, note}]}`. There are 136 keys; 32 use ALT.
- `name` is the options.txt name without `key_`. `key` is `key.keyboard.*` or `key.mouse.*`; `key.keyboard.unknown` means unbound.

**`pack\settings.json`**: `{about, client:[{file, section, key, value, why}], server:[…]}`.
- `value` is TOML text, for example `"true"` or `"\"ftb_teams\""`.
- The single client entry today: `config/advancementplaques.toml`, section `[client.visual_options]`, `hide_waila = true`.

**Quests:** the client never touches them.
- `build-release.py:305-316` builds `pack/quests/` into `pack/server-files/config/ftbquests/quests/**`.
- `server-mirror.txt` lists `config/ftbquests/quests` for the **server** updater.
- `docs/quests.md:38-39` says players get the quests when they next join a server.

---

## 11. Launchers: summary
| Launcher | Detection when open | Game folder | What is written |
|---|---|---|---|
| official | process `MinecraftLauncher`/`Minecraft`; a Minecraft window | `<.minecraft>\instances\<PackName>` | NeoForge via its installer; `launcher_profiles.json` (or `_microsoft_store.json` if it is the only one) `profiles.cosmiocraft` |
| sklauncher | process `SKlauncher`; java whose title, path or command line contains `sklauncher` | same as official | same `launcher_profiles.json` (created as `{"profiles":{}}` if missing); end text tells the player how to add the installation by hand |
| other (Prism, MultiMC, CurseForge, Modrinth, ATLauncher, …) | — | picked from the Prism/CurseForge/Modrinth list or by folder dialog | only `mods\`, options and configs; `mmc-pack.json` is read for a NeoForge warning; `instance.cfg` is only tested for existence; memory and NeoForge are left to the player |

How the folder is remembered:
- `state.json.gameDir` and `.launcher`, written by Install-Pack's `-ToolState` and by Show-Header.
- `Resolve-GameDir` uses the remembered folder if it has a `mods` subfolder. Otherwise it scans with `Find-GameDirs` and the pack markers.

## 12. Memory and extras: summary
- **Install:** suggests 6/5/4/3 GB for at least 16/12/8 GB of RAM. The maximum is `RAM-2` within 2..32. An update reuses the profile's `-Xmx<N>G` without asking. The value is written only as `-Xmx<N>G` in `profiles.cosmiocraft.javaArgs`.
- **Optimize:** targets 3/4/5/6 GB for RAM ≤6/≤9/≤13/more. It raises a value that is too low; it lowers a value that is too high only when RAM ≤ 13.
- **Extras:** every extra is asked on a first install (default No) or with `-ChooseExtras` (default = last choice). On an update only new slugs not in `extras_offered` are asked. `-Optional all|none` skips the questions.

## 13. Mods: summary
- **Pack mods vs the player's:** `cosmiocraft-installer.json.installed` (in the game folder) lists the filenames this installer placed.
- **Update:**
  - a present file not in that list is the player's and is left alone (and listed);
  - a file in the list that is no longer wanted (an old version, a removed mod, a deselected extra) is moved to `backups\mods-<stamp>`;
  - a wanted file with a wrong hash is backed up and replaced.
- **First install:** our own folder is cleared to the backup folder. An `other` instance gets the question (default No).
- Nothing is ever deleted. Downloads are verified with SHA-512 before anything moves.

## 14. Configs: summary
- **Every** install or update (and menu option 2) runs Set-PackDefaults, which re-applies keys and settings.
- **A player's change is kept**, unless `-ResetKeys` is used (keys only), or the pack never recorded a value. **With no recorded value, differing values are overwritten**: a first install sets the whole layout.
- Missing keys and settings are always added.
- Only on a first install:
  - `version:3955` in a new options.txt;
  - the profile's `name`, `created` and `icon`;
  - `launcher_profiles-original.json`;
  - the memory question;
  - all extras questions;
  - the foreign-mods question.

---

## 15. Release contract (`tools\build-release.py`, `.github\workflows\*.yml`)
- **Tag:** `v<x.y.z>`. `release.yml:4-5` triggers on `v*.*.*` and requires the tagged commit to be on `main` (`:26-31`).
- **Assets** (`release.yml:47-49`, not prerelease): `CosmioCraft-<v>.zip`, `CosmioCraft-<v>.tar.gz`, `SHA256SUMS`. The release title is `CosmioCraft <v>` and its notes are the CHANGELOG section.
- **SHA256SUMS** (`build-release.py:391-396`): lines `<lowercase sha256>  <basename>\n` (two spaces, LF), zip first. The client also accepts `*name`.
- **Archive layout** (`:274-303`, `:363-397`): a single top folder `<Name>/` containing:
  - `CosmioCraft.cmd`, `LICENSE.txt`, `README.txt`, `KEYBINDS.txt`
  - `client/*.ps1`
  - `server/*.ps1` and `*.sh`
  - `pack/{mods.json, keybinds.json, settings.json, server.properties, release.json, release.env, server-mods.tsv, server-settings.tsv, server-mirror.txt, server-files/config/ftbquests/quests/**}`
  - **No `icon.ico`.**
- **Encoding:** `.ps1`, `.cmd`, `.txt` and LICENSE are forced to CRLF; `.sh` to LF. These must be pure ASCII (`:318-328`). The zip entries are deflate-9 with Unix attributes, and the zip has no directory entries.
- CI (`check.yml:72-98`) parses every `.ps1` with the 5.1 parser and fails on any byte > 127.
- **Client endpoints:** `GET api.github.com/repos/<repo>/releases/latest` (only `tag_name` is used); `github.com/<repo>/releases/download/<tag>/{SHA256SUMS, <Name>-<ver>.zip, <Name>-<ver>.tar.gz}`. Pages shown to the player: `/releases/tag/<tag>` and `/blob/main/docs/keys.md`.
- **Versions** are compared with Compare-Version (§1).

---

## 16. Safety checks and error handling
- **Game or launcher open:**
  - Install, Optimize and Uninstall call `Wait-GameClosed -Launchers`.
  - Set-PackDefaults checks for the game only.
  - Each can be bypassed by typing `skip`, or with `-SkipOpenCheck` (Install, Defaults, Optimize).
  - Optimize also re-reads each file before writing it.
- **Admin warning: none exists.** There is also no elevation check.
- **Disk space: no check exists.**
- **Retries:** only `Get-CheckedFile` (3 tries, backoff 2/4/6 s, 300 s timeout each). `Get-PackRelease` has none (15 s and 30 s timeouts).
- **Files in use:**
  - Logs are read with `FileShare.ReadWrite`.
  - Install-Tool falls back to `.old-<stamp>` and cleans it up later.
  - The process's current folder is moved to %TEMP%, and the shortcut's working folder is %LOCALAPPDATA%.
  - Uninstall removes the menu's folder from a hidden process after the menu exits.
  - Install-Pack's mod moves have no file-in-use handling: they stop the script part-way.
- **Hash enforcement:** mods use SHA-512 and the NeoForge installer and release zip use SHA-256, with only allowed hosts. Mod filenames are validated as plain `.jar` names.
- **Backups before changes** (CONTRIBUTING rule):
  - `options-<stamp>.txt`
  - `settings-<stamp>\…`
  - `mods-<stamp>\`
  - the launcher-file copies (`-original` once, `-previous` each run, `-before-uninstall`)
  - `graphics-preference-before.txt`
- **Errors:**
  - The menu has a `trap` (message, wait, exit 1).
  - Child scripts die with PowerShell errors (exit 1).
  - JSON writes are re-parsed after writing (Install `:349`, Optimize `:289-290`), but nothing is rolled back.

---

## 17. Bugs and fragile spots (as the code stands)
1. `pack\icon.ico` is referenced (`CosmioCraft.ps1:84`) but is never in the repo or built into releases, so the shortcut never gets an icon.
2. **A corrupt `cosmiocraft-installer.json` crashes the menu at every start.** It is parsed without try in `Show-Header` (`CosmioCraft.ps1:159`), and the trap closes the menu. The same unguarded parse happens in Install `:140` and Uninstall `:129`. `launcher_profiles.json` is also parsed unguarded (Install `:151, :320`; Optimize `:209`; Uninstall `:76`; Measure `:174`; Report `:75`).
3. Under StrictMode, `(Read-Json profiles).profiles` throws when the file has no `profiles` key (Install `:151`, Measure `:174`, Report `:75`).
4. Install only reads `-Xmx<N>G` (`:152`). It ignores M/K values, so a player's `-Xmx4096M` is asked about again on an update, even though `:342` writes/replaces K/M.
5. When NeoForge fails to install, its changes to `launcher_profiles.json` are not reverted. The revert only happens after success (`:307-311` vs `:326-331`).
6. The official launcher with no profiles file is stopped only **after** the memory and extras questions (`:195-197`).
7. Install deletes **every** `%TEMP%\cosmiocraft-install-*` (`:206`), which would break a parallel run. `cosmiocraft-update-*` leftovers are never swept.
8. On a first install into a folder whose state has `defaults` but no `installed`, `defaults` is dropped (`:370` requires `isUpdate`). Set-PackDefaults then overwrites the player's differing keys there.
9. `Find-GameDirs` hard-codes `instances\CosmioCraft` (`Common.ps1:292`). The profile key `cosmiocraft` is hard-coded in five scripts. Optimize's texts hard-code "CosmioCraft".
10. `Find-Java` picks the **highest** Java ≥ 21, not 21 (`Common.ps1:237`).
11. `Restart-Installed` doesn't forward `-MinecraftDir` (`CosmioCraft.ps1:107,135`), so a custom folder is lost after the first-run copy or a self-update. `state.json.minecraftDir` is never read.
12. Install-RemoteServer is pinned to the menu's own version. A `dev` build looks up tag `vdev` and fails (`CosmioCraft.ps1:209`).
13. Self-update requires the zip's top folder to equal the *current* pack name (`:126`).
14. TOML handling (`Set-PackDefaults.ps1:49-84`):
    - inline comments become part of the value;
    - `Set` drops comments;
    - `[[…]]` headers are not recognized;
    - a section `''` key missing from a file that has sections is appended inside the last section;
    - section names compare case-insensitively.
15. Uninstall:
    - answering No for the first launcher file skips the Store file (`:78`);
    - the unguarded `Move-Item` of the state (`:141`) and `Remove-Item DataDir` (`:156`) can stop it part-way, with the shortcut already gone;
    - `Wait-Process` has no timeout;
    - with `-Portable`, the whole unzipped folder is deleted;
    - the GPU registry values from Optimize remain.
16. `Hide-User`:
    - the `%USERPROFILE%` replacement is case-sensitive;
    - the whole-word username regex over-redacts a short or common username, and can miss names that start or end with a non-word character.
17. "Not part of the pack" differs between reports: Measure counts `proposed` as part of the pack (`:222`), the problem report doesn't (`:84`).
18. Measure's process finder doesn't exclude a `Minecraft server` window (`:44`). `ReadKey` consumes keys other than Q.
19. Optimize's hybrid-GPU regexes are loose substrings: `radeon` is in both lists, and `arc` and `iris` match broadly. The GPU preference is per Java path, so a newly downloaded runtime isn't covered. Only `launcher_profiles.json` is checked for memory (never the Store file).
20. `Get-PackRelease` swallows every error, so a GitHub rate limit shows as "Couldn't reach GitHub".
21. The header can show a Read-Choice prompt (multiple folders found) before `Clear-Host`. The menu loops forever on EOF input.
22. Install hashes every present mod jar (SHA-512) on each run. Only `*.jar` files are considered, so `.jar.disabled` files are ignored.

---

## 18. Windows-specific gotchas the code works around (a rewrite must keep handling them)
1. A folder can't be renamed or deleted while it is a process's current directory: CWD moved to %TEMP% (`CosmioCraft.ps1:35-37`) and the shortcut's working folder is %LOCALAPPDATA% (`:82`).
2. Running files can't be deleted: the install swap goes through `.new`/`.old` with `.old-<stamp>` when locked (`:53-75`), and self-removal is done by a hidden process waiting on the PIDs (`Uninstall-Pack.ps1:29-38, 163-181`).
3. Windows command-line quoting for child arguments (`Common.ps1:120-125`).
4. Windows PowerShell 5.1 passes double quotes to native programs badly, so the ssh command has none (`CosmioCraft.ps1:211`).
5. PS 5.1 misreads BOM-less UTF-8 scripts: the repo is ASCII-only (`Common.ps1:2-3`, CI `check.yml:93-96`), and the generated removal script has a BOM (`Uninstall-Pack.ps1:179`).
6. Files may carry a UTF-8 BOM: reads strip it, writes omit it (`Common.ps1:11, 81-82`). Line endings are preserved, CRLF or LF (`:87-95`).
7. Old Windows defaults lack TLS 1.2: it is enabled explicitly (`Common.ps1:8`).
8. `Invoke-WebRequest` is slow with progress on (`:7`). `.Content` comes back as `byte[]` for octet-stream (`:176`).
9. PS 5.1 `ConvertTo-Json` array wrapping: fixed with `Remove-TypeData System.Array` (`:9`).
10. `java -version` writes to stderr, and the installer's stderr under PowerShell must not become a terminating error: `$ErrorActionPreference='Continue'` (`Common.ps1:205`, `Install-Pack.ps1:299-302`).
11. The NeoForge installer leaves `%TEMP%\neoforge_installer*` folders behind (`Install-Pack.ps1:296, 304-306`) and rewrites `launcher_profiles.json`, so the other profiles are restored (`:322-331`).
12. SKlauncher on a first run has no `launcher_profiles.json`, so a stub is created (`:283`). Older Microsoft Store launchers use `launcher_profiles_microsoft_store.json` (`:145-147`, `Common.ps1:293`, `Uninstall-Pack.ps1:73`). The Store launcher's Java lives under `Packages\Microsoft.4297127D64EC6_8wekyb3d8bbwe\LocalCache\Local\runtime` (`Common.ps1:222`, `Optimize-Game.ps1:41`).
13. SKlauncher can hide in the system tray as a Java process: detected through the WMI command line (`Common.ps1:255-269`). Reading `Process.Modules` can throw (`:250`).
14. Minecraft writes `:NONE` after key values with no modifier (`Set-PackDefaults.ps1:108, 138`). The game overwrites options.txt while it runs, hence the closed-game checks (`:14`, `Common.ps1:277`).
15. The game keeps its logs open: they are read with `FileShare.ReadWrite` (`New-ProblemReport.ps1:41`, `Measure-Game.ps1:229`).
16. `\\server` paths get a provider prefix in PowerShell and drive roots keep their trailing `\`: `Get-FullPath` (`Common.ps1:321-327`).
17. A folder can't be moved to another drive with `Move-Item`: the VisualBasic `MoveDirectory` is used (`Uninstall-Pack.ps1:107-110`).
18. Recycle Bin size limits: the VisualBasic `AllDialogs` call lets Windows ask (`:46-58`). Batching into one folder means one dialog (`:131`).
19. The folder dialog can open behind the console: a TopMost owner form is used (`Common.ps1:68`).
20. `Start-Process -Wait` also waits for grandchildren, so `Process.WaitForExit` is used (`Common.ps1:99-110`).
21. "8 GB" PCs report 7-8 GB, hence `lowRam` ≤ 9 (`Optimize-Game.ps1:111`).
22. Performance counters may be unavailable, so the code probes once and keeps the 2 s cadence with a sleep (`Measure-Game.ps1:65-66, 92`). `[Console]::KeyAvailable` throws when input is redirected (`:48-51`).
23. Hybrid-GPU laptops: the per-exe `HKCU\Software\Microsoft\DirectX\UserGpuPreferences` value `GpuPreference=2;` is set (`Optimize-Game.ps1:319-330`).
24. Login tokens in Java crash files, logs and the game's command line: `Hide-Secrets`, the `hs_err` truncation, and never reading the game's command line (`Common.ps1:157-162, 244-246`; `New-ProblemReport.ps1:36-47`).
