import { appendFileSync, existsSync } from 'node:fs';
import { access, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { quietPerf, tempFolder } from './helpers.ts';
import {
  breadcrumbJson,
  isoTime,
  liveLine,
  sessionJson,
  writeSessionFiles,
} from './session-fixtures.ts';
import { setGraphicsLevel } from '../src/core/game/graphics.ts';
import { createLiveFeed, liveRequestFile } from '../src/core/game/live.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import type { Conversation } from '../src/core/perf/sampler.ts';
import { reportText } from '../src/core/perf/report.ts';
import {
  checkId,
  performanceHandlers,
  type PerformanceParts,
} from '../src/core/service/performance.ts';
import { createReportFiles } from '../src/core/service/reports.ts';
import { SettingsStore } from '../src/core/settings.ts';
import type { PerformanceCheck, PerformanceState } from '../src/shared/types.ts';

const GB = 1024 ** 3;
const T0 = new Date(2026, 11, 8, 16, 47, 2).getTime();

/**
 * Windows' reader for a game that answers `count` readings with a busy graphics card, then closes. Its thread
 * times grow by 1 s a reading.
 */
function game(count: number, onRead?: () => void): Conversation {
  let read = 0;
  return {
    ask(line) {
      if (line === 'find' || line.startsWith('find ')) return Promise.resolve('pid 4242');
      if (line === 'cards')
        return Promise.resolve('cards NVIDIA GeForce RTX 3050|Intel(R) UHD Graphics 620');
      read++;
      onRead?.();
      if (read > count + 1) return Promise.resolve('gone');
      return Promise.resolve(`m ${String(5 * GB)} g 98 x  p  c  t 7:${String(read * 1000)}`);
    },
    close: () => undefined,
  };
}

/** A game with the pack's CosmioCraft mod: its lines, one every 2 s from the check's start. */
interface ModGame {
  lines: number;
  /** Whether the computer's reader finds the game too. */
  sampler: boolean;
  /** Whether the game's files are open, which says that it runs. */
  running?: () => boolean;
  /** Fields of the line at each index. */
  line?: (index: number) => Record<string, unknown>;
  /** Each look at the game finds one more line, as in a running game, rather than all of them. */
  paced?: boolean;
  /** Lines an earlier check left, the last one a second before this one asks; the wait for a new one brings it. */
  leftLines?: boolean;
}

async function setup(readings: number, installed = true, mod: ModGame | null = null) {
  const gameDir = await tempFolder();
  let lines = '';
  const later: string[] = [];
  if (mod !== null) {
    for (let i = 0; i < mod.lines; i++) {
      const line = liveLine(isoTime(T0 + i * 2000), {
        fps: 50 + (i % 3) * 10,
        ms_longest: 30 + i,
        cpu_render_thread_percent: 95,
        heap_used_mb: 3000 + i,
        not_counted: i === 1 && mod.line === undefined ? 'screen open' : null,
        ...mod.line?.(i),
      });
      if (mod.paced === true && (i > 0 || mod.leftLines === true)) later.push(line);
      else lines += line;
    }
    if (mod.leftLines === true) {
      lines = liveLine(isoTime(T0 - 1000), { settings: { render_distance: 12 }, test: null });
    }
    await writeSessionFiles(gameDir, {
      'breadcrumb.json': breadcrumbJson('session-20261208-164000.json', 'in world', 'CosmioCraft'),
      'live.jsonl': lines,
      'session-20261208-164000.json': sessionJson('session-20261208-164000', {
        game: { graphics_card: 'Intel(R) UHD Graphics 620', graphics_driver: '31.0.101' },
      }),
    });
  }
  if (installed) {
    await writeFile(
      join(gameDir, STATE_FILE),
      JSON.stringify({
        pack: 'CosmioCraft',
        version: '1.1.1',
        installed: ['a.jar'],
        extras: ['iris'],
      }),
    );
  }
  await writeFile(join(gameDir, 'options.txt'), 'renderDistance:16\n');
  // The game holds its log open while it runs.
  await mkdir(join(gameDir, 'logs'));
  await writeFile(join(gameDir, 'logs', 'latest.log'), '');
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  await settings.update({ gameDir });
  const home = await tempFolder();
  let waitedForLine = false;
  const readers = { opened: 0, closed: 0 };
  const nextLine = () => {
    const next = later.shift();
    if (next !== undefined) {
      appendFileSync(join(gameDir, 'cosmiocraft', 'sessions', 'live.jsonl'), next);
    }
  };
  // The first call is the start; from then on the clock is far ahead, so every reading is due at once.
  let calls = 0;
  let clock = T0;
  const emitted: PerformanceState[] = [];
  const showItem = vi.fn();
  const emit: PerformanceParts['emit'] = (_event, state) => {
    emitted.push(state as PerformanceState);
  };
  const parts = {
    platform: 'windows' as const,
    settings,
    probe: {
      heldElsewhere: () => Promise.resolve(mod?.running?.() ?? true),
      wait: () => {
        if (mod?.leftLines === true && existsSync(liveRequestFile(gameDir))) {
          waitedForLine = true;
          nextLine();
        }
        return Promise.resolve();
      },
    } as unknown as SystemProbe,
    perf: quietPerf({
      platform: 'windows',
      writeScript: () => Promise.resolve('read-game.ps1'),
      converse: () => {
        const reader =
          mod === null || mod.sampler
            ? game(readings, nextLine)
            : { ask: () => Promise.resolve('none'), close: () => undefined };
        readers.opened++;
        let open = true;
        return {
          ask: (question, timeoutMs) => reader.ask(question, timeoutMs),
          close: () => {
            if (open) readers.closed++;
            open = false;
            reader.close();
          },
        };
      },
      clock: () => clock,
      memory: () => ({ total: 16 * GB, available: 8 * GB }),
    }),
    memory: {
      info: () =>
        Promise.resolve({
          computerGb: 16,
          gameGb: 6,
          suggestedGb: 6,
          minGb: 4,
          maxGb: 12,
          canSet: true,
        }),
    },
    feed: createLiveFeed({ log: { info: vi.fn(), warn: vi.fn() }, now: () => T0 }),
    folder: join(home, 'checks'),
    reports: createReportFiles({
      folders: { desktop: join(home, 'Desktop'), downloads: join(home, 'Downloads') },
      showItem,
    }),
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8, system: 'Windows_NT 10.0' },
    emit,
    log: { info: vi.fn(), warn: vi.fn() },
    // A game with the mod is asked for lines first, at the start too.
    now: () => {
      calls++;
      clock += 2000;
      return calls <= (mod === null ? 1 : 2) ? T0 : T0 + 60 * 60 * 1000;
    },
  };
  return {
    handlers: performanceHandlers(parts),
    parts,
    readers,
    emitted,
    home,
    gameDir,
    showItem,
    waitedForLine: () => waitedForLine,
  };
}

