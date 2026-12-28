// The fixed list of requests the screens can send to the core, with what each takes and answers. The preload
// passes on only these, and the main process checks every argument again: the screens are never trusted.
import type {
  CleanedLogView,
  VoiceChatView,
  CrashFix,
  CrashFixDone,
  AppInfo,
  CheckKind,
  CheckStart,
  CleanupResult,
  ControlsState,
  ExtrasState,
  FileCheckView,
  GraphicsLevel,
  GraphicsState,
  GuideState,
  HelpState,
  InstallAnswers,
  InstallChoice,
  InstallPreview,
  InstallSummary,
  Language,
  LauncherScan,
  LeftoverView,
  LiveState,
  MemoryInfo,
  NoticeText,
  Outcome,
  PackChanges,
  PackStatus,
  PerformanceCheck,
  PerformanceState,
  PickedFolder,
  ReinstallInfo,
  ReleaseCheck,
  RunningTask,
  ReinstallSummary,
  SavedReport,
  ScreenshotsState,
  ServerNotice,
  ServerStatus,
  SessionsState,
  Settings,
  TaskProgress,
  TrayLabels,
  UninstallInfo,
  UninstallSummary,
} from './types.ts';
import type { AppUpdateState } from './update.ts';

export interface Requests {
  'app:info': { args: []; result: AppInfo };
  /** Where the app's own update stands. Changes arrive as app-update:state. */
  'app-update:get': { args: []; result: AppUpdateState };
  /** Looks for a newer app now; the answer and later changes also arrive as app-update:state. */
  'app-update:check': { args: []; result: AppUpdateState };
  /** Closes the app and puts the ready update in; the new version starts once it's in. */
  'app-update:restart': { args: []; result: Outcome<null> };
  /**
   * The player says Minecraft and the launchers are closed, after an action answered 'cant-tell'. It counts for
   * the changes started in the next two minutes.
   */
  'game:confirm-closed': { args: []; result: null };
  'settings:get': { args: []; result: Settings };
  'settings:set-language': { args: [language: Language]; result: Settings };
  /** null forgets the address. */
  'settings:set-server-address': { args: [address: string | null]; result: Settings };
  /** Turns the system notices about the server on or off, and with them the app's stay after its window closes. */
  'settings:set-server-notices': { args: [on: boolean]; result: Settings };
  /** The menu of the app's tray icon, in the player's language. */
  'tray:set-labels': { args: [labels: TrayLabels]; result: undefined };
  /** Shows a notice the screens worded from a 'server:notice'. */
  'notice:show': { args: [notice: NoticeText]; result: undefined };
  'pack:status': { args: []; result: PackStatus };
  /** What changes from the installed version to another; null when either one's data can't be had. */
  'pack:changes': { args: [version: string]; result: PackChanges | null };
  /** Whether a pack version, such as the one the server runs, is a published release. */
  'pack:release': { args: [version: string]; result: ReleaseCheck };
  'server:status': { args: []; result: ServerStatus };
  /** Opens a page from isAllowedLink in the player's browser. */
  'link:open': { args: [url: string]; result: undefined };
  'keys:get': { args: []; result: ControlsState };
  /** Sets one key of the layout to the player's choice: a key code and "", "ALT", "CONTROL" or "SHIFT". */
  'keys:set': {
    args: [name: string, key: string, modifier: string];
    result: Outcome<ControlsState>;
  };
  /** Sets one key back to the pack's. */
  'keys:use-pack-key': { args: [name: string]; result: Outcome<ControlsState> };
  /** Sets every key back to the pack's layout. */
  'keys:reset': { args: []; result: Outcome<ControlsState> };
  /** Opens the system's print dialog for the key sheet; false when the player closed it. */
  'keys:print-sheet': { args: []; result: Outcome<boolean> };
  /** Saves the key sheet as a PDF, where the reports go. */
  'keys:save-sheet': { args: []; result: Outcome<SavedReport> };
  /** Shows the saved key sheet in the computer's file manager. */
  'keys:show-sheet': { args: []; result: undefined };
  'help:get': { args: []; result: HelpState };
  /** Gathers the logs and crash reports, without personal details, into one zip for the server's owner. */
  'help:make-report': { args: []; result: Outcome<SavedReport> };
  /** Shows the last report in the computer's file manager. */
  'help:show-report': { args: []; result: undefined };
  'memory:get': { args: []; result: MemoryInfo };
  'graphics:get': { args: []; result: GraphicsState };
  /** The optional mods, and which the game has. */
  'extras:get': { args: []; result: ExtrasState };
  /** Which launchers are on this computer, for the first run. */
  'setup:launchers': { args: []; result: LauncherScan };
  /** Asks the player for another launcher's instance folder, and checks it. */
  'setup:pick-folder': { args: []; result: PickedFolder };
  /**
   * Looks after the pack where it is already installed (Setup's existing install): the folder must hold the pack's
   * record. Answers with the settings after it.
   */
  'setup:use-existing': { args: [gameDir: string]; result: Outcome<Settings> };
  /** Works out an install, update, repair or change of extras, changing nothing. */
  'install:prepare': { args: [choice: InstallChoice]; result: Outcome<InstallPreview> };
  /** Runs the last prepared install, with the player's answers. Progress arrives as task:progress. */
  'install:run': { args: [answers: InstallAnswers]; result: Outcome<InstallSummary> };
  /** Checks the game's files against the installed release's pinned list, changing nothing. */
  'files:check': { args: []; result: Outcome<FileCheckView> };
  /** Stops the running job where it can still stop without leaving things half done. */
  'task:stop': { args: []; result: undefined };
  /** The job running now, or null. Changes arrive as task:state. */
  'task:current': { args: []; result: RunningTask | null };
  /**
   * Closes the window the player asked to close while a job ran (app:close-asked): with stop, after stopping the
   * job; otherwise once the job is done. Answers once the window is closing.
   */
  'app:close': { args: [stop: boolean]; result: null };
  /** Looks for what older installs left behind. */
  'cleanup:scan': { args: []; result: Outcome<LeftoverView[]> };
  /** Sends the ticked leftovers of the last look to the Trash, by id. */
  'cleanup:remove': { args: [ids: string[]]; result: Outcome<CleanupResult> };
  'reinstall:info': { args: []; result: Outcome<ReinstallInfo> };
  /** Sets the game folder aside, installs the pack fresh and copies the player's things back. */
  'reinstall:run': { args: []; result: Outcome<ReinstallSummary> };
  /** Sends a folder an earlier clean reinstall set aside to the Trash; answers with the ones still there. */
  'reinstall:remove-old': { args: [folder: string]; result: Outcome<string[]> };
  /** Shows a folder an earlier clean reinstall set aside in the computer's file manager. */
  'reinstall:show-old': { args: [folder: string]; result: undefined };
  'uninstall:info': { args: []; result: UninstallInfo };
  /** Takes the pack off the game side. removeGameFolder only applies to the app's own folder. */
  'uninstall:run': {
    args: [choices: { removeGameFolder: boolean }];
    result: Outcome<UninstallSummary>;
  };
  /** macOS and Linux: deletes the app's own data and closes the app. Windows removes it with the app. */
  'app:remove-data': { args: []; result: Outcome<true> };
  /** Opens the game folder in the computer's file manager. */
  'game:open-folder': { args: []; result: Outcome<null> };
  /** Whether the app can start the launcher the pack is installed in: it found the launcher's program. */
  'game:can-open-launcher': { args: []; result: boolean };
  /**
   * Starts that launcher, with the pack's installation marked as the last one used while no launcher is open. It
   * answers once the launcher is among the running programs.
   */
  'game:open-launcher': { args: []; result: Outcome<null> };
  /** Sets the game's video settings to a level, with the game closed. */
  'graphics:set': { args: [level: GraphicsLevel]; result: Outcome<GraphicsState> };
  /** Sets the memory the launcher gives the game, in GB. */
  'memory:set': { args: [gb: number]; result: Outcome<MemoryInfo> };
  /** Simple Voice Chat in the game folder; null when the pack isn't installed. */
  'voice:get': { args: []; result: VoiceChatView | null };
  /** The game log, cleaned, as log:upload would send it; null when there is none. */
  'log:prepare': { args: []; result: Outcome<CleanedLogView | null> };
  /** Sends the text log:prepare showed to mclo.gs, and answers with its link. */
  'log:upload': { args: []; result: Outcome<{ url: string }> };
  /** Applies the fix of the crash rule that matches the last crash, named by its id. */
  'crash:fix': { args: [rule: string]; result: Outcome<CrashFixDone> };
  /** Puts back what a crash fix (or, for 'restore-pinned', the last repair) changed, while the app is open. */
  'crash:undo': { args: [fix: CrashFix]; result: Outcome<null> };
  /** The game folder's screenshots. The screens ask for each picture by its file name. */
  'shots:list': { args: []; result: ScreenshotsState };
  /** A small copy of a screenshot, as a data: address; null when it can't be read. */
  'shots:thumbnail': { args: [name: string]; result: string | null };
  /** The whole picture, as a data: address; null when it can't be read. */
  'shots:picture': { args: [name: string]; result: string | null };
  /** Puts the picture on the clipboard. */
  'shots:copy': { args: [name: string]; result: Outcome<null> };
  /** Opens the picture in the computer's own picture viewer. */
  'shots:open': { args: [name: string]; result: Outcome<null> };
  /** Shows the picture in the computer's file manager. */
  'shots:show': { args: [name: string]; result: undefined };
  /** Moves the picture to the Trash (the Recycle Bin on Windows); answers with the pictures left. */
  'shots:trash': { args: [name: string]; result: Outcome<ScreenshotsState> };
  'shots:open-folder': { args: []; result: Outcome<null> };
  /** The performance check: a recording, the last result, earlier checks. Changes arrive as performance:state. */
  'performance:get': { args: []; result: PerformanceState };
  /** Starts recording the running game, for a number of minutes or for the fixed test. */
  'performance:start': { args: [kind: CheckKind]; result: CheckStart };
  /** Ends the recording now; what was recorded so far gives the result. */
  'performance:stop': { args: []; result: PerformanceState };
  /** A finished check by id, with its readings; null when it is gone. */
  'performance:check': { args: [id: string]; result: PerformanceCheck | null };
  /** Puts the last result away, back to starting a check. */
  'performance:close': { args: []; result: PerformanceState };
  /** Saves a check's readings as a text file for whoever runs the server. */
  'performance:save-report': { args: [id: string]; result: Outcome<SavedReport> };
  /** Shows the last saved check report in the computer's file manager. */
  'performance:show-report': { args: []; result: undefined };
  /** The game's recent sessions, from the files the pack's CosmioCraft mod writes in the game folder. */
  'sessions:list': { args: []; result: SessionsState };
  /** Saves one session as a file to share; performance:show-report shows it in its folder. */
  'sessions:save-report': { args: [id: string]; result: Outcome<SavedReport> };
  /**
   * The running game's newest figures. Each call keeps the game sending them for a few seconds more; live:stop, or
   * the game stopping, ends that sooner.
   */
  'live:read': { args: []; result: LiveState };
  /** The screens no longer show the live figures. */
  'live:stop': { args: []; result: null };
  /** The pack guide: the mods players have and the quest chapters, the book's texts in the given language. */
  'guide:get': { args: [language: Language]; result: GuideState };
  /** Opens a mod's page, from the pack's data, in the player's browser. */
  'guide:open-page': { args: [slug: string]; result: undefined };
  /** Opens a mod's own wiki or documentation, from the pack's data, in the player's browser. */
  'guide:open-wiki': { args: [slug: string]; result: undefined };
}

