// The files the pack's CosmioCraft mod writes in <game>/cosmiocraft/sessions/ (format 1, in the mod's
// docs/session-files.md): one session file per game run, with its frame times, memory, processor use, the worlds it
// joined and how it ended, and breadcrumb.json, where the game is now. The mod replaces each file whole, so a file is
// never read half written; a field the mod couldn't know is null, and fields this reader doesn't know are skipped.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isObject, readJsonObject, type JsonObject } from '../files.ts';
import type {
  GamePhase,
  GamePlace,
  GameSession,
  SessionFrames,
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
  const settings = object(root.settings);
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
      settings: {
        renderDistance: num(settings?.render_distance),
        simulationDistance: num(settings?.simulation_distance),
        maxFps: num(settings?.max_fps),
        vsync: flag(settings?.vsync),
      },
      frames: readFrames(root.frames),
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

async function readSessionFile(gameDir: string, id: string): Promise<SessionRecord | null> {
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
  const records = await Promise.all(ids.map((id) => readSessionFile(gameDir, id)));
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
