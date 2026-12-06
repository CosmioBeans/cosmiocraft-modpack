// The texts follow the app's writing rules in both languages.
import { describe, expect, it } from 'vitest';
import { en } from '../src/renderer/texts/en.ts';
import { es } from '../src/renderer/texts/es.ts';

/** Every text, with functions called on sample values. */
function allTexts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const call = value as (...args: unknown[]) => unknown;
    return [0, 1, 7].flatMap((n) =>
      allTexts(call(n === 0 ? '1.0.2' : n, 'official'), `${path}(${String(n)})`),
    );
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([k, v]) => allTexts(v, path === '' ? k : `${path}.${k}`));
  }
  return [];
}

describe.each([
  ['English', en],
  ['Spanish', es],
])('%s texts', (_name, texts) => {
  const entries = allTexts(texts);

  it('exist', () => {
    expect(entries.length).toBeGreaterThan(40);
    for (const [path, text] of entries) expect(text.trim(), path).not.toBe('');
  });

  it('use no em or en dashes, and no ellipses that pretend to be busy', () => {
    const dashesAndEllipses = new RegExp('[\\u2013\\u2014\\u2026]|\\.\\.\\.');
    for (const [path, text] of entries) expect(text, path).not.toMatch(dashesAndEllipses);
  });

  it('never print a missing value', () => {
    for (const [path, text] of entries)
      expect(text, path).not.toMatch(/undefined|null|NaN|\[object/);
  });
});
