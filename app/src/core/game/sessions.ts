// The files the pack's CosmioCraft mod writes in <game>/cosmiocraft/sessions/ (format 1, in the mod's
// docs/session-files.md): one session file per game run, with its frame times, memory, processor use, the worlds it
// joined and how it ended, and breadcrumb.json, where the game is now. The mod replaces each file whole, so a file is
// never read half written; a field the mod couldn't know is null, and fields this reader doesn't know are skipped.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isObject, readJsonObject, type JsonObject } from '../files.ts';
import { cardName } from '../perf/conditions.ts';
import type {
  FixedTestResult,
  Freeze,
  FreezeCause,
  GamePhase,
  GamePlace,
  GameSession,
  SessionFrames,
  SessionFreezes,
  SessionMemory,
  SessionServerTick,
  SessionWorld,
} from '../../shared/types.ts';

/** The mod's folder in the game folder. */
export const SESSIONS_FOLDER = join('cosmiocraft', 'sessions');
export const BREADCRUMB_FILE = 'breadcrumb.json';

/** The format this reader understands. A file of another format changed the meaning of a field, and is skipped. */
const FORMAT = 1;
/** "session-20261210-140305.json", and "-2", "-3" for more runs started in the same second. */
const SESSION_FILE = /^(session-(\d{8})-(\d{6})(?:-(\d+))?)\.json$/;
/** The session files the mod keeps: the most that the start and join times by pack version can rest on. */
export const KEPT_SESSIONS = 30;
/** Far more than any session file holds (a few KB); anything bigger isn't one. */
const MAX_SESSION_BYTES = 1024 * 1024;

/** The mod's words for where the game is. */
const PHASES: Readonly<Record<string, GamePhase>> = {
  loading: 'loading',
  'title screen': 'title-screen',
  joining: 'joining',
  'in world': 'in-world',
  'clean exit': 'clean-exit',
};

/** A phase as the mod writes it ("in world"); null for anything else. */
export function readPhase(value: unknown): GamePhase | null {
  return typeof value === 'string' ? (PHASES[value] ?? null) : null;
}

/** The mod's breadcrumb: where the game is, the session it belongs to, and the game's process. */
export interface Breadcrumb extends GamePlace {
  /** The session file's name, "session-20261210-140305.json". */
  session: string | null;
  pid: number | null;
}

/** A session as the file has it, before the app knows whether the game still runs. */
export interface SessionRecord {
  session: Omit<GameSession, 'end' | 'stoppedAt'>;
  /** The file says "clean exit": the game closed normally. */
  cleanExit: boolean;
  /** Where the run before this one stopped, when it didn't close normally. */
  previous: (GamePlace & { session: string | null }) | null;
}

export function sessionsFolder(gameDir: string): string {
  return join(gameDir, SESSIONS_FOLDER);
}

// ---------------------------------------------------------------- reading values

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function count(value: unknown): number {
  const n = num(value);
  return n === null || n < 0 ? 0 : n;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function flag(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function object(value: unknown): JsonObject | null {
  return isObject(value) ? value : null;
}

/** "2026-12-10T14:03:05+01:00" (local time with its offset) as ms since 1970; null if it isn't one. */
export function parseTime(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(value)) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

/** A breadcrumb or a session's `previous`: null without a phase the mod writes. */
function readPlace(
  value: unknown,
): (GamePlace & { session: string | null; pid: number | null }) | null {
  const o = object(value);
  if (o === null) return null;
  const phase = readPhase(o.phase);
  if (phase === null) return null;
  const pid = num(o.pid);
  return {
    phase,
    where: text(o.where),
    since: parseTime(o.since),
    session: text(o.session),
    pid: pid !== null && Number.isInteger(pid) && pid > 0 ? pid : null,
  };
}

function readFrames(value: unknown): SessionFrames | null {
  const o = object(value);
  if (o === null) return null;
  return {
    counted: count(o.counted),
    seconds: count(o.seconds),
    fpsAverage: num(o.fps_average),
    fpsLow1: num(o.fps_low_1pct),
    fpsLow01: num(o.fps_low_0_1pct),
    msP50: num(o.ms_p50),
    msP95: num(o.ms_p95),
    msP99: num(o.ms_p99),
    msP999: num(o.ms_p99_9),
    msLongest: num(o.ms_longest),
  };
}

/** The mod's words for why the picture stood still. */
const CAUSES: Readonly<Record<string, FreezeCause>> = {
  memory: 'memory',
  paused: 'paused',
  'garbage collection': 'garbage-collection',
  window: 'window',
  'graphics driver': 'graphics-driver',
  waiting: 'waiting',
  loading: 'loading',
  game: 'game',
};

/** A list of freezes, as a session file and a live line have it. A cause this app doesn't know counts as the game's. */
export function readFreezes(value: unknown): Freeze[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    const o = object(entry);
    const at = parseTime(o?.time);
    const ms = num(o?.ms);
    if (o === null || at === null || ms === null) return [];
    return [
      {
        at,
        ms,
        cause: CAUSES[typeof o.cause === 'string' ? o.cause : ''] ?? 'game',
        dimension: text(o.dimension),
        mod: text(o.mod),
      },
    ];
  });
}

