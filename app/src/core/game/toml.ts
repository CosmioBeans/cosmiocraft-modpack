// Reads and sets one key in one [section] of a TOML file, line by line, leaving everything else as it is. An inline
// "# comment" is kept and isn't part of the value, a "[[array]]" header ends a section, and a top-level key (section
// "") goes before the first header. Section and key names match whatever their case.

const HEADER = /^\[\s*([^[\]]+?)\s*\]\s*(?:#.*)?$/;
const ARRAY_HEADER = /^\[\[.*\]\]\s*(?:#.*)?$/;

interface Location {
  /** The section's header line, or -1 (always -1 for the top level). */
  header: number;
  /** The key's line (the last one, if it is there twice), or -1. */
  line: number;
  /** The first line after the section. */
  end: number;
}

function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function leadingWhitespace(line: string): string {
  return /^\s*/.exec(line)?.[0] ?? '';
}

function find(lines: readonly string[], section: string, key: string): Location {
  let header = -1;
  let line = -1;
  let end = lines.length;
  let inSection = section === '';
  const keyLine = new RegExp(`^${escapeRegExp(key)}\\s*=`, 'i');
  for (let i = 0; i < lines.length; i++) {
    const text = (lines[i] ?? '').trim();
    const isArray = ARRAY_HEADER.test(text);
    const match = isArray ? null : HEADER.exec(text);
    if (isArray || match !== null) {
      if (inSection && (header >= 0 || section === '')) {
        end = i;
        break;
      }
      inSection = match !== null && sameName(match[1] ?? '', section);
      if (inSection) header = i;
      continue;
    }
    if (inSection && keyLine.test(text)) line = i;
  }
  return { header, line, end };
}

/** A value and the inline comment after it ("" if none). A '#' inside a string isn't a comment. */
export function splitTomlValue(afterEquals: string): { value: string; comment: string } {
  let inBasic = false;
  let inLiteral = false;
  for (let i = 0; i < afterEquals.length; i++) {
    const c = afterEquals[i];
    if (inBasic) {
      if (c === '\\') i++;
      else if (c === '"') inBasic = false;
      continue;
    }
    if (inLiteral) {
      if (c === "'") inLiteral = false;
      continue;
    }
    if (c === '"') inBasic = true;
    else if (c === "'") inLiteral = true;
    else if (c === '#') {
      return { value: afterEquals.slice(0, i).trim(), comment: afterEquals.slice(i).trimEnd() };
    }
  }
  return { value: afterEquals.trim(), comment: '' };
}

/** The value's text as written (a string keeps its quotes), or null if the key isn't in that section. */
export function getTomlValue(
  lines: readonly string[],
  section: string,
  key: string,
): string | null {
  const at = find(lines, section, key);
  if (at.line < 0) return null;
  const line = lines[at.line] ?? '';
  return splitTomlValue(line.slice(line.indexOf('=') + 1)).value;
}

/** Sets a key to a value written as TOML ("true", "\"text\""), adding the key or its section if missing. */
export function setTomlValue(lines: string[], section: string, key: string, value: string): void {
  const at = find(lines, section, key);
  const found = lines[at.line];
  if (found !== undefined) {
    // The name keeps the way it was written, and an inline comment stays.
    const equals = found.indexOf('=');
    const name = found.slice(0, equals).trim();
    const { comment } = splitTomlValue(found.slice(equals + 1));
    lines[at.line] =
      `${leadingWhitespace(found)}${name} = ${value}` + (comment === '' ? '' : ` ${comment}`);
    return;
  }

  const header = lines[at.header];
  if (header !== undefined) {
    lines.splice(at.header + 1, 0, `${leadingWhitespace(header)}\t${key} = ${value}`);
    return;
  }

  if (section === '' && at.end < lines.length) {
    // A top-level key must come before the first [section], or TOML reads it as part of that section. Comments
    // right above the header belong to it, so the key goes above them.
    let p = at.end;
    while (p > 0 && (lines[p - 1] ?? '').trimStart().startsWith('#')) p--;
    lines.splice(p, 0, `${key} = ${value}`);
    if ((lines[p + 1] ?? '').trim() !== '') lines.splice(p + 1, 0, '');
    return;
  }

  if (lines.length > 0 && (lines.at(-1) ?? '').trim() !== '') lines.push('');
  if (section !== '') lines.push(`[${section}]`);
  lines.push(`${key} = ${value}`);
}
