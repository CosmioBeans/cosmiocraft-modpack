// The core's answers to the screens' requests (see src/shared/ipc.ts). Every argument is checked here, because the
// screens are never trusted. Each page's requests are answered in its own file under service/.
import { isFolder } from './files.ts';
import type { UserDirs } from './game/folders.ts';
import {
  launcherPlaces,
  type DiskLook,
  type LauncherPlaces,
  type StartProgram,
} from './game/open-launcher.ts';
import { checkGame, type SystemProbe } from './game/running.ts';
import type { Http } from './http.ts';
import type { Log } from './log.ts';
import { packChanges } from './pack/changes.ts';
import type { PackData } from './pack/data.ts';
import { readInstalledPack } from './pack/installed.ts';
import { PACK_TAG } from './pack/releases.ts';
import { toRelease, type LatestPack, type PackSource } from './pack/source.ts';
import { getPackStatus } from './pack/status.ts';
import { RequestError } from './request-error.ts';
import { checkServer } from './server/status.ts';
import { appUpdateHandlers, type AppUpdateParts } from './service/app-update.ts';
import { controlsHandlers, type PagePaper } from './service/controls.ts';
import { crashFixes } from './service/crash-fix.ts';
import { logUploadHandlers } from './service/log-upload.ts';
import { readVoiceChat } from './game/voice-chat.ts';
import type { CrashRule } from './help/crash-rules.ts';
import { fixHandlers, type AppDataRemoval, type FixPlaces } from './service/fix.ts';
import { createGameAccess } from './service/game.ts';
import { graphicsHandlers } from './service/graphics.ts';
import { guideHandlers } from './service/guide.ts';
import { helpHandlers } from './service/help.ts';
import { installHandlers } from './service/install.ts';
import { reinstallHandlers } from './service/reinstall.ts';
import { createMemoryAccess, memoryHandlers } from './service/memory.ts';
import { noticeHandlers, type AppTray } from './service/notices.ts';
import { checkRelease, createPackDataAccess } from './service/pack-data.ts';
import { performanceHandlers } from './service/performance.ts';
import { createReportFiles } from './service/reports.ts';
import { ActionError, attempt } from './service/problems.ts';
import { launcherHandlers } from './service/launcher.ts';
import { screenshotHandlers, type Pictures } from './service/screenshots.ts';
import { sessionsHandlers } from './service/sessions.ts';
import { createLiveFeed, removeLeftRequest } from './game/live.ts';
import type { PerfSystem } from './perf/sampler.ts';
import type { InstallEnv } from './install/installer.ts';
import type { Trash } from './install/keep.ts';
import type { SettingsStore } from './settings.ts';
import { createTasks } from './tasks.ts';
import { isAllowedLink } from '../shared/app.ts';
import type { Emit, Handlers } from '../shared/ipc.ts';
import { parseServerAddress } from '../shared/server-address.ts';
import { LANGUAGES, type AppInfo } from '../shared/types.ts';

export { RequestError } from './request-error.ts';

