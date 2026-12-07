// The fixed list of requests the screens can send to the core, with what each takes and answers. The preload
// passes on only these, and the main process checks every argument again: the screens are never trusted.
import type {
  AppInfo,
  CleanupResult,
  ControlsState,
  ExtrasState,
  GraphicsLevel,
  GraphicsState,
  HelpState,
  InstallAnswers,
  InstallChoice,
  InstallPreview,
  InstallSummary,
  Language,
  LauncherScan,
  LeftoverView,
  MemoryInfo,
  Outcome,
  PackStatus,
  PickedFolder,
  ReinstallInfo,
  ReinstallSummary,
  SavedReport,
  ServerStatus,
  Settings,
  TaskProgress,
  UninstallInfo,
  UninstallSummary,
} from './types.ts';
import type { AppUpdateState } from './update.ts';

export interface Requests {
  'app:info': { args: []; result: AppInfo };
  /** Where the app's own update stands. Changes arrive as app-update:state. */
  'app-update:get': { args: []; result: AppUpdateState };
  /** Closes the app and puts the ready update in; the new version starts once it's in. */
  'app-update:restart': { args: []; result: Outcome<null> };
  'settings:get': { args: []; result: Settings };
  'settings:set-language': { args: [language: Language]; result: Settings };
  /** null forgets the address. */
  'settings:set-server-address': { args: [address: string | null]; result: Settings };
  'pack:status': { args: []; result: PackStatus };
  'server:status': { args: []; result: ServerStatus };
  /** Opens a page from isAllowedLink in the player's browser. */
  'link:open': { args: [url: string]; result: undefined };
  'keys:get': { args: []; result: ControlsState };
  /** Sets one key back to the pack's. */
  'keys:use-pack-key': { args: [name: string]; result: Outcome<ControlsState> };
  /** Sets every key back to the pack's layout. */
  'keys:reset': { args: []; result: Outcome<ControlsState> };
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
  /** Works out an install, update, repair or change of extras, changing nothing. */
  'install:prepare': { args: [choice: InstallChoice]; result: Outcome<InstallPreview> };
  /** Runs the last prepared install, with the player's answers. Progress arrives as task:progress. */
  'install:run': { args: [answers: InstallAnswers]; result: Outcome<InstallSummary> };
  /** Stops the running job where it can still stop without leaving things half done. */
  'task:stop': { args: []; result: undefined };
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
  /** Opens the game folder in the computer's file manager. */
  'game:open-folder': { args: []; result: Outcome<null> };
  /** Sets the game's video settings to a level, with the game closed. */
  'graphics:set': { args: [level: GraphicsLevel]; result: Outcome<GraphicsState> };
  /** Sets the memory the launcher gives the game, in GB. */
  'memory:set': { args: [gb: number]; result: Outcome<MemoryInfo> };
}

export type Channel = keyof Requests;

/** A Record, so that a request missing here doesn't compile. */
const CHANNEL_SET: Record<Channel, true> = {
  'app:info': true,
  'app-update:get': true,
  'app-update:restart': true,
  'settings:get': true,
  'settings:set-language': true,
  'settings:set-server-address': true,
  'pack:status': true,
  'server:status': true,
  'link:open': true,
  'keys:get': true,
  'keys:use-pack-key': true,
  'keys:reset': true,
  'help:get': true,
  'help:make-report': true,
  'help:show-report': true,
  'memory:get': true,
  'graphics:get': true,
  'game:open-folder': true,
  'extras:get': true,
  'setup:launchers': true,
  'setup:pick-folder': true,
  'install:prepare': true,
  'install:run': true,
  'task:stop': true,
  'cleanup:scan': true,
  'cleanup:remove': true,
  'reinstall:info': true,
  'reinstall:run': true,
  'reinstall:remove-old': true,
  'reinstall:show-old': true,
  'uninstall:info': true,
  'uninstall:run': true,
  'graphics:set': true,
  'memory:set': true,
};

export const CHANNELS = Object.keys(CHANNEL_SET) as readonly Channel[];

export function isChannel(value: unknown): value is Channel {
  return typeof value === 'string' && Object.hasOwn(CHANNEL_SET, value);
}

/** What the core tells the screens without being asked: progress while a long task runs, and the app's update. */
export interface Events {
  'task:progress': TaskProgress;
  'app-update:state': AppUpdateState;
}

export type EventName = keyof Events;

const EVENT_SET: Record<EventName, true> = {
  'task:progress': true,
  'app-update:state': true,
};

export const EVENT_NAMES = Object.keys(EVENT_SET) as readonly EventName[];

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
