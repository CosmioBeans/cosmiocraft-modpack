import { app, BrowserWindow, screen } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  DEFAULT_WINDOW_STATE,
  nextZoom,
  placeWindow,
  readWindowState,
  saveWindowState,
  saveWindowStateSync,
  type WindowState,
} from '../core/window-state.ts';

/** Set by `npm run dev` to Vite's address. A packaged app never uses it. */
export function devServerUrl(): string | null {
  const url = process.env.COSMIOCRAFT_DEV_URL;
  return !app.isPackaged && url?.startsWith('http://localhost:') === true ? url : null;
}

/** The page the window may show: the built page, or the development server's. */
export function appPageUrl(): string {
  return devServerUrl() ?? pathToFileURL(join(import.meta.dirname, '../renderer/index.html')).href;
}

const MINIMUM = { width: 860, height: 600 };

/** The window's place, size and zoom, remembered in this file between starts. */
function stateFile(): string {
  return join(app.getPath('userData'), 'window.json');
}

let remembered: WindowState = DEFAULT_WINDOW_STATE;

/** Reads the remembered window state; called once the app is ready, before the first window opens. */
export async function loadWindowState(): Promise<void> {
  remembered = await readWindowState(stateFile());
}

function remember(change: Partial<WindowState>): void {
  remembered = { ...remembered, ...change };
  saveWindowState(stateFile(), remembered).catch((error: unknown) => {
    console.warn('The window state could not be saved', error);
  });
}

/** Ctrl (Cmd on a Mac) with plus, minus or zero: which way to zoom, or null for any other key. */
function zoomKey(input: Electron.Input): -1 | 0 | 1 | null {
  if (input.type !== 'keyDown' || !(input.control || input.meta) || input.alt) return null;
  if (input.key === '+' || input.key === '=' || input.code === 'NumpadAdd') return 1;
  if (input.key === '-' || input.key === '_' || input.code === 'NumpadSubtract') return -1;
  if (input.key === '0' || input.code === 'Numpad0') return 0;
  return null;
}

export function createMainWindow(): BrowserWindow {
  const place = placeWindow(
    remembered.bounds,
    screen.getAllDisplays().map((display) => display.workArea),
    MINIMUM,
  );
  const window = new BrowserWindow({
    ...(place ?? { width: 1240, height: 820 }),
    minWidth: MINIMUM.width,
    minHeight: MINIMUM.height,
    title: 'CosmioCraft',
    // The page's own color, so the window never flashes white while it loads.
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
    if (remembered.maximized) window.maximize();
    window.show();
  });

  // The page's zoom: Ctrl and plus, minus or zero (also Ctrl and the mouse wheel), remembered for next time.
  const zoomTo = (level: number) => {
    window.webContents.setZoomLevel(level);
    if (level !== remembered.zoom) remember({ zoom: level });
  };
  window.webContents.on('did-finish-load', () => {
    window.webContents.setZoomLevel(remembered.zoom);
  });
  window.webContents.on('before-input-event', (event, input) => {
    const direction = zoomKey(input);
    if (direction === null) return;
    event.preventDefault();
    zoomTo(nextZoom(window.webContents.getZoomLevel(), direction));
  });
  window.webContents.on('zoom-changed', (_, direction) => {
    zoomTo(nextZoom(window.webContents.getZoomLevel(), direction === 'in' ? 1 : -1));
  });

  // Where the window is when it closes, unmaximized, for the next start.
  window.on('close', () => {
    remembered = {
      ...remembered,
      bounds: window.getNormalBounds(),
      maximized: window.isMaximized(),
    };
    try {
      saveWindowStateSync(stateFile(), remembered);
    } catch (error) {
      console.warn('The window state could not be saved', error);
    }
  });
  void window.loadURL(appPageUrl());
  return window;
}