export interface ServiceParts {
  appInfo: AppInfo;
  settings: SettingsStore;
  http: Http;
  log: Log;
  /** The pack's data from GitHub releases, kept in the app's cache. */
  packSource: PackSource;
  /** The player's home and data folders. */
  dirs: UserDirs;
  /** How the app looks at running programs, to leave a running game alone. */
  probe: SystemProbe;
  /** Sends progress to the screens. */
  emit: Emit;
  /** Opens a page in the player's browser. */
  openLink: (url: string) => Promise<void>;
  /** Shows a file in the computer's file manager. */
  showItem: (path: string) => void;
  /** Opens a folder in the computer's file manager. Rejects if it can't. */
  openFolder: (path: string) => Promise<void>;
  /** Opens a file with the computer's own program for it, such as a picture viewer. Rejects if it can't. */
  openFile: (path: string) => Promise<void>;
  /**
   * Starting the player's launcher from Home: where its program is looked for, and how a program is started.
   * Without it (in tests), the app starts no launcher.
   */
  launcher?: { places: LauncherPlaces; startProgram: StartProgram; disk?: DiskLook };
  /** Small copies of pictures and the clipboard, for the screenshots. */
  pictures: Pictures;
  /** How the performance check reads the running game. */
  perf: PerfSystem;
  /** Where finished performance checks are kept. */
  checksFolder: string;
  /** What installs use from the computer: Java, NeoForge's installer, free space. */
  installEnv: InstallEnv;
  /** Asks the player for a folder; null when they close the dialog. */
  pickFolder: () => Promise<string | null>;
  /** Moves a file or folder to the Trash (the Recycle Bin on Windows). */
  trash: Trash;
  places: FixPlaces;
  /** macOS and Linux: removes the app's own data; null on Windows, where the uninstaller does. */
  appData?: AppDataRemoval | null;
  /** The app's own logs folder. */
  logFolder: string;
  /** Where problem reports are saved: the desktop when there is one, else downloads. */
  reportFolders: { desktop: string | null; downloads: string };
  /** The window's page on paper, for the key sheet. Without it (in tests), no sheet is printed or saved. */
  paper?: PagePaper;
  /** The computer, for suggestions that suit it. */
  computer: { totalMemoryBytes: number; cpuCores: number; system: string };
  /** The app's own updates; without them (in tests), the app never updates itself. */
  appUpdate?: AppUpdateParts;
  /** Closes the window the player asked to close while a job ran (see app:close). */
  closeWindows?: () => void;
  checkServer?: typeof checkServer;
  /** The app's tray icon and the system's notices; without it the server notices are only a setting. */
  tray?: AppTray;
  /** Runs a step when the app quits; synchronous, as the app doesn't wait. */
  onQuit?: (step: () => void) => void;
  now?: () => number;
}

/** GitHub allows 60 requests an hour without signing in, so the newest release is asked for at most this often. */
const RELEASE_CHECK_INTERVAL_MS = 10 * 60 * 1000;
/** After a failed look, the next one waits this long, or until GitHub's limit ends (an hour at most). */
const FAILED_CHECK_INTERVAL_MS = 50 * 1000;
/** The same when GitHub couldn't be reached, so that a connection that is back shows soon. */
const OFFLINE_CHECK_INTERVAL_MS = 15 * 1000;

