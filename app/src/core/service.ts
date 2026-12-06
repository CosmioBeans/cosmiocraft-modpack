// The core's answers to the screens' requests (see src/shared/ipc.ts). Every argument is checked here, because the
// screens are never trusted.
import type { Http } from './http.ts';
import type { Log } from './log.ts';
import { fetchLatestPackRelease } from './pack/releases.ts';
import { getPackStatus } from './pack/status.ts';
import { checkServer } from './server/status.ts';
import type { SettingsStore } from './settings.ts';
import { isAllowedLink } from '../shared/app.ts';
import type { Handlers } from '../shared/ipc.ts';
import { parseServerAddress } from '../shared/server-address.ts';
import { LANGUAGES, type AppInfo, type Release } from '../shared/types.ts';

export interface ServiceParts {
  appInfo: AppInfo;
  settings: SettingsStore;
  http: Http;
  log: Log;
  /** Opens a page in the player's browser. */
  openLink: (url: string) => Promise<void>;
  checkServer?: typeof checkServer;
  now?: () => number;
}

/** GitHub allows 60 requests an hour without signing in, so the newest release is asked for at most this often. */
const RELEASE_CHECK_INTERVAL_MS = 10 * 60 * 1000;

export class RequestError extends Error {
  override name = 'RequestError';
}

export function createService(parts: ServiceParts): Handlers {
  const { appInfo, settings, http, log, openLink } = parts;
  const now = parts.now ?? Date.now;
  const check = parts.checkServer ?? checkServer;
  let latestCache: { at: number; release: Release | null } | null = null;

  async function latestRelease(): Promise<Release | null> {
    if (latestCache !== null && now() - latestCache.at < RELEASE_CHECK_INTERVAL_MS) {
      return latestCache.release;
    }
    try {
      const release = await fetchLatestPackRelease(http);
      latestCache = { at: now(), release };
      return release;
    } catch (error) {
      log.warn("Couldn't get the newest pack release", error);
      throw error;
    }
  }

  return {
    'app:info': () => Promise.resolve(appInfo),

    'settings:get': () => Promise.resolve(settings.current),

    'settings:set-language': async (language) => {
      if (!LANGUAGES.includes(language))
        throw new RequestError(`Not a language: ${JSON.stringify(language)}`);
      return await settings.update({ language });
    },

    'settings:set-server-address': async (address) => {
      if (address === null) return await settings.update({ serverAddress: null });
      if (typeof address !== 'string' || parseServerAddress(address) === null) {
        throw new RequestError('Not a server address');
      }
      return await settings.update({ serverAddress: address.trim() });
    },

    'pack:status': () => getPackStatus(settings.current, latestRelease),

    'server:status': () => check(settings.current.serverAddress),

    'link:open': async (url) => {
      if (typeof url !== 'string' || !isAllowedLink(url)) {
        throw new RequestError(`Not a page the app opens: ${JSON.stringify(url)}`);
      }
      await openLink(url);
      return undefined;
    },
  };
}
