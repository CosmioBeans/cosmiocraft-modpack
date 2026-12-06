// Gives the screens window.cosmio, which can send the requests in src/shared/ipc.ts and hear its events, and
// nothing else.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { isChannel, isEventName, type CosmioApi } from '../shared/ipc.ts';

const api: CosmioApi = {
  invoke: (channel, ...args) => {
    if (!isChannel(channel)) return Promise.reject(new Error(`Not a request: ${String(channel)}`));
    return ipcRenderer.invoke(channel, ...args) as ReturnType<CosmioApi['invoke']>;
  },
  on: (event, listener) => {
    if (!isEventName(event)) throw new Error(`Not an event: ${String(event)}`);
    // The listener gets only the payload, never Electron's event object.
    const pass = (_: IpcRendererEvent, payload: unknown) => {
      listener(payload as Parameters<typeof listener>[0]);
    };
    ipcRenderer.on(event, pass);
    return () => {
      ipcRenderer.removeListener(event, pass);
    };
  },
};

contextBridge.exposeInMainWorld('cosmio', api);