function readFreezeLog(value: unknown): SessionFreezes | null {
  const o = object(value);
  if (o === null) return null;
  return { count: count(o.count), seconds: count(o.seconds), longest: readFreezes(o.longest) };
}

/** The game's settings that change the frame rate, as a session file and a live line have them. */
export function readGameSettings(value: unknown): GameSession['settings'] {
  const o = object(value);
  return {
    renderDistance: num(o?.render_distance),
    simulationDistance: num(o?.simulation_distance),
    maxFps: num(o?.max_fps),
    vsync: flag(o?.vsync),
    refreshRate: num(o?.refresh_rate),
  };
}

/** A fixed test's result; null for anything else. */
export function readTestResult(value: unknown): FixedTestResult | null {
  const o = object(value);
  const fpsAverage = num(o?.fps_average);
  if (o === null || fpsAverage === null) return null;
  const place = Array.isArray(o.place) ? o.place.map(num) : [];
  const [x, y, z] = place;
  const width = num(o.window_width);
  const height = num(o.window_height);
  return {
    fpsAverage,
    fpsLow1: num(o.fps_low_1pct),
    msLongest: num(o.ms_longest),
    dimension: text(o.dimension),
    place:
      x === null ||
      x === undefined ||
      y === null ||
      y === undefined ||
      z === null ||
      z === undefined
        ? null
        : [x, y, z],
    renderDistance: num(o.render_distance),
    window: width === null || height === null ? null : { width, height },
    shaders: flag(o.shaders),
  };
}

function readMemory(value: unknown): SessionMemory | null {
  const o = object(value);
  if (o === null) return null;
  return {
    heapUsedMbAverage: num(o.heap_used_mb_average),
    heapUsedMbMax: num(o.heap_used_mb_max),
    heapMaxMb: num(o.heap_max_mb),
    gcCount: num(o.gc_count),
    gcMs: num(o.gc_ms),
    gcMsWorst2s: num(o.gc_ms_worst_2s),
  };
}

function readTick(value: unknown): SessionServerTick | null {
  const o = object(value);
  if (o === null) return null;
  return {
    reports: count(o.reports),
    msAverage: num(o.ms_average),
    msAverageWorst: num(o.ms_average_worst),
    msTickWorst: num(o.ms_tick_worst),
    reportsOver50: count(o.reports_over_50ms),
  };
}

function readWorld(value: unknown): SessionWorld | null {
  const o = object(value);
  if (o === null || (o.kind !== 'server' && o.kind !== 'singleplayer')) return null;
  const dimensions = Array.isArray(o.dimensions) ? o.dimensions : [];
  return {
    kind: o.kind,
    name: text(o.name),
    appServer: o.app_server === true,
    serverPack: text(o.server_pack),
    joined: parseTime(o.joined),
    joinMs: num(o.join_ms),
    seconds: num(o.seconds),
    frames: readFrames(o.frames),
    dimensions: dimensions.flatMap((d: unknown) => {
      const entry = object(d);
      const id = text(entry?.id);
      const seconds = num(entry?.seconds);
      return id === null || seconds === null ? [] : [{ id, seconds }];
    }),
    serverTick: readTick(o.server_tick),
    voiceChat:
      o.voice_chat === 'connected'
        ? 'connected'
        : o.voice_chat === 'not connected'
          ? 'not-connected'
          : null,
  };
}

