// The screens' only way to the computer: the requests in src/shared/ipc.ts, through the preload.
import type { CosmioApi } from '../shared/ipc.ts';
import type {
  CheckKind,
  CrashFix,
  GraphicsLevel,
  InstallAnswers,
  InstallChoice,
  Language,
  NoticeText,
  PerformanceState,
  RunningTask,
  ServerNotice,
  TaskProgress,
  TrayLabels,
} from '../shared/types.ts';
import type { AppUpdateState } from '../shared/update.ts';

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
export const setServerNotices = (on: boolean) =>
  window.cosmio.invoke('settings:set-server-notices', on);
export const setTrayLabels = (labels: TrayLabels) =>
  window.cosmio.invoke('tray:set-labels', labels);
export const showNotice = (notice: NoticeText) => window.cosmio.invoke('notice:show', notice);
export const onServerNotice = (listener: (notice: ServerNotice) => void) =>
  window.cosmio.on('server:notice', listener);
export const getPackStatus = () => window.cosmio.invoke('pack:status');
export const checkRelease = (version: string) => window.cosmio.invoke('pack:release', version);
export const getPackChanges = (version: string) => window.cosmio.invoke('pack:changes', version);
export const getServerStatus = () => window.cosmio.invoke('server:status');
export const openLink = (url: string) => window.cosmio.invoke('link:open', url);
export const getControls = () => window.cosmio.invoke('keys:get');
export const setKey = (name: string, key: string, modifier: string) =>
  window.cosmio.invoke('keys:set', name, key, modifier);
export const restorePackKey = (name: string) => window.cosmio.invoke('keys:use-pack-key', name);
export const resetKeys = () => window.cosmio.invoke('keys:reset');
export const printKeySheet = () => window.cosmio.invoke('keys:print-sheet');
export const saveKeySheet = () => window.cosmio.invoke('keys:save-sheet');
export const showKeySheet = () => window.cosmio.invoke('keys:show-sheet');
export const getHelp = () => window.cosmio.invoke('help:get');
export const makeReport = () => window.cosmio.invoke('help:make-report');
export const showReport = () => window.cosmio.invoke('help:show-report');
export const getMemory = () => window.cosmio.invoke('memory:get');
export const getGraphics = () => window.cosmio.invoke('graphics:get');
export const openGameFolder = () => window.cosmio.invoke('game:open-folder');
export const canOpenLauncher = () => window.cosmio.invoke('game:can-open-launcher');
export const openLauncher = () => window.cosmio.invoke('game:open-launcher');
export const getExtras = () => window.cosmio.invoke('extras:get');
export const findLaunchers = () => window.cosmio.invoke('setup:launchers');
export const pickGameFolder = () => window.cosmio.invoke('setup:pick-folder');
export const adoptExistingInstall = (gameDir: string) =>
  window.cosmio.invoke('setup:use-existing', gameDir);
export const prepareInstall = (choice: InstallChoice) =>
  window.cosmio.invoke('install:prepare', choice);
export const runInstall = (answers: InstallAnswers) => window.cosmio.invoke('install:run', answers);
export const checkFiles = () => window.cosmio.invoke('files:check');
export const stopTask = () => window.cosmio.invoke('task:stop');
export const getRunningTask = () => window.cosmio.invoke('task:current');
export const onTaskState = (listener: (task: RunningTask | null) => void) =>
  window.cosmio.on('task:state', listener);
export const onCloseAsked = (listener: (task: RunningTask) => void) =>
  window.cosmio.on('app:close-asked', listener);
export const closeApp = (stop: boolean) => window.cosmio.invoke('app:close', stop);
export const confirmClosed = () => window.cosmio.invoke('game:confirm-closed');
export const scanLeftovers = () => window.cosmio.invoke('cleanup:scan');
export const removeLeftovers = (ids: string[]) => window.cosmio.invoke('cleanup:remove', ids);
export const getReinstallInfo = () => window.cosmio.invoke('reinstall:info');
export const reinstallPack = () => window.cosmio.invoke('reinstall:run');
export const removeOldGameFolder = (folder: string) =>
  window.cosmio.invoke('reinstall:remove-old', folder);
export const showOldGameFolder = (folder: string) =>
  window.cosmio.invoke('reinstall:show-old', folder);
export const getUninstallInfo = () => window.cosmio.invoke('uninstall:info');
export const uninstallPack = (removeGameFolder: boolean) =>
  window.cosmio.invoke('uninstall:run', { removeGameFolder });
export const removeAppData = () => window.cosmio.invoke('app:remove-data');
export const setGraphics = (level: GraphicsLevel) => window.cosmio.invoke('graphics:set', level);
export const setMemory = (gb: number) => window.cosmio.invoke('memory:set', gb);
export const onTaskProgress = (listener: (progress: TaskProgress) => void) =>
  window.cosmio.on('task:progress', listener);
export const getAppUpdate = () => window.cosmio.invoke('app-update:get');
export const checkAppUpdate = () => window.cosmio.invoke('app-update:check');
export const restartToUpdate = () => window.cosmio.invoke('app-update:restart');
export const onAppUpdate = (listener: (state: AppUpdateState) => void) =>
  window.cosmio.on('app-update:state', listener);
export const getScreenshots = () => window.cosmio.invoke('shots:list');
export const getThumbnail = (name: string) => window.cosmio.invoke('shots:thumbnail', name);
export const getPicture = (name: string) => window.cosmio.invoke('shots:picture', name);
export const copyPicture = (name: string) => window.cosmio.invoke('shots:copy', name);
export const openPicture = (name: string) => window.cosmio.invoke('shots:open', name);
export const showPicture = (name: string) => window.cosmio.invoke('shots:show', name);
export const trashPicture = (name: string) => window.cosmio.invoke('shots:trash', name);
export const openScreenshotsFolder = () => window.cosmio.invoke('shots:open-folder');
export const getPerformance = () => window.cosmio.invoke('performance:get');
export const startCheck = (kind: CheckKind) => window.cosmio.invoke('performance:start', kind);
export const stopCheck = () => window.cosmio.invoke('performance:stop');
export const getCheck = (id: string) => window.cosmio.invoke('performance:check', id);
export const closeCheck = () => window.cosmio.invoke('performance:close');
export const saveCheckReport = (id: string) => window.cosmio.invoke('performance:save-report', id);
export const showCheckReport = () => window.cosmio.invoke('performance:show-report');
export const onPerformance = (listener: (state: PerformanceState) => void) =>
  window.cosmio.on('performance:state', listener);
export const getSessions = () => window.cosmio.invoke('sessions:list');
export const saveSessionReport = (id: string) => window.cosmio.invoke('sessions:save-report', id);
export const readLive = () => window.cosmio.invoke('live:read');
export const stopLive = () => window.cosmio.invoke('live:stop');
export const getGuide = (language: Language) => window.cosmio.invoke('guide:get', language);
export const openModPage = (slug: string) => window.cosmio.invoke('guide:open-page', slug);
export const openModWiki = (slug: string) => window.cosmio.invoke('guide:open-wiki', slug);
export const fixCrash = (rule: string) => window.cosmio.invoke('crash:fix', rule);
export const undoCrashFix = (fix: CrashFix) => window.cosmio.invoke('crash:undo', fix);
export const prepareLog = () => window.cosmio.invoke('log:prepare');
export const uploadLog = () => window.cosmio.invoke('log:upload');
export const getVoiceChat = () => window.cosmio.invoke('voice:get');
