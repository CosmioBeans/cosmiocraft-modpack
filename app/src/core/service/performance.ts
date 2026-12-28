// The Performance page: a check records the running game for a few minutes, then names the part that held the frame
// rate back. The recording runs here, not in the page, so it goes on while the player looks at other pages or the
// app sits behind the game. Finished checks are kept as files, the newest few of them.
// A game with the pack's CosmioCraft mod sends its frame rate, freezes, render thread and Java heap every 2 s while the
// check holds the live request (game/live.ts); the computer's reader (perf/sampler.ts) then gives the graphics card's
// use, the memory read back from the disk and the processor's speed, and the check goes on without them where it can't
// start. A game without the mod is read by the computer's reader alone.
// The fixed test is a check of one minute that the mod runs in the game: the view turns at a set speed, so two results
// from one place can be compared.
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { MemoryAccess } from './memory.ts';
import { attempt } from './problems.ts';
import type { ReportFiles } from './reports.ts';
import { isObject, writeFileAtomic } from '../files.ts';
import { readGraphicsLevel } from '../game/graphics.ts';
import { dropTestRequest, readLiveLines, requestTest, type LiveFeed } from '../game/live.ts';
import { checkGame, findGamePid, type SystemProbe } from '../game/running.ts';
import { readBreadcrumb, readSession, shareableSession } from '../game/sessions.ts';
import type { Log } from '../log.ts';
import { readInstalledPack, readInstallerState } from '../pack/installed.ts';
import { frameCap, lowFps, strongerCard } from '../perf/conditions.ts';
import { judge } from '../perf/judge.ts';
import { otherLevels } from '../perf/levels.ts';
import { reportText } from '../perf/report.ts';
import { openSampler, type PerfSystem, type Sampler } from '../perf/sampler.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Emit, Handlers } from '../../shared/ipc.ts';
import {
  CHECK_INTERVAL_S,
  CHECK_LENGTHS,
  type CheckConditions,
  type CheckKind,
  type CheckProblem,
  type CheckReading,
  type CheckRecording,
  type CheckStart,
  type CheckSummary,
  type FixedTestResult,
  type Freeze,
  type GameSession,
  type GraphicsLevel,
  type LiveLine,
  type PerformanceCheck,
  type PerformanceState,
  type Platform,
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
  reports: ReportFiles;
  computer: { totalMemoryBytes: number; cpuCores: number; system: string };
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

/** Looks at the fixed test's state after which the mod must have taken the request: it looks every 2 s. */
const TEST_TAKEN_LOOKS = 6;
/** Looks after which the fixed test is given up: the mod waits 2 minutes for the game's window, then runs 1. */
const TEST_GIVEN_UP_LOOKS = 100;

/** The game's figures from the mod, for a check of a game that has it. */
interface ModFeed {
  gameDir: string;
  /** The mod's session: the name of its file without ".json". */
  session: string | null;
  /** The game's process, as the mod's breadcrumb names it. */
  pid: number | null;
  /** The mod knows the fixed test and sends the game's settings. */
  knowsTest: boolean;
  /** Readings in a row that found no line. */
  missed: number;
  /** The time of the newest line whose freezes and frames are counted below; the check's start at first. */
  seen: number;
  freezes: Freeze[];
  /** Counted frames by how long they took: the upper edge of the bucket in ms, and how many. */
  frames: Map<number, number>;
  settings: GameSession['settings'] | null;
}

interface Recording {
  view: CheckRecording;
  /** The computer's reader; null when it couldn't start and the mod gives the figures alone. */
  sampler: Sampler | null;
  mod: ModFeed | null;
  /** Looks at the game so far. The fixed test has no readings from the looks before it runs. */
  looks: number;
  readings: CheckReading[];
  /** For the fixed test: the state an earlier test left in the mod's lines, and the result once there is one. */
  test: { before: TestState; result: FixedTestResult | null } | null;
  context: {
    packVersion: string | null;
    graphicsLevel: GraphicsLevel | null;
    shaders: boolean;
    memory: Awaited<ReturnType<MemoryAccess['info']>>;
    /** The computer's graphics cards. */
    cards: string[];
    onBattery: boolean | null;
  };
  timer: ReturnType<typeof setTimeout> | null;
  /** True once the recording is being turned into a result. */
  ending: boolean;
}

/** A session as its file has it: how it ended isn't known while it runs. */
type SessionFacts = Omit<GameSession, 'end' | 'stoppedAt'> | null;
type TestState = NonNullable<LiveLine['test']>['state'] | null;

export function performanceHandlers(parts: PerformanceParts): PerformanceHandlers {
  const { settings, log } = parts;
  let recording: Recording | null = null;
  /** A check is being started, which takes a few seconds. */
  let starting = false;
  let finished: string | null = null;
  let problem: CheckProblem | null = null;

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
        test: check.test ?? null,
      }));
  }

  /** Every kept check, whole. */
  async function earlierChecks(): Promise<PerformanceCheck[]> {
    const checks = await Promise.all((await listChecks()).map(({ id }) => loadCheck(id)));
    return checks.filter((check) => check !== null);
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
    const next = rec.view.startedAt + (rec.looks + 1) * INTERVAL_MS;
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
    const lines = await readLiveLines(mod.gameDir);
    if (rec.view.test !== null) followTest(rec, lines);
    if (rec.view.test !== 'waiting') addLines(mod, lines);
    const line = lineFor(lines, rec.view.startedAt, rec.looks);
    mod.missed = line === null ? mod.missed + 1 : 0;
    if (rec.sampler === null && mod.missed >= MISSED_LINES) {
      const game = await checkGame(parts.platform, mod.gameDir, parts.probe).catch(() => null);
      if (game?.state === 'closed') return null;
    }
    const { total, available } = parts.perf.memory();
    return {
      ...modReading(line, system?.graphics ?? null),
      computerMemory: system?.computerMemory ?? total - available,
      paging: system?.paging ?? null,
      clock: system?.clock ?? null,
    };
  }

  /** Follows the mod's fixed test: from waiting to running, and to its result or why it has none. */
  function followTest(rec: Recording, lines: readonly LiveLine[]): void {
    const { test, view } = rec;
    const newest = lines.at(-1);
    if (test === null || newest === undefined) return;
    const now = newest.test?.state ?? null;
    if (now === 'running') view.test = 'running';
    // An earlier test's end stays in the lines until the mod has taken this request.
    const own = view.test === 'running' || now !== test.before || rec.looks >= TEST_TAKEN_LOOKS;
    if (now === 'done' && own) test.result = newest.test?.result ?? null;
    if (now === 'stopped' && own) problem = 'test-stopped';
    else if (now === null && rec.looks >= TEST_TAKEN_LOOKS) problem = 'test-needs-mod';
    else if (rec.looks >= TEST_GIVEN_UP_LOOKS) problem = 'test-stopped';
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
    rec.looks++;
    rec.view.now = reading;
    if (rec.test !== null && (problem !== null || rec.test.result !== null)) {
      await finish(rec, false);
      return;
    }
    if (rec.view.test !== 'waiting') rec.readings.push(reading);
    rec.view.elapsed = rec.readings.length * CHECK_INTERVAL_S;
    if (rec.view.length !== 'fixed' && rec.view.elapsed >= rec.view.length * 60) {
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
    const { context, mod } = rec;
    if (mod !== null) {
      if (rec.view.test === 'waiting') {
        await dropTestRequest(mod.gameDir).catch((error: unknown) => {
          log.warn("The fixed test's request couldn't be removed", error);
        });
      }
      await parts.feed.letGo(HOLDER);
    }
    // A fixed test that didn't run to its end has nothing to compare; followTest may have said why.
    if (rec.test !== null && rec.test.result === null) {
      problem ??= endedEarly ? 'test-stopped' : 'too-short';
      recording = null;
      await tell();
      return;
    }
    const session =
      typeof mod?.session === 'string'
        ? ((await readSession(mod.gameDir, mod.session))?.session ?? null)
        : null;
    const conditions = conditionsOf(rec, session);
    const result = judge({
      readings: rec.readings,
      computerMemoryBytes: parts.computer.totalMemoryBytes,
      graphicsLevel: context.graphicsLevel,
      memory: context.memory,
      cap: conditions.cap,
      freezes: mod?.freezes ?? [],
      fixedTest: rec.test !== null,
      low1:
        mod === null
          ? null
          : lowFps(mod.frames, Math.max(0, ...rec.readings.map((r) => r.slowestMs ?? 0)) || null),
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
        conditions,
        ...(mod?.knowsTest === true ? { freezes: mod.freezes } : {}),
        test: rec.test?.result ?? null,
        session: mod?.session ?? null,
      };
      try {
        const others = otherLevels(check, await earlierChecks());
        if (others.length > 0) check.otherLevels = others;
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

  /** What the game and the computer were in the check, from the mod's lines and session file and the computer. */
  function conditionsOf(rec: Recording, session: SessionFacts): CheckConditions {
    const { context, mod, sampler } = rec;
    const settings = mod?.settings ?? null;
    const card = session?.graphicsCard ?? null;
    return {
      renderDistance: settings?.renderDistance ?? null,
      simulationDistance: settings?.simulationDistance ?? null,
      // The fixed test lifts the limit and vertical sync.
      cap: rec.test === null ? frameCap(settings) : null,
      capKnown: settings !== null,
      shaders: session?.extras.iris === false ? false : (session?.extras.shaders ?? null),
      distantHorizons: session?.extras.distantHorizons ?? null,
      graphicsCard: card,
      graphicsDriver: session?.graphicsDriver ?? null,
      strongerCard: strongerCard(card, context.cards),
      onBattery: context.onBattery === true || parts.perf.onBattery(),
      graphicsMissing: sampler === null ? 'failed' : sampler.graphicsMissing(),
    };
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
      // A line from before this request is the last check's: the mod may be about to start anew, and drops a fixed
      // test's request from before that.
      const from = Math.max(asked - FRESH_LINE_MS, parts.feed.since() ?? 0);
      if (last !== undefined && last.at >= from) {
        return {
          gameDir,
          session: crumb.session?.replace(/\.json$/, '') ?? null,
          pid: crumb.pid,
          knowsTest: last.settings !== null,
          missed: 0,
          seen: 0,
          freezes: [],
          frames: new Map(),
          settings: last.settings,
        };
      }
      await parts.probe.wait(FIRST_LINE_WAIT_MS);
    }
    log.info("The game's mod sent no figures; the performance check reads the computer alone");
    await parts.feed.letGo(HOLDER);
    return null;
  }

  async function start(kind: CheckKind): Promise<CheckStart> {
    const gameDir = await installedGameDir();
    if (gameDir === null) return { ok: false, problem: 'not-installed' };
    const running = await checkGame(parts.platform, gameDir, parts.probe).catch(() => null);
    if (running?.state === 'closed') return { ok: false, problem: 'game-not-running' };

    const mod = await findMod(gameDir);
    if (kind === 'fixed' && mod?.knowsTest !== true) {
      if (mod !== null) await parts.feed.letGo(HOLDER);
      problem = 'test-needs-mod';
      await tell();
      return { ok: false, problem };
    }
    // The system names the game's process on macOS and Linux. On Windows the pack's mod does, when it answers:
    // its breadcrumb is this run's then.
    const pid =
      (await findGamePid(parts.platform, gameDir, parts.probe).catch(() => null)) ??
      mod?.pid ??
      null;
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
    try {
      await record(kind, gameDir, mod, sampler);
    } catch (error) {
      sampler?.close();
      if (mod !== null) await parts.feed.letGo(HOLDER);
      throw error;
    }
    return { ok: true };
  }

  async function record(
    kind: CheckKind,
    gameDir: string,
    mod: ModFeed | null,
    sampler: Sampler | null,
  ): Promise<void> {
    const [installed, graphicsLevel, memory, cards] = await Promise.all([
      readInstallerState(gameDir),
      readGraphicsLevel(gameDir).catch(() => null),
      parts.memory.info(),
      sampler?.cards().catch((): string[] => []) ?? [],
    ]);
    const before = mod === null ? null : ((await readLiveLines(mod.gameDir)).at(-1)?.test ?? null);
    if (kind === 'fixed' && mod !== null) await requestTest(mod.gameDir);
    const rec: Recording = {
      view: {
        length: kind,
        test: kind === 'fixed' ? 'waiting' : null,
        startedAt: parts.now(),
        elapsed: 0,
        now: null,
        computerMemoryBytes: parts.computer.totalMemoryBytes,
        gameMemoryGb: memory.gameGb,
        source: mod === null ? 'system' : 'mod',
      },
      sampler,
      mod,
      looks: 0,
      readings: [],
      test: kind === 'fixed' ? { before: before?.state ?? null, result: null } : null,
      context: {
        packVersion: installed?.version ?? null,
        graphicsLevel,
        shaders: installed?.extras?.some((slug) => slug.toLowerCase() === 'iris') === true,
        memory,
        cards,
        onBattery: parts.perf.onBattery(),
      },
      timer: null,
      ending: false,
    };
    if (mod !== null) mod.seen = rec.view.startedAt;
    recording = rec;
    finished = null;
    problem = null;
    log.info(
      `Performance check started: ${kind === 'fixed' ? 'fixed test' : `${String(kind)} minutes`}, ${rec.view.source} figures`,
    );
    schedule(rec);
    await tell();
  }

  return {
    'performance:get': state,

    'performance:start': async (kind) => {
      if (kind !== 'fixed' && !CHECK_LENGTHS.includes(kind)) {
        throw new RequestError(`Not a kind of check: ${JSON.stringify(kind)}`);
      }
      if (starting || recording !== null) return { ok: false, problem: 'busy' };
      starting = true;
      try {
        return await start(kind);
      } finally {
        starting = false;
      }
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
        const gameDir = await installedGameDir();
        const saved = await parts.reports.save(
          `cosmiocraft-performance-${check.id}.txt`,
          reportText({
            check,
            system: parts.computer.system,
            session:
              gameDir === null || check.session === null || check.session === undefined
                ? null
                : await shareableSession(gameDir, check.session),
          }),
        );
        log.info(`Saved a performance report as ${saved.fileName}`);
        return saved;
      }),

    'performance:show-report': () => {
      parts.reports.show();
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

/**
 * What one line of the mod says about a reading's 2 s. Where the computer doesn't give the graphics card's use, the
 * line's lag does: a card that ends a frame about a frame later than the game sent it has no time to spare.
 */
function modReading(
  line: LiveLine | null,
  graphics: number | null,
): Omit<CheckReading, 'computerMemory'> {
  const counted = line !== null && line.notCounted === null;
  const fps = counted ? line.fps : null;
  const lag = line?.graphicsLagMs ?? null;
  const estimate =
    graphics === null && lag !== null && fps !== null ? Math.min(100, (lag * fps) / 10) : null;
  const bytes = (mb: number | null | undefined) =>
    mb === null || mb === undefined ? null : mb * MB;
  const videoMemory = line?.videoMemoryMb ?? null;
  const videoMemoryFree = line?.videoMemoryFreeMb ?? null;
  return {
    thread: line?.cpuRenderThread ?? null,
    graphics: graphics ?? estimate,
    ...(estimate === null ? {} : { graphicsEstimated: true }),
    gameMemory: bytes(line?.heapUsedMb),
    fps,
    slowestMs: counted ? line.msLongest : null,
    notCounted: line?.notCounted ?? null,
    gcMs: line?.gcMs ?? null,
    processor: line?.cpuComputer ?? null,
    videoMemory:
      videoMemory === null || videoMemoryFree === null
        ? null
        : bytes(videoMemory - videoMemoryFree),
    serverTickMs: line?.serverTickMs ?? null,
  };
}

/** Adds the freezes, frames and settings of the lines that came since the last look. */
function addLines(mod: ModFeed, lines: readonly LiveLine[]): void {
  for (const line of lines) {
    if (line.at <= mod.seen) continue;
    mod.seen = line.at;
    mod.freezes.push(...line.freezes);
    if (line.settings !== null) mod.settings = line.settings;
    for (const [edge, frames] of line.buckets) {
      const key = edge ?? Number.POSITIVE_INFINITY;
      mod.frames.set(key, (mod.frames.get(key) ?? 0) + frames);
    }
  }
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
