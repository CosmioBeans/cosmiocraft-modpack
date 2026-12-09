// Numbers as the player's language writes them. The texts take these ready-made, so a text never does arithmetic.
const GB = 1024 ** 3;

/** 71%, from 0 to 100. */
export function percentText(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    value / 100,
  );
}

/** A share from 0 to 1 as a percentage. */
export function shareText(locale: string, share: number): string {
  return percentText(locale, share * 100);
}

/** Bytes as gigabytes with one decimal: 3.6. */
export function gbNumber(locale: string, bytes: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / GB);
}

/** Whole gigabytes: 16. */
export function wholeGb(bytes: number): number {
  return Math.round(bytes / GB);
}

/** A number with one decimal, as the language writes it. */
export function decimal(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
}

/** Seconds as minutes and seconds: 2:14. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, '0')}`;
}
