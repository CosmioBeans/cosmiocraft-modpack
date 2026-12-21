// Times from the style sheets, for animations started in code.

/** A CSS time in milliseconds. The build's CSS minifier may write 180ms as .18s. */
export function milliseconds(time: string): number {
  const value = time.trim();
  const amount = Number.parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  return value.endsWith('ms') ? amount : value.endsWith('s') ? amount * 1000 : amount;
}
