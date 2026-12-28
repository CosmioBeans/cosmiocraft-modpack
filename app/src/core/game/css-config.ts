// Reads and sets one "key: value;" line in one "#name { }" block of a config file written as style-sheet rules, which
// is how EMI keeps its settings (config/emi.css). A block starts on a line of its own ("#ui {"), every value has a
// line, and a line that starts with "}" ends the block. The key starts its line (after any indent), so the comment
// lines above it never match; the last matching line of the block counts, and the first block of that name.
// Everything else stays as it is.

interface Location {
  /** The block's first line ("#ui {"), or -1. */
  header: number;
  /** The key's line in that block (the last one, if it is there twice), or -1. */
  line: number;
  /** The line that closes the block, or the count of lines when nothing closes it. */
  end: number;
}

const HEADER = /^[#.]?(\w+)\s*\{$/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The key's line: what comes before the value, the value (a text keeps its quotes), and the ";" with what follows. */
function keyLine(key: string): RegExp {
  return new RegExp(
    `^([ \\t]*${escapeRegExp(key)}[ \\t]*:[ \\t]*)("[^"]*"|'[^']*'|[^;]*?)[ \\t]*(;.*)?$`,
  );
}

function leadingWhitespace(line: string): string {
  return /^\s*/.exec(line)?.[0] ?? '';
}

function find(lines: readonly string[], block: string, key: string): Location {
  const pattern = keyLine(key);
  let header = -1;
  let line = -1;
  for (let i = 0; i < lines.length; i++) {
    const text = (lines[i] ?? '').trim();
    if (header < 0) {
      if (HEADER.exec(text)?.[1] === block) header = i;
    } else if (text.startsWith('}')) {
      return { header, line, end: i };
    } else if (pattern.test(lines[i] ?? '')) {
      line = i;
    }
  }
  return { header, line, end: lines.length };
}

/** The value as written, without its ";" (a text keeps its quotes), or null if the key isn't in that block. */
export function getCssValue(lines: readonly string[], block: string, key: string): string | null {
  const at = find(lines, block, key);
  return at.line < 0 ? null : (keyLine(key).exec(lines[at.line] ?? '')?.[2] ?? null);
}

/**
 * Sets the key's value: on its line, keeping that line's indent, or on a new line at the top of its block, or in a new
 * block at the end of the file.
 */
export function setCssValue(lines: string[], block: string, key: string, value: string): void {
  const at = find(lines, block, key);
  const match = keyLine(key).exec(lines[at.line] ?? '');
  if (at.line >= 0 && match !== null) {
    lines[at.line] = `${match[1] ?? ''}${value}${match[3] ?? ';'}`;
    return;
  }
  const header = lines[at.header];
  if (header !== undefined) {
    lines.splice(at.header + 1, 0, `${leadingWhitespace(header)}\t${key}: ${value};`);
    return;
  }
  if (lines.length > 0 && (lines.at(-1) ?? '').trim() !== '') lines.push('');
  lines.push(`#${block} {`, `\t${key}: ${value};`, '}');
}

/** Whether a block's name, a key and a value can be written as one line of a block that reads back the same. */
export function isCssSetting(block: string, key: string, value: string): boolean {
  return (
    /^\w+$/.test(block) &&
    /^[A-Za-z0-9_.-]+$/.test(key) &&
    /^("[^"\r\n]*"|[^\s;{}"']([^;{}"'\r\n]*[^\s;{}"'])?)$/.test(value) &&
    !value.includes('/*')
  );
}