export function createService(parts: ServiceParts): Handlers {
  const { appInfo, settings, http, log, openLink } = parts;
  const now = parts.now ?? Date.now;
  const check = parts.checkServer ?? checkServer;
  const tasks = createTasks(parts.emit);
  const packData = createPackDataAccess(parts.packSource, log);
  const game = createGameAccess(settings, packData, parts.dirs, parts.probe, log, now);
  const memory = createMemoryAccess(settings, parts.dirs, parts.computer.totalMemoryBytes, log);
  // The running game sends its figures only while the app asks; nothing asks once the app quits.
  const feed = createLiveFeed({ log, now });
  parts.onQuit?.(() => {
    feed.closeNow();
  });
  // The Performance page's checks and sessions; the Help page has its own.
  const reports = createReportFiles({ folders: parts.reportFolders, showItem: parts.showItem });
  const { gameDir: startDir } = settings.current;
  if (startDir !== null) {
    removeLeftRequest(startDir).catch((error: unknown) => {
      log.warn("A live request an earlier app left couldn't be removed", error);
    });
  }
  let newestLook: { until: number; running: Promise<LatestPack> } | null = null;

  /**
   * The newest pack release, loaded, and why it can't be used if it can't. Home asks often, so one look serves
   * for a while; GitHub only sends the release list again when it changed (see http-cache.ts).
   */
  function newestPack(): Promise<LatestPack> {
    if (newestLook !== null && now() < newestLook.until) return newestLook.running;
    const running = parts.packSource.loadLatest();
    const look = { until: Number.POSITIVE_INFINITY, running };
    newestLook = look;
    running.then(
      (latest) => {
        let wait = RELEASE_CHECK_INTERVAL_MS;
        if (latest.problem !== null) {
          const limit = latest.retryAt === null ? 0 : Math.min(latest.retryAt - now(), 3_600_000);
          const pause =
            latest.problem === 'offline' ? OFFLINE_CHECK_INTERVAL_MS : FAILED_CHECK_INTERVAL_MS;
          wait = Math.max(pause, limit);
        }
        look.until = now() + wait;
      },
      () => {
        if (newestLook === look) newestLook = null;
      },
    );
    return running;
  }

  /** The crash rules of the newest release, else of the installed version (offline, from the cache). */
  async function crashRules(): Promise<readonly CrashRule[]> {
    try {
      const newest = (await newestPack()).data?.crashRules ?? null;
      if (newest !== null && newest.length > 0) return newest;
      const { gameDir } = settings.current;
      const installed = gameDir === null ? null : await readInstalledPack(gameDir);
      if (installed === null) return [];
      return (await parts.packSource.loadCached(installed.version))?.crashRules ?? [];
    } catch (error) {
      // Help still explains the crash without them.
      log.warn("The pack's crash rules couldn't be read", error);
      return [];
    }
  }

  const memoryRequests = memoryHandlers(memory, settings, parts.dirs, game, tasks, log);
  const crash = crashFixes({
    settings,
    game,
    tasks,
    memory,
    setMemory: memoryRequests['memory:set'],
    crashRules,
    now,
    log,
  });

  /** A version's data: the cache's copy first, then the newest release's, then GitHub. Null when none can be had. */
  async function versionData(version: string): Promise<PackData | null> {
    const cached = await parts.packSource.loadCached(version);
    if (cached !== null) return cached;
    const newest = (await newestPack()).data;
    if (newest?.release.version === version) return newest;
    // forVersion may answer with the newest cached version instead, which is no use here.
    const data = await packData.forVersion(version);
    return data?.release.version === version ? data : null;
  }

  return {
    'app:info': () => Promise.resolve(appInfo),
    ...appUpdateHandlers(parts.appUpdate, tasks, log),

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
      const before = settings.current.serverAddress;
      const saved = await settings.update({ serverAddress: address.trim() });
      // With the pack installed, the game lists the server under Multiplayer too, once the game is closed. A first
      // run adds it after the install.
      await game.putServer(before);
      return saved;
    },

    'pack:status': async () => {
      // A server list change that waited for the game to close goes in now, if it can.
      await game.putWaitingServer();
      // So does the version in the name of the launcher's installation.
      await game.putInstallationName(() => tasks.current !== null);
      return await getPackStatus(
        settings.current,
        async () => {
          const latest = await newestPack();
          return {
            release: latest.release === null ? null : toRelease(latest.release),
            problem: latest.problem,
            appMin: latest.appMin,
            retryAt: latest.retryAt,
          };
        },
        async (version) => (await parts.packSource.loadCached(version)) !== null,
      );
    },

    'pack:changes': async (version) => {
      if (typeof version !== 'string' || !PACK_TAG.test(`v${version}`)) {
        throw new RequestError(`Not a pack version: ${JSON.stringify(version)}`);
      }
      const { gameDir } = settings.current;
      const installed = gameDir === null ? null : await readInstalledPack(gameDir);
      if (installed === null || installed.version === version) return null;
      const [before, after] = await Promise.all([
        versionData(installed.version),
        versionData(version),
      ]);
      return before === null || after === null ? null : packChanges(before, after);
    },

    'pack:release': (version) => checkRelease(parts.packSource, version),

    'task:current': () => Promise.resolve(tasks.state),

    'app:close': async (stop) => {
      if (typeof stop !== 'boolean') throw new RequestError('Not a yes or no');
      if (stop) tasks.stop();
      // A job past its point of no return, or one the player lets finish, runs to its end first.
      await tasks.idle();
      parts.closeWindows?.();
      return null;
    },

    'game:confirm-closed': () => {
      game.confirmClosed();
      return Promise.resolve(null);
    },

    'server:status': () => check(settings.current.serverAddress),

    ...noticeHandlers({
      settings,
      check,
      playing: async () => {
        const { gameDir } = settings.current;
        if (gameDir === null) return false;
        return (await checkGame(parts.appInfo.platform, gameDir, parts.probe)).state === 'running';
      },
      emit: parts.emit,
      log,
      tray: parts.tray,
      onQuit: parts.onQuit,
    }),

    'link:open': async (url) => {
      if (typeof url !== 'string' || !isAllowedLink(url)) {
        throw new RequestError(`Not a page the app opens: ${JSON.stringify(url)}`);
      }
      await openLink(url);
      return undefined;
    },

    ...controlsHandlers({
      game,
      tasks,
      log,
      paper: parts.paper,
      reportFolders: parts.reportFolders,
      showItem: parts.showItem,
    }),
    ...memoryRequests,
    ...crash.handlers,
    ...logUploadHandlers({ settings, http, homeDir: parts.dirs.home, log }),
    'voice:get': async () => {
      const { gameDir } = settings.current;
      if (gameDir === null || (await readInstalledPack(gameDir)) === null) return null;
      return await readVoiceChat(gameDir);
    },
    ...graphicsHandlers(game, parts.computer, tasks, log),
    ...installHandlers({
      settings,
      dirs: parts.dirs,
      packSource: parts.packSource,
      game,
      tasks,
      env: parts.installEnv,
      pickFolder: parts.pickFolder,
      newest: newestPack,
      localAppData: parts.places.localAppData,
      log,
      onRepair: crash.noteRepair,
    }),
    ...reinstallHandlers({
      settings,
      dirs: parts.dirs,
      game,
      packSource: parts.packSource,
      tasks,
      env: parts.installEnv,
      trash: parts.trash,
      showItem: parts.showItem,
      log,
      now: () => new Date(now()),
    }),
    ...fixHandlers({
      settings,
      dirs: parts.dirs,
      game,
      probe: parts.probe,
      tasks,
      trash: parts.trash,
      places: parts.places,
      appData: parts.appData ?? null,
      log,
    }),

    'game:open-folder': () =>
      attempt(log, 'Opening the game folder', async () => {
        const { gameDir } = settings.current;
        if (gameDir === null || !(await isFolder(gameDir))) {
          throw new ActionError('not-installed', 'No game folder');
        }
        await parts.openFolder(gameDir);
        return null;
      }),
    ...launcherHandlers({
      settings,
      dirs: parts.dirs,
      probe: parts.probe,
      places: parts.launcher?.places ?? launcherPlaces(parts.dirs, {}),
      startProgram: parts.launcher?.startProgram ?? null,
      ...(parts.launcher?.disk === undefined ? {} : { disk: parts.launcher.disk }),
      busy: () => tasks.current !== null,
      log,
      now: () => new Date(now()),
    }),
    ...screenshotHandlers({
      settings,
      pictures: parts.pictures,
      trash: parts.trash,
      openPath: parts.openFile,
      showItem: parts.showItem,
      log,
    }),
    ...performanceHandlers({
      platform: appInfo.platform,
      settings,
      probe: parts.probe,
      perf: parts.perf,
      memory,
      feed,
      folder: parts.checksFolder,
      reports,
      computer: parts.computer,
      emit: parts.emit,
      log,
      now,
    }),
    ...sessionsHandlers({
      platform: appInfo.platform,
      settings,
      probe: parts.probe,
      feed,
      reports,
      log,
      now,
    }),
    ...guideHandlers({
      settings,
      packData,
      packSource: parts.packSource,
      http,
      openLink,
      log,
    }),
    ...helpHandlers({
      appInfo,
      settings,
      dirs: parts.dirs,
      memory,
      log,
      logFolder: parts.logFolder,
      reportFolders: parts.reportFolders,
      computer: parts.computer,
      showItem: parts.showItem,
      now,
      crashRules,
    }),
  };
}
