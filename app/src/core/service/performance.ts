// The Performance page: a check records the running game for a few minutes, then names the part that held the frame
// rate back. The recording runs here, not in the page, so it goes on while the player looks at other pages or the
// app sits behind the game. Finished checks are kept as files, the newest few of them.
// A game with the pack's CosmioCraft mod sends its frame rate, render thread and Java heap every 2 s while the check
// holds the live request (game/live.ts); the computer's reader (perf/sampler.ts) then gives only the graphics card,
// which no file has, and the check goes on without it where it can't start. A game without the mod is read by the
// computer's reader alone.
import { access, mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { MemoryAccess } from './memory.ts';
import { attempt } from './problems.ts';
import { isObject, writeFileAtomic } from '../files.ts';
import { readGraphicsLevel } from '../game/graphics.ts';
import { readLiveLines, type LiveFeed } from '../game/live.ts';
import { checkGame, findGamePid, type SystemProbe } from '../game/running.ts';
import { readBreadcrumb } from '../game/sessions.ts';
import type { Log } from '../log.ts';
import { readInstalledPack, readInstallerState } from '../pack/installed.ts';
import { judge } from '../perf/judge.ts';
import { openSampler, type PerfSystem, type Sampler } from '../perf/sampler.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Emit, Handlers } from '../../shared/ipc.ts';
import {
  CHECK_INTERVAL_S,
  CHECK_LENGTHS,
  type CheckProblem,
  type CheckReading,
  type CheckRecording,
  type CheckSummary,
  type LiveLine,
  type GraphicsLevel,
  type PerformanceCheck,
  type PerformanceState,
  type Platform,
  type SavedReport,
} from '../../shared/types.ts';

export interface PerformanceParts {
  platform: Platform;
  settings: SettingsStore;
  probe: SystemProbe;
  perf: PerfSystem;
  memory: MemoryAccess;
  /** The running game's figures from the pack's CosmioCraft mod. */
  feed: LiveFeed;
  /** Where finished checks are kept. */
  folder: string;
  /** Where a report is saved: the desktop when there is one, else the downloads folder. */
  reportFolders: { desktop: string | null; downloads: string };
  computer: { totalMemoryBytes: number; cpuCores: number; system: string };
  showItem: (path: string) => void;
  emit: Emit;
  log: Log;
  now: () => number;
}

type PerformanceHandlers = Pick<
  Handlers,
  | 'performance:get'
  | 'performance:start'
  | 'performance:stop'
  | 'performance:check'
  | 'performance:close'
  | 'performance:save-report'
  | 'performance:show-report'
>;

/** How many finished checks are kept. */
const KEPT_CHECKS = 12;
const INTERVAL_MS = CHECK_INTERVAL_S * 1000;
const ID_PATTERN = /^\d{8}-\d{6}(?:-\d+)?$/;
const MB = 1024 ** 2;
/** The check's hold on the game's live figures; the Performance page has its own. */
const HOLDER = 'check';
/** How long the start waits for the mod's first line: it writes one every 2 s once asked. */
const FIRST_LINE_TRIES = 12;
const FIRST_LINE_WAIT_MS = 500;
/** Readings in a row without a line, after which a check without the computer's reader asks whether the game runs. */
const MISSED_LINES = 3;

/** The game's figures from the mod, for a check of a game that has it. */
interface ModFeed {
  gameDir: string;
  /** Readings in a row that found no line. */
  missed: number;
}

interface Recording {
  view: CheckRecording;
  /** The computer's reader; null when it couldn't start and the mod gives the figures alone. */
  sampler: Sampler | null;
  mod: ModFeed | null;
  readings: CheckReading[];
  context: {
    packVersion: string | null;
    graphicsLevel: GraphicsLevel | null;
    shaders: boolean;
    memory: Awaited<ReturnType<MemoryAccess['info']>>;
  };
  timer: ReturnType<typeof setTimeout> | null;
  /** True once the recording is being turned into a result. */
  ending: boolean;
}

export function performanceHandlers(parts: PerformanceParts): PerformanceHandlers {
  const { settings, log } = parts;
  let recording: Recording | null = null;
  let finished: string | null = null;
  let problem: CheckProblem | null = null;
  let lastReport: string | null = null;

  function isRecording(): boolean {
    return recording !== null;
  }

  async function installedGameDir(): Promise<string | null> {
    const { gameDir } = settings.current;
    if (gameDir === null) return null;
    return (await readInstalledPack(gameDir)) === null ? null : gameDir;
  }

  async function state(): Promise<PerformanceState> {
    const gameDir = await installedGameDir();
    let game: PerformanceState['game'] = 'closed';
    if (recording !== null) game = 'running';
    else if (gameDir !== null) {
      game =
        (await checkGame(parts.platform, gameDir, parts.probe).catch(() => null))?.state ??
        'unknown';
    }
    return {
      installed: gameDir !== null,
      game,
      recording: recording === null ? null : { ...recording.view },
      finished,
      problem,
      checks: await listChecks(),
    };
  }

  async function tell(): Promise<void> {
    parts.emit('performance:state', await state());
  }

  async function listChecks(): Promise<CheckSummary[]> {
    const names = await readdir(parts.folder).catch((): string[] => []);
    const ids = names
      .filter((name) => name.endsWith('.json') && ID_PATTERN.test(name.slice(0, -5)))
      .map((name) => name.slice(0, -5))
      .sort()
      .reverse();
    const checks = await Promise.all(ids.map(loadCheck));
    return checks
      .filter((check) => check !== null)
      .map((check) => ({
        id: check.id,
        startedAt: check.startedAt,
        length: check.length,
        limit: check.result.limit,
        graphicsLevel: check.graphicsLevel,
        gameMemoryGb: check.gameMemoryGb,
      }));
  }

  async function loadCheck(id: string): Promise<PerformanceCheck | null> {
    try {
      const value: unknown = JSON.parse(await readFile(join(parts.folder, `${id}.json`), 'utf8'));
      return isCheck(value) ? value : null;
    } catch {
      return null;
    }
  }

  async function saveCheck(check: PerformanceCheck): Promise<void> {
    await mkdir(parts.folder, { recursive: true });
    await writeFileAtomic(join(parts.folder, `${check.id}.json`), JSON.stringify(check));
    const old = (await listChecks()).slice(KEPT_CHECKS);
    for (const gone of old) await rm(join(parts.folder, `${gone.id}.json`), { force: true });
  }

  /** Whether `rec` is still the recording, and not ending: another request may have changed that while awaiting. */
  function isLive(rec: Recording): boolean {
    return recording === rec && !rec.ending;
  }

  function schedule(rec: Recording): void {
    const next = rec.view.startedAt + (rec.readings.length + 1) * INTERVAL_MS;
    rec.timer = setTimeout(() => void tick(rec), Math.max(0, next - parts.now()));
  }

  /**
   * One reading: the computer's, with the mod's figures in place of the busiest thread and the process memory when
   * the game has the mod. null once the game has ended.
   */
  async function read(rec: Recording): Promise<CheckReading | null> {
    const system = rec.sampler === null ? null : await rec.sampler.read();
    if (rec.sampler !== null && system === null) return null;
    if (rec.mod === null) return system;
    const mod = rec.mod;
    // A hold renews the request if something removed it meanwhile.
    await parts.feed.hold(HOLDER, mod.gameDir, Number.POSITIVE_INFINITY);
    const line = lineFor(await readLiveLines(mod.gameDir), rec.view.startedAt, rec.readings.length);
    mod.missed = line === null ? mod.missed + 1 : 0;
    if (rec.sampler === null && mod.missed >= MISSED_LINES) {
      const game = await checkGame(parts.platform, mod.gameDir, parts.probe).catch(() => null);
      if (game?.state === 'closed') return null;
    }
    const { total, available } = parts.perf.memory();
    const counted = line !== null && line.notCounted === null;
    const heap = line?.heapUsedMb ?? null;
    return {
      thread: line?.cpuRenderThread ?? null,
      graphics: system?.graphics ?? null,
      gameMemory: heap === null ? null : heap * MB,
      computerMemory: system?.computerMemory ?? total - available,
      fps: counted ? line.fps : null,
      slowestMs: counted ? line.msLongest : null,
    };
  }

  async function tick(rec: Recording): Promise<void> {
    rec.timer = null;
    if (!isLive(rec)) return;
    let reading: CheckReading | null;
    try {
      reading = await read(rec);
    } catch (error) {
      log.warn('A performance reading failed', error);
      reading = null;
    }
    if (!isLive(rec)) return;
    if (reading === null) {
      await finish(rec, true);
      return;
    }
    rec.readings.push(reading);
    rec.view.now = reading;
    rec.view.elapsed = rec.readings.length * CHECK_INTERVAL_S;
    if (rec.view.elapsed >= rec.view.length * 60) {
      await finish(rec, false);
      return;
    }
    schedule(rec);
    await tell();
  }

  async function finish(rec: Recording, endedEarly: boolean): Promise<void> {
    if (rec.ending) return;
    rec.ending = true;
    if (rec.timer !== null) clearTimeout(rec.timer);
    rec.sampler?.close();
    if (rec.mod !== null) await parts.feed.letGo(HOLDER);
    const { context } = rec;
    const result = judge({
      readings: rec.readings,
      computerMemoryBytes: parts.computer.totalMemoryBytes,
      graphicsLevel: context.graphicsLevel,
      memory: context.memory,
    });
    if (result === null) {
      problem = 'too-short';
    } else {
      const check: PerformanceCheck = {
        id: checkId(rec.view.startedAt),
        startedAt: rec.view.startedAt,
        endedAt: parts.now(),
        length: rec.view.length,
        endedEarly,
        packVersion: context.packVersion,
        graphicsLevel: context.graphicsLevel,
        gameMemoryGb: context.memory.gameGb,
        computerMemoryBytes: parts.computer.totalMemoryBytes,
        cpuCores: parts.computer.cpuCores,
        shaders: context.shaders,
        readings: rec.readings,
        result,
        source: rec.view.source,
      };
      try {
        await saveCheck(check);
        finished = check.id;
        log.info(`Performance check ${check.id}: ${result.limit}`);
      } catch (error) {
        log.warn("A performance check couldn't be saved", error);
        problem = 'cant-measure';
      }
    }
    recording = null;
    await tell();
  }

  /**
   * The mod's feed when the running game has the mod: its breadcrumb says it runs, and a line comes once the check
   * asks for them. Without a line in a few seconds, the computer's reader does it all.
   */
  async function findMod(gameDir: string): Promise<ModFeed | null> {
    const crumb = await readBreadcrumb(gameDir);
    if (crumb === null || crumb.phase === 'clean-exit') return null;
    const asked = parts.now();
    await parts.feed.hold(HOLDER, gameDir, Number.POSITIVE_INFINITY);
    for (let attempt = 0; attempt < FIRST_LINE_TRIES; attempt++) {
      const last = (await readLiveLines(gameDir)).at(-1);
      if (last !== undefined && last.at >= asked - FRESH_LINE_MS) return { gameDir, missed: 0 };
      await parts.probe.wait(FIRST_LINE_WAIT_MS);
    }
    log.info("The game's mod sent no figures; the performance check reads the computer alone");
    await parts.feed.letGo(HOLDER);
    return null;
  }

  async function reportFolder(): Promise<{ path: string; folder: SavedReport['folder'] }> {
    const { desktop, downloads } = parts.reportFolders;
    if (desktop !== null) {
      try {
        await access(desktop);
        return { path: desktop, folder: 'desktop' };
      } catch {
        // No desktop folder, as on some Linux systems.
      }
    }
    await mkdir(downloads, { recursive: true });
    return { path: downloads, folder: 'downloads' };
  }

  return {
    'performance:get': state,

    'performance:start': async (length) => {
      if (!CHECK_LENGTHS.includes(length)) {
        throw new RequestError(`Not a check length: ${JSON.stringify(length)}`);
      }
      if (recording !== null) return { ok: false, problem: 'busy' };
      const gameDir = await installedGameDir();
      if (gameDir === null) return { ok: false, problem: 'not-installed' };
      const running = await checkGame(parts.platform, gameDir, parts.probe).catch(() => null);
      if (running?.state === 'closed') return { ok: false, problem: 'game-not-running' };

      const mod = await findMod(gameDir);
      const pid = await findGamePid(parts.platform, gameDir, parts.probe).catch(() => null);
      const opened = await openSampler(parts.perf, pid).catch((error: unknown) => {
        log.warn("The performance check couldn't start reading the game", error);
        return { ok: false as const, problem: 'cant-measure' as const };
      });
      if (!opened.ok && mod === null) {
        problem = opened.problem;
        await tell();
        return opened;
      }
      const sampler = opened.ok ? opened.sampler : null;
      if (sampler === null) log.info('The performance check reads the game from its mod alone');
      // Another start may have begun while this one looked for the game.
      if (isRecording()) {
        sampler?.close();
        return { ok: false, problem: 'busy' };
      }
      const [installed, graphicsLevel, memory] = await Promise.all([
        readInstallerState(gameDir),
        readGraphicsLevel(gameDir).catch(() => null),
        parts.memory.info(),
      ]);
      const rec: Recording = {
        view: {
          length,
          startedAt: parts.now(),
          elapsed: 0,
          now: null,
          computerMemoryBytes: parts.computer.totalMemoryBytes,
          gameMemoryGb: memory.gameGb,
          source: mod === null ? 'system' : 'mod',
        },
        sampler,
        mod,
        readings: [],
        context: {
          packVersion: installed?.version ?? null,
          graphicsLevel,
          shaders: installed?.extras?.some((slug) => slug.toLowerCase() === 'iris') === true,
          memory,
        },
        timer: null,
        ending: false,
      };
      recording = rec;
      finished = null;
      problem = null;
      log.info(`Performance check started: ${String(length)} minutes, ${rec.view.source} figures`);
      schedule(rec);
      await tell();
      return { ok: true };
    },

    'performance:stop': async () => {
      if (recording !== null) await finish(recording, true);
      return await state();
    },

    'performance:check': async (id) => {
      if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
        throw new RequestError(`Not a check id: ${JSON.stringify(id)}`);
      }
      return await loadCheck(id);
    },

    'performance:close': async () => {
      finished = null;
      problem = null;
      return await state();
    },

    'performance:save-report': (id) =>
      attempt(log, 'Saving a performance report', async () => {
        if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
          throw new RequestError(`Not a check id: ${JSON.stringify(id)}`);
        }
        const check = await loadCheck(id);
        if (check === null) throw new RequestError(`No check ${id}`);
        const { path, folder } = await reportFolder();
        const fileName = `cosmiocraft-performance-${check.id}.txt`;
        const file = join(path, fileName);
        await writeFileAtomic(file, reportText(check, parts.computer.system));
        lastReport = file;
        log.info(`Saved a performance report as ${fileName}`);
        return { fileName, folder };
      }),

    'performance:show-report': () => {
      if (lastReport !== null) parts.showItem(lastReport);
      return Promise.resolve(undefined);
    },
  };
}

