# Server Files

CosmioCraft server tools talks to the server's dashboard and to the CosmioCraft app through files and through the
status ping. It never opens a port, never calls a web address and never looks anything up in DNS. This page lists
every file it reads and writes, every event and every field.

## Where the Files Are

| File | Written By | Read By | What It Holds |
|---|---|---|---|
| `<server>/cosmiocraft/server-mod/events-YYYY-MM-DD.jsonl` | the mod (appends) | the dashboard | One event per line, one file per day |
| `<server>/cosmiocraft/server-mod/state.json` | the mod, every 10 s | the dashboard | The server's state now |
| `<server>/cosmiocraft/server-mod/rules.json` | the mod, when a rule changes | the dashboard | Every game rule, its value and its default |
| `<server>/cosmiocraft/server-mod/addresses.json` | the mod | the mod | Each player name's addresses |
| `<server>/cosmiocraft/server-mod/control.json` | the dashboard | the mod, every 5 s | A planned restart, the warning before a stop or restart, the maintenance flag and the next scheduled backup |
| `<server>/cosmiocraft/server-mod/requests/<id>.json` | the mod | the dashboard, every second | A /cosmiocraft command for the dashboard |
| `<server>/cosmiocraft/dashboard/answers/<id>-<n>.json` | the dashboard | the mod, every second | The dashboard's answers to a command |
| `<server>/cosmiocraft/dashboard/running.json` | the dashboard, every 5 s | the mod, every 5 s | That the dashboard runs, and the backups' names |
| `<server>/cosmiocraft/release/pack/release.json` | the pack updater | the mod, every 5 s | The pack version (`"version"`) |
| `<server>/cosmiocraft/lock` | the pack updater | the mod | While it exists, Chunky's tasks are left alone |
| `<world>/cosmiocraft/world.json` | the mod, once | anyone | The world's birth certificate |
| `<world>/cosmiocraft/records.json` | the mod | the mod, anyone | Server firsts and quest chapter completions |
| `<world>/cosmiocraft/works.json` | the mod | the mod, anyone | When each Common Works goal passed each threshold |
| `<world>/cosmiocraft/week.json` | the mod | the mod | This week's quests and the parties that have done them |
| `<world>/cosmiocraft/players.json` | the mod | the mod | When each player last left |

`<server>` is the server's folder (the game directory) and `<world>` is the world folder (`level-name` in
server.properties). The world records travel with the world when it is copied or backed up.

## Rules All Files Follow

- UTF-8, JSON. Event files have one compact JSON object per line; the other files are indented.
- Every object at the top of a file, and every event, has `"v"`: the major version of its format, now 1.
- Times are ISO-8601 with milliseconds and the server's UTC offset, for example `2026-12-10T14:03:22.418-03:00`.
  `restartAt`, `warning.at` and `backupAt` in control.json and `restartAt` in the ping are the exception: Unix time in
  seconds.
  The command files have Unix time in milliseconds (`time`, `at`), as the dashboard counts it.
- A field whose value is unknown is written as `null`, not left out.
- Player addresses are written as the server sees them, without port. A connection inside the same process (a
  GameTest or a single-player world) has the address `local`.

### Versioning

- A new field, a new event type or a new value of an existing code field (`reason`, `account`) is an addition: `v`
  stays the same. Readers ignore fields and event types they do not know.
- A field that changes meaning, changes type or disappears raises `v`. A reader that finds a `v` it does not know
  skips that event or file.
- The mod applies the same rule to itself: a records, works, players or addresses file with a `v` it does not know
  (for example, written by a newer version of the mod) is left untouched, never overwritten, and the log says so.
- A damaged one of those files (not a JSON object, empty after a power loss, or with a value of the wrong type) is
  moved aside as `<name>.damaged`, the log says so, and the mod writes the file afresh with what it could read. A
  damaged addresses.json therefore starts an empty history: with the hold on, each offline name waits for an
  approval once more.

### How the Files Are Written

- One background thread (the writer) does every file read and write while the server runs; the server thread and
  the network threads only hand it small copies. Its queue holds 4096 tasks; when it is full a task is dropped and
  counted (`writer.dropped` in state.json) instead of making the game wait.
