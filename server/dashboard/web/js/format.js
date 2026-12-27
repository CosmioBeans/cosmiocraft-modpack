// Times, durations, sizes and numbers in the page's locale, through Intl.
import { t } from './i18n.js';

const DAY = 86_400_000;
const cache = new Map();

function intl(kind, options, locale = t.locale) {
  const key = `${locale}|${kind}|${JSON.stringify(options)}`;
  if (!cache.has(key)) cache.set(key, new Intl[kind](locale, options));
  return cache.get(key);
}

/** Latin American Spanish shortens days to "dd." and seconds to "seg." beside "h" and "min"; Spanish itself to "d", "s". */
const timeUnits = () => (t.locale.startsWith('es') ? 'es' : t.locale);

function startOfDay(time) {
  const d = new Date(time);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Whole days between the day of time and today: 0 today, 1 yesterday, -1 tomorrow. */
const daysAgo = (time) => Math.round((startOfDay(Date.now()) - startOfDay(time)) / DAY);

const capitalize = (s) => s.charAt(0).toLocaleUpperCase(t.locale) + s.slice(1);

export const number = (n) => intl('NumberFormat', {}).format(n);

export const percent = (fraction) => intl('NumberFormat', { style: 'percent', maximumFractionDigits: 0 }).format(fraction);

export const decimal = (n, digits = 1) =>
  intl('NumberFormat', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

/** 21:17, or 9:17 PM, by the locale's clock. */
export const clock = (time) => intl('DateTimeFormat', { timeStyle: 'short' }).format(new Date(time));

/** A time of a day in the game from the ticks into it: a day starts at six in the morning, an hour has 1,000 ticks. */
export const gameClock = (ticks) =>
  clock(new Date(2026, 0, 1, (Math.floor(ticks / 1000) + 6) % 24, Math.floor(((ticks % 1000) * 60) / 1000)));

/** A day of the week in short, for a chart's axis: Mon, Tue. */
export const weekday = (time) => capitalize(intl('DateTimeFormat', { weekday: 'short' }).format(new Date(time)));

export const clockSeconds = (time) => intl('DateTimeFormat', { timeStyle: 'medium' }).format(new Date(time));

/** Gives the styles the length of the longest time of day in the page's language, for the columns of times. */
export function setClockLengths() {
  // Wide characters, as in Japanese times, take two places.
  const places = (text) => [...text].reduce((n, c) => n + (c.codePointAt(0) >= 0x1100 ? 2 : 1), 0);
  const longest = (format) => Math.max(...[10, 22].map((hour) => places(format(new Date(2026, 0, 1, hour, 58, 58)))));
  const root = document.documentElement.style;
  root.setProperty('--clock', longest(clock));
  root.setProperty('--clock-seconds', longest(clockSeconds));
}

/** A day heading: Today, Yesterday, a weekday within the week, else the date. */
export function dayName(time) {
  const days = daysAgo(time);
  if (days === 0 || days === 1) return capitalize(intl('RelativeTimeFormat', { numeric: 'auto' }).format(-days, 'day'));
  if (days > 1 && days < 7) return capitalize(intl('DateTimeFormat', { weekday: 'long' }).format(new Date(time)));
  return capitalize(intl('DateTimeFormat', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(time)));
}

export const dayKey = (time) => startOfDay(time);

/** A moment, as short as is clear: 21:17 today; Mon 21:17 within a week either way; 4 Dec 21:17 otherwise. */
export function when(time) {
  const days = daysAgo(time);
  if (days === 0) return clock(time);
  if (Math.abs(days) < 7) {
    return intl('DateTimeFormat', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(time));
  }
  return intl('DateTimeFormat', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(time));
}

/** A day, for something that stays listed: 4 Dec this year, 4 Dec 2025 before. */
export function date(time) {
  const thisYear = new Date(time).getFullYear() === new Date().getFullYear();
  return intl('DateTimeFormat', thisYear ? { day: 'numeric', month: 'short' } : { dateStyle: 'medium' }).format(new Date(time));
}

/** A day with its time, for a row: Today, 21:17; Monday, 21:17 within a week; 4 Dec, 21:17 before. */
export function dayTime(time) {
  const days = daysAgo(time);
  return `${days >= 0 && days < 7 ? dayName(time) : date(time)}, ${clock(time)}`;
}

/** 12 minutes ago, yesterday, 5 days ago. */
export function ago(time) {
  const ms = Date.now() - time;
  const rel = intl('RelativeTimeFormat', { numeric: 'auto' });
  if (ms < 60_000) return rel.format(-Math.max(1, Math.floor(ms / 1000)), 'second');
  if (ms < 3_600_000) return rel.format(-Math.floor(ms / 60_000), 'minute');
  if (ms < DAY) return rel.format(-Math.floor(ms / 3_600_000), 'hour');
  const days = daysAgo(time);
  if (days < 60) return rel.format(-Math.max(1, days), 'day');
  return intl('DateTimeFormat', { dateStyle: 'medium' }).format(new Date(time));
}

/** A length of time in at most two units: 45 s, 12 min, 3 h 4 min, 2 d 3 h. */
export function duration(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  let parts;
  if (s < 60) parts = { seconds: s };
  else if (s < 3600) parts = { minutes: Math.floor(s / 60) };
  else if (s < 48 * 3600) parts = { hours: Math.floor(s / 3600), minutes: Math.floor((s % 3600) / 60) };
  else parts = { days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600) };
  for (const k of Object.keys(parts)) if (parts[k] === 0 && Object.keys(parts).length > 1) delete parts[k];
  if (Intl.DurationFormat) return intl('DurationFormat', { style: 'narrow' }, timeUnits()).format(parts);
  const unit = { seconds: 'second', minutes: 'minute', hours: 'hour', days: 'day' };
  return Object.entries(parts)
    .map(([k, v]) => intl('NumberFormat', { style: 'unit', unit: unit[k], unitDisplay: 'narrow' }, timeUnits()).format(v))
    .join(' ');
}

export const played = (seconds) => duration(seconds * 1000);

export function bytes(n) {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte'];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  if (i === 0) {
    // English and Japanese write the short unit for bytes as "byte" ("189 byte"): the narrow "B", spaced like the
    // larger units ("322 kB"), reads as the others do.
    const parts = intl('NumberFormat', { style: 'unit', unit: 'byte', unitDisplay: 'narrow' }).formatToParts(v);
    if (parts.some((p) => p.type === 'literal')) return parts.map((p) => p.value).join('');
    return parts.map((p) => (p.type === 'unit' ? `\u00a0${p.value}` : p.value)).join('').trim();
  }
  return intl('NumberFormat', {
    style: 'unit',
    unit: units[i],
    unitDisplay: 'short',
    maximumFractionDigits: i === 0 || v >= 100 ? 0 : 1,
  }).format(v);
}

