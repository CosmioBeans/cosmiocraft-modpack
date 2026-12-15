// The texts follow the app's writing rules in every language.
import { describe, expect, it } from 'vitest';
import { TEXTS } from '../src/renderer/texts/all.ts';
import { LANGUAGES, matchLanguage } from '../src/shared/types.ts';

/** Sample values for the texts that take some: versions and names, counts, and lists of names. */
const SAMPLES: unknown[] = ['1.0.2', 0, 1, 2, 5, 7, 21, 22, ['Alpha', 'Beta']];

/** Every text, with functions called on each sample value they accept. */
function allTexts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const call = value as (...args: unknown[]) => unknown;
    const texts = SAMPLES.flatMap((sample) => {
      let text: unknown;
      try {
        text = call(sample, 'official', 'official');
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

describe.each(LANGUAGES.map((language) => [language, TEXTS[language]] as const))(
  '%s texts',
  (_language, texts) => {
    const entries = allTexts(texts);

    it('exist', () => {
      expect(entries.length).toBeGreaterThan(40);
      for (const [path, text] of entries) expect(text.trim(), path).not.toBe('');
    });

    it('use no em or en dashes, and no ellipses that pretend to be busy', () => {
      const dashesAndEllipses = new RegExp('[\\u2013\\u2014\\u2026]|\\.\\.\\.');
      for (const [path, text] of entries) expect(text, path).not.toMatch(dashesAndEllipses);
    });

    // A no-break space that lost its backslash shows as "00a0" in the middle of a sentence.
    it('never show the code of a character', () => {
      for (const [path, text] of entries) expect(text, path).not.toMatch(/u?00a0|\\u|&nbsp;/i);
    });

    // Whole words only: Italian's "Annulla" and "nulla" are words of their own.
    it('never print a missing value', () => {
      for (const [path, text] of entries)
        expect(text, path).not.toMatch(/\b(?:undefined|null|NaN)\b|\[object/);
    });

    it('name a page in a link exactly as the page names itself', () => {
      const links: { page: keyof typeof texts.nav; text: string }[] = [];
      const walk = (value: unknown): void => {
        if (typeof value === 'function') {
          for (const sample of SAMPLES) {
            try {
              walk((value as (...args: unknown[]) => unknown)(sample, 'official'));
            } catch {
              // Not a sample this text takes.
            }
          }
        } else if (Array.isArray(value)) {
          for (const item of value) walk(item);
        } else if (typeof value === 'object' && value !== null) {
          if ('page' in value && 'text' in value) links.push(value as (typeof links)[number]);
          else for (const item of Object.values(value)) walk(item);
        }
      };
      walk(texts);
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) expect(link.text, link.page).toBe(texts.nav[link.page]);
    });
  },
);

describe('languages', () => {
  it('each have a name of their own', () => {
    const names = LANGUAGES.map((language) => TEXTS[language].languageName);
    expect(new Set(names).size).toBe(LANGUAGES.length);
  });

  it("follow the computer's first language the app has", () => {
    expect(matchLanguage(['de-AT', 'en-US'])).toBe('de');
    expect(matchLanguage(['nl-NL', 'fr-BE'])).toBe('fr');
    expect(matchLanguage(['es-AR'])).toBe('es');
    expect(matchLanguage(['pt-PT'])).toBe('pt-BR');
    expect(matchLanguage(['zh-TW'])).toBe('zh-Hans');
    expect(matchLanguage(['ja_JP'])).toBe('ja');
    expect(matchLanguage(['nl-NL'])).toBe('en');
    expect(matchLanguage([])).toBe('en');
  });
});
