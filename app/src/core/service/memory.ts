// The memory the launcher gives the game. The app sets it in the profiles of the two launchers it knows; with
// another launcher the player sets it there.
import type { GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import { minecraftDir, type UserDirs } from '../game/folders.ts';
import { MIN_GB, maxGb, suggestGb, totalGb } from '../game/memory.ts';
import { LauncherProfiles } from '../game/profiles.ts';
import type { Log } from '../log.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { MemoryInfo } from '../../shared/types.ts';

export interface MemoryAccess {
  info(): Promise<MemoryInfo>;
}

export function createMemoryAccess(
  settings: SettingsStore,
  dirs: UserDirs,
  totalMemoryBytes: number,
  log: Log,
): MemoryAccess {
  return {
    async info() {
      const total = totalGb(totalMemoryBytes);
      const { launcher, minecraftDir: chosen } = settings.current;
      const canSet = launcher === 'official' || launcher === 'sklauncher';
      let gameGb: number | null = null;
      if (canSet) {
        try {
          gameGb = await new LauncherProfiles(
            dirs.platform,
            minecraftDir(dirs, chosen),
          ).readMemoryGb();
        } catch (error) {
          log.warn("The launcher's memory setting couldn't be read", error);
        }
      }
      return {
        computerGb: total,
        gameGb,
        suggestedGb: suggestGb(total),
        minGb: MIN_GB,
        maxGb: maxGb(total),
        canSet,
      };
    },
  };
}

type MemoryHandlers = Pick<Handlers, 'memory:get' | 'memory:set'>;

export function memoryHandlers(
  memory: MemoryAccess,
  settings: SettingsStore,
  dirs: UserDirs,
  game: GameAccess,
  tasks: Tasks,
  log: Log,
): MemoryHandlers {
  return {
    'memory:get': () => memory.info(),

    'memory:set': async (gb) => {
      const now = await memory.info();
      if (!Number.isInteger(gb) || gb < now.minGb || gb > now.maxGb) {
        throw new RequestError(`Not a memory size for this computer: ${JSON.stringify(gb)}`);
      }
      return await attempt(log, `Setting the game's memory to ${String(gb)} GB`, () =>
        tasks.run('settings', async () => {
          const { gameDir, launcher, minecraftDir: chosen } = settings.current;
          if (gameDir === null || !now.canSet) throw new ActionError('not-installed', 'No profile');
          // The launchers write their profiles file when they close, over any change made meanwhile.
          await game.ensureClosed(gameDir, true);
          const profiles = new LauncherProfiles(dirs.platform, minecraftDir(dirs, chosen));
          if (!(await profiles.setPackMemory(gb))) {
            throw new ActionError(
              'not-installed',
              `No CosmioCraft profile in ${launcher ?? 'the launcher'}`,
            );
          }
          return await memory.info();
        }),
      );
    },
  };
}
