// The Controls page: the pack's key layout next to the player's keys, changing a key, putting keys back to the
// pack's, and the keys on a sheet of paper.
import { ownData, type GameAccess } from './game.ts';
import { ActionError, attempt } from './problems.ts';
import { createReportFiles, type ReportFolders } from './reports.ts';
import { applyClientSettings } from '../game/client-settings.ts';
import { backupStamp, readOptions } from '../game/options.ts';
import { isValidBinding, keyRows, resetKey, resetKeys, setKey } from '../keys/layout.ts';
import type { Log } from '../log.ts';
import { RequestError } from '../request-error.ts';
import type { Tasks } from '../tasks.ts';
import { PACK_NAME } from '../../shared/app.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { ControlsState } from '../../shared/types.ts';

type ControlsHandlers = Pick<
  Handlers,
  | 'keys:get'
  | 'keys:set'
  | 'keys:use-pack-key'
  | 'keys:reset'
  | 'keys:print-sheet'
  | 'keys:save-sheet'
  | 'keys:show-sheet'
>;

/**
 * The window's page on paper. In print the page shows the key sheet alone (the Controls page lays it out), so what
 * is printed here is that sheet.
 */
export interface PagePaper {
  /** Opens the system's print dialog; false when the player closed it. Rejects when printing failed. */
  print(): Promise<boolean>;
  /** The page as the bytes of a PDF file. */
  pdf(): Promise<Uint8Array>;
}

/** The saved sheet's file name: one file, replaced by the next sheet. */
export const KEY_SHEET_FILE = `${PACK_NAME} Keys.pdf`;

export interface ControlsParts {
  game: GameAccess;
  tasks: Tasks;
  log: Log;
  /** Without it (in tests), no sheet is printed or saved. */
  paper?: PagePaper | undefined;
  reportFolders: ReportFolders;
  showItem: (path: string) => void;
}

export function controlsHandlers(parts: ControlsParts): ControlsHandlers {
  const { game, tasks, log } = parts;
  const sheets = createReportFiles({ folders: parts.reportFolders, showItem: parts.showItem });

  function paper(): PagePaper {
    if (parts.paper === undefined) throw new Error('This app has no page to print');
    return parts.paper;
  }

  async function state(): Promise<ControlsState> {
    const found = await game.find();
    if (found.state !== 'ready') return { state: found.state };
    const options = await readOptions(found.gameDir);
    const rows = keyRows(found.pack.keybinds, options.lines).map((row) => ({
      name: row.name,
      group: row.group,
      groupName: row.groupName,
      label: row.label,
      about: row.about,
      note: row.note,
      pack: row.pack,
      current: row.current,
      changed: row.changed,
      clashesWith: row.clashesWith,
    }));
    return { state: 'ready', rows, played: options.existed };
  }

  /** Changes keys in the installed game, with the game closed, then answers with the keys as they are. */
  const change = (what: string, apply: (gameDir: string, found: ReadyGame) => Promise<void>) =>
    attempt(log, what, () =>
      tasks.run('settings', async () => {
        const found = await game.find();
        if (found.state === 'not-installed') throw new ActionError('not-installed', what);
        if (found.state === 'no-pack-data' || !ownData(found))
          throw new ActionError('offline', what);
        await game.ensureClosed(found.gameDir);
        await apply(found.gameDir, found);
        return await state();
      }),
    );

  return {
    'keys:get': state,

    'keys:set': async (name, key, modifier) => {
      if (typeof name !== 'string' || name === '') {
        throw new RequestError(`Not a key name: ${JSON.stringify(name)}`);
      }
      const binding = { key, modifier };
      if (typeof key !== 'string' || typeof modifier !== 'string' || !isValidBinding(binding)) {
        throw new RequestError(`Not a binding: ${JSON.stringify([key, modifier])}`);
      }
      return await change(
        `Setting ${name} to ${key}${modifier === '' ? '' : `:${modifier}`}`,
        async (gameDir, found) => {
          await setKey(gameDir, found.pack.keybinds, name, binding);
        },
      );
    },

    'keys:use-pack-key': async (name) => {
      if (typeof name !== 'string' || name === '') {
        throw new RequestError(`Not a key name: ${JSON.stringify(name)}`);
      }
      return await change(`Setting ${name} to the pack's key`, async (gameDir, found) => {
        await resetKey(gameDir, found.pack.keybinds, name);
      });
    },

    'keys:reset': () =>
      change("Resetting every key to the pack's layout", async (gameDir, found) => {
        // As an install does: keys first, then the pack's settings, with one stamp for the backups.
        const stamp = backupStamp();
        await resetKeys(gameDir, found.pack.keybinds, stamp);
        await applyClientSettings(
          gameDir,
          found.pack.settings.client,
          stamp,
          found.pack.settings.clientOther,
          found.pack.settings.clientLow,
        );
      }),

    'keys:print-sheet': () => attempt(log, 'Printing the key sheet', () => paper().print()),

    'keys:save-sheet': () =>
      attempt(log, 'Saving the key sheet', async () =>
        sheets.save(KEY_SHEET_FILE, await paper().pdf()),
      ),

    'keys:show-sheet': () => {
      sheets.show();
      return Promise.resolve(undefined);
    },
  };
}

type ReadyGame = Extract<Awaited<ReturnType<GameAccess['find']>>, { state: 'ready' }>;