async function settled(get: () => Promise<PerformanceState>): Promise<PerformanceState> {
  let state = await get();
  // Longer than the usual second: a busy computer takes its time over the files a check writes.
  await vi.waitFor(
    async () => {
      state = await get();
      expect(state.recording).toBeNull();
    },
    { timeout: 4000 },
  );
  return state;
}

describe('a performance check', () => {
  it('records to the end, names the part at its limit and keeps the check', async () => {
    const { handlers: h, emitted } = await setup(200);
    expect(await h['performance:start'](2)).toEqual({ ok: true });
    expect((await h['performance:start'](2)).ok).toBe(false);
    const state = await settled(h['performance:get']);
    expect(state.finished).toBe(checkId(T0));
    expect(state.checks).toHaveLength(1);
    expect(emitted.some((s) => s.recording !== null && s.recording.elapsed > 0)).toBe(true);

    const check = await h['performance:check'](checkId(T0));
    expect(check?.readings).toHaveLength(60);
    expect(check?.endedEarly).toBe(false);
    expect(check?.packVersion).toBe('1.1.1');
    expect(check?.shaders).toBe(true);
    expect(check?.result.limit).toBe('graphics');
    expect(check?.result.fix).toEqual({ kind: 'graphics', level: 'medium' });

    expect((await h['performance:close']()).finished).toBeNull();
  });

  it('ends early when the game closes, with what it recorded', async () => {
    const { handlers: h } = await setup(20);
    await h['performance:start'](5);
    const state = await settled(h['performance:get']);
    const check = await h['performance:check'](state.finished ?? '');
    expect(check?.endedEarly).toBe(true);
    expect(check?.readings).toHaveLength(20);
  });

  it('has no result after too few readings', async () => {
    const { handlers: h, home } = await setup(4);
    await h['performance:start'](2);
    const state = await settled(h['performance:get']);
    expect(state.problem).toBe('too-short');
    expect(state.finished).toBeNull();
    expect(await readdir(join(home, 'checks')).catch(() => [])).toEqual([]);
  });

  it('starts once when asked twice, and closes its reader when the start fails', async () => {
    const twice = await setup(200);
    const starts = await Promise.all([
      twice.handlers['performance:start'](2),
      twice.handlers['performance:start'](2),
    ]);
    expect(starts).toEqual([{ ok: true }, { ok: false, problem: 'busy' }]);
    await settled(twice.handlers['performance:get']);
    expect(twice.readers).toEqual({ opened: 1, closed: 1 });

    const failing = await setup(200);
    failing.parts.memory.info = () => Promise.reject(new Error('no answer'));
    await expect(failing.handlers['performance:start'](2)).rejects.toThrow('no answer');
    expect(failing.readers).toEqual({ opened: 1, closed: 1 });
    // The next start isn't kept out by the failed one.
    await expect(failing.handlers['performance:start'](2)).rejects.toThrow('no answer');
  });

  it('needs the pack installed, a known length and a check id', async () => {
    const { handlers: h } = await setup(20, false);
    expect(await h['performance:start'](2)).toEqual({ ok: false, problem: 'not-installed' });
    await expect(h['performance:start'](3 as unknown as 2)).rejects.toThrow();
    await expect(h['performance:check']('../settings')).rejects.toThrow();
  });

  it('saves a report on the desktop, or in Downloads without one', async () => {
    const { handlers: h, showItem, home } = await setup(200);
    await h['performance:start'](2);
    const { finished } = await settled(h['performance:get']);
    const saved = await h['performance:save-report'](finished ?? '');
    expect(saved).toEqual({
      ok: true,
      value: { fileName: `cosmiocraft-performance-${checkId(T0)}.txt`, folder: 'downloads' },
    });
    const text = await readFile(
      join(home, 'Downloads', `cosmiocraft-performance-${checkId(T0)}.txt`),
      'utf8',
    );
    expect(text).toContain('graphics');
    await h['performance:show-report']();
    expect(showItem).toHaveBeenCalledTimes(1);
  });
});

