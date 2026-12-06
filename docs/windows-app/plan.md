# CosmioCraft for Windows: plan for a native app

Status: proposal, December 2026. Nothing is built yet.

The research behind it is in [research/](research/):
- [powershell-client.md](research/powershell-client.md): everything the PowerShell menu and its scripts do, line by line. This is the behaviour spec the app is checked against.
- [windows-app-tech.md](research/windows-app-tech.md): runtime, installer, signing, antivirus, SmartScreen.
- Not saved here yet:
  - `powershell-server.md`: how a server is installed and updated from Windows.
  - `minecraft-launchers.md`: the NeoForge installer, Java, launcher files, player data, detecting the game.

  Their findings are summarised in this plan where they matter.

## 1. Why, and what the goal is

Players manage the pack with PowerShell scripts, started from `CosmioCraft.cmd` or from a Start menu shortcut that runs `powershell.exe -ExecutionPolicy Bypass`. That is where most problems have come from:

- Players couldn't unzip the release or get `CosmioCraft.cmd` to run.
- Windows refuses downloaded scripts ("not digitally signed").
- An antivirus (360 Total Security) removed the menu's script and left its Start menu shortcut behind, so the menu opened and closed at once.

**Goal:** one signed Windows program, installed like any other app. It does everything the menu does today, in a normal window, in English and Spanish, with no scripts for the player to run.

**Not goals:**
- It is not a Minecraft launcher: it never handles accounts and never starts the game. Players keep their launcher.
- No change to the Linux server scripts (`server/*.sh`).
- No telemetry.

## 2. Decisions

| Area | Choice | Why |
|---|---|---|
| Language and runtime | C#, WinForms, **.NET Framework 4.8** (`net48`) | Built into Windows 10 1903+ and every Windows 11, so nothing to install and the exe is well under 1 MB. .NET 10/11 isn't supported on Windows 10 Home/Pro and would add a 30-150 MB download. `net481` would fail on stock Windows 10 22H2. |
| Dependencies | **None at runtime.** No NuGet runtime packages, no Costura or ILMerge, no packers or obfuscators. Compile-time only helpers (PolySharp) are fine. | Merged or compressed assemblies look like malware loaders to antiviruses. Shipped files: `CosmioCraft.exe` and `CosmioCraft.exe.config` (needed for per-monitor DPI). |
| App manifest | Windows 10 `supportedOS`, `longPathAware` | Per-monitor DPI and long paths need them. |
| Installer | **Inno Setup** (6.7 or 7.x), per user (`PrivilegesRequired=lowest`) | No admin prompt. Installs to `%LOCALAPPDATA%\Programs\CosmioCraft` with a Start menu shortcut "CosmioCraft" and an Apps & features entry (HKCU). It keeps a fixed `AppId` so upgrades replace in place. `AppMutex` and `CloseApplications` close a running copy first. |
| Not MSIX | | MSIX redirects new files under `%APPDATA%` and writes to HKCU into a private per-app copy. New mods in `.minecraft` and the GPU setting would never reach the real places. |
| Not Velopack | | Its library adds Newtonsoft.Json to a .NET Framework app, and Inno plus a simple update check covers the same ground. |
| Signing | **Every** exe and DLL, the installer and the uninstaller. SHA-256 with an RFC 3161 timestamp (`/tr ... /td sha256 /fd sha256`). | Windows 11's Smart App Control blocks unsigned programs, and antiviruses trust signed ones more. Section 7 has the options. |
| Build | GitHub Actions on `windows-latest`: build, tests, Inno, signing, attach to the release. | Signing tools and Inno need Windows. Keep `.resx` files string-only (set the icon with `<ApplicationIcon>`), or `dotnet build` needs an extra runtime DLL. |
| Versions | The **app has its own version** (`app-v1.0.0` tags), separate from pack versions (`v1.1.0`). | Every new exe starts SmartScreen and antivirus reputation from zero. Pack updates are data, so most pack releases need no new exe. Each pack release re-attaches the same signed `CosmioCraft-Setup.exe`, with the same hash, so `/releases/latest/download/CosmioCraft-Setup.exe` always works. |

## 3. What the app does

The app has one window, which opens on a home page:
- **What's installed:** the pack version, the newest version, the game folder, the launcher, the memory, and the extras.
- **One big button:** Install, Update or Repair, whichever applies.

The pages below hold everything else.

