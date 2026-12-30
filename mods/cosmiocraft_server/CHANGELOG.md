# Changelog

## 0.3.12

- A join and its timing have the same time in the event files (`join` and `join-time`): both use the moment of the join.
  They read the clock one after the other before and could be a millisecond apart.

## 0.3.11

- Three quests of the week, with FTB Quests (`world/WeekPicks`, `world/WeekQuests`): every Monday a boss rematch, a hunt
  and a delivery out of the quest book's repeatable quests that some party can already do. The first time a party
  finishes one, its players online get extra levels and a line in the chat. The first join of a day names those that are
  left, and `/cosmiocraft week`, open to every player, does at any time. `week.json` in the world's `cosmiocraft` folder
  has the picks and what is done ([docs/server-files.md](docs/server-files.md), "week.json"); `enabled` and
  `extraLevels` under `[week]` in `config/cosmiocraft_server-common.toml` change them.
- The answer of `/cosmiocraft choices` leaves out a word that the console may not use (`CommandChoices`).

## 0.3.10

- The mod reads the next scheduled backup, `backupAt`, beside the planned restart from `control.json`
  ([docs/server-files.md](docs/server-files.md), "control.json"), and hands both times to the CosmioCraft mod on the
  same server (InterModComms, `schedule`). That mod sends players' games the time until each, and their pause menu shows
  it from the CosmioCraft mod 0.2.28 on.

## 0.3.9

- The server can share its milestones in its status answer. With `shareInStatus = true` under `[milestones]` in
  `config/cosmiocraft_server-common.toml`, the `cosmiocraft` object of the answer gets `milestones`: the six newest
  firsts of each kind (the first player in a dimension, the first earner of an advancement, the first party to complete
  a quest chapter), newest first, and the eight Common Works goals with their scores and next thresholds
  ([docs/server-files.md](docs/server-files.md), "The Status Ping"). The setting is off at first: the answer is public
  and the firsts name players and parties. No ids and no party members are in it, and an answer that would get too long
  with the milestones is sent without them. The CosmioCraft app shows them on Home from version 0.7.18 on.

## 0.3.8

- The console can ask what the game offers for a command as far as it is typed: `/cosmiocraft choices <text>|`
  answers one line of JSON with the choices at the end of the text, as the game's chat shows them above its line,
  the arguments that can follow and the fault where the text fits no command. The answer comes from the game's own
  commands, so it covers every mod's; nothing of the text is run. The dashboard's Console page asks it over RCON
  while a command is typed. The command is for the console and RCON alone: a player's chat has its own choices.
- A command that needs the running server answers "The server is stopped.", in the dashboard's words.
- `state.json` has the time of the overworld's day beside its day: `world.timeOfDay`, the ticks into the day. The
  dashboard's Logbook shows both.

## 0.3.7

- English labels are in Title Case: the restart and stop notices ("Restart in 5 Minutes", "Server Stop Canceled")
  and the lines of the status answer ("Players Online: 3 of 20", "Mean Tick Time: 12 ms", "Maintenance Flag On").

## 0.3.6

- A new world lets one player in bed skip the night: `newWorld.gameRules` has `playersSleepingPercentage=1` beside
  `keepInventory=true` by default. A settings file that exists keeps its list, and a world that exists keeps its
  rules: there the rule is set with `/gamerule playersSleepingPercentage 1` or on the dashboard's World page.
- The shared goals are named **Common Works**, in Title Case like the quest chapter, in the scoreboard title and
  in the chat line for a passed threshold. English only.

## 0.3.5

- An address counts as a name's own once the player has signed in. With EasyAuth a player is in the world before
  the password is given, and the join alone put the address in addresses.json: whoever joined under a known name
  from a new address, with the hold off, was let through from that address once the hold was on. Now a player who
  leaves or is kicked before signing in adds no address. Without EasyAuth, and for Microsoft accounts, nothing
  changes.
- Chunky's tasks no longer stay paused after an update. While the pack updater's lock exists the mod leaves the
  tasks alone; when the last player left during that time, the tasks it had paused stayed paused until the next
  join and leave. The mod now makes the change within a second of the lock going.

## 0.3.4

- Each join is timed. A second after a player has joined, the event `join-time` records how long the server thread
  took to finish the login and the longest tick around it (docs/server-files.md). No tick runs while the game
  finishes a login, so this is the freeze the players online see at a join. The dashboard's Health page lists the
  last joins with it.

## 0.3.3

- The Spanish answer of `/cosmiocraft update` is worded like the other answers.

## 0.3.2

- `/cosmiocraft settings reload` reads `server.properties` again and uses its changes without a restart: PvP,
  difficulty, game mode, player limit, spawn protection, distances and more. The dashboard sends it after changing a
  setting. The game no longer writes its old copy of the file over such a change.

## 0.3.1

- No "a background task failed" in the log when the server stops with players online. Their leaving made the mod ask
  Chunky about pre-generation after Chunky had closed. Nothing was lost by it.

## 0.3.0

