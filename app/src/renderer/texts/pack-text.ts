// The pack's own texts from its data files (mods' lines, the key layout's names, lines, notes and groups): the screens
// show the app's language when the release has it, and the English otherwise. Mods' lines come in English and Spanish
// only; the key layout may have every language.
import type { Language, PackText } from '../../shared/types.ts';

/** A pack text as a screen shows it; lang is "en" when the English stands in for the app's language. */
export interface ShownText {
  text: string;
  lang: string | undefined;
}

export function shownText(text: PackText, language: Language): ShownText {
  const own = language === 'en' ? '' : (text[language] ?? '');
  if (own !== '') return { text: own, lang: undefined };
  return { text: text.en, lang: language === 'en' ? undefined : 'en' };
}
