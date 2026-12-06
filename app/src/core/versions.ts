// Version numbers such as "1.0.2", "v1.2" or "1.3.0-beta.1".

/**
 * Splits a version into four numbers. Anything from the first "-" or "+" is ignored, and missing parts count as 0
 * ("1.2" equals "1.2.0"). null for something that isn't a version, such as a "dev" build.
 */
export function parseVersion(text: string | null | undefined): number[] | null {
  if (text === null || text === undefined) return null;
  let s = text.trim();
  if (/^v/i.test(s)) s = s.slice(1);
  s = s.split(/[-+]/, 1)[0] ?? '';
  const pieces = s.split('.');
  if (pieces.length > 4 || pieces.some((p) => !/^\d{1,9}$/.test(p))) return null;
  const parts = pieces.map(Number);
  while (parts.length < 4) parts.push(0);
  return parts;
}

/** -1, 0 or 1. Something that isn't a version is older than any version. */
export function compareVersions(
  a: string | null | undefined,
  b: string | null | undefined,
): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (pa === null || pb === null) return Number(pa !== null) - Number(pb !== null);
  for (let k = 0; k < 4; k++) {
    const d = (pa[k] ?? 0) - (pb[k] ?? 0);
    if (d !== 0) return Math.sign(d);
  }
  return 0;
}

export function isNewer(
  candidate: string | null | undefined,
  current: string | null | undefined,
): boolean {
  return compareVersions(candidate, current) > 0;
}