export type Channel = keyof Requests;

/** A Record, so that a request missing here doesn't compile. */
const CHANNEL_SET: Record<Channel, true> = {
  'app:info': true,
  'app-update:get': true,
  'game:confirm-closed': true,
  'app-update:check': true,
  'app-update:restart': true,
  'settings:get': true,
  'settings:set-language': true,
  'settings:set-server-address': true,
  'settings:set-server-notices': true,
  'tray:set-labels': true,
  'notice:show': true,
  'pack:status': true,
  'pack:release': true,
  'pack:changes': true,
  'server:status': true,
  'link:open': true,
  'keys:get': true,
  'keys:set': true,
  'keys:use-pack-key': true,
  'keys:reset': true,
  'keys:print-sheet': true,
  'keys:save-sheet': true,
  'keys:show-sheet': true,
  'help:get': true,
  'help:make-report': true,
  'help:show-report': true,
  'memory:get': true,
  'graphics:get': true,
  'game:open-folder': true,
  'game:can-open-launcher': true,
  'game:open-launcher': true,
  'extras:get': true,
  'setup:launchers': true,
  'setup:pick-folder': true,
  'setup:use-existing': true,
  'install:prepare': true,
  'install:run': true,
  'files:check': true,
  'task:stop': true,
  'task:current': true,
  'app:close': true,
  'cleanup:scan': true,
  'cleanup:remove': true,
  'reinstall:info': true,
  'reinstall:run': true,
  'reinstall:remove-old': true,
  'reinstall:show-old': true,
  'uninstall:info': true,
  'uninstall:run': true,
  'app:remove-data': true,
  'graphics:set': true,
  'memory:set': true,
  'voice:get': true,
  'log:prepare': true,
  'log:upload': true,
  'crash:fix': true,
  'crash:undo': true,
  'shots:list': true,
  'shots:thumbnail': true,
  'shots:picture': true,
  'shots:copy': true,
  'shots:open': true,
  'shots:show': true,
  'shots:trash': true,
  'shots:open-folder': true,
  'performance:get': true,
  'performance:start': true,
  'performance:stop': true,
  'performance:check': true,
  'performance:close': true,
  'performance:save-report': true,
  'performance:show-report': true,
  'sessions:list': true,
  'sessions:save-report': true,
  'live:read': true,
  'live:stop': true,
  'guide:get': true,
  'guide:open-page': true,
  'guide:open-wiki': true,
};

