// The pack's data (mods, key layout, settings) for the version a player has installed. It comes from the app's
// cache when it is there, from GitHub otherwise; without either, the newest cached version stands in.
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';
import type { PackSource } from '../pack/source.ts';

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
        log.warn(`The data of pack ${version} couldn't be fetched; using the newest cached`, error);
        // Not kept in memory: the right version is fetched again next time.
        return await source.loadNewestCached();
      }
    },
  };
}
