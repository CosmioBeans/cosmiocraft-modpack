// The screens' only way to the computer: the requests in src/shared/ipc.ts, through the preload.
import type { CosmioApi } from '../shared/ipc.ts';
import type { Language } from '../shared/types.ts';

declare global {
  interface Window {
    readonly cosmio: CosmioApi;
  }
}

export const getAppInfo = () => window.cosmio.invoke('app:info');
export const getSettings = () => window.cosmio.invoke('settings:get');
export const setLanguage = (language: Language) =>
  window.cosmio.invoke('settings:set-language', language);
export const setServerAddress = (address: string | null) =>
  window.cosmio.invoke('settings:set-server-address', address);
export const getPackStatus = () => window.cosmio.invoke('pack:status');
export const getServerStatus = () => window.cosmio.invoke('server:status');
export const openLink = (url: string) => window.cosmio.invoke('link:open', url);
