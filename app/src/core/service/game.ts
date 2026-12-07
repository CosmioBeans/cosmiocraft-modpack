// What the pages that change the game need first: the game folder the pack is installed in, its version's data,
// and a way to make sure Minecraft isn't running from it.
import type { PackDataAccess } from './pack-data.ts';
import type { UserDirs } from '../game/folders.ts';
import { ensureClosed, type SystemProbe } from '../game/running.ts';
import type { PackData } from '../pack/data.ts';
import { readInstalledPack } from '../pack/installed.ts';
import type { SettingsStore } from '../settings.ts';

export interface InstalledGame {
  gameDir: string;
  version: string;
  pack: PackData;
}

export type GameLookup =
  | { state: 'not-installed' }
  /** Installed, but its version's data couldn't be fetched or found in the cache. */
  | { state: 'no-pack-data'; gameDir: string; version: string }
  | ({ state: 'ready' } & InstalledGame);

export interface GameAccess {
  find(): Promise<GameLookup>;
  /**
   * Throws GameOpenError if Minecraft runs from the folder (or, with launchers, a launcher is open). When the
   * computer can't tell, the change goes ahead: the old app did the same where it couldn't look.
   */
  ensureClosed(gameDir: string, launchers?: boolean): Promise<void>;
}

export function createGameAccess(
  settings: SettingsStore,
  packData: PackDataAccess,
  dirs: UserDirs,
  probe: SystemProbe,
): GameAccess {
  return {
    async find() {
      const { gameDir } = settings.current;
      if (gameDir === null) return { state: 'not-installed' };
      const installed = await readInstalledPack(gameDir);
      if (installed === null) return { state: 'not-installed' };
      const pack = await packData.forVersion(installed.version);
      if (pack === null) return { state: 'no-pack-data', gameDir, version: installed.version };
      return { state: 'ready', gameDir, version: installed.version, pack };
    },

    ensureClosed: (gameDir, launchers = false) =>
      ensureClosed(dirs, { gameDir, launchers, acceptUnknown: true }, probe),
  };
}
