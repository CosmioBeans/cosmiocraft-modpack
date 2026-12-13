import { describe, expect, it } from 'vitest';
import {
  judge,
  MIN_READINGS,
  memoryIsShort,
  stat,
  type JudgeInput,
} from '../src/core/perf/judge.ts';
import type { CheckReading } from '../src/shared/types.ts';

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
    expect(judge(input(readings))?.frames).toEqual({
      average: (10 * 40 + 9 * 60) / 19,
      lowest: 40,
    });
    expect(judge(input(mix(20, 0, {})))?.frames).toBeNull();
  });

  it('averages only what was read', () => {
    expect(stat([10, null, 30])).toEqual({ average: 20, peak: 30 });
    expect(stat([null, null])).toBeNull();
  });
});
