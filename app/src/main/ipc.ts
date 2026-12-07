// Connects the screens' requests to the core. Only the app's own page may ask.
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { Log } from '../core/log.ts';
import { CHANNELS, type Channel, type Handlers, type Requests } from '../shared/ipc.ts';

export function connectRequests(handlers: Handlers, pageUrl: string, log: Log): void {
  const pageOrigin = new URL(pageUrl).origin;
  const fromAppPage = (event: IpcMainInvokeEvent): boolean => {
    const url = event.senderFrame?.url;
    if (url === undefined) return false;
    // file: pages have the origin "null", so for them the whole address is compared.
    return pageOrigin === 'null'
      ? url.split('#')[0] === pageUrl
      : new URL(url).origin === pageOrigin;
  };

  for (const channel of CHANNELS) {
    ipcMain.handle(channel, async (event, ...args: unknown[]) => {
      if (!fromAppPage(event)) throw new Error(`A request from outside the app: ${channel}`);
      try {
        return await call(handlers, channel, args);
      } catch (error) {
        log.warn(`The request ${channel} failed`, error);
        throw error;
      }
    });
  }
}

/** The arguments' types are checked by each handler, which never trusts them. */
function call<C extends Channel>(
  handlers: Handlers,
  channel: C,
  args: unknown[],
): Promise<Requests[C]['result']> {
  const handler = handlers[channel] as (...a: unknown[]) => Promise<Requests[C]['result']>;
  return handler(...args);
}
