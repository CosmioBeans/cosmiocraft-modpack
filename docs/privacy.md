# Privacy

The CosmioCraft app (`app/`, on Windows, macOS and Linux) collects nothing about the player: it has no telemetry, no
analytics and no account, and never sends crash reports. It goes online only to download the pack, what the pack
needs and its own updates; to ask the player's server for its status; and, when the player sends one, to upload a
cleaned game log.

## What It Connects To

| Site | Why |
|---|---|
| `api.github.com`, `github.com` | The pack's releases and the app's own: the newest version, the release files and their checksums; also the CosmioCraft mods, which are files of the pack's own releases |
| `objects.githubusercontent.com`, `release-assets.githubusercontent.com`, `github-releases.githubusercontent.com` | GitHub's download servers, where `github.com` sends release downloads |
| `cdn.modrinth.com` | The mods |
| `maven.ftb.dev` | FTB Library, FTB Teams and FTB Quests, which aren't on Modrinth |
| `maven.tamaized.com` | The Twilight Forest, which isn't on Modrinth: the site its team publishes it on |
| `maven.neoforged.net` | The NeoForge installer |
| `api.adoptium.net` | Only on a computer with no Java 21: where to download Eclipse Temurin 21, which itself comes from GitHub |
| `api.mclo.gs` | Only when the player sends a cleaned game log from Help (see [The Log Upload](#the-log-upload)) |

Every web request uses HTTPS, carries no account or login, and goes only to these sites: the app refuses any other
address, and its main process checks every request and every redirect step again. Requests name the app and its
version (`CosmioCraft-App/<version>`) and nothing about the player. Two also name the operating system and processor
type (x64 or arm64), to get the right file: the Java question to `api.adoptium.net` and the download of an app update.
These sites see the computer's IP address, as with any download, and their own privacy policies apply.

To add NeoForge, the app runs NeoForge's own installer, which downloads Minecraft's and NeoForge's libraries from
Mojang's and NeoForge's servers. The Minecraft launcher is a separate program with its own privacy terms. Web pages
(a release page, a mod's page, a log on mclo.gs) open in the browser, and only on a click.

### The Server's Status

With a server address saved, Home asks that server for its status every minute while Home is open, as the game's server
list does: a Minecraft status request over TCP, not a web request. As in the game, a name without a port may first be
looked up in DNS for the server's own record. The answer holds whether the server is online, who is playing, and its
message and icon; CosmioCraft server tools add a `cosmiocraft` object with the pack version, a planned restart, the
maintenance flag and the world's day. Anyone who can reach the server can read this answer, so it holds nothing private,
with one exception that the server's operator decides: a server set to share its milestones (`shareInStatus`, off at
first) adds the newest server firsts to the answer, which name the first player in a dimension, the first earner of an
advancement and the first party to complete a quest chapter, and the scores of the goals all players add to. The server
sees the computer's IP address. With **Server Notices** on in Settings, the app asks the same once a minute for as long
as it runs, also after its window closes; a notice is made on the computer from the answer and goes nowhere else.

### The Log Upload

Help's **Upload Log** sends the game's `logs/latest.log` to mclo.gs, a site for sharing Minecraft logs, in two steps.
First, **Clean Log** cleans the log on the computer and shows the result, with these taken out:

- sign-in tokens, session ids and account ids, including any id given as a `uuid` value;
- the names and account ids of the accounts that signed in to the game, everywhere in the log, as found at the starts
  of `latest.log`, `debug.log` and the log Minecraft rolled last (so a `latest.log` begun at midnight, with no sign-in
  line of its own, is cleaned too);
- other players' names in chat lines: every name a chat message, join, leave or death line shows is taken out of
  every chat line. A player named only in another form (a mod's own message) stays;
- the user's name in folder paths;
- IP addresses, and the host names of the servers the game connects to, of the voice chat server and of the
  launcher's server argument. A host name in any other line stays.

Nothing has left the computer at that point. **Upload to mclo.gs** then sends exactly the text shown, and mclo.gs
answers with a link that anyone can open. Only the first 1 MiB and the last 4 MiB of the file are read, and a log
longer than mclo.gs keeps (25,000 lines) is sent as its first 2,000 lines and its end.

## What It Keeps on the Computer

- **The app's data folder** (`%APPDATA%\CosmioCraft` on Windows, `~/Library/Application Support/CosmioCraft` on
  macOS, `~/.config/CosmioCraft` on Linux):
  - ettings.json`: the language, server address, launcher, game and Minecraft folders, and whether server notices are on
    (a file the app can't read is kept beside it as `settings.json.damaged`);
  - `window.json`: the window's size and place;
  - `cache`: each release's pack data (for use while GitHub can't be reached), GitHub's list of releases, and the
    NeoForge installer;
  - `java` and `updates`: the Java the app downloaded, if any, and a downloaded app update until it is installed;
  - `performance`: the last 12 performance checks, and on Windows the script the check runs.
- **The log**, `cosmiocraft.log` (in `logs` in the data folder on Windows and Linux, in `~/Library/Logs/CosmioCraft`
  on macOS), which becomes `cosmiocraft.old.log` at 1 MB. It hides sign-in tokens and account ids, but shows folder
  paths, which can contain the computer's user name.
- **In the game folder:**
  - `cosmiocraft-installer.json`: which files are the pack's, the optional mods chosen, and the keys and settings the
    pack set;
  - `backups`: copies of files the app changed, and mods it moved aside;
  - `servers.dat`, the game's Multiplayer list: the saved server address, at the top;
  - `cosmiocraft/release/pack/`: the installed release's `release.json` and `mods.json`, from which the CosmioCraft
    mod takes the pack version and the mods' fingerprint, rewritten at every install, update, repair and way back.
    **Uninstall CosmioCraft** removes it with the pack's mods;
  - `cosmiocraft/pack-seen.json`: the pack version the game last told its player about, written by the CosmioCraft
    mod, so that the chat line after a pack update shows once;
  - `cosmiocraft/sessions/live.request`: present only while the Performance page is open or a check records, asking
    the CosmioCraft mod for the running game's figures every 2 seconds;
  - `cosmiocraft/sessions/test.request`: present for a moment as a fixed test is started, asking the mod to run it;
  - `cosmiocraft/sessions/`: the CosmioCraft mod's file for each game session (frame times, freezes with their likely
    cause, memory, processor use, the graphics card's name and driver, video settings, the place of each fixed test,
    the worlds joined and how the game ended), where the game is now, and the live figures, which the app reads for
    the Performance and Help pages.

A problem report (Help), a performance check's report and a saved game session are saved on the Desktop or in
Downloads. The problem report hides sign-in tokens, the signed-in players' names and account ids, the user's name and
the home folder, as the log upload does. The other two leave out the names of the servers and worlds joined. The app
sends none of these files: they leave the computer only when the player sends them.

## Removing It

**Uninstall CosmioCraft** (Settings, Maintenance) removes the pack from the game, keeping the worlds (see
[Uninstalling](players.md#uninstalling)). Uninstalling the app on Windows also deletes its data folder and log. On
macOS and Linux, **App Data** (Settings, Maintenance) deletes them and closes the app.

## The Game

Some of the pack's mods reach the internet on their own. The pack's settings (`pack/settings.json`) turn off what can
be turned off without losing a feature:

- NeoForge's update check of each mod's update address at every start (`versionCheck` in `config/fml.toml`, in
  players' games and on the server);
- the update checks of Iris, Euphoria Patches, Distant Horizons and Xaero's maps, and Xaero's supporter perks lookup;
- Enhanced Celestials' download of translations from its translation site;
- Veinminer's usage reports, sent at every server start (single-player worlds included), and its update notices;
- emoji that a server sends to Emojiful, whose pictures come from Discord's servers.

3D Skin Layers, Entity Culling and Not Enough Animations share a library that can send errors to their author through
Sentry. It sends nothing unless a player turns it on (`userConsentedToSendCrashReports` in `config/transition.json`).

The CosmioCraft mod also stops Veinminer's update checker, which otherwise asks Modrinth for the newest version at
every start and downloads files into `config/Veinminer/update/` whatever its settings say. It patches the pinned
Veinminer's code, so a different Veinminer would check again; the pin changes only with the mod tested. Files an
earlier pack's Veinminer downloaded there are removed when the game or the server starts. The mod itself contacts
nothing.

Still on:

- Emojiful downloads its emoji set from GitHub (raw.githubusercontent.com) into `emojiful/cache` in the game folder.
  Its profanity filter, off in the pack, would download a word list from a Google Sheets document.
- Quark's supporters and Supplementaries' credits come from GitHub at every start, in players' games and on the
  server; Moonlight's credits, CorgiLib's announcements and Exposure's supporters from their authors' sites. The
  Aether asks GitHub for its supporter list when a player joins a world it hasn't looked up yet (on the server, or in
  single player).
- Creeper Overhaul reads its list of cosmetics, and which players wear which, from its author's site
  (`creeperoverhaul.thatgravyboat.tech`) at every start, and downloads the pictures of those it shows. Its cosmetics
  screen, opened from the mod's settings, signs in there with the player's Minecraft name, only on a click.
- Better Clouds contacts its author's servers only after a cloud shader fails to compile or the graphics driver
  reports an error: it then reads a list from Google Cloud Storage and, when the list allows it, sends that error.
  Its issue report screen asks first.
- Create: Steam 'n' Rails reads the list of its developers' capes from GitHub (raw.githubusercontent.com) at every start
  of a player's game, and sends nothing with it. Its command that names a train's owner asks Mojang
  (`sessionserver.mojang.com`) for the player's name.
- Each game that plays an Etched music disc made from a web address (SoundCloud, Bandcamp and others) fetches the
  music from that address. Immersive Melodies' import screen sends the chosen file to api.conczin.net to convert it.
- What Are They Up To shares, through the server, what a player is doing with the players nearby: typing (not the
  text), which screen is open, a picture of that screen's middle (an inventory or a chest, for example) about twice a
  second, the mouse's movement and clicks in it, the items moved, and being idle. Each kind can be turned off in
  `config/watut-client.toml` in the game folder, and the server's `config/watut-server.toml` turns any of them off for
  everyone.
- On the server, EasyAuth sends a joining player's name to Mojang (`api.minecraftservices.com`), to learn whether it
  belongs to a Microsoft account. Skin Restorer asks Mojang for a joining player's skin by name. The `/skin` command
  asks the site it names: Mojang, ely.by or, for an image on the web, `api.mineskin.org`, which gets the image's
  address.

Each of these sees the computer's IP address, or the server's for what the server asks.

## The Server Tools

The server dashboard and the updater (`server/`) run on the server, not on players' computers:

- The dashboard asks `api.github.com` for the pack's newest release once an hour, when its Server page is opened
  with an answer older than ten minutes, and on **Check Again** there, to show whether an update is out.
- Adding a player to the whitelist or the operators by name sends only that name to Mojang's `api.mojang.com`, for
  its account id.
- The updater downloads the release and its files from the sites in the table above. Without Java on the server, the
  scripts stop, name where to get it, and download nothing.
- The dashboard keeps its sign-in sessions, the action log and the players' last addresses from the server log in its
  data folder, on the server.
- The CosmioCraft server tools mod keeps the addresses each player name joined from, with their first and last use,
  in `cosmiocraft/server-mod/addresses.json` in the server folder, until an address is unused for `addressDays` (90)
  days. Its event files there keep the address of each join and refused connection for `eventDays` (60) days, and
  `state.json` the address and position of each player online. These files keep addresses whatever `log-ips` in
  `server.properties` says: that setting only hides them from the server's log.
