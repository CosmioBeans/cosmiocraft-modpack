# Server guide

Each release can install a CosmioCraft server and keep it up to date. The updater puts in the right NeoForge, every
server mod (each one checked against its SHA-512), the quest book, the few settings the pack needs in mods' config
files, and a starting `server.properties`. Your world, your settings, the whitelist and any mods you add yourself
stay yours: updates leave them alone.

## Requirements

- **Java 25** or newer (EasyAuth, one of the server mods, needs it). On Linux, your distribution's `openjdk-25`
  package, or [Eclipse Temurin](https://adoptium.net/temurin/releases/?version=25); on Windows, Temurin's JRE `.msi`.
- **Memory:** 6 to 8 GB for the server is plenty for a group of friends, plus 2 GB for the system.
- **Linux or macOS:** bash, curl or wget, tar, and `sha256sum` or `shasum`. **Windows:** Windows 10 or 11.
- **Ports:** TCP 25565 for the game and UDP 24454 for Simple Voice Chat (see [Ports and firewall](#ports-and-firewall)).

## Installing

### Linux and macOS

Download `CosmioCraft-<version>.tar.gz` from the
[latest release](https://github.com/CosmioBeans/cosmiocraft-modpack/releases/latest), then run:

```sh
tar xzf CosmioCraft-<version>.tar.gz
bash CosmioCraft/server/install.sh
```

From a Windows PC, the CosmioCraft menu can do this for you: choose **8, Install a server**, then *On a Linux
machine, over SSH*. It signs in with your own SSH password or key, downloads and checks the release on that machine,
and runs the installer there.

The installer asks for:

1. **A folder** for the server (by default `~/cosmiocraft-server`, or `/srv/cosmiocraft-server` as root). A folder
   that already holds a server is adopted: its world, settings and extra mods are kept, and the pack takes over its
   mods folder.
2. **Mojang's EULA** (<https://aka.ms/MinecraftEULA>): a server can't run unless you agree to it.
3. **Memory** for the server, with a suggestion for the machine.
4. **The whitelist:** whether only players you add can join.
5. **A system service** (as root, on Linux with systemd): its name and the account it runs as (the installer can
   create the account), or an existing service that already runs this folder's server. With a service, the server
   starts with the machine, restarts after a crash, and runs as that account, which can write only to the server
   folder. Two commands for root go in `/usr/local/sbin`: `<service>-update` and `<service>-console`.

Nothing changes, not even the folder, until you have answered every question. Then the installer puts in NeoForge,
the mods and the quest book, and can start the server. The first start makes the world, which takes a few minutes.
If the install stops part-way (a lost connection, for example), run it again: it picks up where it stopped.

### Windows

In the CosmioCraft menu, choose **8, Install a server**, then *On this PC*. Or, from an unzipped release, run:

```bat
powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install
```

It asks the same questions (the default folder is `CosmioCraft Server` in your user folder), except for the
service: the server runs in a window of its own instead, and `update.bat` can start it again after each update.

### Ports and firewall

Players connect on TCP port 25565 (`server-port` in `server.properties`), and Simple Voice Chat uses UDP port 24454.
Open both in the machine's firewall:

```sh
# Ubuntu, Debian (ufw)
sudo ufw allow 25565/tcp && sudo ufw allow 24454/udp
# Fedora, RHEL (firewalld)
sudo firewall-cmd --permanent --add-port=25565/tcp --add-port=24454/udp && sudo firewall-cmd --reload
```

On Windows, allow Java when Windows Defender Firewall asks, the first time the server starts. For players outside
your home network, also forward both ports on your router to the server machine.

## Running the server

### With a system service

| Task | Command |
|---|---|
| Start, stop, restart | `systemctl start <service>` (or `stop`, `restart`) |
| Follow the log | `journalctl -u <service> -f`, or `logs/latest.log` in the server folder |
| Run a console command | `<service>-console <command>`, for example `cosmiocraft-console whitelist add Steve` |
| Make someone an operator | `<service>-console op <name>` |
| Pre-generate the world | `<service>-console chunky radius 3000`, then `<service>-console chunky start` (Chunky; exploring is smoother afterwards) |
| Find the cause of lag | `<service>-console spark profiler start`, then `spark profiler stop` a few minutes later (spark) |

`<service>-console` exists only for a service the installer made: it writes to the console pipe that the installer
set up with the service.

### Without a service

Start the server with `./run.sh nogui` in its folder (on Windows, `run.bat`), and type console commands such as
`whitelist add Steve` or `stop` into its window. On Linux, run it inside `screen` or `tmux` so that it keeps running
after you log out. To let the updater stop and start it, see [Updater settings](#updater-settings).

## Players and logins

The server runs in online mode (`online-mode=true`, Minecraft's default) with EasyAuth, so both kinds of player can
join:

| Player | What happens |
|---|---|
| Has a Microsoft account | Logged in automatically, as on any server. Nobody else can use their name |
| Has no account (SKlauncher and similar launchers) | Types `/register <password> <password>` the first time, and `/login <password>` after that. Until then, they can't move, chat or pick anything up. A login is remembered for 24 hours from the same IP address |

Never set `online-mode=false`: in offline mode, anyone can join under any name, including an operator's. EasyAuth's
own settings are in `config/EasyAuth/`; its defaults are the ones the pack expects.

Console commands for accounts:

- **A forgotten password:** `auth remove <name>` deletes the player's login, so they can `/register` again. Don't use
  `auth update <name> <password>`: the new password would end up in the server log.
- **A name that someone else's Microsoft account already uses:** a player without an account can't log in under
  that name, because the server expects that account. `auth markAsOffline <name>` lets them in with a password
  instead.
- **Whitelisting a player without an account:** `whitelist add <name>` looks the name up at Mojang, so it fails, or
  adds whoever owns the name there. Instead, add the player to `whitelist.json` by hand with their offline UUID,
  `{"uuid": "<offline UUID>", "name": "<name>"}`, then run `whitelist reload`. The offline UUID is worked out from
  the name, exactly as the player types it (upper and lower case matter):

  ```sh
  python3 -c 'import hashlib,sys,uuid; h=bytearray(hashlib.md5(b"OfflinePlayer:"+sys.argv[1].encode()).digest()); h[6]=h[6]&15|48; h[8]=h[8]&63|128; print(uuid.UUID(bytes=bytes(h)))' Steve
  ```

- **A player who later buys the game** gets their Microsoft account's UUID, so they start out with an empty
  inventory. Their old player data stays in `world/playerdata/<old UUID>.dat`.

Players without an account can choose a skin with `/skin set web classic "<image URL>"` (or `slim`), or copy a
player's skin with `/skin set mojang <name>` (SkinRestorer).

## Updating

In the server folder:

```sh
./update.sh                   # update to the newest release (asks before it stops the server)
./update.sh --check           # show what an update would change, and change nothing
./update.sh --version 1.2.0   # update, or go back, to that release
./update.sh --rollback        # undo the last update
./update.sh --yes             # don't ask anything (for timers and scripts)
./update.sh --from FILE       # use a release .tar.gz that is already on this machine
```

With a system service, run `<service>-update` as root instead, with the same options (for example
`cosmiocraft-update --check`). On Windows, `update.bat` in the server folder takes the same options: `-Check`,
`-Version 1.2.0`, `-Rollback`, `-Yes` and `-From <file.zip>`.

The updater never runs as root in a folder that another account owns. That account (the one the server runs as) can
change the updater's own files there, so a server that had been taken over could otherwise gain root at the next
update. `<service>-update` runs the update as the service's account, and does only three things as root, when the
update asks: stop the service, start it, and send the players a `say` message.

An update:

1. downloads the release and checks it against the release's `SHA256SUMS`;
2. works out what changes: mods added, replaced or taken out, NeoForge, the quest book, and the pack's settings.
   Mods you added yourself are never taken out; the updater lists them, since players' games won't have them;
3. downloads every new mod and checks its SHA-512, all before the server is stopped;
4. warns the players over the console, waits, and stops the server;
5. backs up everything it is about to replace (and, by default, the world) in `cosmiocraft/backups/`;
6. puts the new files in. If anything goes wrong part-way, it puts the old files back;
7. starts the server again, if it was running and the updater can start it (with a service, or `START_COMMAND`), and
   watches its log. If the server doesn't start, the updater puts the old files back and starts the old version
   again. When it can't start the server itself, it tells you to.

A new major version (2.0.0, for example) can need a new world, so the updater asks before it installs one, and
`--yes` never does. Read its release notes, then update with `--version`.

Players need the same release as the server. When you update the server, tell them to update too: the CosmioCraft
menu offers the update when they open it.

### Undoing an update

`--rollback` puts back the mods, NeoForge's start files, the quest book and the pack's settings from the last
update's backup, and stops and starts the server as an update does. It doesn't touch the world: the copy of the
world from just before the update is in that backup (see [Restoring the world](#restoring-the-world)). Undoing the
install itself takes the pack out again. Going back with `--version` and an older release also works, as an
ordinary update.

### Automatic updates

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

Then run `systemctl daemon-reload` and `systemctl enable --now cosmiocraft-update.timer`. Keep in mind that each
update stops the server for a few minutes, and that players can't join until they update their games as well.

## Updater settings

`cosmiocraft/settings.conf` in the server folder holds the updater's settings, one `NAME=value` per line. The
installer fills it in; edit it to change how the server is stopped and started, or how backups are kept. The updater
refuses to run with a value it can't use, and says which one.

| Setting | Default | Meaning |
|---|---|---|
| `STOP_COMMAND` | empty | Stops the server. Empty: the updater asks you to stop it |
| `START_COMMAND` | empty | Starts the server. Empty: the updater tells you to start it |
| `CONSOLE_COMMAND` | empty | Sends one line to the server's console (used to warn the players). Empty: no warning |
| `WARN_SECONDS` | `60` | How long the players are warned before the server stops |
| `BACKUP_DIR` | `cosmiocraft/backups` | Where backups go: a folder inside the server folder, or a full path |
| `KEEP_BACKUPS` | `3` | How many updates' backups to keep: at least 1, since `--rollback` uses the newest |
| `BACKUP_WORLD` | `yes` | `yes` or `no`: whether each backup also gets a copy of the world |
| `START_TIMEOUT` | `900` | Seconds to wait for the server to finish starting before the update is undone |

With a system service, `<service>-update` does the stopping, starting and warning, and the first three stay empty.
A server run some other way (screen, tmux, a hosting panel) works too: set them to the commands that stop it, start
it, and send it a console command (the updater adds the console line as one more argument). They run in the server
folder, as the account that runs the updater (on Windows, with `cmd.exe`).

## Settings the pack sets in mods' configs

A few mod settings matter to the whole pack, so the updater sets them in the server folder. They are listed under
`server` in [`pack/settings.json`](../pack/settings.json). For example, Open Parties and Claims gets
`primaryPartySystem = "ftb_teams"` in `config/openpartiesandclaims-server.toml`, so that one FTB Teams party shares
both land claims and quest progress.

A value you change yourself is kept: the updater only sets a value that is missing, or that is still what the pack
last set. When it leaves one of yours alone, it says so ("Kept the server's own setting").

## Backups and restoring

Each update's backup folder (`cosmiocraft/backups/cosmiocraft-<date>_<time>`) holds what that update replaced and, by
default, a copy of the world. The updater keeps the newest `KEEP_BACKUPS` of them. They are there to undo an update,
not to stand in for regular backups: they are made only when an update runs, and old ones are deleted. Back up the
world on a schedule as well, for example a nightly copy of the world folder, made while the server is stopped or
after `save-off` and `save-all flush` in the console (then `save-on`).

### Restoring the world

Stop the server, then, in the server folder (the world folder is `world` unless `level-name` in `server.properties`
names another):

```sh
mv world world-before-restore
tar xzf cosmiocraft/backups/cosmiocraft-<date>_<time>/world.tar.gz
```

With a system service, run both commands as the service's account (as root: `runuser -u <account> -- <command>`), so
that the files belong to it. On Windows, the same `tar` command works in a command prompt; a backup made without
`tar.exe` is a `world.zip` instead. Start the server, and once the world looks right, delete `world-before-restore`.

## Files

| Path | What it is |
|---|---|
| `update.sh` / `update.bat` | Runs the installed release's updater (without a system service) |
| `/usr/local/sbin/<service>-update` | Runs the updater, as root, for a server with a system service |
| `/usr/local/sbin/<service>-console` | Sends one command to the server's console (with a service the installer made) |
| `cosmiocraft/settings.conf` | The updater's settings |
| `cosmiocraft/release/` | The installed release: its scripts and lists |
| `cosmiocraft/state` | The installed version, NeoForge's version, the pack's mods, and the settings the pack set |
| `cosmiocraft/backups/` | One folder per update, with everything it replaced |
| `user_jvm_args.txt` | The server's memory and Java settings |
| `config/ftbquests/quests/` | The quest book. A release that changes it replaces it, so edit quests in this repository ([quests.md](quests.md)), not in game. FTB Quests saves the book back in its own layout after a start; that is expected, and doesn't make the updater replace it |

## Removing a server

Stop the server first.

- **With a system service**, as root:

  ```sh
  systemctl disable --now <service>.service <service>.socket
  rm /etc/systemd/system/<service>.service /etc/systemd/system/<service>.socket
  rm /usr/local/sbin/<service>-update /usr/local/sbin/<service>-console
  systemctl daemon-reload
  ```

  Remove an update timer the same way, if you made one. Then delete the server folder, and the account if the
  installer created it (`userdel <account>`).
- **Without a service**, delete the server folder. On Windows, also remove any firewall rule you added for Java.
