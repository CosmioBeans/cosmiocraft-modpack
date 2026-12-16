# What the CosmioCraft mod writes and reads in a player's game

The both-sides mod `cosmiocraft` measures each session for the CosmioCraft app and leaves a few facts where the app
and a crash report can find them. It writes only inside the game folder, sends nothing anywhere, and contacts no
server except the one the app put in the game's server list, with the game's own status ping (the same request the
server list makes). This page describes every file and format, so the app can read them.

All files are UTF-8 JSON. Times are local time with their offset, to the second: `2026-12-10T14:03:05+01:00`.
A field the mod can't know is `null`, never 0.

## Files

Everything is in `<game>/cosmiocraft/sessions/`:

| File | Written by | What it is |
|---|---|---|
| `session-20261210-140305.json` | the mod | One game run, from start to close. A second run in the same second gets `-2`, then `-3`. |
| `breadcrumb.json` | the mod | Where the game is now: loading, title screen, joining, in a world, or closed cleanly. |
| `live.request` | the app | While this file exists, the mod adds a line to `live.jsonl` every 2 s. Its content doesn't matter. |
| `live.jsonl` | the mod | The live lines. Emptied when a request starts; starts again when it passes 1 MiB. |
| `test.request` | the app | Asks for one fixed test (see [Fixed test](#fixed-test)). The mod deletes it as it takes it. Its content doesn't matter. |

A session file is a few KB, up to about 15 KB with many freezes. It is written when the game starts, when the title screen first shows, when a world
finishes loading or is left, every 60 s, and when the game closes. Every write replaces the whole file (a temporary
file, then a move), so a reader never sees half a file. At each start the mod keeps the 29 newest session files, so
there are at most 30 with the new one.

## Session file, format 1

```json
{
  "format": 1,
  "id": "session-20261210-140305",
  "mod": "0.1.0",
  "started": "2026-12-10T14:03:05+01:00",
  "updated": "2026-12-10T15:10:40+01:00",
  "ended": "clean exit",
  "pack": {
    "version": "1.2.1",
    "version_from": "release",
    "fingerprint": "r1-3f9c0a7d2b61e845",
    "differences": []
  },
  "game": { "minecraft": "1.21.1", "neoforge": "21.1.267", "mods": 152, "java": "21.0.8", "processors": 12, "os": "Windows 11 amd64",
            "memory_mb": 16305, "graphics_card": "NVIDIA GeForce GTX 1650/PCIe/SSE2", "graphics_driver": "3.2.0 NVIDIA 591.44" },
  "startup_ms": 61234,
  "extras": { "iris": true, "shaders": false, "distant_horizons": true },
  "settings": { "render_distance": 12, "simulation_distance": 8, "graphics": "fancy", "max_fps": 120, "vsync": false,
                "refresh_rate": 144, "fullscreen": false, "window_width": 1920, "window_height": 1017 },
  "frames": {
    "counted": 214300, "seconds": 3580.4, "fps_average": 59.9, "fps_low_1pct": 38.3, "fps_low_0_1pct": 21.5,
    "ms_p50": 16.5, "ms_p95": 19.0, "ms_p99": 26.0, "ms_p99_9": 46.5, "ms_longest": 412.3,
    "buckets": [
      [16.5, 120400],
      [17.0, 50210],
      [null, 2]
    ]
  },
  "freezes": {
    "from_ms": 250, "count": 3, "seconds": 5.1,
    "causes": { "loading": { "count": 2, "seconds": 1.2 }, "garbage collection": { "count": 1, "seconds": 3.9 } },
    "longest": [
      { "time": "2026-12-10T14:22:41+01:00", "ms": 3870, "cause": "garbage collection", "gc_ms": 3610, "render_cpu_ms": 120,
        "stopped_ms": 3500, "memory_free_mb": 5230, "dimension": "minecraft:overworld", "screen": null, "loading": null,
        "mod": null, "at": null, "stack": [] }
    ]
  },
  "tests": [
    { "time": "2026-12-10T14:40:12+01:00", "seconds": 55, "fps_average": 142.3, "fps_low_1pct": 71.4, "fps_low_0_1pct": 38.5,
      "ms_longest": 41.2, "dimension": "minecraft:overworld", "place": [10, 70, -22], "render_distance": 12,
      "window_width": 1920, "window_height": 1017, "shaders": false }
  ],
  "memory": { "samples": 2010, "heap_used_mb_average": 3210, "heap_used_mb_max": 5602, "heap_committed_mb_max": 6144,
              "heap_max_mb": 8192, "gc_count": 410, "gc_ms": 5230, "gc_ms_worst_2s": 180,
              "gc_full_count": 1 },
  "cpu": { "process_percent_average": 31.2, "render_thread_percent_average": 78.4 },
  "worlds": [
    {
      "kind": "server", "name": "CosmioCraft", "app_server": true, "server_pack": "1.2.1",
      "joined": "2026-12-10T14:04:10+01:00", "join_ms": 18500, "left": "2026-12-10T15:10:30+01:00", "seconds": 3980,
      "frames": { "counted": 214300, "seconds": 3580.4, "fps_average": 59.9, "...": "the same figures, without buckets" },
      "dimensions": [ { "id": "minecraft:overworld", "seconds": 3400 }, { "id": "ad_astra:moon", "seconds": 560 } ],
      "server_tick": { "reports": 795, "ms_average": 21.4, "ms_average_worst": 48.0, "ms_tick_worst": 310.2, "reports_over_50ms": 0 },
      "voice_chat": "connected"
    }
  ],
  "previous": null
}
```

- `ended`: `"clean exit"` once the game closed normally; `null` while it runs, and in the file of a game that
  crashed or was killed.
- `pack.version`: the pack version, from the copy of the release data in the game folder (`version_from`
  `"release"`) or else from the app's record (`"installer"`); `null` and `"none"` without either.
- `pack.fingerprint`: the version of the `cosmiocraft:pack` channel (see [Pack fingerprint](#pack-fingerprint)).
- `pack.differences`: mods both sides need whose loaded file is not the one the release data pins, as
  `"slug: why"`.
- `game.mods`: mods NeoForge loaded, Minecraft and NeoForge included.
- `game.memory_mb`: the computer's memory. `graphics_card` and `graphics_driver` are the names OpenGL gives the card the
  game draws with; `null` until the title screen first shows.
- `startup_ms`: from the start of the Java process to the first title screen. `null` until then.
- `extras.shaders`: whether Iris has a shader pack on, read when a world finishes loading and every 2 s in a world;
  `null` without Iris or before a world.
- `settings`: read when the title screen first shows, at each join, and every 2 s while live lines are asked for.
  `max_fps` 260 is the game's "Unlimited"; `refresh_rate` is the display's. During a fixed test `max_fps` and `vsync`
  stay the player's own.
- `frames`: frame times over the whole session. A frame counts only while the window has the focus, a world is
  loaded and no screen is open (Dynamic FPS lowers the frame rate otherwise, and menus say nothing about play).
  `fps_low_1pct` is 1000 / `ms_p99`; `fps_low_0_1pct` is 1000 / `ms_p99_9`.
- `frames.buckets`: every bucket that counted frames, as `[upper edge in ms, frames]`. Buckets are 0.5 ms wide up to
  50 ms, 2 ms up to 150 ms, 10 ms up to 500 ms and 100 ms up to 2000 ms; `null` is the bucket of longer frames. A
  percentile is the upper edge of its bucket, never more than `ms_longest`.
- `freezes`: see [Freezes](#freezes). `count`, `seconds` and `causes` cover all of the session's; `longest` lists at most 20, in
  the order they happened, and the five longest of those have the render thread's `stack`.
- `tests`: the session's finished fixed tests. Their frames count in no other figure of the file.
- `memory` and `cpu`: one sample every 2 s from game start. `gc_ms_worst_2s` is the most garbage collection time in
  one 2-s interval. `gc_full_count` counts the collections of the whole heap since the game started, which stop the
  game for longest; they mean that the heap is nearly full. `process_percent_average` is the game's share of all processors; `render_thread_percent_average`
  is the render thread's use of one processor (100 means it is never idle).
- `worlds`: one entry per world joined. `kind` is `"server"` or `"singleplayer"`; `name` is the server's name in the
  server list; `app_server` is true when that name is `CosmioCraft`, the entry the app adds. `server_pack` is the pack
  version the server's CosmioCraft mod reported. `join_ms` runs from the connect (or world loading) screen to the
  first frame of the world with terrain loaded; `null` when the join didn't finish. `seconds` runs from the join to
  leaving (or to `updated`).
- `dimensions`: time per dimension, longest first, at most 8.
- `server_tick`: the server's own tick times, which its CosmioCraft mod sends every 5 s on the optional
  `cosmiocraft:server_tick` channel (average and worst tick over its last 100 ticks). `ms_average` is the mean of the
  reports; `reports_over_50ms` counts reports whose average was over 50 ms, the length of a tick at 20 ticks per
  second. A server without the mod sends nothing: `reports` is 0.
- `voice_chat`: `"connected"`, `"not connected"` (20 s after joining a server that runs Simple Voice Chat) or `null`
  (no Simple Voice Chat on one side, voice chat turned off, or not checked yet).
- `previous`: the breadcrumb the last run left when it didn't close cleanly (see below), else `null`. It tells where
  that run stopped.

## Freezes

A freeze is a frame of 250 ms or more while the world shows, the join is finished and the window has the focus. Open
screens count too. A thread of the mod's own looks at the render thread every 50 ms, and reads its stack once a frame
has lasted 150 ms.

- `time`, `ms`: when the frame started and how long it took.
- `gc_ms`: garbage collection in that time. `render_cpu_ms`: the processor time the render thread got. `stopped_ms`:
  how long the mod's watching thread stood still too, which means that the whole game was stopped. `memory_free_mb`:
  the computer's free memory at its lowest.
- `dimension`, `screen` (the open screen's class) and `loading`: `"join"` or `"dimension"` up to 30 s after the world
  or the dimension first showed, `"resources"` during a reload of the resource packs, else `null`.
- `mod`, `at`: the mod and the method the render thread was in most often, `null` when unknown. This is a hint, not
  proof: a mod can also be slow because of something it was asked to do.
- `cause`: the first of these that fits.

| `cause` | Meaning |
|---|---|
| `"memory"` | 1 s or more with less than 0.7 GB or 6% of the computer's memory free, while the game was stopped, collecting garbage or waiting |
| `"garbage collection"` | Java cleaned its memory for at least half of the time |
| `"paused"` | The whole game was stopped for at least 60% of the time, such as by a sleeping computer |
| `"window"` | The system held the window, as while it is dragged |
| `"graphics driver"` | The render thread was in the graphics driver |
| `"waiting"` | The render thread worked for less than 30% of the time: it waited for the disk or another thread |
| `"loading"` | It worked, with `loading` set |
| `"game"` | It worked |

## Fixed test

The same minute on every computer, so two results from the same place can be compared. The app writes `test.request`
while live lines run; the mod takes it with the next line. The test waits up to 120 s until a world shows, the window
has the focus and no screen is open. Then the view turns around the player once every 20 s at the height of the
horizon for 60 s, without a frame rate limit and without vertical sync; the first 5 s aren't counted. It stops when
the player moves, attacks or uses something, is hurt, opens a screen, leaves the world or switches to another window,
and when the live lines end, also while it still waits. Both settings go back to the player's own in every case. A request from before the live lines started is dropped.

## Breadcrumb, format 1

```json
{ "format": 1, "session": "session-20261210-140305.json", "phase": "in world", "where": "CosmioCraft",
  "since": "2026-12-10T14:04:28+01:00", "pid": 12345 }
```

`phase` is `"loading"`, `"title screen"` (any menu outside a world), `"joining"`, `"in world"` or `"clean exit"`.
`where` is the server's name in the server list or `"singleplayer"` in a world, and while joining once the game
knows it, else `null`. A
breadcrumb that isn't `"clean exit"` while process `pid` no longer runs belongs to a game that crashed or was
killed; the next run copies it into its session file as `previous`.

## Live lines, format 1

One JSON object per line, every 2 s while `live.request` exists:

```json
{"format":1,"time":"2026-12-10T14:20:02+01:00","phase":"in world: CosmioCraft","not_counted":null,"frames":120,"fps":60.1,"ms_p99":18.5,"ms_longest":21.2,"heap_used_mb":3120,"heap_max_mb":8192,"gc_count":1,"gc_ms":6,"cpu_process_percent":30.5,"cpu_render_thread_percent":80.2,"server_tick_ms":19.6,"dimension":"minecraft:overworld","memory_free_mb":5230,"memory_total_mb":16305,"process_memory_mb":9120,"cpu_computer_percent":41.5,"graphics_lag_ms":6.21,"video_memory_mb":4096,"video_memory_free_mb":1210,"buckets":[[16.5,80],[17.0,40]],"settings":{"render_distance":12,"...":"as in the session file"},"freezes":[],"test":null}
```

The frame figures cover the frames counted in the last 2 s. `not_counted` says why frames aren't counted at that
moment: `"not focused"`, `"screen open"` or `"no world"`. `gc_count` and `gc_ms` are for the last 2 s.
`server_tick_ms` is the server's last reported average, `null` without one.

- `memory_free_mb`, `memory_total_mb`: the computer's memory. Free memory is `null` on macOS, where Java can't tell it
  from the file cache. `process_memory_mb`: all memory the game has asked the system for (Windows only).
- `cpu_computer_percent`: all programs' share of all processors. On Windows from the system's own totals, not from its
  performance counters, which don't answer on every computer.
- `graphics_lag_ms`: how far the graphics card trails the game on average, measured with OpenGL timestamps on about
  every eighth frame. A card that trails by a whole frame or more is what the game waits for. `null` when the driver
  has no timestamps (OpenGL 3.3 or `ARB_timer_query`) or no frame was measured.
- `video_memory_mb` (NVIDIA) and `video_memory_free_mb` (NVIDIA and AMD): the card's own memory, where its driver
  says.
- `buckets`: the 2 s' frames as in the session file, so a reader can add up any number of lines.
- `freezes`: the freezes that ended in those 2 s, without `stack`.
- `test`: `null` until a fixed test was asked for, then
  `{"state":"waiting" | "running" | "done" | "stopped","seconds":<seconds run>,"result":<as in tests, or null>}`. The
  last test's state stays in the lines until the next one is taken.

The first line comes 2 to 4 s after `live.request` appears. The app deletes `live.request` when it
no longer wants lines; the mod stops at the next 2-s mark.

## Versions of these formats

`format` changes only when a field is removed or changes meaning. New fields can appear in the same format, so a
reader ignores fields it doesn't know.

## Pack fingerprint

The required channel `cosmiocraft:pack` has the fingerprint of the mods both sides need as its version. NeoForge
refuses a join when the server's and the game's channel versions differ, and sends the game the list of failed
channels; the mod shows its own screen for that list.

- **From release data (`r1-`).** When `<folder>/cosmiocraft/release/pack/mods.json` exists (on the server the
  updater's copy; in a player's game the app's copy), the fingerprint is `r1-` and the first 16 hex digits of the
  SHA-256 of one line per entry with `"side": "both"` and `"status": "included"`, sorted by slug: `<slug> <sha512 in
  lower case>\n`. The pinned SHA-512 stands for a loaded file with the pinned file name and size; a loaded file of
  another size is hashed itself; a file that isn't loaded is `missing`. Language providers and libraries that NeoForge
  loads as plugins (Kotlin for Forge, for one) count as loaded. Mods from folders (in development) and jars inside
  jars don't.
- **Without release data (`c1-`).** `c1-` and the first 16 hex digits of the SHA-256 of
  `minecraft <version>\nneoforge <version>\ncosmiocraft <version>\n`.
- **Mixed sources.** An `r1-` and a `c1-` fingerprint can't be compared, so the server lets that join through (an
  injection in NeoForge's negotiation); NeoForge's own checks of every other channel still run. Two `r1-` or two `c1-`
  fingerprints must be equal. A fingerprint of another form (a later version of this mod) is compared as it is.

The pack version itself comes from `release.json` (`"version"`) next to `mods.json`, or else from the app's record
`<game>/cosmiocraft-installer.json` (`"version"`). For the app this means: after an install or update, copy the
release's `release.json` and `mods.json` to `<game>/cosmiocraft/release/pack/`; then the game's fingerprint is
compared exactly with the server's.

When a join is refused, the server's mod adds one entry, `cosmiocraft:server_pack`, to the failed-channel list, with
the server's pack version and fingerprint. It is information, not a failed channel. The refusal screen names both
versions and what fixes it; its Details button opens NeoForge's own list.

## Crash reports

A crash report has a `CosmioCraft` line in its system details, for example:

```
CosmioCraft: pack 1.2.1 (the app's record), 1.2.1 (release); fingerprint r1-3f9c0a7d2b61e845
		in the app's record but not loaded: none
		loaded but not in the app's record: examplemod-1.0.jar
		size differs from the pack: none
		extras: iris, distanthorizons
		shaders: off
		phase: in world: CosmioCraft
```

It compares the mods folder with the app's record (`"installed"`, `"extras"` of `cosmiocraft-installer.json`) by file
name, and with the sizes in the release data copy when there is one. Lists are cut after 12 names.

## Server status

The title screen pings the server-list entry named `CosmioCraft` with the game's own pinger, as the server list does,
when the title screen opens (at most every 30 s). It shows one line, for example `CosmioCraft server: online, 3
playing: Ana, Beto, Caro`, with a Join button. When the status answer has the CosmioCraft server tools' object
`"cosmiocraft": {"v": 1, "pack": "1.2.2", "restartAt": <seconds since 1970 or null>, "maintenance": false}`, a
second line shows the server's pack version, maintenance, and a planned restart in the player's local time.
`restartAt` may also be milliseconds or ISO-8601 text. Without a `CosmioCraft` entry in the server list there is no
line and no ping. The pack version (`CosmioCraft 1.2.2`) shows above the copyright line in the bottom right corner.
