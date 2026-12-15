// The running game's figures every 2 s: while live.request exists in the mod's folder, the pack's CosmioCraft mod
// adds a line to live.jsonl every 2 s (the mod's docs/session-files.md). The app keeps the request only while
// something uses the lines: the Performance page while it is open, which renews its hold with each look, and a
// performance check while it records. It goes when the last of them lets go, when the game stops, and when the app
// quits; one an earlier app left behind goes at the next start.
import { rmSync } from 'node:fs';
import { open, rm, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import { isObject, writeFileAtomic } from '../files.ts';
import type { Log } from '../log.ts';
import {
  parseTime,
  readFreezes,
  readGameSettings,
  readPhase,
  readTestResult,
  sessionsFolder,
} from './sessions.ts';
import type { LiveLine, NotCounted } from '../../shared/types.ts';

export const LIVE_REQUEST_FILE = 'live.request';
export const LIVE_FILE = 'live.jsonl';

/** A file that asks the mod for one fixed test. The mod takes it. */
export const TEST_REQUEST_FILE = 'test.request';

/** The end of live.jsonl that is read: two minutes of lines take about 70 KB. */
const TAIL_BYTES = 160 * 1024;

const NOT_COUNTED: Readonly<Record<string, NotCounted>> = {
  'not focused': 'not-focused',
  'screen open': 'screen-open',
  'no world': 'no-world',
};

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** One line of live.jsonl; null for anything else, such as a line of another format. */
export function parseLiveLine(line: string): LiveLine | null {
  let value: unknown;
  try {
    value = JSON.parse(line);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const o = value as Record<string, unknown>;
  const at = parseTime(o.time);
  if (o.format !== 1 || at === null) return null;
  // "in world: CosmioCraft": the phase, then the place. A server's name may hold ": " too.
  const phaseText = typeof o.phase === 'string' ? o.phase : '';
  const cut = phaseText.indexOf(': ');
  const phase = readPhase(cut < 0 ? phaseText : phaseText.slice(0, cut));
  const where = cut < 0 ? null : phaseText.slice(cut + 2) || null;
  return {
    at,
    phase,
    where,
    notCounted: typeof o.not_counted === 'string' ? (NOT_COUNTED[o.not_counted] ?? null) : null,
    frames: Math.max(0, num(o.frames) ?? 0),
    fps: num(o.fps),
    msP99: num(o.ms_p99),
    msLongest: num(o.ms_longest),
    heapUsedMb: num(o.heap_used_mb),
    heapMaxMb: num(o.heap_max_mb),
    gcMs: num(o.gc_ms),
    cpuProcess: num(o.cpu_process_percent),
    cpuRenderThread: num(o.cpu_render_thread_percent),
    serverTickMs: num(o.server_tick_ms),
    dimension: typeof o.dimension === 'string' && o.dimension !== '' ? o.dimension : null,
    cpuComputer: num(o.cpu_computer_percent),
    graphicsLagMs: num(o.graphics_lag_ms),
    videoMemoryMb: num(o.video_memory_mb),
    videoMemoryFreeMb: num(o.video_memory_free_mb),
    buckets: readBuckets(o.buckets),
    settings: isObject(o.settings) ? readGameSettings(o.settings) : null,
    freezes: readFreezes(o.freezes),
    test: readTest(o.test),
  };
}

function readBuckets(value: unknown): LiveLine['buckets'] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown): LiveLine['buckets'] => {
    if (!Array.isArray(entry)) return [];
    const count = num(entry[1]);
    return count === null || count <= 0 ? [] : [[num(entry[0]), count]];
  });
}

function readTest(value: unknown): LiveLine['test'] {
  if (!isObject(value)) return null;
  const { state } = value;
  if (state !== 'waiting' && state !== 'running' && state !== 'done' && state !== 'stopped') {
    return null;
  }
  return { state, result: readTestResult(value.result) };
}

/** Asks the running game for one fixed test. The game must be sending lines already. */
export async function requestTest(gameDir: string): Promise<void> {
  await writeFileAtomic(join(sessionsFolder(gameDir), TEST_REQUEST_FILE), 'CosmioCraft app\n');
}

