// The accounts that signed in to the game on this computer, from the starts of its logs, so a log or a report hides
// their names and ids wherever they show. latest.log alone isn't enough: Minecraft starts a new one at midnight, and
// the part of a session after that has no sign-in line, while debug.log and the log rolled at midnight have it.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createGunzip } from 'node:zlib';
import { readHeadAndTail } from './crashes.ts';
import { findPlayerNames, findPlayerUuids } from './redact.ts';

/** How much of the start of each log is read: the sign-in comes in its first lines. */
const HEAD_BYTES = 1024 * 1024;
/** A rolled log larger than this, compressed, isn't read. */
const MAX_ROLLED_BYTES = 8 * 1024 * 1024;
/** Minecraft's rolled logs: 2026-12-13-1.log.gz. */
const ROLLED = /^\d{4}-\d{2}-\d{2}-\d+\.log\.gz$/;

export interface SignedIn {
  names: string[];
  uuids: string[];
}

export const NONE_SIGNED_IN: SignedIn = { names: [], uuids: [] };

/** The names and account ids the game folder's logs show signing in. */
export async function findSignedIn(gameDir: string): Promise<SignedIn> {
  const logs = join(gameDir, 'logs');
  const texts: string[] = [];
  for (const name of ['latest.log', 'debug.log']) {
    const read = await readHeadAndTail(join(logs, name), HEAD_BYTES, 0);
    if (read !== null) texts.push(read.text);
  }
  const rolled = await newestRolled(logs);
  if (rolled !== null) texts.push(await gunzipHead(rolled, HEAD_BYTES));
  const all = texts.join('\n');
  return { names: findPlayerNames(all), uuids: findPlayerUuids(all) };
}

async function newestRolled(logs: string): Promise<string | null> {
  let names: string[];
  try {
    names = (await readdir(logs)).filter((name) => ROLLED.test(name));
  } catch {
    return null;
  }
  let newest: { path: string; mtime: number } | null = null;
  for (const name of names) {
    const path = join(logs, name);
    try {
      const s = await stat(path);
      if (
        s.isFile() &&
        s.size <= MAX_ROLLED_BYTES &&
        (newest === null || s.mtimeMs > newest.mtime)
      ) {
        newest = { path, mtime: s.mtimeMs };
      }
    } catch {
      // gone meanwhile
    }
  }
  return newest?.path ?? null;
}

/** The start of a gzip file's text, without inflating the rest. A damaged file gives what came before the damage. */
async function gunzipHead(path: string, limit: number): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  try {
    const gunzip = createGunzip();
    gunzip.end(await readFile(path));
    for await (const chunk of gunzip) {
      const data = chunk as Buffer;
      chunks.push(data);
      size += data.length;
      if (size >= limit) break;
    }
  } catch {
    // unreadable or damaged: what came before is used
  }
  return Buffer.concat(chunks).subarray(0, limit).toString('utf8');
}
