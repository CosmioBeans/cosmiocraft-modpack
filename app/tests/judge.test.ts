import { describe, expect, it } from 'vitest';
import {
  judge,
  MIN_READINGS,
  memoryIsShort,
  stat,
  type JudgeInput,
} from '../src/core/perf/judge.ts';
import type { CheckReading, Freeze } from '../src/shared/types.ts';

const GB = 1024 ** 3;

const reading = (over: Partial<CheckReading> = {}): CheckReading => ({
  thread: 40,
  graphics: 40,
  gameMemory: 5 * GB,
  computerMemory: 9 * GB,
  ...over,
});

const input = (readings: CheckReading[], over: Partial<JudgeInput> = {}): JudgeInput => ({
  readings,
  computerMemoryBytes: 16 * GB,
  graphicsLevel: 'high',
  memory: { gameGb: 6, suggestedGb: 6, canSet: true },
  ...over,
});

/** `busy` readings like `hot`, then calm ones up to `total`. */
const mix = (total: number, busy: number, hot: Partial<CheckReading>) =>
  Array.from({ length: total }, (_, i) => reading(i < busy ? hot : {}));

describe('judging a check', () => {
  it('says nothing with fewer than half a minute of readings', () => {
    expect(judge(input(mix(MIN_READINGS - 1, MIN_READINGS - 1, { thread: 100 })))).toBeNull();
  });

  it('names nothing when no part stayed at its limit', () => {
    const result = judge(input(mix(30, 10, { thread: 99, graphics: 99 })));
    expect(result?.limit).toBe('none');
    expect(result?.fix).toBeNull();
    expect(result?.thread).toEqual({ average: (10 * 99 + 20 * 40) / 30, peak: 99 });
  });

  it('names the graphics card ahead of a busy thread, and suggests one level lower', () => {
    const result = judge(input(mix(30, 20, { thread: 100, graphics: 97 })));
    expect(result?.limit).toBe('graphics');
    expect(result?.share).toBeCloseTo(20 / 30);
    expect(result?.fix).toEqual({ kind: 'graphics', level: 'medium' });
  });

  it('names the processor when the graphics card had room', () => {
    const result = judge(input(mix(30, 18, { thread: 95 }), { graphicsLevel: 'medium' }));
    expect(result?.limit).toBe('processor');
    expect(result?.fix).toEqual({ kind: 'graphics', level: 'low' });
  });

  it("can't tell the processor from the graphics card when the card wasn't read", () => {
    const readings = mix(30, 18, { thread: 95 }).map((r) => ({ ...r, graphics: null }));
    const result = judge(input(readings, { graphicsLevel: null }));
    expect(result?.limit).toBe('processor-or-graphics');
    expect(result?.graphics).toBeNull();
    expect(result?.fix).toEqual({ kind: 'graphics', level: 'medium' });
  });

  it('has no lower level to offer at Low', () => {
    expect(judge(input(mix(30, 30, { graphics: 99 }), { graphicsLevel: 'low' }))?.fix).toBeNull();
  });

  it('names memory first when the computer ran short, and offers the suggested amount', () => {
    const readings = mix(30, 7, { computerMemory: 15.6 * GB, thread: 100, graphics: 100 });
    const result = judge(input(readings, { memory: { gameGb: 10, suggestedGb: 6, canSet: true } }));
    expect(result?.limit).toBe('computer-memory');
    expect(result?.fix).toEqual({ kind: 'memory', gb: 6 });
  });

  it('offers no memory change when the game has no more than suggested, or the app cannot set it', () => {
    const readings = mix(30, 30, { computerMemory: 15.8 * GB });
    expect(judge(input(readings))?.fix).toBeNull();
    const cannot = { memory: { gameGb: 10, suggestedGb: 6, canSet: false } };
    expect(judge(input(readings, cannot))?.fix).toBeNull();
  });
});

const freeze = (ms: number, cause: Freeze['cause'] = 'game'): Freeze => ({
  at: 0,
  ms,
  cause,
  dimension: 'minecraft:overworld',
  mod: null,
});