| Today's menu | In the app | Notes |
|---|---|---|
| 1 Install or update the pack | Home: Install / Update | Everything in spec section 4. The launcher question becomes a picker that detects which launchers are on the PC. |
| 2 Optional extras | Extras page: a checkbox per extra, with its note | Same rules: new extras are offered once; previous choices are kept. |
| 3 Reset keys | Controls page: "Reset keys to the pack's layout" | Also shows keys that clash, which the scripts only printed. |
| 4 Settings for a low-end PC | Performance page | Same changes, listed with checkboxes. **New: an Undo button** (section 4.8). The GPU setting is a separate opt-in. |
| 5 Open the game folder | A button | |
| 6 Problem report | Help page | Same contents and redaction. The zip goes to the Desktop and Explorer opens at it. |
| 7 Benchmark | Help page | Same counters and findings. Q to stop becomes a Stop button, and the results show in the window. |
| 8 Install a server | Server page | Linux over SSH in phase 2, this PC in phase 3 (section 6). |
| 9 Uninstall | Remove page | The game side is as today. The app itself goes through Apps & features. |
| (new) | **Repair** | Re-checks every pack file by SHA-512 and re-downloads only what's missing or damaged. This would have fixed the 360 case. |
| (new) | **Clean reinstall** | For badly broken installs. It keeps the player's things (section 5.3). |
| (new) | **Clean up leftovers** | Finds old downloaded releases, old helper scripts, temp folders and stray game folders, and sends what the player ticks to the Recycle Bin. |
| (new) | **Memory** at any time | Today it can only be changed by reinstalling or through Optimize. |
| (new) | **App updates and "What's new"** | Section 4.11. |
| (new) | **Spanish** (es-AR) next to English | It follows Windows' language, with a switch in Settings. |

## 4. How it works, and where it differs from the scripts

Section numbers in brackets point into [research/powershell-client.md](research/powershell-client.md). Its "Bugs and fragile spots" list (section 17) is fixed as part of the port; section 11 below lists them.

### 4.1 Pack data

