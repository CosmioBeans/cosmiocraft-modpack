# Server Guide

Each release can install a CosmioCraft server and keep it up to date: the right NeoForge, every server mod and gun
pack (each checked against its SHA-512), the quest book, the settings the pack needs in mods' config files, and a
starting `server.properties`. Updates leave the world, the server's settings, the whitelist and mods added by hand
alone.

## Requirements

- **Java 25** or newer (EasyAuth needs it): on Linux, the distribution's `openjdk-25` package or
  [Eclipse Temurin](https://adoptium.net/temurin/releases/?version=25); on Windows, Temurin's JRE `.msi`.
- **Memory:** 6 to 8 GB for the server is plenty for a group of friends, plus 2 GB for the system, which also covers
  the 0.8 GB that Java takes beyond the server's setting.
- **Linux or macOS:** bash and tar. **Windows:** Windows 10 or 11.
- **Ports:** TCP 25565 and UDP 24454 (see [Ports and Firewall](#ports-and-firewall)).

## Installing

### Linux and macOS

Download `CosmioCraft-<version>.tar.gz` from the
[latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest), then run:

```sh
tar xzf CosmioCraft-<version>.tar.gz
bash CosmioCraft/server/install.sh
```

To install as root, unpack the archive as root (or as the account that runs `sudo`): as root, the installer refuses
a release in a folder that another account owns, or that every account or a group can write to. Root's group may
have that right, and so may the group named after the account that runs `sudo`; a group that accounts share, such
as `users`, may not (`chmod -R g-w` on the unpacked release takes the right away).

The installer asks for:

1. **A folder** (by default `~/cosmiocraft-server`, or `/srv/cosmiocraft-server` as root). A folder that already
   holds a server is adopted: its world, settings and extra mods stay, and the pack takes over its mods folder.
2. **Agreement to Mojang's EULA** (<https://aka.ms/MinecraftEULA>), without which a server can't run.
3. **Memory** for the server, with a suggestion for the machine.
4. **The whitelist:** whether only listed players can join.
5. **A system service** (as root, on Linux with systemd): its name and account (the installer can create the
   account), or an existing service that already runs this folder's server. The service starts the server with the
   machine, restarts it after a crash ([up to a limit](#updating)), and runs it as that account, which can write only
   to the server folder. Three commands for root go in `/usr/local/sbin`: `<service>-update`, `<service>-console` and
   `<service>-uninstall`.

Nothing changes, not even the folder, until every question is answered. The installer then puts in NeoForge, the
mods and the quest book, and can start the server (the first start makes the world in a few minutes). Run again, an
install that stopped part-way picks up where it stopped.

### Windows

Download `CosmioCraft-<version>.zip` from the
[latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest) and unzip it. In a command
prompt in the unzipped `CosmioCraft` folder, run:

```bat
powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install
```

It asks the same questions (the default folder is `CosmioCraft Server` in the user's folder) except for the service:
the server runs in a window of its own, started with `start.bat` in the server folder.

### Running the Installer Again

On Linux and macOS, a server's own release can run its installer again:

```sh
bash <server folder>/cosmiocraft/release/server/install.sh   # without a service, as the folder's account
bash CosmioCraft/server/install.sh <server folder>           # with a service: that release unpacked as root, as root
```

Root never runs the copy in the server folder, which belongs to the server's account; the release's archive is on
the repository's `releases/tag/v<version>` page. The run leaves the server, world and settings as they are (the server
can keep running), offers the dashboard if it is missing, and updates what the installer made outside the folder: the
commands in `/usr/local/sbin`, the service's start step, the dashboard's service and its polkit rule, each replaced
file copied to the updater's backup folder first. An installer from another release refuses and names the one to run.

### Ports and Firewall

Players connect on TCP port 25565 (`server-port` in `server.properties`), and Simple Voice Chat uses UDP port 24454.
Open both in the machine's firewall:

```sh
# Ubuntu, Debian (ufw)
sudo ufw allow 25565/tcp && sudo ufw allow 24454/udp
# Fedora, RHEL (firewalld)
sudo firewall-cmd --permanent --add-port=25565/tcp --add-port=24454/udp && sudo firewall-cmd --reload
```

On Windows, allow Java when Windows Defender Firewall asks at the server's first start. For players outside the local
network, also forward both ports on the router to the server machine.

A server open to the internet gets status requests from scanners as well as from players' server lists. When such a
connection breaks off, the game logs `Error sending packet clientbound/minecraft:disconnect` with
`Sending unknown packet` and a long trace: it tries to send a disconnect message, which a status request has no
packet for, and closes the connection anyway. The line is the game's own, concerns no player, and needs nothing done.

## Running the Server

### With a System Service

| Task | Command |
|---|---|
| Start, stop, restart | `systemctl start <service>` (or `stop`, `restart`) |
| Follow the log | `journalctl -u <service> -f`, or `logs/latest.log` in the server folder |
| Run a console command | `<service>-console <command>`, for example `cosmiocraft-console whitelist add Steve` |
| Make a player an operator | `<service>-console op <name>` |
| Pregenerate the world | `<service>-console chunky radius 3000`, then `<service>-console chunky start`, or the dashboard's World page |
| Find the cause of lag | `<service>-console spark profiler start`, then `spark profiler stop` a few minutes later |

`<service>-console` exists only for a service the installer made: it writes to the console pipe set up with it.

### Without a Service

Start the server with `./start.sh nogui` in its folder (`start.bat` on Windows) and type console commands such as
`whitelist add Steve` or `stop` into its window. On Linux, run it inside `screen` or `tmux` so that it keeps running
after logout. Both scripts first put in a waiting update (see [Updating](#updating)), then run NeoForge's `run.sh` or
`run.bat`. For the dashboard to stop and start the server, see [Updater Settings](#updater-settings).

## The Dashboard

The dashboard is a web page for running the server from any computer or phone on the local network, in the CosmioCraft
app's 12 languages. The **Logbook**, its home page, shows the server's state, the world's day and time, the newest and
the next backup, who is online, Needs Attention, and the events from two months of the game's logs. An action's line
names what it changed: the backup that was kept or restored, a pregeneration's dimension and radius, a new world's seed,
the server list message before and after. Over the events, a chooser keeps one kind of them (**Players**, **Deaths**,
**Quests and Advancements**, **The Server** or **Sign-Ins**) and a filter keeps those that hold a text, in a name, an
address, a file or the line's own words. Both look through everything the logbook holds, not only the days on the page.

**Console** shows the live log, with a prompt for console commands (over RCON). As a command is typed, a list above the
prompt offers what the game offers in its chat: the commands that begin with the typed letters, then the words, names
and selectors that can follow, from every mod on the server. Tab takes a choice and steps to the next one, Shift+Tab
steps back, the arrow keys move through the list, Escape closes it and a click takes one; where a value is expected the
line names it, and a text that fits no command shows the game's fault. The list needs CosmioCraft server tools and a
running server. **Log File** chooses the log being written or an earlier one from the game's `logs` folder: **Open**
shows it as text in a new tab, and **Download** saves the file.

**Health** shows performance by dimension, the machine's memory, processor and disk (the dashboard notes the disk's free
room once a day and, after a week of it, says about how many days the disk lasts at that pace), two charts of the last
day or, with **Week**, of the last seven days (the tick time, and the load: players, memory and processor use, each as a
share of its limit; a week draws the highest value of each ten minutes), the joins of the last 24 hours with the longest
tick around each, crash reports with the mods they name and, where one of the pack's crash rules fits, the cause and
what to do about it on a server, the log's warnings and errors by source, and a 10-second tracking run (NeoForge's
`neoforge track` over RCON) that names the entities and block entities costing the most tick time; online operators see
its messages while the game's `broadcast-rcon-to-ops` is on (the default). [Players](#players-and-addresses),
[World](#the-world-page) and [Server](#the-server-page) are described below.

Needs Attention lists what calls for an operator, such as refused joins, a known name from a new address, unexpected
stops, crashes, lag, low disk space, backup problems, a new pack version or RCON turned off, with a button where one
helps (**Add to Whitelist**, **Unban**, **Back Up Now**). **Dismiss** takes a connection attempt or a crash off the
list until something newer happens.

The dashboard starts, stops and restarts the server, at once or at a planned time, after warning the players for
`WARN_SECONDS`: with CosmioCraft server tools, a countdown in each player's language (10 and 5 minutes, 1 minute, 30
and 10 seconds before); without it, a chat line in the language of the page it was asked for on. While an update runs,
the dashboard starts, stops, restarts and backs up nothing. From a stop until the game has exited, the dashboard sends
it no commands.

With CosmioCraft server tools, operators can ask the running dashboard for most of this from the game, the console or
RCON:

| Command | What It Does |
|---|---|
| `/cosmiocraft status` | Pack version, players, tick time, planned restart and backups |
| `/cosmiocraft restart`, `stop` | Restart or stop after the warning; `restart cancel` or `stop cancel` cancels it |
| `/cosmiocraft restart in 1h30m`, `restart at 04:00` | Plans a restart; `restart cancel` cancels the plan |
| `/cosmiocraft backup`, `backups` | Backs the world up, or lists the newest backups |
| `/cosmiocraft keep <backup>`, `unkeep <backup>` | Exempts a backup from automatic cleanup, or ends the exemption |
| `/cosmiocraft restore <backup>` | Describes the restore; with `confirm` after it, restores as the World page does (nobody may be online) |
| `/cosmiocraft maintenance on`, `off` | Sets the maintenance flag |
| `/cosmiocraft settings reload` | Reads `server.properties` again and uses its changes without a restart |
| `/cosmiocraft update` | Installed and newest pack versions, and how to update |
| `/cosmiocraft logbook [count]` | The dashboard's latest actions (1 to 50) |

`/cosmiocraft week` is for every player: it names this week's quests that the party has not done yet.

`/cosmiocraft` alone lists them; from the console or RCON, answers go to the server log. Only
`/cosmiocraft settings reload` and `/cosmiocraft approve <name> [<address>]` work without the dashboard (see
[With CosmioCraft Server Tools](#with-cosmiocraft-server-tools)).

### Setting It Up

`install.sh` and `update.ps1 -Install` offer the dashboard. Its `setup` command turns on the game's RCON (port 25575,
which the dashboard uses) with a long random password in `server.properties`, and writes `cosmiocraft/dashboard.conf`.
RCON starts with the server's next start.

- **With a system service**, the installer makes the service `<service>-dashboard`, running as the server's
  account, and a polkit rule that lets that account start, stop and restart `<service>` and nothing else. Set the
  password as root with `<service>-dashboard-password`.
- **Without a service**, set the password with `./dashboard.sh password` (`dashboard.bat password` on Windows), then
  run `./dashboard.sh` (`dashboard.bat`) in the server folder.

To add the dashboard to a server without it, update the server, then, on Linux and macOS,
[run the installer again](#running-the-installer-again) and restart the server so that RCON starts. By hand, in the
server folder:

```sh
bash cosmiocraft/release/server/dashboard.sh --server-dir "$PWD" setup      # then restart the server
bash cosmiocraft/release/server/dashboard.sh --server-dir "$PWD" password
bash cosmiocraft/release/server/dashboard.sh --server-dir "$PWD"
```

On Windows: `powershell -ExecutionPolicy Bypass -File cosmiocraft\release\server\dashboard.ps1 -ServerDir . setup`,
then the same with `password`, then with nothing after `.`.

Open `https://<server address>:8443` (see [The Certificate](#the-certificate) for the browser's warning). The password
is kept only as a hash, in `cosmiocraft/dashboard/password`. After five wrong passwords from one address, its next
try has to wait; after 50 in an hour from all addresses together, every address waits. A sign-in lasts 30 days, and a
new password set with the `password` command ends every session. The password can also be changed on the page, in the
Server page's **Dashboard** view. The dashboard's Java gets at most 256 MB of memory (`-Xmx256m`). It holds at most
200 connections at once and closes a request that hasn't arrived in full after 30 seconds, so a device that opens
connections and sends nothing can't use up its memory (`-Djdk.httpserver.maxConnections` and
`-Dsun.net.httpserver.maxReqTime` on its start line set other values).

Keep ports 8443 and 25575 to the local network: open 8443 only for the LAN (or a VPN), and forward neither on the
router.

```sh
# ufw: the dashboard for the local network only
sudo ufw allow from 192.168.1.0/24 to any port 8443 proto tcp
```

### Its Settings

`cosmiocraft/dashboard.conf` (restart the dashboard after a change):

| Setting | Default | What It Does |
|---|---|---|
| `PORT` | `8443` | The port it listens on |
| `ADDRESS` | empty | The address to listen on; empty is every address, `127.0.0.1` this machine only |
| `SERVICE` | the installer's | The system service it starts, stops and restarts. Empty: it uses `START_COMMAND` and `STOP_COMMAND` from `settings.conf`, and with those empty can only stop the server (over RCON) |
| `WORLD_BACKUPS` | empty | Where world backups go; empty is `world` in the updater's `BACKUP_DIR` |
| `BACKUP_EVERY_HOURS` | `6` | How often it backs up the world while the server runs, up to 168; `0`: only on request |
| `KEEP_WORLD_BACKUPS` | `12` | How many world backups it keeps, up to 1000, besides those marked to keep |

The World page also sets the last two, in this file and without a restart.

A world backup, `world-<date>-<time>.tar.gz` with a `.sha256` beside it, holds the world, `server.properties`, the
whitelist, operators and bans, and EasyAuth's data. Saving is off while the dashboard copies, so the world in it is
whole, and the server keeps running.

### The Certificate

At its first start, the dashboard makes a small certificate authority of its own
(`cosmiocraft/dashboard/authority.p12`, whose key never leaves the server) and an HTTPS certificate it signs
(`certificate.p12`) for `localhost`, the machine's host name and all its IPv4 and IPv6 addresses. The certificate
lasts 800 days and renews itself while the dashboard runs: 30 days before it ends, and, at most hourly, when the
machine has an address it does not name. The authority lasts ten years and may sign only for the host names it was
made with (addresses are not constrained). After a host name change, deleting `authority.p12` makes a new authority
at the next start, which every device has to trust anew.

Browsers warn until the device trusts the authority. **Download Certificate** in the Server page's **Dashboard** view
saves `cosmiocraft-dashboard-authority.crt`; install it on each device as a trusted root after checking its SHA-256
fingerprint against the Server page's:

- **Windows** (also for Edge and Chrome): open the file, **Install Certificate**, **Current User**, **Place all
  certificates in the following store**, **Trusted Root Certification Authorities**.
- **macOS** (also for Safari and Chrome): open the file, then in Keychain Access set **Trust**, **When using this
  certificate** to **Always Trust**, and confirm with the account's password.
- **Android:** Settings, **Security**, **Encryption & credentials**, **Install a certificate**, **CA certificate**
  (names differ between makers).
- **iPhone and iPad:** open the file in Safari, install the profile in Settings, **General**,
  **VPN & Device Management**, then turn on full trust in **General**, **About**, **Certificate Trust Settings**.
- **Firefox** keeps its own list: Settings, **Privacy & Security**, **View Certificates**, **Authorities**,
  **Import**, with trust for identifying websites.

The dashboard sends HSTS for one year (`Strict-Transport-Security: max-age=31536000`): a browser that has recorded it
allows no way past the warning for that address, so trusting the authority on that device is then the only way in.

An owner's own certificate replaces all of this: a PKCS#12 file at `cosmiocraft/dashboard/tls.p12`, with its password
in `cosmiocraft/dashboard/tls.pass`, read when the dashboard starts and never renewed by it.

### Players and Addresses

The **Whitelist** view turns the whitelist on or off, adds players, with a Microsoft account or, on a server with
EasyAuth, as offline players, and manages them. While the server is stopped, it adds and removes players only. An
offline name on the whitelist belongs to whoever first registers it with EasyAuth. With the whitelist off, anyone can
join, so the list holds every player the server knows, those who are not on the whitelist marked as such: each can be
kicked, banned or put on the whitelist from there. A name under Online on the Logbook opens that player.

The **Activity** view shows who was online when over the last seven days, a row for each player and a bar for each
session, from the joins, departures and stops in the game's log, and the records. **Most** lists the three players with
the most time played, the longest way traveled, the most mobs killed and the most deaths, from the statistics the game
keeps for each player, and the three parties with the most quests. **First** lists the server's firsts, with CosmioCraft
server tools.

The **Addresses** view lists every name and address in two months of connection attempts, with each attempt's outcome,
and the game's player and address bans. A list draws its 300 most recent names or addresses and its 600 most recent
attempts, and says so above the rows when it holds more. Banning an address uses the game's `ban-ip`: every connection
from it is refused, whatever the name, and players connected from it are disconnected. The game bans IPv4 addresses
only. Bans change only while the server runs and no update is in progress. A kicked player sees the reason given, and
the Logbook keeps the reason of each kick and ban.

An attempt under a name that has joined before, but never from that address, is marked, and Needs Attention shows it
for three days. After a join, the address counts as known for that name. The limits:

- The log gives the name a client used, not who it was; the account type is the name's on the server.
- An offline name's join is logged before EasyAuth asks for the password, so it does not mean the password was given,
  yet it still makes the address a known one.
- A player whose home address changes raises the item too.

### The World Page

The page shows the world the server runs (`level-name` in `server.properties`) and has four views.

**Backups** lists the dashboard's and the updater's backups together, and sets how often the dashboard makes one and
how many it keeps. Each is labeled with its world (in `<backup>.label.json` beside a dashboard backup, in
`cosmiocraft/dashboard/labels.json` for the updater's); `cosmiocraft-world.json`, which the dashboard writes into a
world folder, tells apart two worlds from one seed. Any of them can be downloaded, restored, kept or deleted; deleting
an update's backup removes the whole folder of that update, and with it the way to undo it.

**Kept**, the check box in a backup's row, exempts it from the dashboard's and the updater's pruning by count, which
then count only the others. The marks are in `cosmiocraft/dashboard/keep.json`.

**Restore** works while no one is online and no update runs. The dashboard stops the server, backs up the current world
(marked to keep), unpacks the backup into `cosmiocraft/dashboard/restore/` first (so a damaged archive changes
nothing), puts its world in place, and starts the server again if it was running. An option also restores
`server.properties`, the whitelist, operators, bans and EasyAuth accounts. For a backup of another world, the form says
so first.

**Game Rules** lists every rule, those of mods included, with its value and its default, and changes them while the
server runs. With CosmioCraft server tools the values come from its `rules.json`; without it, from the world's
`level.dat`, which the game writes when it saves. Two rules are the pack's own, both on at first. `chatWebLinks` makes a
link of each web address in a chat message; off, an address stays text. `showPlayerPlaces` tells every player where the
others are, for the experience bar, the maps and the pause menu's list; off, no place is told. Spectators and invisible
players are never shown.

**New World** works while no one is online. The server stops and the current world is backed up (marked to keep). With
the same level name, its folder is set aside as `<level name>-before-<date>`; with another one, it stays. The seed
(random when empty) and level name go into `server.properties`, and the server starts on the new world. The dashboard
then sets the chosen game rules and, when asked to, the current world's spawn point. The new world can be kept, or
another seed tried, which deletes the trial world (only a folder that job made).

**Pregeneration** runs Chunky (which has to be in the mods folder) while the server runs, one task per dimension: a
square of the chosen radius (16 to 100,000 blocks) around the spawn in the Overworld, and around 0, 0 elsewhere.

### The Server Page

The **Game Server** view has:

- **Pack:** the installed and newest versions, and the newest release's notes (**Release Notes**), set out with their
  headings and lists. The dashboard asks GitHub for the
  newest release once an hour, and when this page is opened with an answer older than ten minutes; **Check Again**
  asks at once, and **Checked** says when it last asked. With a newer release, **Show Changes** compares it with the
  server and lists what an update would add, replace, remove and set, and changes nothing.
  **Update at Next Start** downloads the release while the server runs, to go in at its next start; **Update Now**
  installs it while the server is stopped. Both run the updater of [Updating](#updating) with `--yes`, as the account
  the dashboard runs as; the panel shows the step the updater is at and, when it stops, its reason, and the logbook
  records the result. Nothing else starts, stops or backs up the server meanwhile. Where the dashboard can't run the
  updater, the panel names the terminal's command instead: on a system service without the updater's start step (set
  up by 1.2.1 or earlier).
- **Server List:** the message under the server's name (`motd`, two lines at most) and the icon (`server-icon.png`, a
  64 by 64 PNG of at most 256 KB). **Default Message** puts the message a new server starts with into the two lines:
  the pack, Minecraft and NeoForge with the installed versions. The panel names the versions in the message that
  an [update](#updating) keeps current. The file replaced is copied to the updater's backup folder first. Both show
  from the server's next start.
- **Planned Restart:** one minute to seven days ahead, with the usual warning, kept in
  `cosmiocraft/server-mod/control.json` so that it outlasts a dashboard restart. It is dropped when the restart fails,
  when the server is not running at that time, and when the time passed more than five minutes earlier (the
  dashboard was not running).
- **Maintenance Flag:** kept in the same file. With CosmioCraft server tools, the CosmioCraft app shows the server as
  in maintenance.
- **Note for Players Who Join:** one line of at most 200 characters, such as the day of a planned reset. Each player
  gets it once, in chat, a few seconds after their next join; a changed note goes to everyone again, and **Remove** ends
  it. The dashboard sends it with the game's `tellraw` over RCON, so it needs RCON, and keeps it with the names that got
  it in `cosmiocraft/dashboard/join-note.json`.

The **Settings** view changes the game's settings in `server.properties`, each with its default beside it:

- **Players:** PvP, the player limit, the game mode of new players and whether each join resets it, the idle time before
  a kick, and whether the server list hides players' names.
- **World:** difficulty, spawn protection, the Nether and command blocks.
- **Distances:** view distance, simulation distance and the distance at which entities are sent.

With CosmioCraft server tools 0.3.2 or later a change is in use at once. Without it, or while the server is stopped, it
is in use from the next start; until then, a command that changes the whitelist or the idle time in the running game
writes the game's own copy of `server.properties` back, without the change. The whitelist is on the Players page, and
rules such as `keepInventory` are in the World page's game rules. `spawn-animals` and `spawn-npcs` are left out because
turning them off deletes the animals and villagers already in the world, and `allow-flight` because the pack's mods need
it.

The **Dashboard** view has:

- **Dashboard Certificate:** see [The Certificate](#the-certificate).
- **History Start:** the logbook and Health leave out what comes before it (Players keeps every connection attempt).
  Nothing is deleted, so an earlier start or **Show All** brings the history back.
- **Dashboard Password:** when it was last changed, and **Change**, which asks for the current password and the new
  one twice (at least 10 characters). The change ends every other signed-in session and is written to the logbook.
  The current password is checked as a sign-in is: a wrong one is in the logbook, and after five from one address
  that address waits before its next try. A password that is lost is set again with the `password` command.
- **Signed-In Sessions**, each of which can be ended.

### With CosmioCraft Server Tools

CosmioCraft server tools, the pack's own server-side mod, writes files that the dashboard reads, in
`cosmiocraft/server-mod/` and the world's `cosmiocraft/` folder; without it, every page works from the game's log and
console.

- **`state.json`**, rewritten every 10 seconds (except while saving is off for a backup): tick time, chunks,
  entities and players by dimension. Without it, or when it is stale, Health takes tick times from `neoforge tps`
  over RCON once a minute.
- **`rules.json`**, written when a game rule changes: every rule with its value and default, for the World page.
- **`events-<date>.jsonl`**, one a day: events the game's log lacks, such as refusals with the mod's reason, held
  logins, firsts, lag by dimension, the time each join took, pregeneration progress (paused while players are online),
  throttled addresses and runs that ended without the game stopping.
- **Held logins:** with the hold on (`connections.hold` in `config/cosmiocraft_server-common.toml`), a whitelisted
  offline name arriving from an address it never joined from is refused until an operator approves it. Needs
  attention shows each held login of the last day with **Approve**, which runs `cosmiocraft approve <name> <address>`
  over RCON. Each address is approved separately.
- **`records.json` and `works.json`** in `<world>/cosmiocraft/`: the server's firsts and the Common Works goals, shown
  on Players (the firsts in its **Activity** view). Scores come from `state.json`, so they are unknown while the server
  is stopped; thresholds come from `config/cosmiocraft_server-common.toml`. Players see neither on the dashboard. With
  `shareInStatus = true` under `[milestones]` in that file, the server adds the newest firsts, by player and party name,
  and the goals' scores to its status answer, and the app shows them on Home as **Milestones**. Anyone who can reach the
  server's port can read that answer, so the setting is off at first.
- **`week.json`** in `<world>/cosmiocraft/`: this week's quests. Every Monday the mod picks a boss rematch, a hunt and a
  delivery out of the quest book's repeatable quests that some party can already do. A party gets five extra levels the
  first time it finishes each, and a player's first join of a day names those that are left. `enabled` and
  `extraLevels` under `[week]` in `config/cosmiocraft_server-common.toml` change that.
- **`control.json`**, written by the dashboard: the planned restart, the maintenance flag, a stop or restart under way,
  and the next scheduled backup. The mod reads it every 5 seconds, counts down for the players, and puts the plan, the
  flag and the pack version in the status ping. The time until the planned restart and until the next backup also
  reaches the players' games, whose pause menu shows the one that comes first. It never stops or restarts the server
  itself.
- **`requests/`**: the `/cosmiocraft` commands that need the dashboard, and its answers.

## Players and Logins

The server runs in online mode (`online-mode=true`, Minecraft's default) with EasyAuth, so both kinds of player can
join:

| Player | What Happens |
|---|---|
| With a Microsoft account | Logged in automatically, as on any server. Nobody else can use the name |
| Without an account (SKlauncher and similar launchers) | Types `/register <password> <password>` the first time and `/login <password>` after that; until then, can't move, chat or pick anything up. A login is remembered for 24 hours from the same IP address |

Never set `online-mode=false`: in offline mode, anyone can join under any name, an operator's included. EasyAuth's
settings are in `config/EasyAuth/`; its defaults are the ones the pack expects.

Console commands for accounts:

- **A forgotten password:** `auth remove <name>` deletes the player's login, so they can `/register` again. Avoid
  `auth update <name> <password>`: the new password would end up in the server log.
- **A name that a Microsoft account already uses:** a player without an account can't log in under it, since the
  server expects that account. `auth markAsOffline <name>` lets them in with a password instead.
- **Whitelisting a player without an account:** `whitelist add <name>` looks the name up at Mojang, so it fails or
  adds whoever owns the name there. Instead, add `{"uuid": "<offline UUID>", "name": "<name>"}` to `whitelist.json`
  by hand and run `whitelist reload`. The offline UUID comes from the name exactly as the player types it (case
  matters):

  ```sh
  python3 -c 'import hashlib,sys,uuid; h=bytearray(hashlib.md5(b"OfflinePlayer:"+sys.argv[1].encode()).digest()); h[6]=h[6]&15|48; h[8]=h[8]&63|128; print(uuid.UUID(bytes=bytes(h)))' Steve
  ```

- **A player who later buys the game** gets their Microsoft account's UUID, so they start with an empty inventory.
  Their old player data stays in `world/playerdata/<old UUID>.dat`.

Skin Restorer gives a player without a stored skin the skin of the Microsoft account with the same name, so an offline
name that is also an account's name starts with that skin. Players without an account can set one with
`/skin set web classic "<image URL>"` (or `slim`) or `/skin set mojang <name>`.

## Updating

In the server folder:

```sh
./update.sh                   # update to the newest release (while the server runs: at its next start)
./update.sh --check           # show what an update would change, and change nothing
./update.sh --version 1.2.0   # update, or go back, to that release
./update.sh --rollback        # undo the last update
./update.sh --yes             # don't ask anything (for timers and scripts)
./update.sh --from FILE       # use a release .tar.gz that is already on this machine
```

With a system service, run `<service>-update` as root instead, with the same options. On Windows, `update.bat` takes
`-Check`, `-Version 1.2.0`, `-Rollback`, `-Yes` and `-From <file.zip>`.

The dashboard's [Server page](#the-server-page) runs the first two of these from its **Pack** panel. A chosen version,
a rollback, a release file and a new major version need the terminal.

The updater never runs as root in a folder that another account owns, since that account could change the updater's
files there to gain root. `<service>-update` runs the update as the service's account; as root, it only stops the
service when the update asks (for `--rollback`, for example).

An update never stops or starts the server. Before anything changes, it checks the release against its `SHA256SUMS`
(and, once the pack's releases are signed, `SHA256SUMS` against the keys the installed release lists:
[SECURITY.md](../SECURITY.md#how-releases-are-checked)), works out what changes (mods and gun packs in `tacz`,
NeoForge, the quest book, the pack's settings), and downloads and checks every new file. Mods and gun packs added by
hand are never taken out; the updater lists those mods, since players' games won't have them.

While the server runs, the checked files wait in `cosmiocraft/pending/` and go in at its next start, before the game
starts (`start.sh`, `start.bat`, or the service's start step); while it is stopped, they go in at once. Either way,
the update first backs up everything it replaces (and, by default, the world) in `cosmiocraft/backups/`, and puts the
old files back if anything fails part-way. A waiting update gets one try: one that doesn't go in is dropped, the
server starts with the files it had, and the next update downloads it again.

A release that changes none of those (the same mods, gun packs, NeoForge, quest book and settings) goes in at once, also
while the server runs: only the release's own files in `cosmiocraft/release/`, the version the updater records and the
versions in the server list's message change. Its backup holds what they replaced, without a copy of the world, and a
running server shows the new message from its next start.

With a system service, the start step is a drop-in the installer makes,
`/etc/systemd/system/<service>.service.d/cosmiocraft-update.conf`. A service set up by 1.2.1 or earlier lacks it, and
`<service>-update` refuses while it runs: stop the service, run `<service>-update`,
[run the new release's installer as root](#running-the-installer-again), and start the service.

The same drop-in sets a start limit. The service restarts a server 20 seconds after it fails, and a server that fails
at every start (a mod that doesn't load, a damaged world) would be restarted without end, with a crash report and a log
each time. After five starts in half an hour the service stays stopped, and the dashboard's **Needs Attention** says
that the server stopped after repeated failed starts. Starts by hand count too: `<service>-update` and the
dashboard's **Start** and **Restart** clear the count first, and `systemctl reset-failed <service>` clears it after
several `systemctl restart` in a row. A service from a release without the limit gets it when
[the installer runs again](#running-the-installer-again).

A new major version (2.0.0, for example) can need a new world, so the updater asks before it installs one, and
`--yes` never does. Read its release notes, then update with `--version`.

Only one update runs at a time: the updater keeps its process id in `cosmiocraft/lock/pid`, and the next update takes
over a lock whose process has gone (one taker at a time, through `cosmiocraft/lock.takeover`). A second line in that
file tells the updater from a program that got the same id after the machine restarted, so a power cut during an
update leaves no lock to remove by hand. Work folders that a killed update left behind go at the next update.

A new server's message in the server list (`motd`) names the pack, Minecraft and NeoForge with their versions. Where
a message names one of them with a version, such as `CosmioCraft 1.2.1`, `Minecraft 1.21.1` or `NeoForge 21.1.267`,
each update writes the release's version there, also where formatting codes stand between the name and the number.
A version is never added to a message without one, and nothing else in `server.properties` changes.

Players need the same release as the server; the CosmioCraft app offers the update when it opens.

### Undoing an Update

`--rollback` puts back the mods, gun packs, NeoForge's start files, the quest book and the pack's settings from the
last update's backup. It stops the server first if it runs, drops a waiting update, and leaves the server stopped. It
doesn't touch the world, whose copy from just before the update is in that backup (see
[Restoring the World](#restoring-the-world)). Rolling back the install itself takes the pack out again.

The newest backup has to be of the update that put the installed release in. Where it is of an earlier one, `--rollback`
changes nothing and names the `--version` that goes back: the files of the updates after it would stay, mixed with the
ones put back. That is the case once the newest backup is deleted on the World page, and after an update to 1.12.3 or an
earlier release that changed none of the server's files, which kept no backup.

`--version` with an older release also goes back, as an ordinary update. Going back to 1.2.1 or older leaves the gun
packs in `tacz`, unused without Timeless and Classics Zero; the folder can be deleted.

### Automatic Updates

With a system service, a systemd timer can run the update at a quiet hour:

```ini
# /etc/systemd/system/cosmiocraft-update.service
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/cosmiocraft-update --yes

# /etc/systemd/system/cosmiocraft-update.timer
[Timer]
OnCalendar=*-*-* 05:00
Persistent=true

[Install]
WantedBy=timers.target
```

Then run `systemctl daemon-reload` and `systemctl enable --now cosmiocraft-update.timer`. While the server runs, the
timer only downloads the update; it goes in at the next start (`systemctl restart cosmiocraft`, or the dashboard's
planned restart).

## Updater Settings

`cosmiocraft/settings.conf` holds the updater's settings and some of the dashboard's, one `NAME=value` per line. The
updater refuses to run with a value it can't use, and names it.

| Setting | Default | Meaning |
|---|---|---|
| `STOP_COMMAND` | empty | Stops the server, for the dashboard and `--rollback`. Empty: the console's `stop` (`--rollback` asks for it) |
| `START_COMMAND` | empty | Starts the server, for the dashboard. On Windows the installer sets it to open `start.bat` in its own window. Empty: the dashboard can't start it |
| `WARN_SECONDS` | `60` | How long the dashboard warns the players before it stops or restarts the server |
| `BACKUP_DIR` | `cosmiocraft/backups` | Where backups go: a folder inside the server folder, or a full path. With a system service, a full path outside the server folder set after the install needs the installer run again as root, so the service may write there |
| `KEEP_BACKUPS` | `3` | How many updates' backups to keep, besides those marked to keep on the World page, and copies of each file the installer replaced; at least 1, since `--rollback` uses the newest |
| `BACKUP_WORLD` | `yes` | `yes` or `no`: whether each backup also gets a copy of the world |
| `START_TIMEOUT` | `900` | Windows only: seconds to wait for the server to finish starting when the install starts it |

With a system service, the dashboard and `--rollback` use `systemctl`, and the first two stay empty. For a server run
another way (screen, tmux, a hosting panel), set them to its stop and start commands; they run in the server folder,
as the account running the updater or the dashboard (on Windows, with `cmd.exe`). A `START_COMMAND` that doesn't run
`start.sh` or `start.bat` skips the waiting update, and the updater warns about it.

## Settings the Pack Sets in Mods' Configs

The updater sets a few mod settings that matter to the whole pack, listed under `server` (TOML files) and
`server_other` (JSON and plain files) in [`pack/settings.json`](../pack/settings.json): for example,
`primaryPartySystem = "ftb_teams"` in `config/openpartiesandclaims-server.toml`, so that one FTB Teams party shares
land claims and quest progress. Only the value changes, not the rest of the file.

A value changed on the server is kept, and the updater says so: it only sets a value that is missing, still what the
pack last set, or new to the pack. A newly added setting can't be told apart from the mod's default, so it is set;
the update's plan lists it under "Settings to change" first.

## Backups and Restoring

With the dashboard, the world is backed up on a schedule and on request (see [Its Settings](#its-settings)).

Each update's backup folder (`cosmiocraft/backups/cosmiocraft-<date>_<time>`) holds what that update replaced and, by
default, a copy of the world. The updater keeps the newest `KEEP_BACKUPS`, and removes one left without its manifest by
an update killed while copying the world (its `manifest.part` names the server). These backups are for undoing an
update, not regular backups. Without the dashboard, back up the world on a schedule as well, for example with a
nightly copy of the world folder made while the server is stopped, or after `save-off` and `save-all flush` in the
console (then `save-on`).

An update first checks that the disks have room for its downloads and the world's backup, with 512 MB to spare; a
download larger than the release lists stops at once. The dashboard's world backup needs the world's size and 256 MB
free in `WORLD_BACKUPS`, and removes the `.part` file of a killed backup once nothing has written to it for an hour.

### Restoring the World

The [World page](#the-world-page) restores a backup while no one is online. By hand: stop the server, then, in the
server folder (the world folder is `world` unless `level-name` in `server.properties` names another):

```sh
mv world world-before-restore
tar xzf cosmiocraft/backups/cosmiocraft-<date>_<time>/world.tar.gz     # an update's backup
tar xzf cosmiocraft/backups/world/world-<date>-<time>.tar.gz           # or a dashboard backup
```

Unpacked whole, a dashboard backup also puts back `server.properties`, the whitelist, operators, bans and EasyAuth's
accounts; with the world folder's name after the file (`tar xzf <file> world`), only the world comes back. The world
folder in a backup keeps the name it had when the backup was made (`tar tzf <file>` lists it).

With a system service, run both commands as the service's account (as root: `runuser -u <account> -- <command>`), so
that the files belong to it. On Windows, the same `tar` command works in a command prompt; a backup that an older
Windows updater made without `tar.exe` is a `world.zip` instead. Start the server, and once the world looks right,
delete `world-before-restore`.

## Files

`world` stands for the world folder (`level-name`).

| Path | What It Is |
|---|---|
| `start.sh`, `update.sh`, `dashboard.sh` (`.bat` on Windows) | Start the server, update it, and run the dashboard or set its password (without a system service) |
| `/usr/local/sbin/<service>-update`, `-console`, `-uninstall`, `-dashboard-password` | Root's commands for a server with a system service |
| `/etc/systemd/system/<service>.service.d/cosmiocraft-update.conf` | The service's start step (puts in a waiting update), with a 30-minute start timeout, and its start limit |
| `/etc/polkit-1/rules.d/50-<service>-dashboard.rules` | Lets the dashboard start, stop and restart the server's service and clear its count of failed starts |
| `/var/lib/cosmiocraft/<service>.installed` | What the installer made for the service, for the uninstaller |
| `cosmiocraft/settings.conf`, `cosmiocraft/dashboard.conf` | The updater's and the dashboard's settings |
| `cosmiocraft/dashboard/` | The dashboard's data: password hash, sessions, certificates, a week of readings (`metrics.tsv`), the disk's free room once a day (`disk.tsv`), two months of actions (`actions.tsv`), history start, dismissed items, keep marks, backup labels and the note for players who join |
| `cosmiocraft/java.txt` | The Java the updater checked; `start.sh` and `start.bat` start the game with it (`start.bat` through `cosmiocraft\java-path.bat`, which reads it as UTF-8) |
| `cosmiocraft/release/` | The installed release: its scripts and lists |
| `cosmiocraft/state` | The installed version, NeoForge's version, the pack's mods and gun packs, and the settings the pack set |
| `cosmiocraft/backups/` | One folder per update, and, by default, the dashboard's world backups in `world/` |
| `cosmiocraft/pending/` | A waiting update: the release, its checked files, and `ready`, written last |
| `cosmiocraft/lock/` | Exists while an install or update runs, with its process id in `pid`, and under it a line that tells the process from a later one with the same id (`lock.takeover` for a moment while one takes over a stale lock) |
| `cosmiocraft/server-mod/` | [CosmioCraft server tools'](#with-cosmiocraft-server-tools) files, including `addresses.json` |
| `world/cosmiocraft/` | CosmioCraft server tools' records for the world (`world.json`, `records.json`, `works.json`, `week.json`, `players.json`), kept in world backups |
| `world/cosmiocraft-world.json` | The world's id, written by the dashboard |
| `tacz/` | Timeless and Classics Zero's gun packs: the release's (listed in `cosmiocraft/state`) and any added by hand; TaCZ writes its own default pack in `tacz_default_gun/` |
| `user_jvm_args.txt` | The server's memory and Java settings |
| `config/ftbquests/quests/` | The quest book. A release that changes it replaces it, so edit quests in this repository ([quests.md](quests.md)), not in game. FTB Quests rewriting its layout after a start does not make the updater replace it |

## Removing a Server

The installed release has an uninstaller:

```sh
bash cosmiocraft/release/server/uninstall.sh          # Linux and macOS, in the server folder, as the folder's account
<service>-uninstall                                   # Linux with a system service, as root
```

```powershell
powershell -ExecutionPolicy Bypass -File cosmiocraft\release\server\uninstall.ps1    # Windows, in the server folder
```

As root, the uninstaller refuses to run from the server folder, so `<service>-uninstall` runs root's own copy in
`/usr/local/lib/cosmiocraft/<service>/`, from the release whose installer ran last. For a service without that
command, run `bash CosmioCraft/server/uninstall.sh <server folder>` from its release unpacked as root; after an update,
[the new release's installer, run once as root](#running-the-installer-again), adds the command.

The uninstaller asks whether to keep the world and the backups (both kept by default), lists what it will delete, and
asks once more (No by default). It then deletes everything else in the server folder, and the folder itself when
nothing in it is kept. Backups in a folder outside the server folder (`BACKUP_DIR`, `WORLD_BACKUPS`) are deleted one
by one: this server's update backups, the copies made of files that were replaced (`server.properties-<date>`,
`server-icon.png-<date>` and the installer's), and every `world-<date>-<time>.tar.gz` there. Copies and world backups
carry no server's name, so two servers that share a backup folder lose each other's.

With a system service, it also stops the server and the dashboard and removes what the installer made outside the
folder, as recorded in `/var/lib/cosmiocraft/<service>.installed` (for an older install, by a line in each file that
says the installer made it): the services and their socket, the start step's drop-in, the polkit rule, the commands
in `/usr/local/sbin`, the uninstaller's copy, that record, and, after asking, the account, when nothing of the server
stays, with the folder Java kept for that account (`/tmp/hsperfdata_<account>`). A service, console command or account
that existed before the install stays: the uninstaller only stops that service and says how to turn it off.

Without a service, it refuses while the server or the dashboard runs. On Windows, the firewall rule that Windows made
for Java stays; Windows Defender Firewall lists it.