- The mod reads the world's records once while the server starts, before any player can join.
- state.json, rules.json and the world files are replaced whole: the writer writes `<name>.tmp`, makes sure it is on the
  disk, and moves it over the file in one step, so a reader never sees half a file and a power loss never leaves an
  empty one. A write the full queue dropped, or one that failed, is made again at the next flush.
- Event files are only appended to, and each line is flushed as it is written, so a reader can follow them while the
  server runs.
- While the dashboard has turned saving off (`save-off`, for a backup), the mod only appends events. It writes
  state.json, rules.json and the world files again once saving is back on, so during the pause state.json's `time` stops
  advancing while heartbeats keep arriving in the event file.
- Event files older than `eventDays` (60) days are deleted when a new day's file opens. Addresses unused for
  `addressDays` (90) days leave addresses.json.

## Events

Each line is `{"v":1,"time":"...","type":"...", ...fields}`. The fields of each type follow.

### Runs

| Type | When | Fields |
|---|---|---|
| `run-start` | The server has started | `run` (a new UUID for each start), `pack` (from release.json, or null), `mod` (this mod's version), `minecraft`, `neoforge`, `world` (world folder name), `pid`, `optionalMods` (installed ones among `ftbquests`, `ftbteams`, `chunky`) |
| `heartbeat` | Every 60 s while the server runs | `run`, `uptimeSeconds`, `players`, `meanMs` (mean milliseconds per tick, all dimensions) |
| `run-stop` | The server has stopped | `run`, `uptimeSeconds`, `clean` (false when the server stopped after a crash), `crashReport` (file name of the crash report written during the run, or null) |

A run that has a `run-start` but no `run-stop` ended without the game stopping (the process was ended, or the
machine stopped). The last `heartbeat` says roughly when.

### Players

| Type | When | Fields |
|---|---|---|
| `join` | A player has joined | `name`, `uuid`, `address`, `account`, `language` (the game's language, such as `es_ar`), `dimension` |
| `leave` | A player has left | `name`, `uuid`, `dimension`, `sessionSeconds` |
| `dimension` | A player changed dimension | `name`, `uuid`, `from`, `to` (dimension ids such as `minecraft:the_nether`) |

`account` is `microsoft` for a version 4 UUID (a Microsoft account), `offline` for a version 3 UUID (an offline
account, whose UUID comes from the name) and `unknown` otherwise. It is what the UUID says, not a proof: on a server
in offline mode anyone can claim any name.

### Connections

| Type | When | Fields |
|---|---|---|
| `refused` | The server refused a connection | `address`, `name` (null when the client never sent one), `uuid`, `account`, `phase` (`login` or `configuration`), `reason`, `text` (the game's or NeoForge's own text, in English; for `hold` and `throttled`, the text the client received), `language` (the client's language; null in the login phase, where the server does not know it yet), `channels` (network channels that did not match), `mods` (the mods behind those channels) |
| `throttle` | An address reached the refusal limit | `address`, `refusals` (the limit), `until` (end of the block) |
| `address-alert` | A known name tries to log in from an address it never used | `name`, `address`, `account`, `knownAddresses` (how many addresses the name has used) |
| `hold-approved` | An operator approved a held login | `name`, `address`, `by` (the operator's name; `Server` for the console, `Rcon` for RCON) |

`reason` is one of:

| Reason | Meaning | Counts for the Throttle |
|---|---|---|
| `no-neoforge` | A client without NeoForge, on a server that needs it | for an account Mojang did not verify |
| `channels` | A NeoForge client whose mods do not match the server's | for an account Mojang did not verify |
| `not-whitelisted` | The name is not on the whitelist | yes |
| `banned` | The name or the address is banned | yes |
| `unverified` | Mojang could not confirm the account (online mode) | yes |
| `incompatible` | Another protocol or NeoForge mismatch | yes |
| `protocol` | The client answered a query it was not sent | yes |
| `invalid-data` | The client sent player data the server could not use | yes |
| `other` | Anything else, such as a mod's own refusal | yes |
| `server-full` | The server is full | no |
| `timeout` | The login took too long, or the connection timed out | no |
| `duplicate` | The same player logged in again elsewhere | no |
| `auth-servers-down` | Mojang's sign-in servers did not answer | no |
| `throttled` | The throttle refused the address | no |
| `hold` | The hold refused the login until an operator approves it | no |

A refusal that does not count for the throttle is written at most once a minute for each reason and network (an IPv4
address, or an IPv6 /64), so a client that keeps trying, or keeps connecting and waiting, adds one line a minute.
A name the game would refuse (control characters, more than 16 characters) is never written: `name` is null.

For `no-neoforge` and `channels`, the player reads a text from this mod in their game's language instead of
NeoForge's: the pack version from release.json, what does not match (NeoForge, or the mods by name), and that the
CosmioCraft app installs the matching version. NeoForge's own list of failing channels, sent to a NeoForge client
just before, is unchanged.

### Milestones

| Type | When | Fields |
|---|---|---|
| `first-arrival` | The first player ever arrives in a dimension | `dimension`, `name`, `uuid` |
| `advancement` | A player earns an advancement in a namespace from `advancementNamespaces` (default `cosmiocraft`) | `id`, `title` (English), `name`, `uuid`, `first` (true for the first player to earn it) |
| `chapter` | A party completes an FTB Quests chapter | `chapter` (FTB's id, 16 hex digits), `title` (English when the quest book has an English title), `party` (`{"id","name"}`), `members` (members online at the time), `first` (true for the first party) |

The first arrival in the overworld is the first join; it is recorded but not announced. Advancements the game
does not announce either (tab roots, `announce_to_chat` false) are recorded the same way, without an announcement
and outside the "since the last session" line.

### The World

| Type | When | Fields |
|---|---|---|
| `world-certificate` | world.json has just been written | `name`, `seed` (a string), `seenCreation` |
| `works` | A Common Works goal passed a threshold | `goal`, `threshold`, `score`, `announced` (false for thresholds passed while the mod was not watching, and for all but the highest of several passed at once) |
| `countdown` | Players were told of a stop or restart a minute or more ahead | `kind` (`stop` or `restart`), `restartAt` (null for a stop), `minutes` (the time left, rounded), `players` |

### Health

| Type | When | Fields |
|---|---|---|
| `lag` | A dimension's mean tick time has stayed above `lagMilliseconds` (50) for `lagSeconds` (10) | `dimension`, `meanMs`, `worstMs` (worst tick in the lag so far), `seconds`, `players` |
| `lag-end` | That dimension is back below the threshold | `dimension`, `meanMs`, `worstMs` (worst tick in the whole lag), `seconds` (the lag's length), `players` |
| `join-time` | One second after a player has joined; its `time` is the join's | `name`, `uuid`, `loginMs` (how long the server thread took to finish the login: reading the player's files, building the player and placing it in the world; null when the start was not seen), `worstTickMs` (the longest tick from the one the join fell in until a second after it) |

The tick times are the ones NeoForge keeps for each dimension: the last 100 ticks, as `/neoforge tps` shows them.
A tick in `join-time` is the time from one tick's start to the next one's, 50 ms on a server that keeps up: no tick
runs while the game finishes a login, so a slow login shows as one long tick.

### Pregeneration (Chunky)

| Type | When | Fields |
|---|---|---|
| `pregen-paused` | A player joined; the mod paused Chunky's running tasks. While the pack updater's lock exists, once it is gone | `worlds` (dimension ids), `players` |
| `pregen-continued` | The last player left; the mod continued the tasks it paused. While the pack updater's lock exists, once it is gone | `worlds` |
| `pregen-progress` | At most once a minute per task | `world`, `chunks`, `percent`, `rate` (chunks per second), `etaSeconds` |
| `pregen-done` | A task finished | the same fields as `pregen-progress` |

The mod continues only tasks it paused itself. While `<server>/cosmiocraft/lock` exists it neither pauses nor
continues anything.

## state.json

Rewritten every 10 s, and a last time when the server stops (then `stopped` is set).

```json
{
  "v": 1,
  "time": "2026-12-10T14:03:22.418-03:00",
  "run": "5b0c3f7e-...",
  "started": "2026-12-10T12:00:01.002-03:00",
  "heartbeat": "2026-12-10T14:03:01.010-03:00",
  "pack": "1.4.0",
  "mod": "0.1.0",
  "minecraft": "1.21.1",
  "neoforge": "21.1.267",
  "world": {"name": "world", "day": 12, "timeOfDay": 3002, "gameTime": 291002},
  "tick": {"meanMs": 11.2, "worstMs": 48.0},
  "dimensions": [
    {"id": "minecraft:overworld", "meanMs": 9.1, "worstMs": 31.5, "lagging": false, "chunks": 841,
     "entities": 312, "blockEntities": 57, "players": 2}
  ],
  "players": [
    {"name": "Steve", "uuid": "...", "account": "microsoft", "language": "en_us", "address": "203.0.113.10",
     "dimension": "minecraft:overworld", "x": 120.5, "y": 72.0, "z": -48.3, "joined": "2026-12-10T13:10:00.000-03:00"}
  ],
  "works": {"bridge": 260},
  "control": {"restartAt": 1765400000, "maintenance": false, "warning": {"kind": "restart", "at": 1765400004}},
  "pregen": {"chunky": true, "updateLock": false, "pausedByMod": [],
             "tasks": {"minecraft:overworld": {"chunks": 1200, "percent": 46.9, "rate": 80.0, "etaSeconds": 17,
                                               "complete": false, "time": "..."}}},
  "connections": {"throttled": [{"address": "203.0.113.77", "until": "..."}],
                  "held": [{"name": "Alex", "address": "203.0.113.5", "time": "..."}], "holdEnabled": false},
  "savingPaused": false,
  "writer": {"pending": 0, "dropped": 0}
}
```

- `world.day` is the overworld's day count (day time divided by 24000), so the first day is 0. `world.timeOfDay` is
  the ticks into that day, as `/time query daytime` gives them: 0 is six in the morning, 6000 noon.
- `tick` covers the whole server; `dimensions` gives each dimension's own times. `blockEntities` counts the block
  entities the dimension ticks.
- `works` has the score of every fake holder `#<goal>` on the `cc_works` objective.
- `control` is the control.json the mod last read (below); `warning` is there only while a stop or restart is under way,
  and `backupAt` only while the dashboard names a scheduled backup ahead.
- `pregen.tasks` holds the latest progress Chunky reported for each world since the server started.
- `connections.held` lists logins the hold refused in the last 24 hours that no operator approved yet.
- A state.json whose `time` is more than a minute old means the server is stopped, frozen or saving is paused
  (heartbeats still arriving in the event file mean saving is paused).
- `savingPaused` is true only in the last state written when the server stops while saving is off, because
  state.json is not rewritten during the pause.

## rules.json

Every game rule registered on the server, those of mods included. The mod writes it when the server has started and
within a second of a change, whether the rule was set by a command, the dashboard or another mod.

```json
{
  "v": 1,
  "time": "2026-12-14T21:40:07.112-03:00",
  "run": "5f0d3c1e-9b1c-4e53-8d55-0c6f1c3f8f55",
  "rules": [
    { "name": "keepInventory", "kind": "bool", "value": "true", "default": "false" }
  ]
}
```

`run` is the run in state.json: the values are the ones in use while both name the same run. `kind` is `bool`,
`number` or `other`. `value` and `default` are text, as the `gamerule` command takes them.

## control.json

The dashboard writes it; the mod reads it every 5 s. A missing or unreadable file, or another `v`, means no restart
planned and no maintenance.

```json
{"v": 1, "restartAt": 1765400000, "maintenance": false, "warning": {"kind": "restart", "at": 1765400004},
 "backupAt": 1765411200}
```

- `restartAt`: when the dashboard will restart the server as planned, in Unix seconds, or null. It puts the time in
  the ping. It never restarts the server.
- `warning`: present while the dashboard warns the players before a stop or restart (its WARN_SECONDS): `kind` is
  `stop` or `restart`, `at` when it happens. A planned restart begins with such a warning, a few seconds after the
  plan's own time minus WARN_SECONDS, so for a moment both are there; the mod takes them as one restart.
- `maintenance`: shown in the ping, so the app can say the server is in maintenance.
- `backupAt`: when the dashboard's schedule makes the next backup, in Unix seconds. The field is left out without a
  schedule and while a backup is due or under way; the dashboard looks every 30 seconds and writes the file only when
  the time changed.

The mod hands the two times ahead, `restartAt` (a restart under way, else the planned one) and `backupAt`, to the mod
`cosmiocraft` on the same server, which sends each player how many seconds are left with its message of the server's
tick times, every 5 seconds; the pause menu of the player's game shows the one that comes first
([mods/README.md](../../README.md)). The two mods share no code for it: at the server's start this mod sends the other
one the InterModComms message `schedule`, a `Supplier` of a `Map` with `restart_at` and `backup_at`, and a server
without either mod goes without the lines.

The mod counts down to the warning, else to the planned restart: a title and a chat line to every player, in each
player's language, 10 and 5 minutes, 1 minute, 30 and 10 seconds before. A stop or restart first seen less than ten
minutes ahead, between those marks, is shown at once with the time left. When it leaves the file before its time,
after the players were told, they read that it was called off. Notices a minute or more ahead are also `countdown`
events (`kind`, `restartAt`, `minutes`, `players`). The dashboard skips its own English chat warning while state.json
is fresh and from this mod 0.2.0 or later.

## The Status Ping

The server's status answer (what the multiplayer list and the app read) gets one more object:

```json
"cosmiocraft": {"v": 1, "pack": "1.4.0", "restartAt": 1765400000, "maintenance": false, "day": 12}
```

`pack` comes from release.json, `restartAt` (a restart under way, else the planned one) and `maintenance` from
control.json, `day` from the overworld. Unknown values are null. Everything else in the answer is NeoForge's, unchanged.
Anyone who can reach the port can read it, so it holds nothing private. If the object cannot be added (the server has
not started yet, or the answer would get too long), the server answers without it.

With `milestones.shareInStatus` on (it is off at first), the object has one more key, `milestones`, which the
CosmioCraft app shows on Home:

```json
"milestones": {
  "dimensions": [{"id": "northstar:moon", "name": "Alder", "time": 1765400000}],
  "advancements": [{"id": "cosmiocraft:liftoff", "title": "Liftoff", "name": "Alder", "time": 1765400000}],
  "chapters": [{"id": "1A2B", "title": "Getting Started", "party": "The Orchard", "time": 1765400000}],
  "works": [{"goal": "moon_base", "score": 1240, "next": 2500}]
}
```

The three lists hold the six newest firsts of each kind, newest first: the first player in a dimension (not the
overworld, which is the first join), the first earner of a recorded advancement and the first party to complete a quest
chapter, with times in Unix seconds. `works` holds up to eight Common Works goals with the score and the next threshold,
null when every one is passed. The firsts name players and parties to anyone who can reach the port, which is why the
server's operator turns this on; no ids of players or parties and no party members are in it. An answer that would get
too long with the milestones is sent without them, with the rest of the object.

## addresses.json

```json
{"v": 1, "names": {"steve": {"name": "Steve", "addresses": {
  "203.0.113.10": {"first": "...", "last": "...", "joins": 14, "approved": false}}}}}
```

Names are keyed in lower case. An address is added when a player joins from it, or when an operator approves it with
`/cosmiocraft approve`. With EasyAuth the join counts once the player has signed in: EasyAuth asks for the password
after the join, so a player who leaves or is kicked before giving it adds no address. When someone tries to log in with
a known name from an address the name never used, the mod writes an `address-alert` event and a log line, and, if
`alertOperators` is on, sends one chat line to each online operator in the operator's language. The same name alerts
again from the same network (an IPv4 address, or an IPv6 /64) after 10 minutes at the earliest, and the chat line comes
at most once in 10 minutes for each name, however many networks the attempts come from.

## world.json

Written once, the first time the server starts a world with this mod; never changed after.

```json
{
  "v": 1,
  "name": "world",
  "levelName": "world",
  "seed": "-4172144997902289642",
  "spawn": {"x": 120, "y": 72, "z": -48, "angle": 0.0, "fromSettings": true},
  "spawnBiome": "minecraft:plains",
  "created": "2026-12-10T12:00:05.120-03:00",
  "recorded": "2026-12-10T12:00:05.120-03:00",
  "seenCreation": true,
  "pack": "1.4.0",
  "minecraft": "1.21.1",
  "neoforge": "21.1.267",
  "modsSha256": "9f2c...",
  "mods": [{"id": "minecraft", "version": "1.21.1"}],
  "gameRules": {"keepInventory": "true"},
  "appliedGameRules": ["keepInventory=true"]
}
```

- `seenCreation` is true when the mod saw the world being created; then `created` is that time and the game rules
  from the `gameRules` setting were applied (`appliedGameRules`). For a world that existed before the mod, `created`
  is null and `recorded` says when the certificate was written.
- `spawn.fromSettings` is true when the `spawn` setting placed the spawn.
- `modsSha256` is the SHA-256 of the sorted lines `<mod id> <version>` of all loaded mods, one per line, so two
  servers with the same mods have the same hash.
- `gameRules` has every game rule's value when the certificate was written.

## records.json, works.json and players.json

```json
{"v": 1,
 "dimensions": {"minecraft:the_nether": {"name": "Steve", "uuid": "...", "time": "..."}},
 "advancements": {"cosmiocraft:liftoff": {"title": "Liftoff", "name": "Alex", "uuid": "...", "time": "..."}},
 "chapters": [{"chapter": "1A2B3C4D5E6F7081", "title": "Basics", "party": {"id": "...", "name": "Builders"},
               "members": ["Alex", "Steve"], "time": "...", "first": true}]}
```

```json
{"v": 1, "goals": {"bridge": {"reached": {"100": "...", "250": "..."}}}}
```

```json
{"v": 1, "players": {"<uuid>": {"name": "Steve", "lastLeave": "..."}}}
```

players.json gives the "since the last session" line: when a player joins, one chat line in their language lists
up to three firsts and chapter completions since they last left.

## week.json

```json
{"v": 1, "week": "2026-12-28",
 "picks": {"REMATCH": "1A2B3C4D5E6F7081", "HUNT": "...", "DELIVERY": "..."}, "before": {"HUNT": "..."},
 "done": {"1A2B3C4D5E6F7081": ["<party id>"]}, "told": {"<player id>": "2026-12-30"}}
```

This week's quests, with FTB Quests: a boss rematch, a hunt and a delivery (a supply run or a Common Works hand-in) out
of the quest book's repeatable quests. A week is named by its Monday, in the server's time zone. A quest is picked only
when some party has done what it needs, so on a new server a kind stays empty until then; the mod looks once a minute.
`before` has last week's quests, which are not picked again while there is another. The first time a party finishes one,
each of its players online gets the levels of `week.extraLevels` and a line in the chat. A player is told what the
party has left at the first join of a day (`told`) and by `/cosmiocraft week`, the one `/cosmiocraft` command that every
player can use. The chapters are named by their keys in `pack/quests` (`WeekPicks.Kind`).

## Settings

`<server>/config/cosmiocraft_server-common.toml` (COMMON settings, read by the server only):

| Setting | Default | What It Does |
|---|---|---|
| `logOptionalModEvents` | false | Logs each event from FTB Quests and Chunky |
| `files.eventDays` | 60 | Days of event files to keep |
| `files.addressDays` | 90 | Days an unused address stays in addresses.json |
| `connections.alertOperators` | true | Chat line to online operators for an `address-alert` |
| `connections.throttle` | true | Turns the throttle on |
| `connections.throttleRefusals` | 5 | Refusals that start the throttle |
| `connections.throttleWindowMinutes` | 10 | Minutes in which those refusals count |
| `connections.throttleBlockMinutes` | 15 | Minutes the throttle refuses the address |
| `connections.throttleExempt` | [] | Addresses the throttle never refuses (a proxy's) |
| `connections.hold` | false | Holds a whitelisted offline-account name arriving from an address it never joined from until `/cosmiocraft approve <name> [<address>]` |
| `newWorld.gameRules` | ["keepInventory=true", "playersSleepingPercentage=1"] | Game rules set when the world is created: items are kept at death, and one player in bed skips the night |
| `newWorld.spawn` | "" | The new world's spawn as `x,y,z`; empty lets the game choose |
| `milestones.announceFirsts` | true | Announces server firsts in chat |
| `milestones.advancementNamespaces` | ["cosmiocraft"] | Advancement namespaces whose first earners are recorded |
| `milestones.shareInStatus` | false | Adds the newest firsts, by name, and the Common Works scores to the status ping, where the app shows them on Home; anyone who can reach the port can read them |
| `commonWorks.thresholds` | [100, 250, 500, 1000, 2500] | Thresholds of every goal |
| `commonWorks.goalThresholds` | [] | Thresholds of single goals, as `goal=50,100,200` |
| `week.enabled` | true | Picks this week's quests and tells the players |
| `week.extraLevels` | 5 | Levels for each player of a party online when it first finishes one of them |
| `pregeneration.pauseWhilePlayersOnline` | true | Pauses Chunky while players are online |
| `health.lagMilliseconds` | 50 | Mean milliseconds per tick above which a dimension lags |
| `health.lagSeconds` | 10 | Seconds of lag before a `lag` event |

The throttle and the hold live in memory: nothing goes to banned-ips.json, and a restart forgets them. The hold adds
a check and changes nothing else; EasyAuth and online mode work as before. The hold keeps each address a name tried
apart (up to 8 for a name), and tells the operators once for each name and address in 10 minutes, with the address
and the command that lets it in.

## The Commands

`/cosmiocraft` is for operators (permission level 3), in game, on the server console and over RCON. Alone, or with
`help`, it lists its subcommands.

| Command | What It Does |
|---|---|
| `status` | The pack version, players online, the mean tick time, a warning under way, the planned restart and the maintenance flag; then, from the dashboard, a stop or restart under way, the newest and next backup, and a newer or waiting pack version |
| `restart` | Restarts the server after the warning |
| `restart in <time>` | Plans a restart: `30m`, `2h`, `1h30m`, `1d`, or a plain number of minutes |
| `restart at <HH:MM>` | Plans a restart for the next time the clock shows it (24-hour, the server's time zone) |
| `restart cancel` | Calls off a restart under way, else the planned one |
| `stop`, `stop cancel` | Stops the server after the warning; calls the stop off |
| `backup` | Backs the world up; answers when it begins and when it ends |
| `backups` | The ten newest backups, the updater's included |
| `keep <backup>`, `unkeep <backup>` | Keeps a backup from automatic cleanup, or no longer |
| `restore <backup>` | Says what restoring it does; `restore <backup> confirm` restores it (the World page's restore, without the settings) |
| `maintenance on`, `maintenance off` | The maintenance flag |
| `settings reload` | Reads `server.properties` again and puts its changes to use without a restart: PvP, difficulty, game mode, player limit, flying, idle time, spawn protection, the Nether, command blocks, view, simulation and entity distances, and hidden player names. Settings the game looks up each time it needs them, such as `op-permission-level`, `log-ips` and `rate-limit`, take effect too, without being named in the answer; everything else in the file waits for a start. The dashboard sends it after changing a setting |
| `update` | The installed, newest and waiting pack versions, and the update command |
| `logbook [count]` | The dashboard's latest actions (10, at most 50), in English as recorded |
| `approve <name> [<address>]` | Lets a login the hold refused for that name in the last 24 hours join from its address, and adds the address to the name's history. The address is needed when the name was held from more than one; the dashboard always names it |

Backup names complete from the dashboard's list. `approve`, `settings reload` and the first part of `status` are the
mod's own; every other command is the dashboard's work, passed to it in files:

1. The mod writes `<server>/cosmiocraft/server-mod/requests/<id>.json`, where the id is a random UUID:

   ```json
   {"v": 1, "id": "…", "time": 1765400000000, "action": "restart", "args": {"when": "at", "at": 1765407200000},
    "source": {"via": "game", "name": "Steve"}}
   ```

   `via` is `game` (with the operator's `name`), `console` or `rcon`. `args` by action: restart and stop `when`
   (`now`, `at` with `at` in ms, or `cancel`); keep, unkeep and restore `name` (restore also `confirm`);
   maintenance `on`; logbook `count`.
2. The dashboard takes requests younger than eight seconds, at most a second after they appear, and runs them one at a
   time in the order of their `time`, with the same code, refusals and records as its pages. Its logbook records
   `via` and `by` in place of an address.
3. It answers in `<server>/cosmiocraft/dashboard/answers/<id>-<n>.json`, numbered from 1:

   ```json
   {"v": 1, "id": "…", "n": 1, "time": 1765400000500, "final": true, "ok": true,
    "lines": [{"key": "restart.planned", "values": ["2026-12-14 04:00"]}]}
   ```

   Each line is a text key (`cosmiocraft_server.answer.<key>` in the mod's language files) and its values. A refusal
   has `"ok": false` and `"problem": {"error": "<English>", "code": "<code>", "args": {}}`, which the mod words in the
   asker's language when it knows the code. A backup answers when it begins (`final` false) and when it ends.
4. The mod passes each answer on, in order: to the operator who asked, while online, else to the server log (where
   the console and the dashboard's Console page show it). It deletes the request after the final answer, or when no
   answer came within 10 seconds, or when the dashboard stops before a begun job ends. The dashboard deletes answers
   after ten minutes.

`<server>/cosmiocraft/dashboard/running.json`, rewritten every 5 s while the dashboard runs and deleted when it stops,
says that it runs: `{"v": 1, "time": <ms>, "pid": 4242, "backups": ["…"], "warnSeconds": 60}`. When it is older
than 20 seconds, the commands that need the dashboard are refused at once. At its start the mod deletes requests
left from an earlier run.

### The Choices for a Typed Command

`/cosmiocraft choices <text>|` is the dashboard's question while a command is typed on its Console page: what the
game offers at the end of the text. It is for the console and RCON alone (permission level 4 and no player), it is
not in the list that `help` shows, and nothing of the text is run. The `|` ends the text, since RCON and the console
drop the spaces at the end of a line and a space there changes the choices; without it the answer is "The text ends
with |.". The answer is one line of JSON:

```json
{"format": 1, "start": 9, "end": 9, "total": 4, "hints": [],
 "choices": [["adventure"], ["creative"], ["spectator"], ["survival"]]}
```

| Field | Meaning |
|---|---|
| `format` | 1. A reader takes no other number |
| `start`, `end` | The part of the text a choice replaces, counted in characters from the start of the text |
| `choices` | Up to 100 choices in the game's order, each its text and, where the game has one, a note (`["@a", "All players"]`) |
| `total` | How many choices the game has; more than the list holds when it is cut |
| `hints` | Up to six arguments that can follow where nothing is left to choose, as the game's chat words them (`<targets> [<reason>]`) |
| `fault` | Only where the text fits no command: the game's own words, such as "Unknown or incomplete command" |

The answer comes from the server's command tree (`control/CommandChoices`), so it covers the game's commands and
every mod's, with the console's rights. The mod waits 250 ms for choices that a command works out later and answers
without them after that; the line stays under 3,200 characters, with fewer choices when they are long.

## Common Works

The mod makes sure the scoreboard objective `cc_works` exists (a dummy objective titled "Common Works"; the
CosmioCraft mod translates the title in players' games through the key `cosmiocraft.common_works`). Every fake
holder whose name starts with `#` is a goal: quest rewards add to it with commands such as
`scoreboard players add #bridge cc_works 10`. When a goal passes one of its thresholds, every online player gets one
chat line in their language, works.json records the time and a `works` event is written. Thresholds passed while the
mod was not running are recorded at the next start without an announcement.
