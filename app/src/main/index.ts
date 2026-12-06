// The app's main process: starts the core, connects it to the screens, and opens the window.
import { app, BrowserWindow, Menu, net, session, shell } from 'electron';
import { join } from 'node:path';
import { earlierAppSettingsFile, readEarlierAppSettings } from '../core/earlier-app.ts';
import { createHttp } from '../core/http.ts';
import { createFileLog } from '../core/log.ts';
import { createService } from '../core/service.ts';
import { SettingsStore } from '../core/settings.ts';
import { APP_NAME } from '../shared/app.ts';
import type { AppInfo, Platform } from '../shared/types.ts';
import { connectRequests } from './ipc.ts';
import { lockDown } from './security.ts';
import { appPageUrl, createMainWindow } from './window.ts';

// The same data folder in development and in the installed app.
app.setName(APP_NAME);

function platform(): Platform {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
}

async function start(): Promise<void> {
  const log = createFileLog(app.getPath('logs'));
  log.info(`${APP_NAME} ${app.getVersion()} on ${process.platform} ${process.arch}`);
  lockDown(session.defaultSession);

  const localAppData = process.env.LOCALAPPDATA;
  const settings = await SettingsStore.open(
    join(app.getPath('userData'), 'settings.json'),
    async () =>
      platform() === 'windows' && localAppData !== undefined
        ? await readEarlierAppSettings(earlierAppSettingsFile(localAppData))
        : null,
  );

  const appInfo: AppInfo = {
    version: app.getVersion(),
    platform: platform(),
    systemLanguage: app.getPreferredSystemLanguages()[0]?.startsWith('es') === true ? 'es' : 'en',
  };
  const handlers = createService({
    appInfo,
    settings,
    log,
    http: createHttp({
      userAgent: `CosmioCraft-App/${appInfo.version}`,
      fetch: (url, init) => net.fetch(url, init),
    }),
    openLink: (url) => shell.openExternal(url),
  });
  connectRequests(handlers, appPageUrl(), log);

  // Windows and Linux need no menu. A Mac app needs one for Quit, Hide and copy and paste.
  Menu.setApplicationMenu(platform() === 'mac' ? Menu.buildFromTemplate(macMenu()) : null);
  createMainWindow();
}

function macMenu(): Electron.MenuItemConstructorOptions[] {
  return [{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }];
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window === undefined) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
  void app.whenReady().then(start);
}
