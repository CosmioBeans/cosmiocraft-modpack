import { describe, expect, it } from 'vitest';
import { shownText } from '../src/renderer/texts/pack-text.ts';

describe('pack texts on a screen', () => {
  const text = { en: 'Jump', es: 'Saltar', de: 'Springen' };

  it("shows the app's language where the release has it", () => {
    expect(shownText(text, 'de')).toEqual({ text: 'Springen', lang: undefined });
    expect(shownText(text, 'es')).toEqual({ text: 'Saltar', lang: undefined });
    expect(shownText(text, 'en')).toEqual({ text: 'Jump', lang: undefined });
  });

  it('shows the English, marked as English, where it lacks the language', () => {
    expect(shownText(text, 'fr')).toEqual({ text: 'Jump', lang: 'en' });
    expect(shownText({ en: 'Jump', es: '' }, 'es')).toEqual({ text: 'Jump', lang: 'en' });
    expect(shownText({ en: 'Jump', es: '', ja: '' }, 'ja')).toEqual({ text: 'Jump', lang: 'en' });
  });
});
