// Reads and sets one value in a mod's JSON config file, found by the member names that lead to it ("path"). Only that
// value's text changes, or one member is added: everything else stays exactly as written, numbers such as 0.0 and
// the spacing included, so the mod reads its own file back unchanged. A name that is there twice means its last
// copy, as JSON readers do. The server updater (ConfigEdit.java in server/dashboard) edits JSON settings the same way.

export class JsonConfigError extends Error {}

interface Member {
  name: string;
  /** Where the member's name starts. */
  at: number;
  value: JsonNode;
}

interface JsonNode {
  start: number;
  end: number;
  /** An object's members, in order; undefined for anything else. */
  members?: Member[];
}

const LITERAL = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y;

class Parser {
  private at = 0;
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  document(): JsonNode {
    // A byte order mark before the document is allowed, as most readers allow it.
    if (this.text.startsWith('﻿')) this.at = 1;
    const root = this.value();
    this.space();
    if (this.at !== this.text.length) this.fail('text after the end');
    return root;
  }

  private fail(what: string): never {
    throw new JsonConfigError(`Not valid JSON at character ${String(this.at)}: ${what}`);
  }

  private space(): void {
    while (this.at < this.text.length && ' \t\r\n'.includes(this.text[this.at] ?? '')) this.at++;
  }

  private value(): JsonNode {
    this.space();
    const start = this.at;
    const c = this.text[this.at];
    if (c === '{') return this.object(start);
    if (c === '[') return this.array(start);
    if (c === '"') {
      this.string();
      return { start, end: this.at };
    }
    LITERAL.lastIndex = this.at;
    const match = LITERAL.exec(this.text);
    if (match === null) this.fail('a value was expected');
    this.at += match[0].length;
    return { start, end: this.at };
  }

  private string(): string {
    const start = this.at;
    this.at++;
    while (this.at < this.text.length) {
      const c = this.text[this.at];
      if (c === '\\') this.at += 2;
      else if (c === '"') {
        this.at++;
        try {
          return JSON.parse(this.text.slice(start, this.at)) as string;
        } catch {
          this.fail('a string with a bad escape');
        }
      } else if (c === '\n' || c === '\r') this.fail('a line break inside a string');
      else this.at++;
    }
    return this.fail('a string that never ends');
  }

  private object(start: number): JsonNode {
    this.at++;
    const members: Member[] = [];
    this.space();
    if (this.text[this.at] === '}') {
      this.at++;
      return { start, end: this.at, members };
    }
    for (;;) {
      this.space();
      if (this.text[this.at] !== '"') this.fail('a member name was expected');
      const at = this.at;
      const name = this.string();
      this.space();
      if (this.text[this.at] !== ':') this.fail('":" was expected');
      this.at++;
      members.push({ name, at, value: this.value() });
      this.space();
      const c = this.text[this.at];
      this.at++;
      if (c === '}') return { start, end: this.at, members };
      if (c !== ',') this.fail('"," or "}" was expected');
    }
  }

  private array(start: number): JsonNode {
    this.at++;
    this.space();
    if (this.text[this.at] === ']') {
      this.at++;
      return { start, end: this.at };
    }
    for (;;) {
      this.value();
      this.space();
      const c = this.text[this.at];
      this.at++;
      if (c === ']') return { start, end: this.at };
      if (c !== ',') this.fail('"," or "]" was expected');
    }
  }
}

function notAnObject(path: readonly string[], depth: number): JsonConfigError {
  return new JsonConfigError(
    depth === 0
      ? 'The file is not a JSON object'
      : `${path.slice(0, depth).join('.')} is not an object`,
  );
}

function member(node: JsonNode, name: string): JsonNode | undefined {
  return node.members?.findLast((m) => m.name === name)?.value;
}

