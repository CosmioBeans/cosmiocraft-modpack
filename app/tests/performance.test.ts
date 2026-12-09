import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { quietPerf, tempFolder } from './helpers.ts';
import type { SystemProbe } from '../src/core/game/running.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import type { Conversation } from '../src/core/perf/sampler.ts';
import {
  checkId,
  performanceHandlers,
  reportText,
  type PerformanceParts,
} from '../src/core/service/performance.ts';
import { SettingsStore } from '../src/core/settings.ts';
import type { PerformanceState } from '../src/shared/types.ts';

const GB = 1024 ** 3;
const T0 = new Date(2026, 11, 8, 16, 47, 2).getTime();

/**
 * Windows' reader for a game that answers `count` readings with a busy graphics card, then closes. Its thread
 * times grow by 1 s a reading.
 */
function game(count: number): Conversation {
  let read = 0;
  return {
    ask(line) {
      if (line === 'find') return Promise.resolve('pid 4242');
      read++;
      if (read > count + 1) return Promise.resolve('gone');
      return Promise.resolve(`m ${String(5 * GB)} g 98 t 7:${String(read * 1000)}`);
    },
    close: () => undefined,
  };
}

async function setup(readings: number, installed = true) {
  const gameDir = await tempFolder();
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
  // The first call is the start; from then on the clock is far ahead, so every reading is due at once.
  let calls = 0;
  let clock = T0;
  const emitted: PerformanceState[] = [];
  const emit: PerformanceParts['emit'] = (_event, state) => {
    emitted.push(state as PerformanceState);
  };
  const parts = {
    platform: 'windows' as const,
    settings,
    probe: {
      heldElsewhere: () => Promise.resolve(true),
      wait: () => Promise.resolve(),
    } as unknown as SystemProbe,
    perf: quietPerf({
      platform: 'windows',
      writeScript: () => Promise.resolve('read-game.ps1'),
      converse: () => game(readings),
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
    folder: join(home, 'checks'),
    reportFolders: { desktop: join(home, 'Desktop'), downloads: join(home, 'Downloads') },
    computer: { totalMemoryBytes: 16 * GB, cpuCores: 8, system: 'Windows_NT 10.0' },
    showItem: vi.fn(),
    emit,
    log: { info: vi.fn(), warn: vi.fn() },
    now: () => {
      calls++;
      clock += 2000;
      return calls === 1 ? T0 : T0 + 60 * 60 * 1000;
    },
  };
  return { parts, handlers: performanceHandlers(parts), emitted, home };
}

async function settled(get: () => Promise<PerformanceState>): Promise<PerformanceState> {
  let state = await get();
  await vi.waitFor(async () => {
    state = await get();
    expect(state.recording).toBeNull();
  });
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

  it('needs the pack installed, a known length and a check id', async () => {
    const { handlers: h } = await setup(20, false);
    expect(await h['performance:start'](2)).toEqual({ ok: false, problem: 'not-installed' });
    await expect(h['performance:start'](3 as unknown as 2)).rejects.toThrow();
    await expect(h['performance:check']('../settings')).rejects.toThrow();
  });

  it('saves a report on the desktop, or in Downloads without one', async () => {
    const { handlers: h, parts, home } = await setup(200);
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
    expect(parts.showItem).toHaveBeenCalledTimes(1);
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
    const lines = reportText(check, 'Windows_NT 10.0').trim().split('\n');
    expect(lines.filter((line) => /^\d+,/.test(line))).toHaveLength(30);
  });
});
