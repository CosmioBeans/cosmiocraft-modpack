// The graphics level on Extras & Graphics: Low, Medium or High, written to the game's options.txt, and the mod settings
// that go with Low.
import { ownData, type GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import {
  applyGraphicsLevel,
  readGraphicsLevel,
  suggestGraphicsLevel,
  type ComputerSize,
} from '../game/graphics.ts';
import { applyClientSettings, lowSettingsMissing } from '../game/client-settings.ts';
import { backupStamp } from '../game/options.ts';
import type { Log } from '../log.ts';
import { RequestError } from '../request-error.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';
import { GRAPHICS_LEVELS, type GraphicsState } from '../../shared/types.ts';

type GraphicsHandlers = Pick<Handlers, 'graphics:get' | 'graphics:set'>;

export function graphicsHandlers(
  game: GameAccess,
  computer: ComputerSize,
  tasks: Tasks,
  log: Log,
): GraphicsHandlers {
  const suggested = suggestGraphicsLevel(computer);

  async function state(): Promise<GraphicsState> {
    const found = await game.find();
    if (found.state === 'not-installed') return { state: 'not-installed' };
    // The level is read from the game's own file, so it shows even without the pack's data.
    const incomplete =
      found.state === 'ready' &&
      (await lowSettingsMissing(found.gameDir, found.pack.settings.clientLow));
    return { state: 'ready', level: await readGraphicsLevel(found.gameDir), incomplete, suggested };
  }

  return {
    'graphics:get': state,

    'graphics:set': async (level) => {
      if (!GRAPHICS_LEVELS.includes(level)) {
        throw new RequestError(`Not a graphics level: ${JSON.stringify(level)}`);
      }
      const what = `Setting the graphics to ${level}`;
      return await attempt(log, what, () =>
        tasks.run('settings', async () => {
          const found = await game.find();
          if (found.state === 'not-installed') throw new ActionError('not-installed', what);
          if (found.state === 'no-pack-data' || !ownData(found))
            throw new ActionError('offline', what);
          await game.ensureClosed(found.gameDir);
          const changed = await applyGraphicsLevel(
            found.gameDir,
            level,
            found.pack.keybinds.optionsVersion,
          );
          const { settings } = found.pack;
          const { applied } = await applyClientSettings(
            found.gameDir,
            settings.client,
            backupStamp(),
            settings.clientOther,
            settings.clientLow,
          );
          log.info(
            `Graphics set to ${level}: ${String(changed)} options and ${String(applied.length)} mod settings changed`,
          );
          return await state();
        }),
      );
    },
  };
}
