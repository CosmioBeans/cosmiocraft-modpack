// options.txt in a game folder: Minecraft's settings, one "name:value" line each. Only the lines asked for change;
// every other line keeps its text and its place. The same line-by-line reading serves mods' TOML files.
import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { writeFileAtomic } from '../files.ts';

export const OPTIONS_FILE = 'options.txt';

/** Where copies of changed files go, inside the game folder. */
export const BACKUPS_FOLDER = 'backups';

export type GameFileProblem =
  /** The file or its folder is read-only, or the player may not change it. */
  | 'read-only'
  /** Another program, usually the game, holds the file. */
  | 'in-use'
  | 'disk-full'
  /** Any other problem reading or writing. */
  | 'disk'
  /** The pack's data names a file outside the game folder. */
  | 'bad-path';

export class GameFileError extends Error {
  readonly problem: GameFileProblem;
  readonly path: string;

  constructor(problem: GameFileProblem, path: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'GameFileError';
    this.problem = problem;
    this.path = path;
  }
}

/** Runs one file step; a failure becomes a GameFileError that says what went wrong. */
export async function fileStep<T>(path: string, step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (error) {
    if (error instanceof GameFileError || !hasCode(error)) throw error;
    throw new GameFileError(problemOf(error.code), path, `${path}: ${error.message}`, {
      cause: error,
    });
  }
}

function hasCode(error: unknown): error is Error & { code: string } {
  return error instanceof Error && typeof (error as { code?: unknown }).code === 'string';
}

function problemOf(code: string): GameFileProblem {
  switch (code) {
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return 'read-only';
    case 'EBUSY':
      return 'in-use';
    case 'ENOSPC':
    case 'EDQUOT':
      return 'disk-full';
    default:
      return 'disk';
  }
}

/**
 * A text file as lines. It is written back with the line endings it had (CRLF if it had any, otherwise LF; a new
 * file gets LF), in UTF-8 without a byte order mark. Empty lines at its end are dropped when it is read.
 */
export interface LinesFile {
  readonly path: string;
  lines: string[];
  readonly newLine: '\n' | '\r\n';
  /** The text as it was read, without a byte order mark; "" for a new file. */
  readonly original: string;
  readonly existed: boolean;
}

export async function readLinesFile(path: string): Promise<LinesFile> {
  const text = await fileStep(path, () =>
    readFile(path, 'utf8').catch((error: unknown) => {
      if (hasCode(error) && error.code === 'ENOENT') return null;
      throw error;
    }),
  );
  if (text === null) return { path, lines: [], newLine: '\n', original: '', existed: false };
  // Java reads a byte order mark as part of the first line, so it is never written back.
  const original = text.replace(/^\uFEFF/, '');
  const lines = original.split(/\r?\n/);
  while (lines.length > 0 && lines.at(-1) === '') lines.pop();
  return {
    path,
    lines,
    newLine: original.includes('\r\n') ? '\r\n' : '\n',
    original,
    existed: true,
  };
}

export function renderLines(file: LinesFile): string {
  return file.lines.join(file.newLine) + file.newLine;
}

export function linesChanged(file: LinesFile): boolean {
  return renderLines(file) !== file.original;
}

export async function saveLinesFile(file: LinesFile): Promise<void> {
  await fileStep(file.path, () => writeFileAtomic(file.path, renderLines(file)));
}

/** "2026-12-05_10-00-00" in the computer's own time, for naming backup copies. */
export function backupStamp(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${String(now.getFullYear())}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${day}_${two(now.getHours())}-${two(now.getMinutes())}-${two(now.getSeconds())}`;
}

/** Copies a file before it changes, so the player can get it back. */
export async function backUpFile(from: string, to: string): Promise<void> {
  await fileStep(to, async () => {
    await mkdir(dirname(to), { recursive: true });
    await copyFile(from, to);
  });
}

export function optionsPath(gameDir: string): string {
  return join(gameDir, OPTIONS_FILE);
}

/** The game folder's options.txt; a missing one reads as a new, empty file. */
export async function readOptions(gameDir: string): Promise<LinesFile> {
  return await readLinesFile(optionsPath(gameDir));
}

/**
 * Starts a new options.txt with its version line. Without one, Minecraft takes the file for one from its oldest
 * versions and converts every value again.
 */
export function addVersionIfNew(file: LinesFile, optionsVersion: number): void {
  if (file.lines.length === 0) file.lines.push(`version:${String(optionsVersion)}`);
}

/** The name and value of an options.txt line, or null for a line Minecraft skips. */
export function parseOption(line: string): { name: string; value: string } | null {
  // Minecraft splits at the first colon only: key values such as "key.keyboard.z:ALT" hold one too.
  const at = line.indexOf(':');
  return at < 0 ? null : { name: line.slice(0, at), value: line.slice(at + 1) };
}

/** Where an option is, or -1. Minecraft reads the last copy of a name, so that is the one found. */
export function findOption(lines: readonly string[], name: string): number {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (parseOption(lines[i] ?? '')?.name === name) return i;
  }
  return -1;
}

/** An option's value as it is written, or null if options.txt doesn't have it. */
export function getOption(lines: readonly string[], name: string): string | null {
  const at = findOption(lines, name);
  return at < 0 ? null : (parseOption(lines[at] ?? '')?.value ?? null);
}

/** Sets an option in its own line, or adds it at the end. True if the text changed. */
export function setOption(lines: string[], name: string, value: string): boolean {
  const line = `${name}:${value}`;
  const at = findOption(lines, name);
  if (at < 0) {
    lines.push(line);
    return true;
  }
  if (lines[at] === line) return false;
  lines[at] = line;
  return true;
}
