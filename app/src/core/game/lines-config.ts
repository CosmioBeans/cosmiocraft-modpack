// Reads and sets one "key<separator>value" line in a mod's plain config file: BadOptimizations' .txt ("key: value"),
// Iris' .properties ("key=value"), Xaero's .cfg ("key = value"). The key starts its line (after any indent) and is
// followed by "=" or ":"; comment lines never match, and the last matching line counts. Everything else stays as it
// is. The server updater (ConfigEdit.java in server/dashboard) edits these files the same way.

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keyLine(key: string): RegExp {
  return new RegExp(`^([ \\t]*${escapeRegExp(key)}[ \\t]*[:=][ \\t]*)(.*?)[ \\t]*$`);
}

function findLine(
  lines: readonly string[],
  key: string,
): { at: number; match: RegExpExecArray } | null {
  const pattern = keyLine(key);
  for (let at = lines.length - 1; at >= 0; at--) {
    const match = pattern.exec(lines[at] ?? '');
    if (match !== null) return { at, match };
  }
  return null;
}

/** The value after the separator, without the spaces around it, or null when no line has the key. */
export function getLineValue(lines: readonly string[], key: string): string | null {
  return findLine(lines, key)?.match[2] ?? null;
}

/**
 * Sets the key's value: on its line, keeping that line's indent and separator, or on a new line at the end as
 * key + separator + value.
 */
export function setLineValue(lines: string[], key: string, separator: string, value: string): void {
  const found = findLine(lines, key);
  if (found === null) lines.push(`${key}${separator}${value}`);
  else lines[found.at] = `${found.match[1] ?? ''}${value}`;
}

/** Whether a key, separator and value can be written as one line that reads back the same. */
export function isLineSetting(key: string, separator: string, value: string): boolean {
  return (
    /^[^\s:=#!][^\s:=]*$/.test(key) &&
    /^[ \t]*[:=][ \t]*$/.test(separator) &&
    !/[\r\n]/.test(value) &&
    value === value.trim()
  );
}
