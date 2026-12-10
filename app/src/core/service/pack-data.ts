// The pack's data (mods, key layout, settings) for the version a player has installed, and for the version an
// install puts in. The installed version's data comes from the app's cache when it is there, from GitHub otherwise;
// without either, the newest cached version stands in, since it only describes the game. An install never takes
// another version in place of the one it was asked for: it fails with the reason instead.
import { ActionError } from './problems.ts';
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';
import { PACK_TAG } from '../pack/releases.ts';
import { releaseFailure, type PackSource } from '../pack/source.ts';
import { RequestError } from '../request-error.ts';
import type { ActionProblem, ReleaseProblem } from '../../shared/types.ts';

export interface PackDataAccess {
  /** The data of a pack version, or null when it can't be had at all. */
  forVersion(version: string): Promise<PackData | null>;
}

export function createPackDataAccess(source: PackSource, log: Log): PackDataAccess {
  const known = new Map<string, PackData>();

  return {
    async forVersion(version) {
      const kept = known.get(version);
      if (kept !== undefined) return kept;
      try {
        const data = await source.load(await source.findVersion(version));
        known.set(version, data);
        return data;
      } catch (error) {
        // Not kept in memory: the right version is fetched again next time.
        const same = await source.loadCached(version);
        if (same !== null) {
          log.warn(`Pack ${version} couldn't be checked on GitHub; using its cached copy`, error);
          return same;
        }
        log.warn(`The data of pack ${version} couldn't be fetched; using the newest cached`, error);
        return await source.loadNewestCached();
      }
    },
  };
}

/** The problem the screens explain when a release can't be installed. */
export function releaseActionProblem(problem: ReleaseProblem): ActionProblem {
  switch (problem) {
    case 'offline':
    case 'rate-limited':
    case 'needs-newer-app':
    case 'bad-release':
    case 'disk':
      return problem;
    case 'no-release':
      return 'bad-release';
  }
}

/**
 * The data of the pack version an install puts in: `version` when the screens name one (the version Home
 * announced), else the newest release. When that one can't be used, the install fails with the reason; an older
 * cached copy never stands in for it.
 */
export async function packToInstall(
  source: PackSource,
  version: string | undefined,
  signal?: AbortSignal,
): Promise<PackData> {
  if (version === undefined) {
    const latest = await source.loadLatest(signal === undefined ? {} : { signal });
    if (latest.data === null) {
      const problem = latest.problem ?? 'bad-release';
      throw new ActionError(
        releaseActionProblem(problem),
        `The newest pack can't be used: ${problem}`,
      );
    }
    return latest.data;
  }
  if (typeof version !== 'string' || !PACK_TAG.test(`v${version}`)) {
    throw new RequestError(`Not a pack version: ${JSON.stringify(version)}`);
  }
  try {
    return await source.load(
      await source.findVersion(version),
      signal === undefined ? {} : { signal },
    );
  } catch (error) {
    const { problem } = releaseFailure(error);
    throw new ActionError(
      releaseActionProblem(problem),
      `Pack ${version} can't be used: ${problem}`,
    );
  }
}
