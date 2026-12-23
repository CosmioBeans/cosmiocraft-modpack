// How long the game takes to start and to join a server, per pack version. One start says little: on one computer
// the starts of one version spread as widely as two versions differ. The median of a version's recent runs is what
// two versions can be compared by, and the count says how much it rests on.
import type { GameSession, RunMedian, VersionTimes } from './types.ts';

/** The pack versions compared: the one of the newest session, and the one played before it. */
const VERSIONS = 2;

/** What a session has to say here: its pack version, its start, and the joins of its worlds. */
type TimedSession = Pick<GameSession, 'packVersion' | 'startupMs' | 'worlds'>;

/** The median of times in milliseconds, in seconds, and how many they are; null for none. */
export function median(times: readonly number[]): RunMedian | null {
  const sorted = times.filter((ms) => Number.isFinite(ms) && ms > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const middle = Math.floor(sorted.length / 2);
  const upper = sorted[middle] ?? 0;
  const ms = sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2;
  return { seconds: ms / 1000, count: sorted.length };
}

/**
 * The start and server-join times of the newest sessions by pack version: the version of the newest session first,
 * then the one played before it. A start counts when the game reached the title screen; a join when it finished
 * and led to a server, since a singleplayer world loads from the disk and says nothing about a server. A version
 * with neither is left out. `sessions` are newest first.
 */
export function versionTimes(sessions: readonly TimedSession[]): VersionTimes[] {
  const byVersion = new Map<string, { starts: number[]; joins: number[] }>();
  for (const session of sessions) {
    const version = session.packVersion;
    if (version === null) continue;
    let times = byVersion.get(version);
    if (times === undefined) {
      if (byVersion.size === VERSIONS) continue;
      times = { starts: [], joins: [] };
      byVersion.set(version, times);
    }
    if (session.startupMs !== null) times.starts.push(session.startupMs);
    for (const world of session.worlds) {
      if (world.kind === 'server' && world.joinMs !== null) times.joins.push(world.joinMs);
    }
  }
  return [...byVersion].flatMap(([version, times]) => {
    const starts = median(times.starts);
    const joins = median(times.joins);
    return starts === null && joins === null ? [] : [{ version, starts, joins }];
  });
}