- The app downloads the release zip (`CosmioCraft-<v>.zip`) and checks it against `SHA256SUMS`. It reads `pack/release.json`, `mods.json`, `keybinds.json` and `settings.json` straight from the zip and caches them in `%LOCALAPPDATA%\CosmioCraft\cache\<v>\`. **No new release file is needed.**
- `release.json` gets two new fields:
  - `format` (a number, starting at 2);
  - `app_min` (the oldest app version that understands this release).
- An older app that sees a newer `format` says "this pack version needs a newer CosmioCraft app" and offers the app update.

### 4.2 Downloads

- **One shared `HttpClient`.**
  - `ServicePointManager.DefaultConnectionLimit` is raised (it defaults to 2 on .NET Framework).
  - `SecurityProtocol` is left alone, so Windows chooses TLS 1.2 or 1.3.
- **Four downloads at a time,** each retried 3 times with backoff.
- **Allowed hosts:**
  - the scripts' list: `github.com`, `api.github.com`, `cdn.modrinth.com`, `maven.neoforged.net`, `maven.ftb.dev`;
  - GitHub's download hosts that releases redirect to;
  - `api.adoptium.net` for the Java fallback.
  - **The host is checked after redirects too.** The scripts only checked the first URL.
- **Files go into a staging folder on the same drive,** `<game folder>\.cosmiocraft-staging\`. Each is checked by SHA-512 (mods) or SHA-256 (everything else), then moved into place. A half-written file never lands in `mods`.
- **Free disk space is checked first.** The scripts didn't check it.
- **Nothing in the game or launcher changes until every download is in and checked.** This is the scripts' rule, kept.

### 4.3 Java (for the NeoForge installer)

**Search order:**
1. The official launcher's own Java 21 (`java-runtime-delta`), in the Store launcher's `...\LocalCache\Local\runtime`, then the old launcher's `%ProgramFiles(x86)%\Minecraft Launcher\runtime`, then `.minecraft\runtime`.
2. The registry keys for installed JDKs and JREs (the table in minecraft-launchers.md section 2).
3. `JAVA_HOME`, `PATH`, and the usual Program Files folders.

**Rules:**
- **It prefers exactly Java 21.** The scripts took the highest version they found.
- **It reads the version from the Java folder's `release` file** instead of running every `java.exe` it finds.
- **If there is no Java 21,** it offers to download the Temurin 21 JRE zip (about 50 MB) from the Adoptium API, checks its SHA-256, and puts it in `%LOCALAPPDATA%\CosmioCraft\java\21\`.

### 4.4 NeoForge

**How it runs:**
- The command is `java.exe -jar neoforge-<v>-installer.jar --install-client "<.minecraft>"`.
- The jar is run from the app's cache folder, not `%TEMP%`, after its SHA-256 is checked.
- Its output streams into the app's details pane. The player sees what runs, and nothing is hidden.
- `--install-client` must always be given. Without it, the installer opens its own window or installs a server.

**Before it runs:**
- `launcher_profiles.json` or `launcher_profiles_microsoft_store.json` must exist, or the installer refuses.
- For SKlauncher's first run, the app writes `{"profiles":{},"settings":{},"version":3}`.

**After it runs:**
- **Success** means exit code 0 **and** both the version JSON and the client jar exist.
- **Cleanup:**
  - It removes the `%TEMP%\neoforge_installer*` folders the run left behind.
  - The installer always rewrites a profile called "NeoForge", so every other profile goes back to how it was. **This also happens when the install fails.** The scripts left the files changed after a failure.

### 4.5 Launcher profiles

- **Editing keeps every field the app doesn't know about.** Profiles are read into plain dictionaries, never typed classes that would drop fields. Typed DataContract classes are only for the pack's own files.
- **Both files are updated when both exist.** That's `launcher_profiles.json`, plus `launcher_profiles_microsoft_store.json` for older Store launchers. The Store launcher on the owner's PC uses `launcher_profiles.json`.
- **Same profile and folder as today:** the profile key stays `cosmiocraft`, and the game folder stays `.minecraft\instances\CosmioCraft`. Existing installs line up as they are.
- **Memory is read from `-Xmx` in G, M or K.** The scripts only read G. The player's other Java arguments are kept.
- **Writes:**
  - they are atomic (temp file, then replace);
  - they keep the same backups as today (`backups\launcher_profiles-original.json` once, `-previous.json` on each change);
  - they happen only while the launchers are closed.

### 4.6 Is the game or a launcher open?

- **The game:** the Windows Restart Manager is asked which processes have the game folder's files open: a few `mods\*.jar` files plus `logs\latest.log`.
  - NeoForge keeps the jars open for the whole session. The Restart Manager names the program when it can see it, but it can't see a game started by the Microsoft Store launcher (section 12).
  - So unless the Restart Manager names a program, the app also tries to open those files with no sharing, which fails while anything has them open. A file must stay held for three tries, so a virus scan doesn't count.
  - It checks again right before any step that changes files. This check is the only guard: Java shares the jars for delete, so Windows would let the app replace them under a running game (section 12).
- **Launchers:**
  - by process name: `MinecraftLauncher`, the Store launcher's `Minecraft`, `SKlauncher`;
  - SKlauncher's `javaw.exe` is recognised by its file path under `%APPDATA%\sklauncher`.
- **The app never reads other programs' command lines.** The scripts read them through WMI to find SKlauncher in the tray. Antiviruses treat that as spyware behaviour, and the game's command line holds the login token.
- **The player gets a clear message,** "Close Minecraft (and SKlauncher in the system tray)", and a "Check again" button.

### 4.7 Mods, keys and settings

- **Mods** follow today's rules exactly [4, 13]:
  - `cosmiocraft-installer.json` in the game folder lists the pack's files;
  - files the player added are left alone and listed;
  - old pack files move to `backups\mods-<stamp>\`;
  - nothing is deleted.
  - The app keeps writing the same file in the same format.
- **Keys and settings** follow `Set-PackDefaults` exactly [5]:
  - the player's own key changes are kept unless they reset;
  - pack settings are re-applied only where the player hasn't changed them.
  - **TOML fixes in the port:** inline comments are kept, `[[...]]` headers are recognised, and a top-level key is never put inside the last section.

### 4.8 Performance settings, with undo

- **The same changes as `Optimize-Game`** [6]. Each change is written to an undo journal, `<game folder>\backups\settings-<stamp>\changes.json`. The Undo button replays it backwards.
- **The GPU preference** (`HKCU\Software\Microsoft\DirectX\UserGpuPreferences`, `GpuPreference=2;` per Java path) is:
  - **opt-in, behind its own question that says what it changes;**
  - recorded so Undo and Uninstall can put the old values back. The scripts left them behind.

### 4.9 Problem report and benchmark

- **Ported as they are** [7, 8]: same files and findings, same Desktop zip.
- **Redaction fixes:**
  - the user-profile path is matched case-insensitively;
  - the user-name match handles names that start or end with symbols, and doesn't over-match short names.
- **The app's own log goes into the problem report too.**

### 4.10 Uninstall

- **On the game side,** the app does what the script does [9]:
  - the launcher profile, from both files;
  - the game folder to the Recycle Bin, after moving the player's things to `Documents\CosmioCraft (kept)`;
  - or, for another launcher's instance, only the pack's mods.
- **New:**
  - it can also put back GPU settings it changed;
  - the keep list is longer (section 5.3).
- **The app itself** is removed by its own uninstaller from Apps & features. There is no hidden self-deleting process like the script's.

### 4.11 App updates

1. The app looks for a newer `app-v*` release.
2. It downloads `CosmioCraft-Setup.exe` and checks:
   - its SHA-256 against `SHA256SUMS`;
   - its Authenticode signature (WinVerifyTrust), which must name the same publisher as the running app.
3. It runs the installer visibly. Inno closes the app first.
4. **Before signing exists (beta), it only opens the release page.** It never runs an unsigned download.

### 4.12 Everything else

- **Languages:** a string table per language (en, es-AR). Every player-facing text lives there; nothing is hard-coded in forms.
- **Logs:**
  - one file per day in `%LOCALAPPDATA%\CosmioCraft\logs\`, keeping 10;
  - a "Details" pane shows the same lines live.
- **Errors:**
  - a global handler shows a plain message with "Copy details" and saves to the log;
  - long tasks can be cancelled;
  - a cancelled install leaves the game as it was.
- **Single instance:** a named mutex (`Local\CosmioCraftApp`), the same name as Inno's `AppMutex`.
- **App data:** `%LOCALAPPDATA%\CosmioCraft\` holds `settings.json`, `cache\`, `logs\` and `java\`.
  - It's the same folder as the scripts' `state.json`, which is imported and then removed (section 5.2).
- **Display and keyboard:** per-monitor DPI, keyboard navigation, and no information shown by colour alone.
- **Privacy:**
  - no telemetry;
  - it contacts only the hosts above, plus whatever the NeoForge installer fetches (Mojang and NeoForge);
  - `docs/privacy.md` says so.

## 5. Existing installs: take them over, don't uninstall first

**Recommendation:**
- When the app starts on a PC that already has the pack, it takes the install over in place and checks it.
- It doesn't uninstall and reinstall by default.
- It removes the old PowerShell menu, but not the game.

**Why not uninstall, then install fresh:**
- **A wipe risks the player's own things.** That means worlds and screenshots, but also:
  - video settings and key changes in `options.txt`;
  - the server list;
  - Xaero waypoints and maps;
  - Distant Horizons' far terrain, which is slow to rebuild;
  - JEI bookmarks, voice-chat devices, shader choices, photos, emotes, schematics and paintings.
  The old uninstaller's keep list misses about half of these.
- **The pack's own records would be lost.** `cosmiocraft-installer.json` records which files are the pack's, the extras the player chose, and the pack's last key layout. Without it the next install overwrites the player's own key changes, because "no record" means "set everything".
- **It re-downloads about 490 MB for nothing.** Checking every file by SHA-512 takes seconds and gives the same result as a fresh install.
- **The app's Repair already does what a reinstall is for:** every pack file is made to match the release exactly.

### 5.1 What the app does on its first start

1. **Checks that the game and launchers are closed.**
2. **Finds the game folder**, trying in order:
   1. the old menu's `%LOCALAPPDATA%\CosmioCraft\state.json`;
   2. the `cosmiocraft` launcher profile's `gameDir`;
   3. `.minecraft\instances\CosmioCraft`;
   4. the scripts' scan for folders where the pack has been played (pack key markers in `options.txt`);
   5. asking the player.
   If the pack was played from several folders, the player picks the current one. The others are listed under leftovers.
3. **Reads `cosmiocraft-installer.json`:** the version, installed files, extras, extras offered and key/setting records. It becomes the app's record, and the app keeps writing the same file.
4. **Imports `state.json`** (launcher and game folder), then deletes it.
5. **Imports the GPU history** from `backups\settings-*\graphics-preference-before.txt`, so Undo and Uninstall can put those values back.
6. **Checks the install:**
   - hashes every pack file;
   - checks NeoForge and the launcher profile;
   - shows "N files OK, M missing or damaged, K of yours". If anything is wrong, Repair fixes only that.
7. **Removes the old menu:**
   - the installer deletes the old menu's `client\`, `server\`, `pack\`, `CosmioCraft.cmd` and text files from `%LOCALAPPDATA%\Programs\CosmioCraft`, plus the `CosmioCraft.old*` and `CosmioCraft.new*` folders next to it;
   - its own Start menu shortcut "CosmioCraft" replaces the old one, so players click the same thing.
8. **Offers "Clean up leftovers".** It lists what it finds, with sizes, and sends what the player ticks to the Recycle Bin, never deleting outright:
   - downloaded `CosmioCraft-*.zip` files and unzipped release folders in Downloads, Desktop and Documents;
   - the one-off helper scripts (`Install-CosmioCraft.ps1`, `Reinstalar-CosmioCraft.ps1`, loose `CosmioCraft.cmd`);
   - `%TEMP%\cosmiocraft-*` and `%TEMP%\neoforge_installer*`;
   - a "NeoForge" launcher profile left on the pack's NeoForge version;
   - other game folders where the pack was played. These are unticked by default, and the list says what's in them (worlds, screenshots).
   The rules come from the one-off `Reinstalar-CosmioCraft.ps1` scan, which was tested against a stand-in PC.

**Special cases:**
- **A PC where an antivirus removed the old menu (the 360 case):** nothing in this flow needs the old menu. Taking over works from the game folder and the launcher profile, Repair puts back any mods the antivirus took, and the broken shortcut is replaced.
- **Another launcher's instance** (Prism, CurseForge, Modrinth App, ATLauncher): taken over the same way. The app only touches `mods`, `options.txt` and the pack's config settings, as today.
- **The old menu's portable mode** (`data\state.json` in an unzipped folder): imported if found, and that folder is offered as a leftover.

### 5.2 Moving over from the PowerShell menu

- **The last PowerShell release** shows a banner in the old menu: "CosmioCraft is now a Windows app: choose A to open its download page". It opens the page in the browser and downloads nothing itself.
- **From the next release on:**
  - the zip no longer carries `client\*.ps1` or `CosmioCraft.cmd`;
  - an older menu that tries to update itself then says "The download is not a release of this pack". That release's notes and `docs/players.md` explain where the app is.
- **Windows-PC servers** keep `server\update.ps1` and the `client\Common.ps1` it loads until phase 3 (section 6).

### 5.3 Clean reinstall (the advanced button)

For an install that Repair can't fix, such as a folder full of unknown files after experiments:

1. Check that the game and launchers are closed.
2. **Rename** the game folder to `CosmioCraft (before reinstall <date>)`. This is instant on the same drive, nothing is lost, and it is easy to undo.
3. Install fresh into `CosmioCraft`. This keeps the launcher profile's memory and Java arguments.
4. Copy the player's things back from the old folder. The list:
   - **Whole folders:** `saves`, `screenshots`, `schematics`, `resourcepacks` (only packs the pack doesn't ship), `shaderpacks` (with their `.txt` settings), `xaero` (and the older `XaeroWaypoints`, `XaeroWorldMap`), `Distant_Horizons_server_data`, `exposures`, `emotes`, `paintings`.
   - **Files:** `options.txt`, `servers.dat`, `hotbar.nbt`, `command_history.txt`.
   - **Player-owned config:** `config/voicechat/`, `config/jei/client/`, `config/jei/world/`, `config/iris.properties`, `config/sodium-options.json`, `config/sodium-extra-options.json`, `config/xaero/`, `config/xaerohud.txt`, `config/pingwheel.json`, `config/MouseTweaks.cfg`, `config/ftbquests-client.snbt`, `config/jade/`, `config/emotecraft.json`, `config/emotecraft_emote_map.json`.
   - **The records:** `cosmiocraft-installer.json`'s key and setting records, so the player's key changes stay theirs.
5. The player starts the game and checks it.
6. Only then, on their OK, does the old folder go to the Recycle Bin. Until then it stays, and the app shows where.

The config names were checked in December 2026 against the pack's jars and a real install (section 12).

## 6. Servers

- **Linux servers:** no change. `install.sh`, `update.sh` and `lib.sh` stay as they are, and so does every server already running them.
- **Installing on a Linux machine over SSH (phase 2):**
  - **What stays:** the app runs Windows' own `ssh.exe` in its **own visible console window**, with the same one-line bootstrap [powershell-server.md section 2]. The Linux installer asks its questions there and the app reports the result.
  - **Fixes:**
    - it installs the newest release, not the app's own version;
    - it accepts `user@host:port` and ssh-config aliases;
    - it explains a checksum mismatch, which the script exited on silently.
- **Servers on a Windows PC (phase 3):**
  - **The port:** `server/update.ps1` moves into the app's Server page: install, update, check, roll back, start and stop.
  - **On disk:** the app keeps the exact layout (`cosmiocraft\settings.conf`, `state`, `backups\cosmiocraft-<stamp>\manifest`, `lock`), so existing servers and their backups keep working.
  - **Starting the server:** the app runs it directly, as `java @user_jvm_args.txt @libraries\...\win_args.txt nogui`, in a console window it owns. Stopping, warning players and checking the start no longer need someone typing `stop`.
  - **Until then,** releases keep shipping `server/update.ps1` for the few Windows-PC servers.

## 7. Antivirus, SmartScreen and signing

**What the app never does:**
- start PowerShell, `cmd`, `reg.exe` or any script host;
- hide a window;
- read other programs' command lines;
- copy itself around or rename its own folder while running;
- run anything from `%TEMP%`;
- run a download before its hash (and, for executables, its signature) is checked;
- pack or obfuscate itself;
- change system settings without asking.

The only program it starts is `java.exe` for the NeoForge installer, plus `ssh.exe` and `explorer.exe` when the player asks.

**For each app release:**
- check it on VirusTotal;
- submit it to Microsoft (WDSI, as "Software developer") and to 360's false-positive form.
- Antivirus verdicts are per file, so each new exe needs this. Separate app versions (section 2) keep that rare.

**SmartScreen:** expect "Windows protected your PC" on early releases even when signed. Reputation builds with downloads, and no certificate type skips it any more. The player docs (English and Spanish) show "More info, then Run anyway" with a picture.

**Signing options:**

| Option | Cost | Publisher name players see | Catch |
|---|---|---|---|
| SignPath Foundation | Free | "SignPath Foundation" | They want a public release and some visible reputation first, approve every signing by hand, and need a code-signing policy page, a privacy page and an attribution line on releases. Ask them whether they accept Inno's uninstaller stub. |
| Certum Open Source certificate | About EUR 49 a year | Your legal name, as "Open Source Developer, <name>" | ID check. The cloud key needs a phone app, so CI signing isn't documented. |
| Microsoft Artifact Signing | About USD 9.99 a month | Your legal name | Individuals in the US or Canada only, with an ID and face check. Can't use free or trial Azure subscriptions. |
| OV certificate (cloud key) | About USD 130-220 a year, plus key fees | Your legal or company name | A yearly renewal (certificates are now capped at 460 days). |

- **Recommendation:** apply to SignPath once the first public app release exists. It's free, and it doesn't put your name on every player's screen.
- **Before that:** an unsigned beta, shared with a few players only, with instructions for SmartScreen and for 360's Trust List.
- **Later:** a winget listing once releases are signed. winget downloads usually skip the SmartScreen prompt.

## 8. Repo, build and releases

- **New folders:**
  - `app/src/CosmioCraft/` for the WinForms project;
  - `app/tests/CosmioCraft.Tests/`;
  - `app/installer/CosmioCraft.iss`.
- **`check.yml`** gets a Windows job: build, unit tests, the comparison tests against the scripts (section 9), and the Inno compile. The PowerShell parse and ASCII checks stay while the scripts ship.
- **`release.yml`:**
  - pack tags `v*.*.*` are unchanged;
  - new `app-v*.*.*` tags build, sign and publish the app as a separate, not-latest release;
  - each pack release re-attaches the newest signed `CosmioCraft-Setup.exe` and lists it in `SHA256SUMS`.
- **`tools/build-release.py`** writes the new `release.json` fields. It drops `client/` and `CosmioCraft.cmd` from the zip after the transition release.
- **Docs:**
  - `docs/players.md` is rewritten for the app, and `docs/players.es.md` is added in Spanish;
  - new `docs/code-signing.md` and `docs/privacy.md` (SignPath requires both);
  - the README gets a download button for the app.
- **Rules:**
  - `CONTRIBUTING.md` gets app rules: `net48`, no runtime dependencies, every player-facing text in both languages, and the antivirus rules in section 7;
  - `AGENTS.md` points at them.

## 9. Testing

- **Unit tests:**
  - version comparison;
  - `SHA256SUMS` parsing;
  - mod-file name checks;
  - the mods plan (keep, download, move, theirs, foreign);
  - extras and their dependencies;
  - memory suggestions and `-Xmx` parsing;
  - the `options.txt` key merge and clash report;
  - TOML get and set;
  - launcher-profile edits that keep unknown fields;
  - redaction;
  - importing `state.json`, `cosmiocraft-installer.json` and the GPU history;
  - the leftovers rules;
  - the clean-reinstall keep list.
- **Comparison tests:** while the scripts still exist, CI runs `Set-PackDefaults`, the mods plan and the optimize planner from PowerShell and the app on the same fixture folders. It fails on any difference that isn't a listed fix.
- **Integration tests:**
  - a stand-in `.minecraft` on the Windows runner, with a small test manifest served by a local HTTP listener: install, update, repair, take-over, clean reinstall, uninstall;
  - a weekly job that does a real install with Java 21, the real NeoForge installer and the full mod list.
- **By hand before each app release:**
  - Windows 10 22H2 and Windows 11 24H2 or 25H2;
  - the Store launcher, the old standalone launcher, and SKlauncher;
  - a fresh PC, a PC with the PowerShell-era install (take-over), and a PC whose old menu an antivirus removed;
  - an 8 GB laptop with two GPUs;
  - a user name with accents, and Spanish Windows;
  - Desktop and Documents in OneDrive;
  - 360 Total Security installed, and Smart App Control on.
- **Beta:** a few players, including the Spanish-speaking ones, before the first public release.

## 10. Phases

| Phase | Contents | Done when |
|---|---|---|
| 0 | This plan agreed; the decisions in section 13 made; signing route chosen. | You say go. |
| 1: core | App shell, both languages, logs, errors, single instance; pack data; downloads; Java; NeoForge; launcher profiles; game and launcher detection; install, update, repair; extras; keys and settings; take-over of existing installs and leftovers cleanup; clean reinstall; uninstall; Inno installer; CI. | Unsigned beta works on the test matrix and on two or three players' PCs. |
| 2: tools | Performance settings with undo and the GPU opt-in; problem report; benchmark; Linux server over SSH; app updates; signing live; the transition release for the PowerShell menu. | First signed public release; the PowerShell client is deprecated. |
| 3: the rest | Windows-PC servers in the app; PowerShell and `.cmd` gone from releases; winget. | No scripts left on the Windows side. |

Each phase ends with green tests, the manual check, a CHANGELOG entry and a release.

## 11. Script problems fixed in the port

Numbers are from [research/powershell-client.md](research/powershell-client.md) section 17.

| # | Problem in the scripts | In the app |
|---|---|---|
| 1 | The shortcut icon is referenced but never shipped | The app and installer carry the icon |
| 2, 3 | A damaged JSON file closes the menu at every start | Every file is read with recovery: a clear message and a backup copy, and the app keeps working |
| 4 | `-Xmx4096M` is not understood | G, M and K are read |
| 5 | A failed NeoForge install leaves profile changes | Profiles are put back on failure too |
| 6 | The official launcher missing is found only after the questions | Checked first |
| 7 | The installer deletes every `cosmiocraft-install-*` temp folder, even a parallel run's | The app uses its own cache, and one copy runs at a time |
| 8 | A first install drops existing key records | Records are kept |
| 10 | The highest Java is picked, not 21 | 21 is preferred |
| 11 | A custom Minecraft folder is lost after self-update | It is stored in the app's settings |
| 12 | Server installs are pinned to the menu's version | They use the newest release |
| 14 | TOML comments are lost, `[[...]]` headers are not recognised, top-level keys are misplaced | Fixed (section 4.7) |
| 15 | Uninstall: the Store file is skipped, a step can stop it part-way, GPU values are left | Each step is independent and reported; both files are handled; GPU values are offered back |
| 16 | User-name redaction over-matches or misses | Fixed (section 4.9) |
| 17 | The two reports disagree on what counts as a pack file | One definition |
| 18 | The benchmark can pick a server window; the Q key eats other keys | Game detection by the game folder's files; a Stop button |
| 20 | A GitHub rate limit shows as "no internet" | The real reason is shown |
| 21 | The menu loops forever when input runs out | No console |

## 12. To check before or during phase 1

- **SKlauncher:** does it list installations from `launcher_profiles.json`? Its docs imply it, but nobody has confirmed it. Test on a PC with SKlauncher: the owner's PC only has the Store launcher.
  *Answer (December 2026, from SKlauncher's own docs; still to see on a beta tester's PC):*
  - SKlauncher 3.2, the stable version, reads and writes the official launcher's `launcher_profiles.json` in
    `%APPDATA%\.minecraft` ([docs.skmedix.pl/virus](https://docs.skmedix.pl/virus)).
  - For NeoForge, its docs say to run the NeoForge installer, then pick the NeoForge installation in SKlauncher
    ([modding/mod-loaders/neoforge](https://docs.skmedix.pl/modding/mod-loaders/neoforge)).
  - The same page warns that SKlauncher reads the installations only when it starts, and can drop one added while it
    is open. The app already refuses to change launcher files while SKlauncher is open (section 4.6).
  - The Setup build keeps only `SKlauncher.jar` and its Java in `%APPDATA%\sklauncher`
    ([faq/launcher-related](https://docs.skmedix.pl/faq/launcher-related)). That's where the app looks for its
    `javaw.exe`. SKlauncher's own settings and login are in `.minecraft\sklauncher`. A player who runs the bare jar
    with their own Java isn't seen. The scripts found it by reading command lines, which the app doesn't do.
  - SKlauncher 4.0 is in open beta. It keeps its own instances in `%APPDATA%\.sklauncher\instances` and copies
    installations in, once, from the official launcher's file: Library, Import, From launcher, Official launcher
    ([4.0/getting-started/migrating](https://docs.skmedix.pl/4.0/getting-started/migrating)). The docs say
    importing copies the files, so the app's later updates wouldn't reach the copy. The beta guide therefore tells
    4.0 players to make a NeoForge instance in SKlauncher and choose "Another launcher" with that instance's folder,
    like Prism. This is untested: a tester with 4.0 should try it.
- **Locked files:** does NeoForge keep `mods\*.jar` open for the whole session, so the Restart Manager check sees the game? Test with the game running.
  *Answer (December 2026, from the loader's source, a local test, and the real game on the owner's PC):*
  - **Yes, the jars stay open.** NeoForge 1.21.1's loader (FancyModLoader with securejarhandler 3.0.7) opens each mod
    jar as a Java zip file system and keeps it open for the session. Mod resources are read through it too.
  - **They aren't locked against replacement.** On Windows, Java's newer file API shares files for delete by default
    (JDK 21 `WindowsChannelFactory`). So a jar can be deleted or replaced while the game runs, and the game keeps the
    old contents until it quits. The older `java.util.zip.ZipFile` would block it. A test holding a jar the way the
    loader does confirmed both.
  - **The Restart Manager alone missed the real game.** Run with the real game started from the Microsoft Store launcher
    (package 2.6.2.0, December 2026), the Restart Manager named no program for `latest.log` or the jars, and neither
    did Windows' own list of processes using a file. Yet the files were held: an open with no sharing failed, and the
    game was writing the real `latest.log`, not a virtual copy. The game's `javaw.exe` runs from the launcher's
    package folder (`LocalCache\Local\runtime`), so the files may be held through the package's file-system layer
    instead of by the process. The app used the no-sharing open only when the Restart Manager failed outright, so
    it took "nobody" as "the game is closed".
  - **Fixed:** unless the Restart Manager names a program, the app now also opens the files with no sharing, and a
    file counts as held if it stays held for three tries (a virus scan holds one only for a moment). With the same
    running game, the fixed check reported Minecraft (`LauncherTests.AGameTheRestartManagerCantSeeIsStillFound`).
  - A failing move can't stand in for the check, which runs right before every step that changes files
    (section 4.6).
- **The Store launcher's process name(s)** on current Windows 11.
  *Answer (December 2026, package 2.6.2.0):* the package starts `GameLaunchHelper.exe`, which runs `Minecraft.exe`, so
  the process is "Minecraft". Bedrock is `Minecraft.Windows.exe`, so it isn't mistaken for the launcher.
  `GameLaunchHelper` isn't checked: every Xbox PC game has one.
- **Config file names** marked unverified in minecraft-launchers.md section 6, before the clean-reinstall keep list ships.
  *Answer:* checked against the pack's jars and a real install. JEI 19 keeps its settings in `config/jei/client/`, not
  `config/jei/jei-client.ini`. The keep list also gained `config/xaerohud.txt` and Emotecraft's two files (section 5.3).
- **Inno on CI:** is Inno Setup preinstalled on GitHub's Windows runners, or does the workflow install it?
  *Answer:* `windows-latest` has Inno Setup 6.7.1 (seen on CI in December 2026). The workflows still run
  `choco install innosetup`, which does nothing there and installs it on an image without it, and use the newest
  `Inno Setup N` folder. The script works with 6.7 and 7.x. CI also installs and uninstalls the built setup.
- **SignPath:** will they accept a young project, and Inno's uninstaller stub? Ask when applying.

## 13. Decisions needed from the owner

1. **Signing route:** SignPath (free; shows "SignPath Foundation"), or Certum or Microsoft (shows your legal name to players), or unsigned for now.
2. **App versions separate from pack versions** (recommended, section 2)?
3. **Spanish from the first release** (recommended)?
4. **Windows-PC servers:** port them in phase 3, or drop that option and support only Linux servers?
5. **Commit this plan and its research notes** to the repo (`docs/windows-app/`)?
