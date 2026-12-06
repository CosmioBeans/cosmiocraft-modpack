// When something happened, the way a person says it: "Today at 9:41 PM", "Yesterday at 21:41", or the date.
import type { Texts } from './en.ts';
import type { Language } from '../../shared/types.ts';

const LOCALES = { en: 'en', es: 'es-AR' } satisfies Record<Language, string>;

export function whenText(at: number, now: number, language: Language, t: Texts): string {
  const locale = LOCALES[language];
  const time = new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(at);
  const day = (ms: number) => new Date(ms).toDateString();
  if (day(at) === day(now)) return t.help.today(time);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day(at) === yesterday.toDateString()) return t.help.yesterday(time);
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(at);
}
