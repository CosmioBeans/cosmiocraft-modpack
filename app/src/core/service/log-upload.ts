// Help's log upload: the cleaned game log is shown first (log:prepare), and only the text the player saw is sent to
// mclo.gs, when they ask (log:upload). See help/log-upload.ts.
import { ActionError, attempt } from './problems.ts';
import { readCleanLog, uploadLog } from '../help/log-upload.ts';
import type { Http } from '../http.ts';
import type { Log } from '../log.ts';
import { readInstalledPack } from '../pack/installed.ts';
import type { SettingsStore } from '../settings.ts';
import type { Handlers } from '../../shared/ipc.ts';

export interface LogUploadParts {
  settings: SettingsStore;
  http: Http;
  homeDir: string;
  log: Log;
}

export function logUploadHandlers(
  parts: LogUploadParts,
): Pick<Handlers, 'log:prepare' | 'log:upload'> {
  const { settings, log } = parts;
  // The text log:prepare showed: the only text log:upload sends.
  let prepared: string | null = null;

  return {
    'log:prepare': () =>
      attempt(log, 'Cleaning the game log for upload', async () => {
        prepared = null;
        const { gameDir } = settings.current;
        if (gameDir === null || (await readInstalledPack(gameDir)) === null) {
          throw new ActionError('not-installed', 'The pack is not installed');
        }
        const cleaned = await readCleanLog(gameDir, parts.homeDir);
        prepared = cleaned?.text ?? null;
        return cleaned;
      }),

    'log:upload': () =>
      attempt(log, 'Uploading the cleaned game log to mclo.gs', async () => {
        const text = prepared;
        if (text === null) throw new ActionError('unknown', 'No cleaned log was shown');
        const url = await uploadLog(parts.http, text);
        prepared = null;
        log.info(`Uploaded the cleaned game log to ${url}`);
        return { url };
      }),
  };
}