describe('freezes, slow moments and the frame rate limit', () => {
  it('names the freezes when no part was at its limit', () => {
    const result = judge(input(mix(30, 0, {}), { freezes: [freeze(700), freeze(36_000)] }));
    expect(result?.limit).toBe('freezes');
    expect(result?.fix).toBeNull();
    // Short ones together under a second aren't the check's result.
    expect(judge(input(mix(30, 0, {}), { freezes: [freeze(300), freeze(400)] }))?.limit).toBe(
      'none',
    );
  });

  it('names a busy part ahead of the freezes, and memory behind a freeze ahead of everything', () => {
    const busy = mix(30, 20, { graphics: 99 });
    expect(judge(input(busy, { freezes: [freeze(5000)] }))?.limit).toBe('graphics');
    expect(judge(input(busy, { freezes: [freeze(5000, 'memory')] }))?.limit).toBe(
      'computer-memory',
    );
  });

  it('offers more memory for freezes that cleaned up a full heap', () => {
    const readings = mix(30, 30, { gameMemory: 3.9 * GB });
    const memory = { gameGb: 4, suggestedGb: 6, canSet: true };
    const freezes = [freeze(2000, 'garbage-collection')];
    expect(judge(input(readings, { memory, freezes }))?.fix).toEqual({ kind: 'memory', gb: 6 });
    expect(judge(input(mix(30, 0, {}), { memory, freezes }))?.fix).not.toBeNull();
    const roomy = mix(30, 30, { gameMemory: 2 * GB });
    expect(judge(input(roomy, { memory, freezes }))?.fix).toBeNull();
  });

  it('names memory when the computer swaps for a tenth of the check', () => {
    const hot = { computerMemory: 15.6 * GB, paging: 40 * 1024 ** 2 };
    expect(judge(input(mix(30, 3, hot)))?.limit).toBe('computer-memory');
    // On Windows, every second reading lacks the figure; those don't make the swapping look rarer.
    const everySecond = mix(60, 8, hot).map((r, i) => ({
      ...r,
      paging: i % 2 === 0 ? (r.paging ?? 0) : null,
    }));
    expect(judge(input(everySecond))?.limit).toBe('computer-memory');
    // Short for a moment without swapping: noticed, not named.
    const result = judge(input(mix(30, 3, { computerMemory: 15.6 * GB })));
    expect(result?.limit).toBe('none');
    expect(result?.memoryLow).toBe(true);
    expect(result?.memoryLeft).toBeCloseTo(0.4 * GB);
  });

  it('says when the frame rate is the highest the settings allow', () => {
    const cap = { fps: 60, by: 'vsync' as const };
    const result = judge(
      input(
        mix(30, 0, {}).map((r) => ({ ...r, fps: 59.4 })),
        { cap },
      ),
    );
    expect(result?.limit).toBe('frame-limit');
    expect(result?.share).toBe(1);
    expect(
      judge(
        input(
          mix(30, 0, {}).map((r) => ({ ...r, fps: 45 })),
          { cap },
        ),
      )?.limit,
    ).toBe('none');
  });

  it('asks for no change when a fixed test runs at a smooth rate', () => {
    const at = (fps: number) => mix(30, 30, { thread: 98, fps });
    expect(judge(input(at(142), { fixedTest: true }))).toMatchObject({
      limit: 'processor',
      fix: null,
    });
    expect(judge(input(at(41), { fixedTest: true }))?.fix).toEqual({
      kind: 'graphics',
      level: 'medium',
    });
  });

  it('finds the part behind the slow moments', () => {
    const slow = { fps: 20, slowestMs: 90, graphics: 99 };
    const readings = mix(30, 6, slow).map((r) => ({ fps: 60, slowestMs: 20, ...r }));
    expect(judge(input(readings))?.slow).toEqual({ count: 6, part: 'graphics' });
    const hitches = mix(30, 2, { slowestMs: 150, gcMs: 140 }).map((r) => ({
      fps: 60,
      slowestMs: 20,
      ...r,
    }));
    expect(judge(input(hitches))?.slow).toEqual({ count: 2, part: 'garbage-collection' });
    const unknown = mix(30, 2, { slowestMs: 150 }).map((r) => ({ fps: 60, slowestMs: 20, ...r }));
    expect(judge(input(unknown))?.slow).toEqual({ count: 2, part: null });
  });

  it("takes the processor's speed only from the readings that worked it", () => {
    const readings = mix(30, 5, { clock: 30 }).map((r) =>
      r.clock === 30 ? r : { ...r, thread: 80, clock: 95 },
    );
    expect(judge(input(readings))?.clockLow).toBe(95);
  });
});

describe('memory and figures', () => {
  it('counts memory as short under 0.7 GB, or 6% of a large computer, left over', () => {
    expect(memoryIsShort(7.2 * GB, 8 * GB)).toBe(false);
    expect(memoryIsShort(7.4 * GB, 8 * GB)).toBe(true);
    expect(memoryIsShort(30.2 * GB, 32 * GB)).toBe(true);
    expect(memoryIsShort(30.2 * GB, 34 * GB)).toBe(false);
  });

  it("gives the frame rate's average and lowest reading when the mod sent it", () => {
    const readings = mix(20, 0, {}).map((r, i) => ({
      ...r,
      fps: i === 3 ? null : 40 + (i % 2) * 20,
    }));
    expect(judge(input(readings, { low1: 31 }))?.frames).toEqual({
      average: (10 * 40 + 9 * 60) / 19,
      lowest: 40,
      low1: 31,
      slowestMs: null,
    });
    expect(judge(input(mix(20, 0, {})))?.frames).toBeNull();
  });

  it('averages only what was read', () => {
    expect(stat([10, null, 30])).toEqual({ average: 20, peak: 30 });
    expect(stat([null, null])).toBeNull();
  });
});
