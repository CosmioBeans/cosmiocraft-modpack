// When something happened, the way a person says it: "Today at 9:41 PM", "Yesterday at 21:41", or the date, with the
// year only when it isn't this year's.
import type { Texts } from './en.ts';

const TIME_PARTS: ReadonlySet<string> = new Set(['hour', 'minute', 'dayPeriod']);

/** The parts joined, with no line break inside the time of day: "8:40 PM" never ends a line at "8:40". */
function joinParts(parts: readonly Intl.DateTimeFormatPart[]): string {
  return parts
    .map((part, i) =>
      part.type === 'literal' &&
      TIME_PARTS.has(parts[i - 1]?.type ?? '') &&
      TIME_PARTS.has(parts[i + 1]?.type ?? '')
        ? part.value.replace(/\s/g, ' ')
        : part.value,
    )
    .join('');
}

export function whenText(at: number, now: number, t: Texts): string {
  const time = joinParts(
    new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' }).formatToParts(at),
  );
  const day = (ms: number) => new Date(ms).toDateString();
  if (day(at) === day(now)) return t.help.today(time);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day(at) === yesterday.toDateString()) return t.help.yesterday(time);
  const format: Intl.DateTimeFormatOptions =
    new Date(at).getFullYear() === new Date(now).getFullYear()
      ? { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' }
      : { dateStyle: 'long', timeStyle: 'short' };
  return joinParts(new Intl.DateTimeFormat(t.locale, format).formatToParts(at));
}
