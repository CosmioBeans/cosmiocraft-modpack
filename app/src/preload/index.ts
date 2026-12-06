// Gives the screens window.cosmio, which can send the requests in src/shared/ipc.ts and nothing else.
import { contextBridge, ipcRenderer } from 'electron';
import { isChannel, type CosmioApi } from '../shared/ipc.ts';

const api: CosmioApi = {
  invoke: (channel, ...args) => {
    if (!isChannel(channel)) return Promise.reject(new Error(`Not a request: ${String(channel)}`));
    return ipcRenderer.invoke(channel, ...args) as ReturnType<CosmioApi['invoke']>;
  },
};

contextBridge.exposeInMainWorld('cosmio', api);