describe('a check of a game with the mod', () => {
  it("takes the frame rate, render thread and Java heap from the mod's lines", async () => {
    const { handlers: h, gameDir } = await setup(200, true, { lines: 60, sampler: true });
    expect(await h['performance:start'](2)).toEqual({ ok: true });
    const recording = (await h['performance:get']()).recording;
    expect(recording?.source).toBe('mod');
    const state = await settled(h['performance:get']);
    const check = await h['performance:check'](state.finished ?? '');
    if (check === null) throw new Error('No check');
    expect(check.source).toBe('mod');
    expect(check.readings).toHaveLength(60);
    expect(check.readings[0]).toEqual({
      thread: 95,
      // The graphics card still comes from the computer.
      graphics: 98,
      gameMemory: 3000 * 1024 ** 2,
      computerMemory: 8 * GB,
      paging: null,
      clock: null,
      fps: 50,
      slowestMs: 30,
      notCounted: null,
      gcMs: 6,
      processor: null,
      videoMemory: null,
      serverTickMs: 19.6,
    });
    // Frames aren't counted while a screen is open.
    expect(check.readings[1]).toMatchObject({
      fps: null,
      slowestMs: null,
      notCounted: 'screen-open',
      thread: 95,
    });
    expect(check.result.frames?.average).toBeCloseTo(60, 0);
    expect(check.result.frames?.lowest).toBe(50);
    expect(check.result.limit).toBe('graphics');
    // The check let go of the game's lines.
    await expect(access(liveRequestFile(gameDir))).rejects.toThrow();

    const report = reportText({ check, system: 'Windows_NT 10.0', session: null });
    expect(report).toContain('second,render_thread_percent,graphics_percent,java_heap_mb');
    expect(report).toContain('\n2,95,98,3000,8192,,,50,30,6,,,20,\n');
    expect(report).toContain('\n4,95,98,3001,8192,,,,,6,,,20,screen-open\n');
  });

  it("keeps the freezes, the game's settings and its graphics card", async () => {
    const { handlers: h, home } = await setup(200, true, {
      lines: 60,
      sampler: true,
      line: (i) => ({
        fps: 60,
        settings: { render_distance: 12, max_fps: 260, vsync: true, refresh_rate: 60 },
        buckets:
          i === 0
            ? [[16.5, 9999]]
            : [
                [16.5, 117],
                [17, 2],
                [50, 1],
              ],
        freezes:
          i === 30
            ? [
                {
                  time: isoTime(T0 + 60_000),
                  ms: 2400,
                  cause: 'garbage collection',
                  dimension: 'minecraft:overworld',
                  mod: null,
                },
              ]
            : [],
      }),
    });
    await h['performance:start'](2);
    const { finished } = await settled(h['performance:get']);
    const check = await h['performance:check'](finished ?? '');
    expect(check?.freezes).toEqual([
      {
        at: T0 + 60_000,
        ms: 2400,
        cause: 'garbage-collection',
        dimension: 'minecraft:overworld',
        mod: null,
      },
    ]);
    expect(check?.conditions).toMatchObject({
      renderDistance: 12,
      cap: { fps: 60, by: 'vsync' },
      capKnown: true,
      graphicsCard: 'Intel(R) UHD Graphics 620',
      strongerCard: 'NVIDIA GeForce RTX 3050',
      graphicsMissing: null,
    });
    // The line from before the start isn't counted: 2 of 120 frames took 17 ms, 1 took 50 ms.
    expect(check?.result.frames?.low1).toBeCloseTo(1000 / 17);

    await h['performance:save-report'](finished ?? '');
    const text = await readFile(
      join(home, 'Downloads', `cosmiocraft-performance-${checkId(T0)}.txt`),
      'utf8',
    );
    expect(text).toContain('Freezes: 1\n');
    expect(text).toContain('Unused stronger graphics card: NVIDIA GeForce RTX 3050');
    // The session goes along, without the name of the server.
    expect(text).toContain('"graphics_card": "Intel(R) UHD Graphics 620"');
    expect(text).not.toContain('"name": "CosmioCraft"');
  });

  it("works the graphics card's use out from the game's frames where the computer doesn't say it", async () => {
    let open = true;
    const { handlers: h } = await setup(0, true, {
      lines: 20,
      sampler: false,
      running: () => open,
      line: () => ({ fps: 50, cpu_render_thread_percent: 95, graphics_lag_ms: 24 }),
    });
    await h['performance:start'](2);
    open = false;
    const { finished } = await settled(h['performance:get']);
    const check = await h['performance:check'](finished ?? '');
    expect(check?.readings[0]).toMatchObject({ graphics: 100, graphicsEstimated: true });
    expect(check?.result.limit).toBe('graphics');
  });

  it("goes on from the mod alone when the computer's reader can't find the game", async () => {
    let open = true;
    const { handlers: h } = await setup(0, true, {
      lines: 20,
      sampler: false,
      running: () => open,
    });
    expect(await h['performance:start'](2)).toEqual({ ok: true });
    // The game closes once its lines end.
    open = false;
    const state = await settled(h['performance:get']);
    const check = await h['performance:check'](state.finished ?? '');
    expect(check?.endedEarly).toBe(true);
    // Two readings without a line, and at the third the game is seen closed.
    expect(check?.readings).toHaveLength(22);
    expect(check?.readings[0]).toMatchObject({ thread: 95, graphics: null, fps: 50 });
    expect(check?.result.limit).toBe('processor-or-graphics');
  });

  it("reads the computer alone when the game's mod sends nothing", async () => {
    const { handlers: h, gameDir } = await setup(200, true, { lines: 0, sampler: true });
    expect(await h['performance:start'](2)).toEqual({ ok: true });
    expect((await h['performance:get']()).recording?.source).toBe('system');
    await settled(h['performance:get']);
    await expect(access(liveRequestFile(gameDir))).rejects.toThrow();
  });
});

