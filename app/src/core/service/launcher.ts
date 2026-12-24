// Home's way into the game: whether the app can start the launcher the pack is installed in, and starting it.
import { ActionError, attempt } from './problems.ts';
import { minecraftDir, type UserDirs } from '../game/folders.ts';
import {
  findLauncherStart,
  openLauncher,
  type DiskLook,
  type LauncherPlaces,
  type StartProgram,
} from '../game/open-launcher.ts';
import type { SystemProbe } from '../game/running.ts';
import type { Log } from '../log.ts';
import { readInstalledPack } from '../pack/installed.ts';
import type { SettingsStore } from '../settings.ts';
import type { Handlers } from '../../shared/ipc.ts';

export interface LauncherParts {
  settings: SettingsStore;
  dirs: UserDirs;
  probe: SystemProbe;
  places: LauncherPlaces;
  /** Starts the launcher's program; null where the app starts none (in tests). */
  startProgram: StartProgram | null;
  /** How the search reads the disk; the real disk when left out. */
  disk?: DiskLook;
  /**
   * Whether a job (an install, an update) is running: it changes the launcher's list of installations, which a
   * launcher started meanwhile would write over.
   */
  busy: () => boolean;
  log: Log;
  now: () => Date;
}

type LauncherHandlers = Pick<Handlers, 'game:can-open-launcher' | 'game:open-launcher'>;

export function launcherHandlers(parts: LauncherParts): LauncherHandlers {
  const { settings, dirs, log } = parts;

  /** The installed pack's launcher and how it is started, or null when the app can't start it. */
  async function find() {
    const { gameDir } = settings.current;
    const installed = gameDir === null ? null : await readInstalledPack(gameDir);
    if (installed === null) return null;
    const start =
      parts.startProgram === null
        ? null
        : await findLauncherStart(dirs, installed.launcher, parts.places, parts.disk);
    return { launcher: installed.launcher, start };
  }

  return {
    'game:can-open-launcher': async () => ((await find())?.start ?? null) !== null,

    'game:open-launcher': () =>
      attempt(log, 'Opening the launcher', async () => {
        if (parts.busy()) throw new ActionError('busy', 'A job is running');
        const found = await find();
        if (found === null) throw new ActionError('not-installed', 'The pack is not installed');
        if (found.start === null || parts.startProgram === null) {
          throw new ActionError('launcher-start', "The launcher's program wasn't found");
        }
        try {
          await openLauncher({
            dirs,
            minecraftDir: minecraftDir(dirs, settings.current.minecraftDir),
            launcher: found.launcher,
            start: found.start,
            startProgram: parts.startProgram,
            probe: parts.probe,
            log,
            now: parts.now(),
          });
        } catch (error) {
          throw new ActionError(
            'launcher-start',
            error instanceof Error ? error.message : "The launcher didn't start",
          );
        }
        log.info(`Opened the launcher (${found.start.file})`);
        return null;
      }),
  };
}
