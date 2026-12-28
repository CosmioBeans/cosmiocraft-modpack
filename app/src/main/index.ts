// The app's main process: starts the core, connects it to the screens, and opens the window.
import {
  app,
  BrowserWindow,
  clipboard,
  ClipboardItem,
  dialog,
  Menu,
  nativeImage,
  net,
  powerMonitor,
  session,
  shell,
} from 'electron';
import { spawn } from 'node:child_process';
import { availableParallelism, homedir, release, totalmem, type as osType } from 'node:os';
import { join, resolve } from 'node:path';
import { appDataPaths, removeAfterClosing } from '../core/app-data.ts';
import { createAppUpdater, type AppInstall } from '../core/app-update/updater.ts';
import { earlierAppSettingsFile, readEarlierAppSettings } from '../core/earlier-app.ts';
import { userDirs } from '../core/game/folders.ts';
import { launcherPlaces, startDetached } from '../core/game/open-launcher.ts';
import { createSystemProbe } from '../core/game/running.ts';
import { createHttp } from '../core/http.ts';
import { withRevalidation } from '../core/http-cache.ts';
import { createInstallEnv } from '../core/install/installer.ts';
import { createFileLog } from '../core/log.ts';
import { isReleaseListPage } from '../core/pack/releases.ts';
import { createPackSource } from '../core/pack/source.ts';
import { createPerfSystem } from '../core/perf/sampler.ts';
import { createService } from '../core/service.ts';
import { SettingsStore } from '../core/settings.ts';
import { APP_NAME } from '../shared/app.ts';
import type { Emit } from '../shared/ipc.ts';
import { matchLanguage, type AppInfo, type Platform, type RunningTask } from '../shared/types.ts';
import { connectRequests } from './ipc.ts';
import { createPagePaper } from './paper.ts';
import { lockDown } from './security.ts';
import { createAppTray } from './tray.ts';
import { appPageUrl, createMainWindow, devServerUrl, loadWindowState } from './window.ts';

/** electron-builder.yml's appId. */
const APP_ID = 'io.github.cosmiobeans.cosmiocraft';

// The same data folder in development and in the installed app.
app.setName(APP_NAME);
// Windows shows a notice only for a program whose id matches a Start Menu shortcut: the setup's shortcut has this one.
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

function platform(): Platform {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
}