describe('a check on a computer checked before', () => {
  it('keeps what the earlier checks averaged at another graphics level', async () => {
    const mod = { lines: 60, sampler: true, line: () => ({ fps: 60 }) };
    // A first check tells how this computer and game are described.
    const first = await setup(200, true, mod);
    await first.handlers['performance:start'](2);
    const { finished: firstId } = await settled(first.handlers['performance:get']);
    const like = await first.handlers['performance:check'](firstId ?? '');
    if (like === null) throw new Error('No check');
    expect(like.otherLevels).toBeUndefined();

    const { handlers: h, home, gameDir } = await setup(200, true, mod);
    const optionLines: string[] = [];
    setGraphicsLevel(optionLines, 'high');
    await writeFile(join(gameDir, 'options.txt'), optionLines.join('\n') + '\n');
    const earlier: PerformanceCheck = {
      ...like,
      id: checkId(T0 - 24 * 60 * 60 * 1000),
      startedAt: T0 - 24 * 60 * 60 * 1000,
      graphicsLevel: 'medium',
      result: { ...like.result, frames: { average: 81.4, lowest: 70 } },
    };
    await mkdir(join(home, 'checks'), { recursive: true });
    await writeFile(join(home, 'checks', `${earlier.id}.json`), JSON.stringify(earlier));

    await h['performance:start'](2);
    const { finished } = await settled(h['performance:get']);
    const check = await h['performance:check'](finished ?? '');
    expect(check?.graphicsLevel).toBe('high');
    expect(check?.otherLevels).toEqual([{ level: 'medium', fps: 81.4, more: 21, checks: 1 }]);
    if (check === null) throw new Error('No check');
    expect(reportText({ check, system: 'Windows_NT 10.0', session: null })).toContain(
      'Earlier checks of this computer at the medium graphics level: average 81 FPS (1)',
    );
  });
});

