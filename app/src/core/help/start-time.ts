// How long the game took to start. The pack's CosmioCraft mod notes it in each session file (startup_ms, from the
// start of Java to the first title screen) with the pack version it ran. Without a session file, the logs say it:
// ModernFix (in the pack) logs "Game took 85.558 seconds to start" when the title screen shows, counted the same
// way. The last start is the newest session, or logs/latest.log; the previous pack version's is its newest session,
// or the newest archived log (logs/*.log.gz) from before the last update. The session files also give the medians
// of the recent starts and server joins by pack version (shared/run-times.ts), which is what two versions are
// compared by.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gunzip } from 'node:zlib';
import { readHeadAndTail } from './crashes.ts';
import { isSameRun, type SessionRecord } from '../game/sessions.ts';
import { readInstallerState } from '../pack/installed.ts';
import { versionTimes } from '../../shared/run-times.ts';
import type { StartTimeView } from '../../shared/types.ts';

const STARTED = /\bGame took (\d+(?:\.\d+)?) seconds to start\b/;
/** The title screen shows long before this much log; a log without the line within it never got there. */
const HEAD_BYTES = 16 * 1024 * 1024;
/** Archived logs looked at for the previous version, newest first. */
const ARCHIVES_TRIED = 8;
/**
 * The most of an archived log that is unpacked. Logs pack to a twentieth of their size or less, and a game that
 * logged the same error all evening leaves hundreds of megabytes in one archive; a larger one is skipped.
 */
const ARCHIVE_BYTES = 4 * HEAD_BYTES;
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

async function archivedStart(logs: string, before: number, limit: number): Promise<number | null> {
  const names = (await readdir(logs).catch(() => [] as string[])).filter((n) =>
    n.endsWith('.log.gz'),
  );
  const dated = await Promise.all(
    names.map(async (name) => {
      const info = await stat(join(logs, name)).catch(() => null);
      return { name, mtime: info?.mtimeMs ?? 0, size: info?.size ?? 0 };
    }),
  );
  const older = dated
    .filter((d) => d.mtime > 0 && d.mtime < before)
    .sort((a, b) => b.mtime - a.mtime);
  for (const { name, size } of older.slice(0, ARCHIVES_TRIED)) {
    if (size > limit) continue;
    try {
      const packed = await readFile(join(logs, name));
      const text = (await unzip(packed, { maxOutputLength: limit })).toString('utf8');
      const seconds = startSeconds(text);
      if (seconds !== null) return seconds;
    } catch {
      // A damaged archive, or one that unpacks to more than the limit, is skipped.
    }
  }
  return null;
}

/** A session's start time in seconds; null when it didn't reach the title screen. */
function sessionSeconds(record: SessionRecord | undefined): number | null {
  const ms = record?.session.startupMs ?? null;
  return ms === null || ms <= 0 ? null : ms / 1000;
}

/**
 * The last start time, the previous version's when the pack was updated since, and the recent sessions' medians by
 * version; null without any of them. `sessions` are the mod's session files, newest first.
 */
export async function readStartTimes(
  gameDir: string,
  sessions: readonly SessionRecord[] = [],
  archiveBytes: number = ARCHIVE_BYTES,
): Promise<StartTimeView | null> {
  const state = await readInstallerState(gameDir);
  const logs = join(gameDir, 'logs');
  const latestPath = join(logs, 'latest.log');
  const latestTime = (await stat(latestPath).catch(() => null))?.mtimeMs ?? null;
  const updated = localTime(state?.updated ?? null);
  const previousVersion = state?.previous ?? null;

  // The newest session is the last run unless the log was written well after it: a run without the mod.
  const newest = sessions[0];
  const fromSession =
    newest !== undefined && (latestTime === null || isSameRun(newest, latestTime))
      ? sessionSeconds(newest)
      : null;
  let seconds: number | null;
  let version: string | null;
  if (fromSession !== null && newest !== undefined) {
    seconds = fromSession;
    version = newest.session.packVersion;
  } else {
    const latest = await readHeadAndTail(latestPath, HEAD_BYTES, 0);
    seconds = latest === null ? null : startSeconds(latest.text);
    // latest.log is from the installed version when the game ran after the install.
    const installed = state?.version ?? null;
    version = updated !== null && latestTime !== null && latestTime >= updated ? installed : null;
  }

  const previousSession =
    previousVersion === null
      ? null
      : sessionSeconds(
          sessions.find(
            (r) => r.session.packVersion === previousVersion && sessionSeconds(r) !== null,
          ),
        );
  const previousSeconds =
    previousSession ??
    (previousVersion !== null && updated !== null
      ? await archivedStart(logs, updated, archiveBytes)
      : null);
  const versions = versionTimes(sessions.map((record) => record.session));
  if (seconds === null && previousSeconds === null && versions.length === 0) return null;
  return {
    last: seconds === null ? null : { seconds, version },
    previous:
      previousVersion === null || previousSeconds === null
        ? null
        : { seconds: previousSeconds, version: previousVersion },
    versions,
  };
}
