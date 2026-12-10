// The app's own updates, for the screens: where one stands, and the restart that puts a ready one in.
import { ActionError, attempt } from './problems.ts';
import type { AppUpdater } from '../app-update/updater.ts';
import type { Log } from '../log.ts';
import type { Tasks } from '../tasks.ts';
import type { Handlers } from '../../shared/ipc.ts';

export interface AppUpdateParts {
  updater: AppUpdater;
  /** Closes the app, starting `relaunch` as it goes when that isn't null. */
  restart: (relaunch: string | null) => void;
}

type AppUpdateHandlers = Pick<
  Handlers,
  'app-update:get' | 'app-update:check' | 'app-update:restart'
>;

export function appUpdateHandlers(
  parts: AppUpdateParts | undefined,
  tasks: Tasks,
  log: Log,
): AppUpdateHandlers {
  return {
    'app-update:get': () => Promise.resolve(parts?.updater.state ?? { state: 'off' }),

    // The player's "Check now": the same look the app takes every few hours. It never throws; a failure is a state.
    'app-update:check': () => parts?.updater.check() ?? Promise.resolve({ state: 'off' }),

    'app-update:restart': () =>
      attempt(log, 'Restarting to update the app', () => {
        // An install or repair halfway through would be cut off.
        if (tasks.current !== null) throw new ActionError('busy', `${tasks.current} is running`);
        const started = parts?.updater.install(true) ?? null;
        if (parts === undefined || started === null) {
          throw new ActionError('unknown', 'No app update is ready');
        }
        parts.restart(started.relaunch);
        return Promise.resolve(null);
      }),
  };
}