/** A session file's contents; null for anything that isn't a session of format 1. */
export function parseSession(content: string, id: string): SessionRecord | null {
  let root: unknown;
  try {
    root = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
  if (!isObject(root) || root.format !== FORMAT) return null;
  const started = parseTime(root.started);
  if (started === null) return null;
  const pack = object(root.pack);
  const game = object(root.game);
  const extras = object(root.extras);
  const cpu = object(root.cpu);
  const worlds = Array.isArray(root.worlds) ? root.worlds : [];
  const previous = readPlace(root.previous);
  return {
    session: {
      id,
      started,
      updated: parseTime(root.updated),
      packVersion: text(pack?.version),
      minecraft: text(game?.minecraft),
      neoForge: text(game?.neoforge),
      mods: num(game?.mods),
      java: text(game?.java),
      startupMs: num(root.startup_ms),
      extras: {
        iris: flag(extras?.iris),
        shaders: flag(extras?.shaders),
        distantHorizons: flag(extras?.distant_horizons),
      },
      settings: readGameSettings(root.settings),
      graphicsCard: cardName(text(game?.graphics_card)),
      graphicsDriver: text(game?.graphics_driver),
      frames: readFrames(root.frames),
      freezes: readFreezeLog(root.freezes),
      memory: readMemory(root.memory),
      cpu: {
        processPercent: num(cpu?.process_percent_average),
        renderThreadPercent: num(cpu?.render_thread_percent_average),
      },
      worlds: worlds.map(readWorld).filter((w) => w !== null),
    },
    cleanExit: root.ended === 'clean exit',
    previous:
      previous === null
        ? null
        : {
            phase: previous.phase,
            where: previous.where,
            since: previous.since,
            session: previous.session,
          },
  };
}

// ---------------------------------------------------------------- the files

/** The session files in the folder, newest first; "-2" comes after the run that started in the same second. */
export async function listSessionIds(gameDir: string): Promise<string[]> {
  const names = await readdir(sessionsFolder(gameDir)).catch((): string[] => []);
  const keyed = names.flatMap((name) => {
    const m = SESSION_FILE.exec(name);
    if (m === null) return [];
    const key = `${m[2] ?? ''}${m[3] ?? ''}-${(m[4] ?? '1').padStart(6, '0')}`;
    return [{ id: m[1] ?? '', key }];
  });
  return keyed.sort((a, b) => (a.key < b.key ? 1 : a.key > b.key ? -1 : 0)).map((k) => k.id);
}

/** Server names in the file: a world's, and where the run before stopped. */
const NAMES: readonly (readonly [string, string])[] = [
  ['worlds', 'name'],
  ['previous', 'where'],
];

/** A session file to share: everything the mod measured, without the names of the servers joined. */
export async function shareableSession(gameDir: string, id: string): Promise<string | null> {
  if (!SESSION_FILE.test(`${id}.json`)) return null;
  const root = await readJsonObject(join(sessionsFolder(gameDir), `${id}.json`));
  if (root?.format !== FORMAT) return null;
  for (const [key, name] of NAMES) {
    const value = root[key];
    for (const entry of Array.isArray(value) ? value : [value]) {
      const o = object(entry);
      if (o !== null && typeof o[name] === 'string' && o[name] !== 'singleplayer')
        o[name] = 'server';
    }
  }
  return JSON.stringify(root, null, 2);
}

/** One session by its id; null when its file is gone or isn't a session. */
export async function readSession(gameDir: string, id: string): Promise<SessionRecord | null> {
  try {
    const content = await readFile(join(sessionsFolder(gameDir), `${id}.json`), 'utf8');
    return content.length > MAX_SESSION_BYTES ? null : parseSession(content, id);
  } catch {
    return null;
  }
}

/** The newest sessions as the files have them, newest first, at most `limit`; unreadable files are skipped. */
export async function readSessionRecords(gameDir: string, limit: number): Promise<SessionRecord[]> {
  const ids = (await listSessionIds(gameDir)).slice(0, limit);
  const records = await Promise.all(ids.map((id) => readSession(gameDir, id)));
  return records.filter((r) => r !== null);
}

/** The mod's breadcrumb; null when there is none or it isn't one. */
export async function readBreadcrumb(gameDir: string): Promise<Breadcrumb | null> {
  const value = await readJsonObject(join(sessionsFolder(gameDir), BREADCRUMB_FILE));
  return value?.format === FORMAT ? readPlace(value) : null;
}

/**
 * The sessions with how each one ended. `running` says whether the game runs from the folder now: then the newest
 * session that hasn't closed is the running game, if the breadcrumb says so too. A session that didn't close and
 * doesn't run stopped; where it stopped is in the next session's `previous`, or in the breadcrumb.
 */
export function withEnds(
  records: readonly SessionRecord[],
  breadcrumb: Breadcrumb | null,
  running: boolean,
): GameSession[] {
  return records.map(({ session, cleanExit }, index): GameSession => {
    if (cleanExit) return { ...session, end: 'clean-exit', stoppedAt: null };
    const file = `${session.id}.json`;
    const crumb = breadcrumb?.session === file ? breadcrumb : null;
    if (index === 0 && running && (crumb !== null || breadcrumb === null)) {
      return { ...session, end: 'running', stoppedAt: null };
    }
    const next = records
      .slice(0, index)
      .reverse()
      .find((later) => later.previous?.session === file)?.previous;
    const place = next ?? (crumb?.phase === 'clean-exit' ? null : crumb);
    return {
      ...session,
      end: 'stopped',
      stoppedAt:
        place === null ? null : { phase: place.phase, where: place.where, since: place.since },
    };
  });
}

/**
 * The mod writes a session file at least every 60 s, so the file of a run that stopped at a given time was written
 * within this of it. Further off, the file is of another run: one before the mod was in the pack, for example.
 */
export const SAME_RUN_MS = 3 * 60 * 1000;

/** Whether the newest session is the run that ended (or was last seen) at `at`. */
export function isSameRun(record: SessionRecord, at: number): boolean {
  const written = record.session.updated ?? record.session.started;
  return Math.abs(at - written) <= SAME_RUN_MS;
}

/**
 * Where the game's last run stopped, when it didn't close normally and the mod's newest session is that run: `at`
 * is when it stopped, from its log or crash report.
 */
export function lastStop(
  records: readonly SessionRecord[],
  breadcrumb: Breadcrumb | null,
  at: number,
): GamePlace | null {
  const newest = records[0];
  if (newest === undefined || newest.cleanExit || !isSameRun(newest, at)) return null;
  return withEnds([newest], breadcrumb, false)[0]?.stoppedAt ?? null;
}
