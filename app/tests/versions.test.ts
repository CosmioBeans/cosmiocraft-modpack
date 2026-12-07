import { describe, expect, it } from 'vitest';
import { compareVersions, isNewer, parseVersion } from '../src/core/versions.ts';

describe('versions', () => {
  it('reads versions with or without v, a suffix or missing parts', () => {
    expect(parseVersion('1.0.2')).toEqual([1, 0, 2, 0]);
    expect(parseVersion('v1.2')).toEqual([1, 2, 0, 0]);
    expect(parseVersion('1.3.0-beta.1')).toEqual([1, 3, 0, 0]);
    expect(parseVersion('2.0.0+abc')).toEqual([2, 0, 0, 0]);
  });

  it("doesn't read things that aren't versions", () => {
    for (const text of ['dev', '', '1..2', '1.2.3.4.5', '1.x', null, undefined]) {
      expect(parseVersion(text)).toBeNull();
    }
  });

  it('compares by number, not by text', () => {
    expect(compareVersions('1.0.10', '1.0.9')).toBe(1);
    expect(compareVersions('1.2', '1.2.0')).toBe(0);
    expect(compareVersions('0.9.9', '1.0.0')).toBe(-1);
    expect(isNewer('1.1.0', '1.0.2')).toBe(true);
    expect(isNewer('1.0.2', '1.0.2')).toBe(false);
  });

  it('puts something that is not a version before every version', () => {
    expect(compareVersions('dev', '0.0.1')).toBe(-1);
    expect(compareVersions('0.0.1', 'dev')).toBe(1);
    expect(compareVersions('dev', 'other')).toBe(0);
  });
});
