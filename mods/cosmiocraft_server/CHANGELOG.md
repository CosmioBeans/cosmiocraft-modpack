# Changelog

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
  warning, and a line when it is called off. Each notice is a title and a chat line in the player's language.
- The status ping's planned restart also covers a restart under way.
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
