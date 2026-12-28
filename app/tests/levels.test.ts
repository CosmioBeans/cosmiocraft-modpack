import { describe, expect, it } from 'vitest';
import { frameAverage, otherLevels } from '../src/core/perf/levels.ts';
import type { CheckConditions, FixedTestResult, PerformanceCheck } from '../src/shared/types.ts';

const GB = 1024 ** 3;

const conditions = (over: Partial<CheckConditions> = {}): CheckConditions => ({
  renderDistance: 12,
  simulationDistance: 8,
  cap: null,
  capKnown: true,
  shaders: false,
  distantHorizons: false,
  graphicsCard: 'Radeon RX 6600',
  graphicsDriver: null,
  strongerCard: null,
  onBattery: false,
  graphicsMissing: null,
  ...over,
});

const test = (fps: number, place: [number, number, number] = [10, 64, 10]): FixedTestResult => ({
  fpsAverage: fps,
  fpsLow1: null,
  msLongest: null,
  dimension: 'minecraft:overworld',
  place,
  renderDistance: 12,
  window: null,
  shaders: false,
});

let made = 0;

/** A check with a frame rate; each one made is a minute later than the one before. */
function check(
  level: PerformanceCheck['graphicsLevel'],
  fps: number | null,
  over: Partial<PerformanceCheck> = {},
): PerformanceCheck {
  made += 1;
  return {
    id: `20261228-12${String(made).padStart(4, '0')}`,
    startedAt: made * 60_000,
    endedAt: made * 60_000 + 30_000,
    length: 2,
    endedEarly: false,
    packVersion: '1.12.4',
    graphicsLevel: level,
    gameMemoryGb: 6,
    computerMemoryBytes: 16 * GB,
    cpuCores: 8,
    shaders: false,
    readings: [],
    result: {
      limit: 'graphics',
      share: 0.8,
      thread: null,
      graphics: null,
      gameMemory: null,
      computerMemory: { average: 8 * GB, peak: 9 * GB },
      frames: fps === null ? null : { average: fps, lowest: fps },
      fix: null,
    },
    conditions: conditions(),
    ...over,
  };
}

describe("the other graphics levels of a check's computer", () => {
  it('names the frame rate of the earlier checks at each other level, lowest level first', () => {
    const earlier = [
      check('medium', 70.6),
      check('low', 90),
      check('medium', 73),
      check('high', 50),
    ];
    const now = check('high', 52.2);
    expect(otherLevels(now, earlier)).toEqual([
      { level: 'low', fps: 90, more: 38, checks: 1 },
      { level: 'medium', fps: 71.8, more: 20, checks: 2 },
    ]);
    // Seen from a lower level, the higher one has fewer frames.
    expect(otherLevels(check('low', 91), earlier)).toEqual([
      { level: 'medium', fps: 71.8, more: -19, checks: 2 },
      { level: 'high', fps: 50, more: -41, checks: 1 },
    ]);
  });

  it('takes the middle one of the five newest checks of a level', () => {
    const earlier = [300, 80, 60, 75, 71, 72].map((fps) => check('medium', fps));
    expect(otherLevels(check('high', 50), earlier)).toEqual([
      { level: 'medium', fps: 72, more: 22, checks: 5 },
    ]);
  });

  it('leaves out checks that were made another way', () => {
    const others = [
      // Another computer, another card, shaders, Distant Horizons, the battery.
      check('medium', 80, { cpuCores: 16 }),
      check('medium', 80, { computerMemoryBytes: 32 * GB }),
      check('medium', 80, { conditions: conditions({ graphicsCard: 'GeForce RTX 4070' }) }),
      check('medium', 80, { conditions: conditions({ shaders: true }) }),
      check('medium', 80, { conditions: conditions({ distantHorizons: true }) }),
      check('medium', 80, { conditions: conditions({ onBattery: true }) }),
      // A fixed test, a check without a frame rate, and two that the game's frame limit held.
      check('medium', 80, { length: 'fixed', test: test(80) }),
      check('medium', null),
      check('medium', 60, { conditions: conditions({ cap: { fps: 60, by: 'vsync' } }) }),
      check('medium', 80, { result: { ...check('medium', 80).result, limit: 'frame-limit' } }),
    ];
    const now = check('high', 50);
    expect(otherLevels(now, others)).toEqual([]);
    // Itself, and a check made after it.
    expect(otherLevels(now, [now, check('medium', 80)])).toEqual([]);
  });

  it('says nothing for a check without a frame rate, without a level, or at the frame limit', () => {
    const earlier = [check('medium', 80)];
    expect(otherLevels(check('high', null), earlier)).toEqual([]);
    expect(otherLevels(check(null, 50), earlier)).toEqual([]);
    const capped = conditions({ cap: { fps: 60, by: 'limit' } });
    expect(otherLevels(check('high', 59, { conditions: capped }), earlier)).toEqual([]);
    // Under its frame limit, the limit is the most another level gives.
    expect(otherLevels(check('high', 40, { conditions: capped }), earlier)).toEqual([
      { level: 'medium', fps: 60, more: 20, checks: 1 },
    ]);
  });

  it('compares a fixed test with the fixed tests from the same place', () => {
    const fixed = (
      level: PerformanceCheck['graphicsLevel'],
      fps: number,
      place?: [number, number, number],
    ) => check(level, fps - 5, { length: 'fixed', test: test(fps, place) });
    const earlier = [fixed('medium', 88), fixed('medium', 140, [500, 64, 10]), check('medium', 70)];
    const now = fixed('high', 61, [14, 66, 6]);
    // The test's own average counts, not the readings'.
    expect(frameAverage(now)).toBe(61);
    expect(otherLevels(now, earlier)).toEqual([{ level: 'medium', fps: 88, more: 27, checks: 1 }]);
    const elsewhere = { ...now, test: { ...test(61), dimension: 'minecraft:the_nether' } };
    expect(otherLevels(elsewhere, earlier)).toEqual([]);
  });
});