- `rules.json` lists every game rule with its value and its default, those of mods included, for the dashboard's World
  page (docs/server-files.md).
- The server always exits when it stops. Before, an RCON command that arrived in the server's last moments (the
  dashboard asks who is online every few seconds) kept a stopped server from ever exiting: the world was saved, but the
  log repeated "attempting force stop!" until the process was killed. A fault of the game itself.

## 0.2.1

- Every text is in all twelve languages. Before, the texts added in English and Spanish only (the commands' answers
  and help, the countdown and the address alert) showed in English in the other ten.

## 0.2.0

- `/cosmiocraft` commands for operators (permission level 3): `status`, `restart` (with `in <time>`, `at <HH:MM>`
  and `cancel`), `stop` and `stop cancel`, `backup`, `backups`, `keep`, `unkeep`, `restore <backup> confirm`,
  `maintenance on|off`, `update`, `logbook [count]` and `help`, besides `approve`. What changes the server is passed
  to the server dashboard through files (`requests/` here; `answers/` and `running.json` in the dashboard's folder;
  docs/server-files.md), which does it with the same code as its pages and answers in the language of whoever asked.
  Answers to the console and to RCON go to the server log. Without the dashboard running, those commands say so at
  once; `status` still shows what the mod knows.
- The countdown covers every stop and restart the dashboard warns of (the new `warning` in `control.json`), not only
  planned restarts: 10 and 5 minutes, 1 minute, 30 and 10 seconds before, the time left at once for a shorter
  warning, and a line when it is canceled. Each notice is a title and a chat line in the player's language.
- The status ping's planned restart also covers a restart under way.
- The hold keeps each address a name tried apart (up to 8 for a name) instead of only the latest. `approve` takes the
  address (`/cosmiocraft approve <name> <address>`) and needs it when the name was held from more than one, so an
  approval never lets in a later attempt from another address than the one the operators were told about. The
  operators' chat line names the address, and comes once for each name and address in 10 minutes.
- Refusals that do not count for the throttle (the hold, the throttle itself, timeouts, a full server) are written once
  a minute for each reason and network, an IPv4 address or an IPv6 /64, instead of once per attempt; the chat line
  of an address alert comes once in 10 minutes for each name, and the alert's event once per name and network.
- A player Mojang verified whose game lacks NeoForge or whose mods do not match no longer counts for the throttle: five
  tries while updating the pack blocked the address, and everyone behind it, for 15 minutes.
- A name the game would refuse (control characters, more than 16 characters) is no longer written to the event files
  or the log.
- A damaged records, works, players or addresses file (not JSON, empty after a power loss, or with a value of the
  wrong type) is set aside as `<name>.damaged` and written afresh. Before, one such value stopped the reading of the
  world's records halfway and they were then written over with less; a damaged addresses file was never updated
  again, so with the hold on every offline player was held at each start.
- Files are on the disk before they replace the old ones, a write that was dropped or failed is made again at the next
  flush, and an event line cut short by a full disk no longer joins the next one.
- The address alert, the operators' hold line and the server log name "an address this name never joined from",
  as the dashboard does. They said "not seen before", which was false once a refused attempt had come from the
  address. A stop or restart is "canceled" in every text, as on the dashboard.
- The new texts are in English and Spanish; the other languages show them in English for now.

## 0.1.0

- First version. The mod writes what the game knows to files for the server's dashboard and the CosmioCraft app:
  an event file per day (runs, heartbeats, joins and leaves, dimension changes, refused connections with their
  address, server firsts, quest chapters, Common works thresholds, lag, Chunky progress) and a `state.json` snapshot
  every 10 s with tick times, loaded chunks and entities per dimension, and player positions. The formats are in
  docs/server-files.md.
- A refused game (no NeoForge, or mods that do not match) reads a plain message in its own language naming the pack
  version and the mods that differ, instead of NeoForge's text. NeoForge's own list of failing mods is unchanged.
- Address history per player name, with an alert to operators when a known name logs in from a new address; a
  throttle for addresses with many refused connections (in memory only); an optional hold for whitelisted offline
  names from new addresses, released with `/cosmiocraft approve <name>`.
- The status ping carries a `cosmiocraft` object: pack version, planned restart, maintenance flag and world day.
  The dashboard plans restarts and maintenance in `control.json`; players see titles 10, 5 and 1 minutes before a
  restart. The mod never restarts the server.
- Each world gets a birth certificate (`world.json`: seed, spawn, spawn biome, versions, mod list hash, game rules);
  a new world gets the configured game rules (keepInventory on by default) and, if set, a fixed spawn.
- Server firsts (first arrival in each dimension, first earner of each CosmioCraft advancement), FTB Quests chapter
  completions and Common works goals (`cc_works` scoreboard) are recorded in the world and announced in each
  player's language; a returning player reads what happened since their last session. Advancements the game does
  not announce (tab roots) are recorded without an announcement.
- With Chunky, running pregeneration pauses while players are online and continues when the server is empty.
- Texts in 12 languages; a text missing in a language shows in English.