/** Takes the request back, when the mod hasn't: an older one doesn't know it. */
export async function dropTestRequest(gameDir: string): Promise<void> {
  await rm(join(sessionsFolder(gameDir), TEST_REQUEST_FILE), { force: true });
}

/** The whole lines at the end of live.jsonl, oldest first. The mod empties the file and starts it again. */
export async function readLiveLines(gameDir: string): Promise<LiveLine[]> {
  let handle: FileHandle;
  try {
    handle = await open(join(sessionsFolder(gameDir), LIVE_FILE), 'r');
  } catch {
    return [];
  }
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, TAIL_BYTES);
    const bytes = new Uint8Array(length);
    const { bytesRead } = await handle.read(bytes, 0, length, size - length);
    let text = new TextDecoder('utf-8').decode(bytes.subarray(0, bytesRead));
    // A read that starts inside a line drops that line; the last line counts only once it is whole.
    if (size > length) text = text.slice(text.indexOf('\n') + 1);
    const lines = text.split('\n');
    lines.pop();
    return lines.map(parseLiveLine).filter((line) => line !== null);
  } catch {
    return [];
  } finally {
    await handle.close();
  }
}

/** The request's file, in a game folder. */
export function liveRequestFile(gameDir: string): string {
  return join(sessionsFolder(gameDir), LIVE_REQUEST_FILE);
}

export interface LiveFeed {
  /**
   * Asks the game for lines on behalf of `holder`, in the game folder, until `until` (ms since 1970; Infinity
   * until let go). The request is made now if it isn't there.
   */
  hold(holder: string, gameDir: string, until: number): Promise<void>;
  /** One holder lets go; the request goes once no holder is left. */
  letGo(holder: string): Promise<void>;
  /** The game has stopped: the request goes now, and the next hold makes it again. */
  pause(): Promise<void>;
  /** When the request was made, or null while there is none. */
  since(): number | null;
  /** Removes the request at once: for when the app quits. */
  closeNow(): void;
}

/** How often holders whose time is up are let go while any hold is there. */
const SWEEP_MS = 5000;

export function createLiveFeed(options: { log: Log; now: () => number }): LiveFeed {
  const { log, now } = options;
  const holders = new Map<string, number>();
  let request: { gameDir: string; since: number } | null = null;
  let sweeper: ReturnType<typeof setInterval> | null = null;
  // Changes to the file run one after another.
  let queue: Promise<void> = Promise.resolve();

  const serial = (step: () => Promise<void>): Promise<void> => {
    queue = queue.then(step, step);
    return queue;
  };

  async function remove(): Promise<void> {
    const made = request;
    request = null;
    if (made === null) return;
    await rm(liveRequestFile(made.gameDir), { force: true }).catch((error: unknown) => {
      log.warn("The game's live request couldn't be removed", error);
    });
  }

  async function sweep(): Promise<void> {
    const time = now();
    for (const [holder, until] of holders) if (until <= time) holders.delete(holder);
    if (holders.size === 0) {
      if (sweeper !== null) clearInterval(sweeper);
      sweeper = null;
      await remove();
    }
  }

  return {
    hold: (holder, gameDir, until) =>
      serial(async () => {
        holders.set(holder, until);
        if (sweeper === null) {
          sweeper = setInterval(() => void serial(sweep), SWEEP_MS);
          sweeper.unref();
        }
        if (request !== null && request.gameDir !== gameDir) await remove();
        if (request === null) {
          // The mod only looks whether the file is there; it says what asked, for whoever finds it.
          await writeFileAtomic(liveRequestFile(gameDir), 'CosmioCraft app\n');
          request = { gameDir, since: now() };
        }
      }),
    letGo: (holder) =>
      serial(async () => {
        holders.delete(holder);
        await sweep();
      }),
    pause: () => serial(remove),
    since: () => request?.since ?? null,
    closeNow: () => {
      if (sweeper !== null) clearInterval(sweeper);
      sweeper = null;
      holders.clear();
      const made = request;
      request = null;
      if (made !== null) rmSync(liveRequestFile(made.gameDir), { force: true });
    },
  };
}

/** Removes a request an earlier app left behind when it ended without letting go. */
export async function removeLeftRequest(gameDir: string): Promise<void> {
  await rm(liveRequestFile(gameDir), { force: true });
}