async function start(): Promise<void> {
  const log = createFileLog(app.getPath('logs'));
  log.info(`${APP_NAME} ${app.getVersion()} on ${process.platform} ${process.arch}`);
  lockDown(session.defaultSession, devServerUrl());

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
    systemLanguage: matchLanguage(app.getPreferredSystemLanguages()),
    settingsSetAside: settings.setAside,
  };
  // GitHub's release list is asked for by the pack status, the guide and the app's own updates: it is kept with
  // its ETag, so asking again costs a short "not changed", and looks within a minute of each other share one.
  const http = withRevalidation(
    createHttp({
      userAgent: `CosmioCraft-App/${appInfo.version}`,
      fetch: (url, init) => net.fetch(url, init),
    }),
    {
      folder: join(app.getPath('userData'), 'cache', 'http'),
      keeps: isReleaseListPage,
      log,
    },
  );
  // Electron's own appData is ~/.config on Linux, but launchers keep their files in the XDG data folder, which
  // userDirs works out the same way they do.
  const dirs = userDirs(appInfo.platform, homedir(), process.env);
  const computer = { totalMemoryBytes: totalmem(), cpuCores: availableParallelism() };
  const probe = createSystemProbe(process.env.SystemRoot);
  // The job running now, as the core tells the screens: the window doesn't close under it without asking.
  let job: RunningTask | null = null;
  let closeAllowed = false;
  // With the server notices on, a closed window leaves the app running; Quit, from the icon's menu or the system,
  // closes it.
  let quitting = false;
  app.on('before-quit', () => {
    quitting = true;
  });
  const tray = createAppTray({
    platform: platform(),
    showWindow,
    quit: () => {
      app.quit();
    },
  });
  const emit: Emit = (event, payload) => {
    if (event === 'task:state') job = payload as RunningTask | null;
    for (const window of BrowserWindow.getAllWindows()) window.webContents.send(event, payload);
  };
  // Every window, also one a Mac opens again from the Dock after the last one closed.
  app.on('browser-window-created', (_, window) => {
    closeAllowed = false;
    window.on('close', (event) => {
      if (tray.stays && !quitting && !closeAllowed) {
        event.preventDefault();
        window.hide();
        return;
      }
      if (job === null || closeAllowed) return;
      event.preventDefault();
      // The question is asked in the window, and a quit waits for its answer.
      quitting = false;
      window.show();
      window.webContents.send('app:close-asked', job);
    });
  });
  const updater = createAppUpdater({
    http,
    log,
    current: appInfo.version,
    platform: appInfo.platform,
    arch: process.arch,
    install: appInstall(),
    folder: join(app.getPath('userData'), 'updates'),
    pid: process.pid,
    onChange: (state) => {
      emit('app-update:state', state);
    },
  });
  const appDataFolders = appDataPaths(
    dirs,
    { userData: app.getPath('userData'), logs: app.getPath('logs') },
    APP_ID,
  );
  let removingData = false;
  const handlers = createService({
    appInfo,
    settings,
    log,
    http,
    packSource: createPackSource({
      http,
      cacheDir: join(app.getPath('userData'), 'cache', 'packs'),
      appVersion: appInfo.version,
      log,
    }),
    dirs,
    probe,
    emit,
    installEnv: createInstallEnv({
      http,
      log,
      probe,
      dirs,
      folders: {
        java: join(app.getPath('userData'), 'java'),
        cache: join(app.getPath('userData'), 'cache'),
        logs: app.getPath('logs'),
        temp: app.getPath('temp'),
      },
      environment: process.env,
      arch: process.arch,
      computer,
      trash: (path) => shell.trashItem(path),
    }),
    pickFolder: async () => {
      const window = BrowserWindow.getFocusedWindow();
      const options = { properties: ['openDirectory' as const] };
      const answer =
        window === null
          ? await dialog.showOpenDialog(options)
          : await dialog.showOpenDialog(window, options);
      return answer.canceled ? null : (answer.filePaths[0] ?? null);
    },
    openLink: (url) => shell.openExternal(url),
    showItem: (path) => {
      shell.showItemInFolder(path);
    },
    trash: (path) => shell.trashItem(path),
    places: {
      documents: app.getPath('documents'),
      userFolders: [app.getPath('downloads'), desktopFolder(), app.getPath('documents')].filter(
        (folder): folder is string => folder !== null,
      ),
      temp: app.getPath('temp'),
      localAppData: appInfo.platform === 'windows' ? (process.env.LOCALAPPDATA ?? null) : null,
    },
    appData:
      appDataFolders === null
        ? null
        : {
            paths: appDataFolders,
            closeAndRemove: () => {
              removingData = true;
              const [command, args] = removeAfterClosing(appDataFolders, process.pid);
              const child = spawn(command, args, { detached: true, stdio: 'ignore' });
              child.on('error', (error) => {
                log.warn("Couldn't remove the app's data", error);
              });
              child.unref();
              app.quit();
            },
          },
    openFolder: openPath,
    openFile: openPath,
    launcher: { places: launcherPlaces(dirs, process.env), startProgram: startDetached },
    pictures: {
      thumbnail,
      copy: async (path) => {
        const image = nativeImage.createFromPath(path);
        if (image.isEmpty()) return false;
        const png = new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' });
        await clipboard.write([new ClipboardItem({ 'image/png': png })]);
        return true;
      },
    },
    perf: createPerfSystem({
      platform: appInfo.platform,
      run: probe.run,
      scriptFolder: join(app.getPath('userData'), 'performance'),
      systemRoot: probe.systemRoot,
      onBattery: () => powerMonitor.isOnBatteryPower(),
    }),
    checksFolder: join(app.getPath('userData'), 'performance', 'checks'),
    logFolder: app.getPath('logs'),
    reportFolders: { desktop: desktopFolder(), downloads: app.getPath('downloads') },
    paper: createPagePaper(),
    tray,
    computer: { ...computer, system: `${osType()} ${release()}` },
    onQuit: (step) => {
      app.on('will-quit', step);
    },
    closeWindows: () => {
      closeAllowed = true;
      for (const window of BrowserWindow.getAllWindows()) window.close();
    },
    appUpdate: {
      updater,
      restart: (relaunch) => {
        if (relaunch !== null) app.relaunch({ execPath: relaunch, args: [] });
        app.quit();
      },
    },
  });
  connectRequests(handlers, appPageUrl(), log);

  // Windows and Linux need no menu. A Mac app needs one for Quit, Hide and copy and paste.
  Menu.setApplicationMenu(platform() === 'mac' ? Menu.buildFromTemplate(macMenu()) : null);
  await loadWindowState();
  createMainWindow();

  // A ready update also goes in when the player closes the app, so the next start is the new version.
  app.on('will-quit', () => {
    if (!removingData) updater.install(false);
  });
  setTimeout(() => void updater.check(), UPDATE_FIRST_LOOK_MS);
  setInterval(() => void updater.check(), UPDATE_LOOK_EVERY_MS);
}