/** Where the path leads: the value, or the deepest object on the way and how many names it took to get there. */
function walk(root: JsonNode, path: readonly string[]): { node: JsonNode; depth: number } {
  let node = root;
  for (let depth = 0; depth < path.length; depth++) {
    if (node.members === undefined) return { node, depth };
    const next = member(node, path[depth] ?? '');
    if (next === undefined) return { node, depth };
    node = next;
  }
  return { node, depth: path.length };
}

/**
 * The value's text as written (a string keeps its quotes), or null when it isn't there. Throws JsonConfigError when
 * the text isn't JSON, or when a name on the way leads to something that isn't an object, so the value can't be set.
 */
export function getJsonValue(text: string, path: readonly string[]): string | null {
  if (text.trim() === '') return null;
  const { node, depth } = walk(new Parser(text).document(), path);
  if (depth === path.length) return text.slice(node.start, node.end);
  if (node.members === undefined) throw notAnObject(path, depth);
  return null;
}

/** Whether two JSON texts are the same value, whatever their spacing. */
export function sameJsonValue(a: string, b: string): boolean {
  try {
    return JSON.stringify(JSON.parse(a)) === JSON.stringify(JSON.parse(b));
  } catch {
    return a === b;
  }
}

/** Whether a setting's value is JSON on one line, as settings.json must give it. */
export function isJsonValueText(value: string): boolean {
  if (/[\r\n]/.test(value)) return false;
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

function lineStart(text: string, at: number): number {
  return text.lastIndexOf('\n', at - 1) + 1;
}

function indentAt(text: string, at: number): string {
  return /^[ \t]*/.exec(text.slice(lineStart(text, at)))?.[0] ?? '';
}

/** The file's indent step: the first indented line's indent, or two spaces. */
function indentStep(text: string): string {
  return /\n([ \t]+)\S/.exec(text)?.[1] ?? '  ';
}

/** `"a": {"b": value}` for the names left on the path. */
function memberText(names: readonly string[], value: string): string {
  let inner = value;
  for (let i = names.length - 1; i >= 1; i--) inner = `{${JSON.stringify(names[i])}: ${inner}}`;
  return `${JSON.stringify(names[0])}: ${inner}`;
}

/**
 * The text with the value set: its old text replaced, or a member added to the deepest object the path reaches
 * (with objects for the names after it). Empty text becomes a new document. `newLine` is the file's line ending.
 * Throws JsonConfigError like getJsonValue.
 */
export function setJsonValue(
  text: string,
  path: readonly string[],
  value: string,
  newLine = '\n',
): string {
  if (path.length === 0) throw new JsonConfigError('A JSON setting needs at least one name');
  if (text.trim() === '') {
    let doc = value;
    for (let i = path.length - 1; i >= 0; i--) {
      const pad = '  '.repeat(i + 1);
      doc = `{${newLine}${pad}${JSON.stringify(path[i])}: ${doc}${newLine}${'  '.repeat(i)}}`;
    }
    return doc;
  }
  const { node, depth } = walk(new Parser(text).document(), path);
  if (depth === path.length) return text.slice(0, node.start) + value + text.slice(node.end);
  const members = node.members;
  if (members === undefined) throw notAnObject(path, depth);
  const added = memberText(path.slice(depth), value);
  const last = members.at(-1);
  if (last !== undefined) {
    // After the last member: on a line of its own when the members are on lines of their own.
    const ownLines = text.slice(node.start, last.at).includes('\n');
    const join = ownLines ? `,${newLine}${indentAt(text, last.at)}` : ', ';
    return text.slice(0, last.value.end) + join + added + text.slice(last.value.end);
  }
  // An empty object: the member goes on its own line, unless the whole file is on one line.
  const close = node.end - 1;
  if (!text.includes('\n')) return `${text.slice(0, node.start)}{${added}}${text.slice(node.end)}`;
  const outer = indentAt(text, node.start);
  return `${text.slice(0, node.start)}{${newLine}${outer}${indentStep(text)}${added}${newLine}${outer}}${text.slice(close + 1)}`;
}
