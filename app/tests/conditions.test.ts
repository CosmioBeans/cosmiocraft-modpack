import { describe, expect, it } from 'vitest';
import { cardName, frameCap, lowFps, strongerCard } from '../src/core/perf/conditions.ts';

const settings = {
  renderDistance: 12,
  simulationDistance: 8,
  maxFps: 260,
  vsync: false,
  refreshRate: 144,
};

describe('the highest frame rate the settings allow', () => {
  it("is the lower of the limit and, with vertical sync, the display's rate", () => {
    expect(frameCap({ ...settings, maxFps: 120 })).toEqual({ fps: 120, by: 'limit' });
    expect(frameCap({ ...settings, vsync: true })).toEqual({ fps: 144, by: 'vsync' });
    expect(frameCap({ ...settings, vsync: true, maxFps: 60 })).toEqual({ fps: 60, by: 'limit' });
  });

  it("is none without a limit, or where the display doesn't tell its rate", () => {
    expect(frameCap(settings)).toBeNull();
    expect(frameCap({ ...settings, vsync: true, refreshRate: null })).toBeNull();
    expect(frameCap(null)).toBeNull();
  });
});

describe('the graphics card', () => {
  it('is named without its connection', () => {
    expect(cardName('NVIDIA GeForce RTX 4070 SUPER/PCIe/SSE2')).toBe(
      'NVIDIA GeForce RTX 4070 SUPER',
    );
    expect(cardName('Intel(R) UHD Graphics 620')).toBe('Intel(R) UHD Graphics 620');
    expect(cardName(null)).toBeNull();
  });

  it.each([
    ['Intel(R) UHD Graphics 620', 'NVIDIA GeForce GTX 1650'],
    ['Intel(R) Iris(R) Xe Graphics', 'NVIDIA GeForce RTX 3050 Laptop GPU'],
    ['AMD Radeon(TM) Graphics', 'AMD Radeon RX 6600M'],
    ['AMD Radeon 780M Graphics', 'NVIDIA GeForce RTX 4060 Laptop GPU'],
    ['AMD Radeon(TM) Vega 8 Graphics', 'NVIDIA GeForce MX450'],
  ])('%s leaves %s unused', (used, other) => {
    expect(strongerCard(used, [used, other])).toBe(other);
  });

  it.each([
    ['NVIDIA GeForce RTX 4070 SUPER', ['Intel(R) UHD Graphics 770']],
    ['Intel(R) Arc(TM) A770 Graphics', ['NVIDIA GeForce RTX 3050']],
    ['AMD Radeon RX 7800 XT', ['AMD Radeon(TM) Graphics']],
    ['Intel(R) UHD Graphics 620', ['Intel(R) UHD Graphics 620', 'Microsoft Basic Display Adapter']],
    ['Intel(R) UHD Graphics 620', []],
  ])('%s is the one to use', (used, cards) => {
    expect(strongerCard(used, cards)).toBeNull();
  });
});

describe('the slowest 1% of frames', () => {
  it('is the rate that 99% of the frames stay above', () => {
    const buckets = new Map([
      [16.5, 980],
      [33.5, 15],
      [Number.POSITIVE_INFINITY, 5],
    ]);
    expect(lowFps(buckets, 412)).toBeCloseTo(1000 / 33.5);
    expect(lowFps(buckets, 412, 0.001)).toBeCloseTo(1000 / 412);
    expect(lowFps(new Map(), 20)).toBeNull();
  });
});