/** The first look for a newer app waits until the app has settled; after that it looks every six hours. */
const UPDATE_FIRST_LOOK_MS = 10_000;
const UPDATE_LOOK_EVERY_MS = 6 * 60 * 60 * 1000;

/** How this copy was installed; null for a development build, which never updates itself. */
function appInstall(): AppInstall | null {
  if (!app.isPackaged) return null;
  switch (platform()) {
    case 'windows':
      return { kind: 'windows' };
    case 'mac': {
      // The app runs from CosmioCraft.app/Contents/MacOS/CosmioCraft.
      const bundle = resolve(process.execPath, '..', '..', '..');
      return bundle.endsWith('.app') ? { kind: 'mac', bundle } : null;
    }
    case 'linux': {
      const file = process.env.APPIMAGE;
      return file === undefined || file === '' ? null : { kind: 'appimage', file };
    }
  }
}

/** Opens a file or folder with the computer's own program for it. */
async function openPath(path: string): Promise<void> {
  // Electron answers with an error message, or an empty one when it opened.
  const error = await shell.openPath(path);
  if (error !== '') throw new Error(error);
}

/**
 * A small JPEG copy of a picture as a data: address. Windows and macOS make it from their own thumbnail caches,
 * without reading the whole picture; Linux has no such cache, so the picture is read and shrunk.
 */
async function thumbnail(path: string, width: number): Promise<string | null> {
  let image: Electron.NativeImage | null = null;
  if (process.platform !== 'linux') {
    image = await nativeImage
      .createThumbnailFromPath(path, { width, height: Math.round((width * 9) / 16) })
      .catch(() => null);
  }
  if (image === null || image.isEmpty()) image = nativeImage.createFromPath(path);
  if (image.isEmpty()) return null;
  const small = image.getSize().width > width ? image.resize({ width, quality: 'good' }) : image;
  return `data:image/jpeg;base64,${small.toJPEG(82).toString('base64')}`;
}

/** Some Linux systems have no desktop folder; Electron then throws. */
function desktopFolder(): string | null {
  try {
    return app.getPath('desktop');
  } catch {
    return null;
  }
}

/** The app's window in front: shown again when it was hidden or minimized, opened when there is none. */
function showWindow(): void {
  const window = BrowserWindow.getAllWindows()[0];
  if (window === undefined) {
    createMainWindow();
    return;
  }
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

function macMenu(): Electron.MenuItemConstructorOptions[] {
  return [{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }];
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // A second start shows the app that is already running, also when its window was closed to the tray.
  app.on('second-instance', () => {
    if (app.isReady()) showWindow();
  });
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
  app.on('activate', showWindow);
  void app.whenReady().then(start);
}
