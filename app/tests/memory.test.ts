import { describe, expect, it } from 'vitest';
import {
  clampGb,
  computerMemoryGb,
  DEFAULT_JAVA_ARGS,
  defaultChoiceGb,
  maxGb,
  readXmxGb,
  suggestGb,
  totalGb,
  withXmxGb,
} from '../src/core/game/memory.ts';

const GB = 1024 ** 3;

describe('memory', () => {
  it.each<[string | null, number | null]>([
    ['-Xmx4G', 4],
    ['-Xmx4g -XX:+UseG1GC', 4],
    ['-XX:+UseG1GC -Xmx6144M', 6],
    ['-Xmx8388608K', 8],
    ['-Xmx6442450944', 6],
    ['-Xmx2560m', 2],
    ['-Xmx3584m', 4],
    ['-Xmx512m', 1],
    ['-Xmx4Gb', null],
    ['-Xms2G', null],
    ['', null],
    [null, null],
  ])('read %j as %j GB', (args, gb) => {
    expect(readXmxGb(args)).toBe(gb);
  });

  it.each<[string | null, number, string]>([
    ['-Xmx2G -XX:+UseG1GC', 6, '-Xmx6G -XX:+UseG1GC'],
    ['  -Xmx4096M  ', 5, '-Xmx5G'],
    ['-Xmx2G -XX:+UseZGC -Xmx3G', 4, '-Xmx4G -XX:+UseZGC -Xmx4G'],
    ['-XX:+UseG1GC', 4, '-Xmx4G -XX:+UseG1GC'],
    ['', 3, `-Xmx3G ${DEFAULT_JAVA_ARGS}`],
    [null, 3, `-Xmx3G ${DEFAULT_JAVA_ARGS}`],
  ])('set -Xmx in %j to %i GB and keep the rest', (args, gb, expected) => {
    expect(withXmxGb(args, gb)).toBe(expected);
  });

  it.each([
    [32, 6, 30],
    [16, 6, 14],
    [12, 5, 10],
    [8, 4, 6],
    [6, 4, 4],
    [4, 4, 2],
    [64, 6, 32],
  ])('suggest and limit for a %i GB computer', (total, suggest, max) => {
    expect(suggestGb(total)).toBe(suggest);
    expect(maxGb(total)).toBe(max);
  });

  it('round the computer memory to the nearest GB, halves to even', () => {
    expect(totalGb(17_000_000_000)).toBe(16);
    expect(totalGb(2.5 * GB)).toBe(2);
    expect(totalGb(3.5 * GB)).toBe(4);
  });

  it('start the memory question at the current amount, within the limits', () => {
    expect(defaultChoiceGb(null, 16)).toBe(6);
    expect(defaultChoiceGb(null, 4)).toBe(2);
    expect(defaultChoiceGb(8, 16)).toBe(8);
    expect(defaultChoiceGb(20, 16)).toBe(14);
  });

  it('keep a chosen amount within 2 and 32 GB', () => {
    expect(clampGb(1)).toBe(2);
    expect(clampGb(40)).toBe(32);
    expect(clampGb(5.4)).toBe(5);
    expect(clampGb(Number.NaN)).toBe(2);
  });

  it('know this computer has memory', () => {
    expect(computerMemoryGb()).toBeGreaterThanOrEqual(1);
  });
});
