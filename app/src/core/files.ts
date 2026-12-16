// Small file helpers. Files are replaced whole, so a crash never leaves half of one behind.
import { randomBytes } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The JSON object in a file, or null if the file is missing, isn't JSON, or holds something else. */
export async function readJsonObject(path: string): Promise<JsonObject | null> {
  let text: string;
  try {
    text = await whenNotBusy(() => readFile(path, 'utf8'));
  } catch {
    return null;
  }
  try {
    // Windows PowerShell wrote some of these files with a byte order mark.
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    return isObject(value) ? value : null;
  } catch {
    return null;
  }
}

/** Errors Windows gives for a moment while another program (often an antivirus) has the file open. */
const BRIEFLY_BUSY = new Set(['EPERM', 'EBUSY', 'EACCES']);

/** Does a step with a file, again for about a second while Windows refuses the file for a moment. */
export async function whenNotBusy<T>(step: () => Promise<T>, attempts = 5): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await step();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? '';
      if (attempt >= attempts || !BRIEFLY_BUSY.has(code)) throw error;
      await sleep(100 * attempt);
    }
  }
}

/**
 * Writes a file next to its final name, then moves it into place. Each write has its own temporary name, so two
 * writes never share one; a move that Windows refuses for a moment is tried again.
 */
export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = temporaryName(path);
  try {
    await writeFile(temporary, data, typeof data === 'string' ? 'utf8' : undefined);
    await renameWithRetry(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

function temporaryName(path: string): string {
  return `${path}.${randomBytes(4).toString('hex')}.tmp`;
}

/** Like writeFileAtomic, but finished when it returns, for what is saved while the app exits. */
export function writeFileAtomicSync(path: string, data: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = temporaryName(path);
  try {
    writeFileSync(temporary, data, 'utf8');
    renameSync(temporary, path);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

/** Removes the temporary files of writes to this path that an exit cut off. Only for a file nothing is writing. */
export async function removeUnfinishedWrites(path: string): Promise<void> {
  const name = basename(path);
  const entries = await readdir(dirname(path)).catch(() => []);
  for (const entry of entries) {
    if (!entry.startsWith(`${name}.`) || !/^[0-9a-f]{8}\.tmp$/.test(entry.slice(name.length + 1)))
      continue;
    await rm(join(dirname(path), entry), { force: true }).catch(() => undefined);
  }
}

export async function renameWithRetry(from: string, to: string, attempts = 5): Promise<void> {
  await whenNotBusy(() => rename(from, to), attempts);
}

export function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** True if the path is a folder that exists. */
export async function isFolder(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}