export const CHANNELS = Object.keys(CHANNEL_SET) as readonly Channel[];

export function isChannel(value: unknown): value is Channel {
  return typeof value === 'string' && Object.hasOwn(CHANNEL_SET, value);
}

/**
 * What the core tells the screens without being asked: progress while a long task runs, the app's update, and the
 * performance check as it records.
 */
export interface Events {
  'task:progress': TaskProgress;
  /** The running job: when it starts, as it goes, when it can no longer stop, and null when it ends. */
  'task:state': RunningTask | null;
  /** The player closed the window while a job runs: the screens ask what to do. */
  'app:close-asked': RunningTask;
  'app-update:state': AppUpdateState;
  'performance:state': PerformanceState;
  /** The watch of the server found something to tell; the screens word it and ask for the notice. */
  'server:notice': ServerNotice;
}

export type EventName = keyof Events;

const EVENT_SET: Record<EventName, true> = {
  'task:progress': true,
  'task:state': true,
  'app:close-asked': true,
  'app-update:state': true,
  'server:notice': true,
  'performance:state': true,
};

export function isEventName(value: unknown): value is EventName {
  return typeof value === 'string' && Object.hasOwn(EVENT_SET, value);
}

/** What the preload puts on window.cosmio. */
export interface CosmioApi {
  invoke<C extends Channel>(
    channel: C,
    ...args: Requests[C]['args']
  ): Promise<Requests[C]['result']>;
  /** Listens for an event from the core. The function it returns stops listening. */
  on<E extends EventName>(event: E, listener: (payload: Events[E]) => void): () => void;
}

/** How the core sends an event to the screens. */
export type Emit = <E extends EventName>(event: E, payload: Events[E]) => void;

/** The core's side: one function for each request. */
export type Handlers = {
  [C in Channel]: (...args: Requests[C]['args']) => Promise<Requests[C]['result']>;
};
