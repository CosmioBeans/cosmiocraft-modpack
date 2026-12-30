// What the pages that change the game need first: the game folder the pack is installed in, its version's data,
// and a way to make sure Minecraft isn't running from it.
import type { PackDataAccess } from './pack-data.ts';
import { minecraftDir, type UserDirs } from '../game/folders.ts';
import { LauncherProfiles } from '../game/profiles.ts';
import { checkGame, checkLaunchers, ensureClosed, type SystemProbe } from '../game/running.ts';
import { putServerInGame } from '../game/server-list.ts';
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';
import { readInstalledPack } from '../pack/installed.ts';
import type { SettingsStore } from '../settings.ts';
import { PACK_NAME } from '../../shared/app.ts';

export interface InstalledGame {
  gameDir: string;
  version: string;
  pack: PackData;
}

/**
 * Whether the data is the installed version's own. When that version's data can't be had, the newest cached version
 * stands in: it describes the game, and nothing that changes the game uses it.
 */
export function ownData(found: InstalledGame): boolean {
  return found.pack.release.version === found.version;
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
   * computer can't tell, it throws GameOpenError 'cant-tell' unless the player said a moment ago that the game is
   * closed (confirmClosed).
   */
  ensureClosed(gameDir: string, launchers?: boolean): Promise<void>;
  /** The player says Minecraft and the launchers are closed, after the app couldn't tell. It holds for a while. */
  confirmClosed(): void;
  /** Whether the player said so recently enough to count for the change about to start. */
  closedConfirmed(): boolean;
  /**
   * Lists the saved server in the game's server list (servers.dat), once the game is closed: Minecraft writes that
   * file over when it closes. While it runs, or when the app can't tell, the change waits for the next call; each
   * look at the pack's status makes one.
   */
  putServer(replacing?: string | null): Promise<void>;
  /** Makes the server list change that waits for the game to close, if one does. */
  putWaitingServer(): Promise<void>;
  /**
   * Puts the installed version into the name of the launcher's installation where it carries an earlier one, once
   * the launcher is closed. `busy` says whether a job runs: an install names the installation itself.
   */
  putInstallationName(busy: () => boolean): Promise<void>;
}

/** How long the player's word that the game is closed counts: long enough to press the button again. */
export const CLOSED_CONFIRMATION_MS = 2 * 60 * 1000;

export function createGameAccess(
  settings: SettingsStore,
  packData: PackDataAccess,
  dirs: UserDirs,
  probe: SystemProbe,
  log: Log,
  now: () => number = Date.now,
): GameAccess {
  let confirmedAt: number | null = null;
  /** A server list change that waits for the game to close: the address it replaces. */
  let waiting: { replacing: string | null } | null = null;

  const closedConfirmed = () =>
    confirmedAt !== null && now() - confirmedAt < CLOSED_CONFIRMATION_MS;

  async function putServer(replacing: string | null = null): Promise<void> {
    const { gameDir, serverAddress } = settings.current;
    // The first address a change replaced is the one in the file.
    const change = { replacing: waiting === null ? replacing : waiting.replacing };
    if (gameDir === null || serverAddress === null) {
      waiting = null;
      return;
    }
    const game = await checkGame(dirs.platform, gameDir, probe).catch(() => null);
    if (game?.state !== 'closed') {
      if (waiting === null) log.info('The server list changes once Minecraft is closed');
      waiting = change;
      return;
    }
    waiting = null;
    await putServerInGame(gameDir, serverAddress, log, change.replacing);
  }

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
      ensureClosed(dirs, { gameDir, launchers, acceptUnknown: closedConfirmed() }, probe),

    confirmClosed() {
      confirmedAt = now();
    },

    closedConfirmed,

    putServer,

    async putWaitingServer() {
      if (waiting !== null) await putServer();
    },

    async putInstallationName(busy) {
      const { gameDir, launcher, minecraftDir: chosen } = settings.current;
      if (gameDir === null || (launcher !== 'official' && launcher !== 'sklauncher')) return;
      try {
        const installed = await readInstalledPack(gameDir);
        if (installed === null) return;
        const pack = { name: PACK_NAME, version: installed.version, gameDir };
        const profiles = new LauncherProfiles(dirs.platform, minecraftDir(dirs, chosen));
        if (busy() || !(await profiles.packNameIsOld(pack))) return;
        const launchers = await checkLaunchers(dirs, probe);
        if (busy() || !launchers.complete || launchers.open.length > 0) return;
        if (await profiles.updatePackName(pack)) {
          log.info(
            `The launcher's installation carried an earlier version in its name: ${pack.version}`,
          );
        }
      } catch (error) {
        log.warn("The name of the launcher's installation couldn't be updated", error);
      }
    },
  };
}
