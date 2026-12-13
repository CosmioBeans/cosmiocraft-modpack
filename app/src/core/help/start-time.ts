// How long the game took to start, from its logs: ModernFix (in the pack) logs "Game took 85.558 seconds to start"
// when the title screen shows, counted from the start of Java. The last start is logs/latest.log; the previous pack
// version's is the newest archived log (logs/*.log.gz) from before the last update.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { readHeadAndTail } from './crashes.ts';
import { readInstallerState } from '../pack/installed.ts';
import type { StartTimeView } from '../../shared/types.ts';

const STARTED = /\bGame took (\d+(?:\.\d+)?) seconds to start\b/;
/** The title screen shows long before this much log; a log without the line within it never got there. */
const HEAD_BYTES = 16 * 1024 * 1024;
/** Archived logs looked at for the previous version, newest first. */
const ARCHIVES_TRIED = 8;
const unzip = promisify(gunzip);

/** The start time in a log, in seconds; null when the game never reached the title screen in it. */
export function startSeconds(log: string): number | null {
  const found = STARTED.exec(log);
  if (found?.[1] === undefined) return null;
  const seconds = Number(found[1]);
  return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}

/** "2026-12-05T13:04:05" in the computer's own time, as the install record writes it; null if it isn't one. */
function localTime(text: string | null): number | null {
  if (text === null || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(text)) return null;
  const time = new Date(text).getTime();
  return Number.isNaN(time) ? null : time;
}

async function archivedStart(logs: string, before: number): Promise<number | null> {
  const names = (await readdir(logs).catch(() => [] as string[])).filter((n) =>
    n.endsWith('.log.gz'),
  );
  const dated = await Promise.all(
    names.map(async (name) => ({
      name,
      mtime: (await stat(join(logs, name)).catch(() => null))?.mtimeMs ?? 0,
    })),
  );
  const older = dated
    .filter((d) => d.mtime > 0 && d.mtime < before)
    .sort((a, b) => b.mtime - a.mtime);
  for (const { name } of older.slice(0, ARCHIVES_TRIED)) {
    try {
      const text = (await unzip(await readFile(join(logs, name)))).toString('utf8');
      const seconds = startSeconds(text);
      if (seconds !== null) return seconds;
    } catch {
      // A damaged archive is skipped.
    }
  }
  return null;
}

/** The last start time and, when the pack was updated since, the previous version's; null without either. */
export async function readStartTimes(gameDir: string): Promise<StartTimeView | null> {
  const state = await readInstallerState(gameDir);
  const logs = join(gameDir, 'logs');
  const latestPath = join(logs, 'latest.log');
  const latest = await readHeadAndTail(latestPath, HEAD_BYTES, 0);
  const latestTime = (await stat(latestPath).catch(() => null))?.mtimeMs ?? null;
  const updated = localTime(state?.updated ?? null);
  const seconds = latest === null ? null : startSeconds(latest.text);
  // latest.log is from the installed version when the game ran after the install.
  const installed = state?.version ?? null;
  const version =
    updated !== null && latestTime !== null && latestTime >= updated ? installed : null;
  const previousVersion = state?.previous ?? null;
  const previousSeconds =
    previousVersion !== null && updated !== null ? await archivedStart(logs, updated) : null;
  if (seconds === null && previousSeconds === null) return null;
  return {
    last: seconds === null ? null : { seconds, version },
    previous:
      previousVersion === null || previousSeconds === null
        ? null
        : { seconds: previousSeconds, version: previousVersion },
  };
}