/** A line this old or newer when the check asks counts as the game's own, not an earlier game's. */
const FRESH_LINE_MS = 4000;

/**
 * The mod's line for reading `index` of a check that started at `startedAt`: the newest one stamped in the reading's
 * 2 s, a second before it is due. The mod stamps lines to the second, so a line of those 2 s is written by then.
 */
export function lineFor(
  lines: readonly LiveLine[],
  startedAt: number,
  index: number,
): LiveLine | null {
  const to = startedAt + (index + 1) * INTERVAL_MS - 1000;
  const from = to - INTERVAL_MS;
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (line !== undefined && line.at > from && line.at <= to) return line;
  }
  return null;
}

/** The start time in the computer's own time, as 20261208-164702. */
export function checkId(startedAt: number): string {
  const d = new Date(startedAt);
  const two = (n: number) => String(n).padStart(2, '0');
  return (
    `${String(d.getFullYear())}${two(d.getMonth() + 1)}${two(d.getDate())}-` +
    `${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`
  );
}

/** Enough of the file's shape to show it; a file from an older app that differs is skipped. */
function isCheck(value: unknown): value is PerformanceCheck {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    ID_PATTERN.test(value.id) &&
    typeof value.startedAt === 'number' &&
    Array.isArray(value.readings) &&
    isObject(value.result) &&
    typeof value.result.limit === 'string'
  );
}

