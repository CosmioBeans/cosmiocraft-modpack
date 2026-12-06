// The texts follow the app's writing rules in both languages.
import { describe, expect, it } from 'vitest';
import { en } from '../src/renderer/texts/en.ts';
import { es } from '../src/renderer/texts/es.ts';

/** Sample values for the texts that take some: versions and names, counts, and lists of names. */
const SAMPLES: unknown[] = ['1.0.2', 0, 1, 7, ['Alpha', 'Beta']];

/** Every text, with functions called on each sample value they accept. */
function allTexts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const call = value as (...args: unknown[]) => unknown;
    const texts = SAMPLES.flatMap((sample) => {
      let text: unknown;
      try {
        text = call(sample, 'official');
      } catch {
        // A count can't be joined like a list: this sample isn't one this text takes.
        return [];
      }
      return allTexts(text, `${path}(${JSON.stringify(sample)})`);
    });
    // A text that took none of the samples would go unchecked.
    return texts.length > 0 ? texts : [[path, '']];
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
