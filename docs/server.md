# Server guide

Each release can install a CosmioCraft server and keep it up to date: the right NeoForge, every server-side mod
(checked against its SHA-512), the quest book, and a starting `server.properties`. Your world, settings, whitelist
and any mods you add yourself are yours; updates leave them alone.

## Requirements

- **Java 25** or newer (one of the server mods needs it). On Linux, your distribution's `openjdk-25` package, or
  [Eclipse Temurin](https://adoptium.net/temurin/releases/?version=25); on Windows, Temurin's JRE `.msi`.
- **Memory:** 6 to 8 GB for the server itself is plenty for a group of friends, plus 2 GB for the system.
- **Linux:** bash, curl or wget, tar, and `sha256sum` or `shasum`. **Windows:** Windows 10 or 11.
- **Ports:** TCP **25565** for the game and UDP **24454** for Simple Voice Chat, open in the firewall and forwarded
  on your router if players join from outside your network.

## Installing

### Linux

Download `CosmioCraft-<version>.tar.gz` from the
[latest release](https://github.com/cosmiobeans/cosmiocraft-modpack/releases/latest), then:

```sh
tar xzf CosmioCraft-<version>.tar.gz
bash CosmioCraft/server/install.sh
```

From a Windows PC you can do the same through the menu: **8, Install a server**, then *On a Linux machine, over
SSH*. It signs in with your own SSH password or key, downloads and checks the release there, and runs the installer.

The installer asks for:

1. **A folder** for the server (default `~/cosmiocraft-server`, or `/srv/cosmiocraft-server` as root). A folder that
   already holds a server is adopted: its world, settings and extra mods are kept, and the pack takes over its mod
   list.
2. **Mojang's EULA** (<https://aka.ms/MinecraftEULA>): a server can't run without agreeing to it.
3. **Memory** for the server, with a suggestion for the machine.
4. **Whitelist:** whether only players you add can join.
5. **A systemd service** (when run as root): its name and the account it runs as (it can create one), or a service
   that already runs this folder's server. With a service, the server starts at boot and runs as that account, only
   able to write to its own folder. Two commands for root go in `/usr/local/sbin`: `<service>-update` and
   `<service>-console`.

Nothing changes until the last question is answered. Then it installs NeoForge and the mods, and can start the
server. The first start makes the world, which takes a few minutes.

### Windows

Choose **8, Install a server**, then *On this PC*, in the CosmioCraft menu, or run
`powershell -ExecutionPolicy Bypass -File server\update.ps1 -Install` from an unzipped release. It asks the same
questions, except the service: instead it can start the server in its own window after each update.

## Updating

In the server folder:

```sh
./update.sh              # update to the newest release (asks before it stops the server)
./update.sh --check      # show what would change, and change nothing
./update.sh --version 1.2.0   # update, or go back, to that release
./update.sh --rollback   # undo the last update
./update.sh --yes        # don't ask anything, for timers and scripts
./update.sh --from FILE  # use a release .tar.gz already on this machine
```

With a system service, run `<service>-update` as root instead, with the same options (`cosmiocraft-update --check`).
On Windows the same options are on `update.bat` (`update.bat -Check`, `-Version 1.2.0`, `-Rollback`, `-Yes`).

The updater never runs as root in a folder that another account owns. That account (the one the server runs as)
can change the updater's own files there, so a server that was ever taken over could otherwise get root at the next
update. `<service>-update` runs the update as the service's account, and does only three things as root when the
update asks: stop the service, start it, and send the players a `say` message.

An update:

1. downloads the release and checks it against the release's `SHA256SUMS`;
2. works out what changes: mods added, replaced or removed, NeoForge, the quest book. Mods you added yourself are
   never removed (it lists them, since players' games won't have them);
3. downloads every new mod and checks its SHA-512, before anything is stopped;
4. warns the players over the console, waits, and stops the server;
5. backs up everything it is about to replace (and, by default, the world) in `cosmiocraft/backups/`;
6. puts the new files in, starts the server, and watches its log until it has started. If it doesn't start, the
   update is undone and the old version started again.

`--rollback` puts back the mods, NeoForge's start files and the quest book from the last update's backup. It doesn't put back the
world: a copy of it from before the update is in that backup's `world.tar.gz`, to restore by hand if you need it.

Players need the same release as the server. Tell them to update in the CosmioCraft menu when the server is updated;
the menu offers it when they open it.

### Automatic updates

With a systemd service, a timer can run the update at a quiet hour:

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

Then `systemctl enable --now cosmiocraft-update.timer`.

## Settings

`cosmiocraft/settings.conf` in the server folder holds the updater's settings, one `NAME=value` per line. The
installer fills it in; edit it to change how the server is stopped and started or how backups are kept.

| Setting | Default | Meaning |
|---|---|---|
| `STOP_COMMAND` | empty | Stops the server. Empty: the updater asks you to stop it |
| `START_COMMAND` | empty | Starts the server. Empty: the updater tells you to start it |
| `CONSOLE_COMMAND` | empty | Sends one line to the server's console (used to warn players). Empty: no warning |
| `WARN_SECONDS` | `60` | How long players are warned before the server stops |
| `BACKUP_DIR` | `cosmiocraft/backups` | Where backups go: a folder inside the server folder, or a full path |
| `KEEP_BACKUPS` | `3` | How many updates' backups to keep |
| `BACKUP_WORLD` | `yes` | Whether each backup also gets a copy of the world |
| `START_TIMEOUT` | `900` | Seconds to wait for the server to finish starting before the update is undone |

With a system service, `<service>-update` does those three jobs, and they stay empty. A server managed some other way
(screen, tmux, a panel) works too: set them to whatever stops it, starts it and sends a console command (the line is
passed as the command's arguments). They run as the account that runs the updater.

## Running it

| Task | Command |
|---|---|
| Start, stop, restart | `systemctl start <service>` / `stop` / `restart` |
| Follow the log | `journalctl -u <service> -f`, or `logs/latest.log` |
| Console command | `<service>-console <command>`, for example `cosmiocraft-console whitelist add Steve` |
| Make someone an operator | `<service>-console op <name>` |
| Pre-generate the world | `<service>-console chunky radius 3000`, then `chunky start` (Chunky; makes exploring smoother) |
| Profile lag | `<service>-console spark profiler start`, then `spark profiler stop` after a few minutes (spark) |

The quest book is installed in `config/ftbquests/quests/` and replaced whenever a release changes it, so edit quests
in this repository (see [quests.md](quests.md)), not in game. (FTB Quests saves the book back in its own layout after
a start; that is expected, and doesn't make the updater replace it.)

## Files

| Path | What it is |
|---|---|
| `update.sh` / `update.bat` | Runs the updater of the installed release (without a system service) |
| `/usr/local/sbin/<service>-update` | Runs the updater as the service's account (with a system service; as root) |
| `/usr/local/sbin/<service>-console` | Sends a console command (with a system service made by the installer) |
| `cosmiocraft/settings.conf` | The updater's settings |
| `cosmiocraft/release/` | The installed release (its scripts and lists) |
| `cosmiocraft/state` | The installed version and the mods that came from the pack |
| `cosmiocraft/backups/` | One folder per update, with everything it replaced |
| `user_jvm_args.txt` | The server's memory and Java settings |
