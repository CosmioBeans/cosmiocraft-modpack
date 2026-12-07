// When something happened, the way a person says it: "Today at 9:41 PM", "Yesterday at 21:41", or the date.
import type { Texts } from './en.ts';

export function whenText(at: number, now: number, t: Texts): string {
  const time = new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' }).format(at);
  const day = (ms: number) => new Date(ms).toDateString();
  if (day(at) === day(now)) return t.help.today(time);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day(at) === yesterday.toDateString()) return t.help.yesterday(time);
  return new Intl.DateTimeFormat(t.locale, { dateStyle: 'long', timeStyle: 'short' }).format(at);
}