describe('the fixed test', () => {
  const settings = { render_distance: 12, max_fps: 60, vsync: false, refresh_rate: 60 };
  const result = {
    fps_average: 87.4,
    fps_low_1pct: 45.1,
    ms_longest: 61,
    dimension: 'minecraft:overworld',
    place: [10, 64, -20],
    render_distance: 12,
    window_width: 1920,
    window_height: 1080,
    shaders: false,
  };
  /** The mod's lines show an earlier test's end, the wait of `waits` lines, the run, then how it ended. */
  const lines =
    (waits: number, runs: number, end: string) =>
    (i: number): Record<string, unknown> => {
      const state =
        i < 2 ? 'done' : i < 2 + waits ? 'waiting' : i < 2 + waits + runs ? 'running' : end;
      return { settings, test: { state, seconds: 0, result: state === 'done' ? result : null } };
    };

  it("records while the mod's test runs and keeps what it measured", async () => {
    const { handlers: h, gameDir } = await setup(200, true, {
      lines: 60,
      sampler: true,
      paced: true,
      line: lines(5, 30, 'done'),
    });
    expect(await h['performance:start']('fixed')).toEqual({ ok: true });
    const started = (await h['performance:get']()).recording;
    expect(started?.test).toBe('waiting');
    expect(await readFile(join(gameDir, 'cosmiocraft', 'sessions', 'test.request'), 'utf8')).toBe(
      'CosmioCraft app\n',
    );
    const state = await settled(h['performance:get']);
    const check = await h['performance:check'](state.finished ?? '');
    expect(check?.length).toBe('fixed');
    expect(check?.test).toMatchObject({ fpsAverage: 87.4, fpsLow1: 45.1, place: [10, 64, -20] });
    expect(check?.readings).toHaveLength(30);
    // The test lifts the game's frame rate limit.
    expect(check?.conditions?.cap).toBeNull();
    expect(state.checks[0]?.test?.fpsAverage).toBe(87.4);
  });

  it("waits for the game's answer to this request, not the last check's lines", async () => {
    const { handlers: h, waitedForLine } = await setup(200, true, {
      lines: 60,
      sampler: true,
      paced: true,
      leftLines: true,
      line: lines(5, 30, 'done'),
    });
    expect(await h['performance:start']('fixed')).toEqual({ ok: true });
    expect(waitedForLine()).toBe(true);
    const state = await settled(h['performance:get']);
    expect(state.problem).toBeNull();
    expect((await h['performance:check'](state.finished ?? ''))?.test).not.toBeNull();
  });

  it('has no result when the player stopped it', async () => {
    const { handlers: h } = await setup(200, true, {
      lines: 60,
      sampler: true,
      paced: true,
      line: lines(5, 20, 'stopped'),
    });
    await h['performance:start']('fixed');
    const state = await settled(h['performance:get']);
    expect(state.problem).toBe('test-stopped');
    expect(state.finished).toBeNull();
  });

  it('needs a game whose mod has the test', async () => {
    const without = await setup(200);
    expect(await without.handlers['performance:start']('fixed')).toEqual({
      ok: false,
      problem: 'test-needs-mod',
    });
    const older = await setup(200, true, { lines: 60, sampler: true });
    expect(await older.handlers['performance:start']('fixed')).toEqual({
      ok: false,
      problem: 'test-needs-mod',
    });
    await expect(access(liveRequestFile(older.gameDir))).rejects.toThrow();
  });
});

describe('a check id and report', () => {
  it('is the start time in local time', () => {
    expect(checkId(T0)).toBe('20261208-164702');
  });

  it('has the readings as comma-separated values', async () => {
    const { handlers: h } = await setup(30);
    await h['performance:start'](2);
    const { finished } = await settled(h['performance:get']);
    const check = await h['performance:check'](finished ?? '');
    if (check === null) throw new Error('No check');
    const lines = reportText({ check, system: 'Windows_NT 10.0', session: null })
      .trim()
      .split('\n');
    expect(lines.filter((line) => /^\d+,/.test(line))).toHaveLength(30);
  });
});
