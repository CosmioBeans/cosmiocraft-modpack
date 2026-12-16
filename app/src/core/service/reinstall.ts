// "Clean reinstall" on Settings, for an install that Check and repair can't fix: the game folder is set aside, the
// pack goes in fresh with the same launcher and extras, and the player's things come back. The folder set aside
// stays, listed here, until the player removes it.
import { resolve } from 'node:path';
import type { GameAccess } from './game.ts';
import { packToInstall } from './pack-data.ts';
import { ActionError, attempt } from './problems.ts';
import { minecraftDir, samePath, type UserDirs } from '../game/folders.ts';
import { planInstall, runInstall, type InstallEnv } from '../install/installer.ts';
import { findReinstallBackups, type Trash } from '../install/keep.ts';
import { currentExtras } from '../install/plan.ts';
import {
  cleanReinstall,
  holdsMoreThanThePack,
  removeReinstallBackup,
} from '../install/reinstall.ts';
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';
import { readInstalledPack, readInstallerState } from '../pack/installed.ts';
import type { PackSource } from '../pack/source.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { ReinstallInfo } from '../../shared/types.ts';

export interface ReinstallParts {
  settings: SettingsStore;
  dirs: UserDirs;
  game: GameAccess;
  packSource: PackSource;
  tasks: Tasks;
  env: InstallEnv;
  trash: Trash;
  /** Shows a file or folder in the computer's file manager. */
  showItem: (path: string) => void;
  log: Log;
  now: () => Date;
}

type ReinstallHandlers = Pick<
  Handlers,
  'reinstall:info' | 'reinstall:run' | 'reinstall:remove-old' | 'reinstall:show-old'
>;

export function reinstallHandlers(parts: ReinstallParts): ReinstallHandlers {
  const { settings, dirs, game, packSource, tasks, env, trash, log, now } = parts;
  const minecraft = () => minecraftDir(dirs, settings.current.minecraftDir);

  /** A folder the screens name must be one a clean reinstall set aside next to the game folder. */
  async function oldFolder(folder: unknown): Promise<string> {
    if (typeof folder !== 'string') {
      throw new RequestError(`Not a folder: ${JSON.stringify(folder)}`);
    }
    const { gameDir } = settings.current;
    const backups = gameDir === null ? [] : await findReinstallBackups(gameDir);
    const found = backups.find((backup) => samePath(dirs.platform, backup, folder));
    if (found === undefined) throw new RequestError(`Not a reinstall backup: ${folder}`);
    return found;
  }

  return {
    'reinstall:info': () =>
      attempt(log, 'Reading the clean reinstall state', async (): Promise<ReinstallInfo> => {
        const { gameDir } = settings.current;
        if (gameDir === null) return { state: 'not-installed', oldFolders: [] };
        const oldFolders = await findReinstallBackups(gameDir);
        if ((await readInstalledPack(gameDir)) === null) {
          return { state: 'not-installed', oldFolders };
        }
        const shared = holdsMoreThanThePack(dirs, minecraft(), resolve(gameDir));
        return { state: shared ? 'shared-folder' : 'ready', oldFolders };
      }),

    'reinstall:run': () =>
      attempt(log, 'Clean reinstall', () =>
        tasks.run('reinstall', async (report, signal) => {
          const { gameDir, launcher } = settings.current;
          const record = gameDir === null ? null : await readInstalledPack(gameDir);
          if (gameDir === null || record === null) {
            throw new ActionError('not-installed', 'Nothing to reinstall');
          }
          const chosenLauncher = launcher ?? record.launcher ?? 'official';
          const found = await game.find();
          // The version the game has; the newest when its own data is gone, which is what a broken install needs.
          // Never an older cached copy in the newest one's place: then the reinstall fails with the reason.
          const pack: PackData =
            found.state === 'ready' && found.pack.release.version === record.version
              ? found.pack
              : await packToInstall(packSource, undefined, signal);
          // Which extras the game has, read before its folder moves.
          const extras = currentExtras(await readInstallerState(gameDir, log), pack);
          const folder = minecraft();
          const result = await cleanReinstall({
            dirs,
            minecraftDir: folder,
            gameDir,
            pack,
            install: async (dir, optionsComeBack) => {
              const plan = await planInstall(
                env,
                {
                  pack,
                  launcher: chosenLauncher,
                  dirs,
                  minecraftDir: folder,
                  gameDir: dir,
                  extras,
                },
                report,
                signal,
              );
              return await runInstall(
                env,
                plan,
                {
                  extras,
                  moveForeign: false,
                  downloadJava: true,
                  closedConfirmed: game.closedConfirmed(),
                  optionsComeBack,
                },
                report,
                signal,
              );
            },
            launchers: chosenLauncher !== 'other',
            probe: env.probe,
            acceptUnknown: game.closedConfirmed(),
            trash,
            now: now(),
            report,
            log,
          });
          await settings.update({
            gameDir: result.installed.gameDir,
            launcher: result.installed.launcher,
          });
          await game.putServer();
          return {
            version: result.installed.version,
            oldFolder: result.oldFolder,
            copied: result.copied.length,
          };
        }),
      ),

    'reinstall:remove-old': async (folder) => {
      const path = await oldFolder(folder);
      return await attempt(log, 'Removing the old game folder', async () => {
        const { gameDir } = settings.current;
        if (gameDir === null) throw new ActionError('not-installed', 'No game folder');
        await tasks.run('cleanup', () =>
          removeReinstallBackup(dirs.platform, gameDir, path, trash),
        );
        log.info(`Moved ${path} to the Trash`);
        return await findReinstallBackups(gameDir);
      });
    },

    'reinstall:show-old': async (folder) => {
      parts.showItem(await oldFolder(folder));
      return undefined;
    },
  };
}
