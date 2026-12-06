import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Set by `npm run dev` to Vite's address. A packaged app never uses it. */
export function devServerUrl(): string | null {
  const url = process.env.COSMIOCRAFT_DEV_URL;
  return !app.isPackaged && url?.startsWith('http://localhost:') === true ? url : null;
}

/** The page the window may show: the built page, or the development server's. */
export function appPageUrl(): string {
  return devServerUrl() ?? pathToFileURL(join(import.meta.dirname, '../renderer/index.html')).href;
}

export function createMainWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 860,
    minHeight: 600,
    title: 'CosmioCraft',
    // The page's own colour, so the window never flashes white while it loads.
    backgroundColor: '#171614',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  window.once('ready-to-show', () => {
    window.show();
  });
  void window.loadURL(appPageUrl());
  return window;
}