/** A plain text report for whoever runs the server: the result, then every reading as comma-separated values. */
export function reportText(check: PerformanceCheck, system: string): string {
  const GB = 1024 ** 3;
  const MB = 1024 ** 2;
  const at = (ms: number) => new Date(ms).toLocaleString('sv-SE');
  const percent = (v: number) => `${String(Math.round(v))}%`;
  const gb = (v: number) => `${(v / GB).toFixed(1)} GB`;
  const r = check.result;
  const mod = check.source === 'mod';
  const whole = (v: number | null | undefined) =>
    v === null || v === undefined ? '' : v.toFixed(0);
  const line = (
    name: string,
    s: { average: number; peak: number } | null,
    show: (v: number) => string,
  ) =>
    `${name}: ${s === null ? 'not read on this computer' : `average ${show(s.average)}, peak ${show(s.peak)}`}`;
  const lines = [
    'CosmioCraft performance check',
    '',
    `Started: ${at(check.startedAt)} (the computer's own time)`,
    `Ended: ${at(check.endedAt)}${check.endedEarly ? ', before the chosen length' : ''}`,
    `Chosen length: ${String(check.length)} minutes, one reading every ${String(CHECK_INTERVAL_S)} seconds`,
    `Pack: ${check.packVersion ?? 'unknown'}`,
    `Graphics level: ${check.graphicsLevel ?? "the player's own settings"}`,
    `Iris shaders installed: ${check.shaders ? 'yes' : 'no'}`,
    `Game memory: ${check.gameMemoryGb === null ? 'set in the launcher' : `${String(check.gameMemoryGb)} GB`}`,
    `Computer: ${system}, ${gb(check.computerMemoryBytes)} memory, ${String(check.cpuCores)} processor threads`,
    mod
      ? "Game figures: the pack's CosmioCraft mod (frame rate, render thread, Java heap); graphics card and computer memory from the computer"
      : 'Game figures: the computer (busiest game thread, game process memory); no frame rate',
    '',
    `Limit: ${r.limit}${r.limit === 'none' ? '' : ` (${percent(r.share * 100)} of the check)`}`,
    ...(r.frames === null || r.frames === undefined
      ? []
      : [
          `Frame rate: average ${whole(r.frames.average)} FPS, lowest 2-second reading ${whole(r.frames.lowest)} FPS`,
        ]),
    line(mod ? 'Render thread' : 'Busiest game thread', r.thread, percent),
    line('Graphics card', r.graphics, percent),
    line(mod ? 'Java heap in use' : 'Game memory in use', r.gameMemory, gb),
    line('Computer memory in use', r.computerMemory, gb),
    '',
    mod
      ? 'second,render_thread_percent,graphics_percent,java_heap_mb,computer_memory_mb,fps,slowest_frame_ms'
      : 'second,busiest_thread_percent,graphics_percent,game_memory_mb,computer_memory_mb',
    ...check.readings.map((reading, i) =>
      [
        String((i + 1) * CHECK_INTERVAL_S),
        whole(reading.thread),
        whole(reading.graphics),
        reading.gameMemory === null ? '' : (reading.gameMemory / MB).toFixed(0),
        (reading.computerMemory / MB).toFixed(0),
        ...(mod ? [whole(reading.fps), whole(reading.slowestMs)] : []),
      ].join(','),
    ),
    '',
  ];
  return lines.join('\n');
}
