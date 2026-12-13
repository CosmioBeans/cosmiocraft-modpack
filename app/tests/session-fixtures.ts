// Files as the pack's CosmioCraft mod writes them in <game>/cosmiocraft/sessions/ (format 1, from the mod's
// docs/session-files.md), for tests.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** A session file's JSON, as the mod writes it; `changes` replaces top-level fields. */
export function sessionJson(id: string, changes: Record<string, unknown> = {}): string {
  const session = {
    format: 1,
    id,
    mod: '0.1.0',
    started: '2026-12-10T14:03:05+01:00',
    updated: '2026-12-10T15:10:40+01:00',
    ended: 'clean exit',
    pack: {
      version: '1.2.1',
      version_from: 'release',
      fingerprint: 'r1-3f9c0a7d2b61e845',
      differences: [],
    },
    game: {
      minecraft: '1.21.1',
      neoforge: '21.1.267',
      mods: 152,
      java: '21.0.8',
      processors: 12,
      os: 'Windows 11 amd64',
    },
    startup_ms: 61234,
    extras: { iris: true, shaders: false, distant_horizons: true },
    settings: {
      render_distance: 12,
      simulation_distance: 8,
      graphics: 'fancy',
      max_fps: 120,
      vsync: false,
      fullscreen: false,
      window_width: 1920,
      window_height: 1017,
    },
    frames: {
      counted: 214300,
      seconds: 3580.4,
      fps_average: 59.9,
      fps_low_1pct: 38.3,
      fps_low_0_1pct: 21.5,
      ms_p50: 16.5,
      ms_p95: 19.0,
      ms_p99: 26.0,
      ms_p99_9: 46.5,
      ms_longest: 412.3,
      buckets: [
        [16.5, 120400],
        [17.0, 50210],
        [null, 2],
      ],
    },
    memory: {
      samples: 2010,
      heap_used_mb_average: 3210,
      heap_used_mb_max: 5602,
      heap_committed_mb_max: 6144,
      heap_max_mb: 8192,
      gc_count: 410,
      gc_ms: 5230,
      gc_ms_worst_2s: 180,
    },
    cpu: { process_percent_average: 31.2, render_thread_percent_average: 78.4 },
    worlds: [
      {
        kind: 'server',
        name: 'CosmioCraft',
        app_server: true,
        server_pack: '1.2.1',
        joined: '2026-12-10T14:04:10+01:00',
        join_ms: 18500,
        left: '2026-12-10T15:10:30+01:00',
        seconds: 3980,
        frames: { counted: 214300, seconds: 3580.4, fps_average: 59.9, fps_low_1pct: 38.3 },
        dimensions: [
          { id: 'minecraft:overworld', seconds: 3400 },
          { id: 'ad_astra:moon', seconds: 560 },
        ],
        server_tick: {
          reports: 795,
          ms_average: 21.4,
          ms_average_worst: 48.0,
          ms_tick_worst: 310.2,
          reports_over_50ms: 0,
        },
        voice_chat: 'connected',
      },
    ],
    previous: null,
    ...changes,
  };
  return JSON.stringify(session, null, 2) + '\n';
}

/** A breadcrumb as the mod writes it. */
export function breadcrumbJson(
  session: string,
  phase: string,
  where: string | null,
  pid = 12345,
): string {
  return JSON.stringify({
    format: 1,
    session,
    phase,
    where,
    since: '2026-12-10T14:04:28+01:00',
    pid,
  });
}

/** A live.jsonl line as the mod writes it; `changes` replaces fields. */
export function liveLine(time: string, changes: Record<string, unknown> = {}): string {
  return (
    JSON.stringify({
      format: 1,
      time,
      phase: 'in world: CosmioCraft',
      not_counted: null,
      frames: 120,
      fps: 60.1,
      ms_p99: 18.5,
      ms_longest: 21.2,
      heap_used_mb: 3120,
      heap_max_mb: 8192,
      gc_count: 1,
      gc_ms: 6,
      cpu_process_percent: 30.5,
      cpu_render_thread_percent: 80.2,
      server_tick_ms: 19.6,
      dimension: 'minecraft:overworld',
      ...changes,
    }) + '\n'
  );
}

/** "2026-12-10T14:20:02+01:00" for a time in ms, in UTC with its offset written out. */
export function isoTime(ms: number): string {
  return new Date(Math.floor(ms / 1000) * 1000).toISOString().replace('.000Z', '+00:00');
}

/** Writes files into the mod's folder of a game folder. */
export async function writeSessionFiles(
  gameDir: string,
  files: Record<string, string>,
): Promise<string> {
  const folder = join(gameDir, 'cosmiocraft', 'sessions');
  await mkdir(folder, { recursive: true });
  for (const [name, text] of Object.entries(files)) await writeFile(join(folder, name), text);
  return folder;
}