export function distance(metres) {
  if (metres < 1000) return intl('NumberFormat', { style: 'unit', unit: 'meter', unitDisplay: 'short' }).format(metres);
  return intl('NumberFormat', {
    style: 'unit',
    unit: 'kilometer',
    unitDisplay: 'short',
    maximumFractionDigits: metres < 100_000 ? 1 : 0,
  }).format(metres / 1000);
}

/** Milliseconds per tick: 4.2 ms, 38 ms. */
export const ms = (v) =>
  intl('NumberFormat', { style: 'unit', unit: 'millisecond', unitDisplay: 'short', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);

/** Microseconds per tick, as milliseconds from 1000 µs on: 840 µs, 12 µs, 1.3 ms. */
export const micros = (v) =>
  v >= 1000
    ? ms(v / 1000)
    : intl('NumberFormat', { style: 'unit', unit: 'microsecond', unitDisplay: 'short', maximumFractionDigits: v < 10 ? 1 : 0 }).format(v);

/** Ticks per second: 20.0, 18.4. */
export const tps = (v) => decimal(Math.min(v, 20), 1);

/** A short length of time with one decimal and its unit: 2.4 sec. */
export const secondsLong = (msValue) =>
  intl('NumberFormat', { style: 'unit', unit: 'second', unitDisplay: 'short', maximumFractionDigits: 1 }, timeUnits()).format(msValue / 1000);

/** Seconds with one decimal: 2.4. */
export const seconds = (msValue) => decimal(msValue / 1000, 1);
