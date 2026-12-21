// The moving mark's time, as the built style sheet writes it.
import { describe, expect, it } from 'vitest';
import { milliseconds } from '../src/renderer/design/time.ts';

describe('the moving mark', () => {
  it('reads a CSS time in either unit', () => {
    expect(milliseconds('180ms')).toBe(180);
    expect(milliseconds(' .18s')).toBe(180);
    expect(milliseconds('0.2s')).toBe(200);
    expect(milliseconds('')).toBe(0);
  });
});
