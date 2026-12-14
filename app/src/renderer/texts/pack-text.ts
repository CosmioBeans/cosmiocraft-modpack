// The pack's own texts from its data files (mods' lines, the key layout's names, lines, notes and groups), which
// come in English and Spanish only: the screens show the Spanish when the app is in Spanish and the release has it,
// and the English otherwise.
import type { Language } from '../../shared/types.ts';

/** A pack text as a screen shows it; lang is "en" when the English stands in for the app's language. */
export interface ShownText {
  text: string;
  lang: string | undefined;
}

export function shownText(text: { en: string; es: string }, language: Language): ShownText {
  if (language === 'es' && text.es !== '') return { text: text.es, lang: undefined };
  return { text: text.en, lang: language === 'en' ? undefined : 'en' };
}
