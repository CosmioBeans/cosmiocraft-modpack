// "Fix or remove" on Settings: cleaning up what older installs left behind, and uninstalling the pack.
import { join } from 'node:path';
import { ownData, type GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import { readJsonObject } from '../files.ts';
import { isInside, minecraftDir, type UserDirs } from '../game/folders.ts';
import { oldMenuStateFile } from '../game/launchers.ts';
import type { SystemProbe } from '../game/running.ts';
import { findReinstallBackups, type Trash } from '../install/keep.ts';
import { removeLeftovers, scanLeftovers, type Leftover } from '../install/leftovers.ts';
import { isOwnFolder, uninstall } from '../install/uninstall.ts';
import type { Log } from '../log.ts';
import { readInstalledPack, readInstallerState, STATE_FILE } from '../pack/installed.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import { BusyError, type Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { LeftoverView } from '../../shared/types.ts';

/** Where the player keeps things, for the clean-up's look and the uninstall's kept folder. */
export interface FixPlaces {
  documents: string;
  /** Downloads, Desktop and Documents, where releases and helper scripts were saved. */
  userFolders: string[];
  /** The system's temporary folder. */
  temp: string | null;
  /** Windows: %LOCALAPPDATA%, where the PowerShell menu lived. Null elsewhere. */
  localAppData: string | null;
}

/** The app's own data on macOS and Linux (app-data.ts): its paths, and what closes the app and then removes them. */
export interface AppDataRemoval {
  paths: string[];
  closeAndRemove: () => void;
}

export interface FixParts {
  settings: SettingsStore;
  dirs: UserDirs;
  game: GameAccess;
  probe: SystemProbe;
  tasks: Tasks;
  trash: Trash;
  places: FixPlaces;
  appData: AppDataRemoval | null;
  log: Log;
}

type FixHandlers = Pick<
  Handlers,
  'cleanup:scan' | 'cleanup:remove' | 'uninstall:info' | 'uninstall:run' | 'app:remove-data'
>;

export function fixHandlers(parts: FixParts): FixHandlers {
  const { settings, dirs, game, probe, tasks, trash, places, appData, log } = parts;
  /** The last look's leftovers: removal accepts only these, never paths the screens make up. */
  let lastScan: Leftover[] = [];

  const minecraft = () => minecraftDir(dirs, settings.current.minecraftDir);

  return {
    'cleanup:scan': () =>
      attempt(log, 'Looking for leftovers', async () => {
        const found = await game.find();
        const gameDir = found.state === 'not-installed' ? null : found.gameDir;
        // The pack's NeoForge installation is only a leftover when it isn't the one the pack uses: the
        // installer's own "NeoForge" profile on the pack's version.
        const neoForge =
          found.state === 'ready' && ownData(found)
            ? [`neoforge-${found.pack.release.neoForge.version}`]
            : [];
        const menuFolder =
          places.localAppData === null
            ? null
            : join(places.localAppData, 'Programs', 'CosmioCraft');
        lastScan = await scanLeftovers({
          places: {
            dirs,
            userFolders: places.userFolders,
            temp: places.temp,
            oldMenuFolder: menuFolder,
            oldMenuState:
              places.localAppData === null ? null : oldMenuStateFile(places.localAppData),
            minecraftDir: minecraft(),
          },
          currentGameDir: gameDir,
          neoForgeVersionIds: neoForge,
        });
        log.info(`Found ${String(lastScan.length)} leftovers`);
        return lastScan.map(toView);
      }),

    'cleanup:remove': async (ids) => {
      if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) {
        throw new RequestError(`Not a list of leftovers: ${JSON.stringify(ids)}`);
      }
      const wanted = new Set(ids);
      const items = lastScan.filter((item) => wanted.has(item.id));
      return await attempt(log, `Removing ${String(items.length)} leftovers`, () =>
        tasks.run('cleanup', async (report) => {
          const result = await removeLeftovers({
            items,
            dirs,
            probe,
            acceptUnknown: game.closedConfirmed(),
            gameDir: settings.current.gameDir,
            trash,
            report,
            log,
          });
          const removed = new Set(result.removed.map((item) => item.id));
          lastScan = lastScan.filter((item) => !removed.has(item.id));
          return { removed: result.removed.length, failed: result.failed.map((item) => item.name) };
        }),
      );
    },

    'uninstall:info': async () => {
      const { gameDir } = settings.current;
      const installed = gameDir !== null && (await readInstalledPack(gameDir)) !== null;
      return {
        installed,
        ownFolder: installed && isOwnFolder(dirs.platform, gameDir, minecraft()),
        setAside: installed ? (await findReinstallBackups(gameDir)).length : 0,
      };
    },

    'app:remove-data': () =>
      attempt(log, "Removing the app's data", () => {
        if (appData === null) throw new RequestError('Nothing of the app to remove from here');
        if (tasks.current !== null) throw new BusyError(tasks.current);
        // A player may have picked any folder for the game.
        for (const folder of [settings.current.gameDir, minecraft()]) {
          if (folder !== null && appData.paths.some((p) => isInside(dirs.platform, folder, p))) {
            throw new Error(`The app's data folder holds ${folder}`);
          }
        }
        appData.closeAndRemove();
        return Promise.resolve(true as const);
      }),

    'uninstall:run': async (choices) => {
      if (typeof choices !== 'object' || typeof choices.removeGameFolder !== 'boolean') {
        throw new RequestError(`Not uninstall choices: ${JSON.stringify(choices)}`);
      }
      return await attempt(log, 'Uninstalling the pack', () =>
        tasks.run('uninstall', async (report) => {
          const { gameDir } = settings.current;
          if (gameDir === null || (await readInstalledPack(gameDir)) === null) {
            throw new ActionError('not-installed', 'Nothing to uninstall');
          }
          const own = isOwnFolder(dirs.platform, gameDir, minecraft());
          const removeGameFolder = own && choices.removeGameFolder;
          const result = await uninstall({
            dirs,
            minecraftDir: minecraft(),
            gameDir,
            choices: {
              removeProfile: true,
              removeMods: true,
              removeGameFolder,
              keepPlayersThings: removeGameFolder,
              removeSetAside: true,
            },
            packMods: await packModNames(gameDir),
            packFiles: (await readInstallerState(gameDir))?.installedPacks ?? {},
            documentsDir: places.documents,
            probe,
            acceptUnknown: game.closedConfirmed(),
            trash,
            report,
            log,
          });
          if (result.forget) await settings.update({ gameDir: null, launcher: null });
          return {
            removedProfile: result.removedProfile,
            modsRemoved: result.modsRemoved,
            modsLeftIn: result.modsLeftIn,
            gameFolderRemoved: result.gameFolderRemoved,
            keptIn: result.keptIn,
            gameFolderLeft: result.gameFolderLeft,
            setAsideLeft: result.setAsideLeft,
          };
        }),
      );
    },
  };
}

/** The mod files the pack's record says it installed. Windows PowerShell could write a list of one as a string. */
async function packModNames(gameDir: string): Promise<string[]> {
  const installed = (await readJsonObject(join(gameDir, STATE_FILE)))?.installed;
  if (typeof installed === 'string') return [installed];
  if (!Array.isArray(installed)) return [];
  return installed.filter((name): name is string => typeof name === 'string');
}

function toView(item: Leftover): LeftoverView {
  return {
    id: item.id,
    kind: item.kind,
    name: item.name,
    path: item.path,
    ticked: item.ticked,
    size: item.kind === 'launcher-profile' ? null : item.size,
    worlds: item.kind === 'other-game-folder' ? item.worlds : null,
  };
}
