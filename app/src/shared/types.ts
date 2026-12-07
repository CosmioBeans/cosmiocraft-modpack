// What the core tells the screens. Problems are codes, never sentences: the screens word them in each language.

/**
 * The app's languages, as BCP 47 tags: they also set the page's lang, which picks the right Chinese, Japanese or
 * Korean font. Spanish is neutral Latin American Spanish; Portuguese is Brazil's; Chinese is Simplified.
 */
export type Language =
  'de' | 'en' | 'es' | 'fr' | 'it' | 'pl' | 'pt-BR' | 'tr' | 'ru' | 'zh-Hans' | 'ja' | 'ko';

/** In the order the Settings list shows them: by their own names, Latin scripts first, then Cyrillic, then CJK. */
export const LANGUAGES: readonly Language[] = [
  'de',
  'en',
  'es',
  'fr',
  'it',
  'pl',
  'pt-BR',
  'tr',
  'ru',
  'zh-Hans',
  'ja',
  'ko',
];

/**
 * The first of the computer's preferred languages ("de-AT", "pt-PT", "zh-TW") the app has, or English. Any Portuguese
 * gets Brazil's and any Chinese gets Simplified, as the nearest the app has.
 */
export function matchLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const base = tag.toLowerCase().split(/[-_]/)[0] ?? '';
    if (base === 'pt') return 'pt-BR';
    if (base === 'zh') return 'zh-Hans';
    const found = LANGUAGES.find((l) => l === base);
    if (found !== undefined) return found;
  }
  return 'en';
}

/** The launcher the pack is played with, by the ids cosmiocraft-installer.json uses. */
export type LauncherId = 'official' | 'sklauncher' | 'other';
export const LAUNCHER_IDS: readonly LauncherId[] = ['official', 'sklauncher', 'other'];

export type Platform = 'windows' | 'mac' | 'linux';

export interface AppInfo {
  version: string;
  platform: Platform;
  /** The computer's own language, used until the player picks one. */
  systemLanguage: Language;
}

export interface Settings {
  /** The player's choice, or null to follow the computer. */
  language: Language | null;
  /** As the player typed it, for example "play.example.com" or "203.0.113.5:25566". */
  serverAddress: string | null;
  launcher: LauncherId | null;
  /** The folder the pack is installed in. */
  gameDir: string | null;
  /** A Minecraft folder other than the usual one, or null for the usual one. */
  minecraftDir: string | null;
}

export interface Release {
  version: string;
  /** The release's page on GitHub. */
  page: string;
  /** The first paragraph of the release notes, or "" if they start with a list. */
  summary: string;
  /** The changes listed for players, as plain text. */
  forPlayers: string[];
}

export interface InstalledPack {
  version: string;
  gameDir: string;
  launcher: LauncherId | null;
}

export type PackState = 'not-installed' | 'update' | 'ready';

export interface PackStatus {
  state: PackState;
  installed: InstalledPack | null;
  /** The newest pack release, or null with the reason in latestProblem. */
  latest: Release | null;
  latestProblem: 'offline' | 'no-release' | null;
}

export type ServerProblem = 'not-found' | 'no-answer' | 'refused' | 'bad-reply';

export type ServerStatus =
  | { state: 'no-address' }
  | {
      state: 'online';
      address: string;
      playersOnline: number;
      playersMax: number;
      /** Names the server shares. A server may share some of them, or none. */
      players: string[];
      /** The server's message, as plain text. */
      motd: string;
    }
  | { state: 'offline'; address: string; problem: ServerProblem };

/** The jobs that change the game folder. They run one at a time; 'settings' is a quick change of keys or graphics. */
export type TaskKind =
  'install' | 'update' | 'repair' | 'reinstall' | 'extras' | 'uninstall' | 'cleanup' | 'settings';

/** The step a task is on, so the screen can say what is happening. */
export type TaskStep =
  | 'pack-data'
  | 'checking'
  | 'java'
  | 'neoforge'
  | 'mods'
  | 'settings'
  | 'profile'
  | 'moving'
  | 'removing';

export interface TaskProgress {
  task: TaskKind;
  step: TaskStep;
  /** How far the step is, in its own unit (files or bytes), when it can be counted. */
  done: number | null;
  total: number | null;
}

/** Why something the player asked for couldn't be done. The screens explain each one. */
export type ActionProblem =
  /** Minecraft is open on this game folder, and would write over the change when it closes. */
  | 'game-running'
  /** A launcher is open, and would write over its profiles file when it closes. */
  | 'launcher-running'
  /** Another job (an install, an update) is running. */
  | 'busy'
  | 'not-installed'
  /** GitHub or a mod's site couldn't be reached. */
  | 'offline'
  /** A download arrived damaged every time. */
  | 'damaged'
  | 'read-only'
  | 'disk-full'
  | 'disk'
  /** The player stopped it before anything changed. */
  | 'cancelled'
  /** The Minecraft folder isn't there: the launcher has never been started. */
  | 'no-minecraft-folder'
  /** The Minecraft Launcher hasn't made its profiles file yet. */
  | 'launcher-not-set-up'
  /** The launcher's profiles file can't be read or written. */
  | 'launcher-file'
  /** An extra needs a mod that isn't chosen. */
  | 'missing-requirement'
  | 'not-enough-space'
  /** Java 21 couldn't be downloaded or unpacked. */
  | 'java-download'
  /** NeoForge's installer failed. */
  | 'neoforge'
  /** The game folder also holds the Minecraft folder or the home folder, so it can't be set aside. */
  | 'shared-folder'
  /** A clean reinstall failed and its old game folder couldn't be put back; it is still set aside. */
  | 'reinstall-stuck'
  /** A clean reinstall installed the pack, but couldn't copy all the player's things back from the old folder. */
  | 'reinstall-copy-back'
  | 'unknown';

/** The answer to an action: what things look like after it, or why it couldn't be done. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; problem: ActionProblem };

export type GraphicsLevel = 'low' | 'medium' | 'high';
export const GRAPHICS_LEVELS: readonly GraphicsLevel[] = ['low', 'medium', 'high'];

/** The game's graphics level. level is null when the player's video settings match none of them. */
export type GraphicsState =
  | { state: 'not-installed' }
  | { state: 'ready'; level: GraphicsLevel | null; suggested: GraphicsLevel };

/** A key and its modifier as the game stores them: 'key.keyboard.j' and 'ALT', or '' for none. */
export interface Binding {
  key: string;
  modifier: string;
}

/** One key of the pack's layout, next to what the player's game has. */
export interface KeyRowView {
  name: string;
  /** The group, label and note come from the pack's key list, which is in English. */
  group: string;
  label: string;
  note: string;
  pack: Binding;
  /** null when the game has no setting for it yet: it starts with the pack's. */
  current: Binding | null;
  /** The player set another key than the pack's. */
  changed: boolean;
  /** Other actions on the same key: with the label the pack's key list gives them, when it lists them. */
  clashesWith: { name: string; label: string | null }[];
}

export type ControlsState =
  | { state: 'not-installed' }
  | { state: 'no-pack-data' }
  | {
      state: 'ready';
      rows: KeyRowView[];
      /** The game has been started with the pack, so it has its own key settings. */
      played: boolean;
    };

// What happened to the player's last game (src/core/help/crashes.ts finds out; the Help page explains it).

export interface ModRef {
  /** The mod id, such as "create". */
  id: string;
  /** The mod's name when the crash report lists it, such as "Create". */
  name: string | null;
}

export interface MissingMod {
  /** The mod that is missing, or whose version another mod doesn't accept. */
  mod: ModRef;
  /** The mod that needs it. */
  requiredBy: ModRef | null;
  /** The versions it accepts, as written: "[4.4.9,)" in the log, "4.4.9 or above" in the crash report. */
  wanted: string | null;
  /** The version installed, or null when it isn't installed. */
  found: string | null;
}

export type GpuVendor = 'nvidia' | 'amd' | 'intel' | 'apple';

export type CrashCause =
  /** The game used all the memory it was given. */
  | { code: 'out-of-memory'; memoryMB: number | null }
  /** The computer itself had no memory left to give Java. */
  | { code: 'computer-out-of-memory'; memoryMB: number | null }
  /** A mod needs another mod that is missing or has a version it doesn't accept. */
  | { code: 'mod-missing'; mods: MissingMod[] }
  /** NeoForge couldn't load the mods: a mod failed to start, two mods clash, or a mod is there twice. */
  | { code: 'mod-loading-failed'; mods: ModRef[]; files: string[] }
  /** The game ran on a Java other than the one the pack needs. */
  | { code: 'wrong-java'; found: number | null; needed: number }
  /** The crash happened inside the graphics driver, or the driver couldn't open the game's window. */
  | { code: 'graphics-driver'; driver: string | null; vendor: GpuVendor | null }
  /** A mod hit an error, or couldn't change the game's code (mixin: true). */
  | { code: 'mod-error'; mods: ModRef[]; mixin: boolean }
  | { code: 'unknown' };

export type CrashFileKind = 'crash-report' | 'jvm-crash' | 'log';

export type LastGame =
  /** The game closed normally at this time. */
  | { state: 'normal'; at: number }
  | {
      state: 'crashed';
      at: number;
      /** The crash report, Java crash file or log that tells what happened (a full path). */
      file: string;
      fileKind: CrashFileKind;
      cause: CrashCause;
      /** The file's key lines: the description, the error, and a few lines of its cause. */
      excerpt: string[];
    }
  | { state: 'unknown'; reason: 'never-played' }
  /**
   * The log stops without a normal close or a crash: the game is still running, froze and was closed, or the
   * computer turned off. maybeRunning says the log was written in the last few minutes.
   */
  | { state: 'unknown'; reason: 'unfinished'; at: number; maybeRunning: boolean };

/** The memory the game gets, and what suits this computer. */
export interface MemoryInfo {
  /** This computer's memory, in whole GB. */
  computerGb: number;
  /** What the launcher gives the game now, or null when its settings don't say. */
  gameGb: number | null;
  /** What the pack should get on this computer. */
  suggestedGb: number;
  minGb: number;
  maxGb: number;
  /** The app sets it in the Minecraft Launcher and SKlauncher; in another launcher the player sets it there. */
  canSet: boolean;
}

export interface HelpState {
  /** null when the pack isn't installed. */
  lastGame: LastGame | null;
  memory: MemoryInfo;
}

export interface SavedReport {
  /** The report's file name, such as cosmiocraft-report-2026-12-06.zip. */
  fileName: string;
  /** The folder it is in, as the player knows it: 'desktop' or 'downloads'. */
  folder: 'desktop' | 'downloads';
}

/** What older ways of installing the pack left behind, as "Clean up old files" lists it. */
export type LeftoverKind =
  | 'release-download'
  | 'helper-script'
  | 'temp-files'
  | 'old-menu'
  | 'launcher-profile'
  | 'other-game-folder';

export interface LeftoverView {
  /** Unique within one look; the screens send back the ticked ones. */
  id: string;
  kind: LeftoverKind;
  /** The file or folder's name, or the installation's name in the launcher. */
  name: string;
  /** Where it is: the file or folder, or the launcher's profiles file. */
  path: string;
  /** Ticked when listed. A game folder never is: it may hold worlds. */
  ticked: boolean;
  /** In bytes, for files and folders. */
  size: number | null;
  /** For a game folder: how many worlds it holds. */
  worlds: number | null;
}

export interface CleanupResult {
  removed: number;
  /** The names of what couldn't be removed. */
  failed: string[];
}

/** What uninstalling can offer here. */
/** "Clean reinstall" on Settings. */
export interface ReinstallInfo {
  /** shared-folder: the game folder holds more than the pack, so it can't be set aside. */
  state: 'ready' | 'not-installed' | 'shared-folder';
  /** Game folders earlier clean reinstalls set aside, newest first, until the player removes them. */
  oldFolders: string[];
}

export interface ReinstallSummary {
  version: string;
  /** The game folder as it was, set aside. */
  oldFolder: string;
  /** How many of the player's things came back. */
  copied: number;
}

export interface UninstallInfo {
  installed: boolean;
  /** The game folder is the one the app made, which may go whole to the Trash. */
  ownFolder: boolean;
}

export interface UninstallSummary {
  removedProfile: boolean;
  modsRemoved: number;
  /** Where the pack's mods are when the Trash refused them. */
  modsLeftIn: string | null;
  gameFolderRemoved: boolean;
  /** Where the player's worlds, screenshots and settings were moved, if they were. */
  keptIn: string | null;
  /** The game folder had to stay, with this path. */
  gameFolderLeft: string | null;
}

/** The launchers on this computer, for the first-run question. */
export interface LauncherScan {
  /** The Minecraft folder the two launchers the app sets up share. */
  minecraftDir: string;
  official: boolean;
  sklauncher: boolean;
  /** Instances other launchers made, which the pack could go in. */
  instances: { launcher: string; name: string; gameDir: string }[];
}

export type PickedFolder =
  | { ok: true; gameDir: string }
  | { ok: false; problem: 'not-found' | 'not-a-folder' | 'not-absolute' | 'empty' }
  /** The player closed the dialog. */
  | null;

/** What the player asked for: a first install, an update, a repair, or other extras. */
export type InstallChoice =
  | { kind: 'install'; launcher: LauncherId; gameDir: string | null; extras: string[] }
  | { kind: 'update' }
  | { kind: 'repair' }
  | { kind: 'extras'; extras: string[] };

export interface ExtraView {
  slug: string;
  name: string;
  /** What it does, from the pack's mods.json (in English). */
  note: string;
  /** Installed now, or chosen before. */
  chosen: boolean;
  /** Ask about it now: on a first install every one, on an update the new ones. */
  ask: boolean;
  /** Slugs of the other extras it needs. */
  requires: string[];
}

/** Something that stops the install as planned. */
export type PlanProblemView =
  | { problem: 'no-minecraft-folder' }
  | { problem: 'launcher-not-set-up' }
  | { problem: 'missing-requirement'; missing: { mod: string; needs: string }[] }
  | { problem: 'not-enough-space'; needBytes: number; freeBytes: number };

/** What an install would do, before it starts. */
export interface InstallPreview {
  kind: 'install' | 'update' | 'repair';
  version: string;
  installedVersion: string | null;
  /** The extras the plan is worked out for, by slug. */
  extras: string[];
  /** Every extra, with which to ask about. */
  extraChoices: ExtraView[];
  /** Files to download, and their size. */
  files: number;
  downloadBytes: number;
  /** Pack files that are already right. */
  keep: number;
  /** Old pack files to move out of the mods folder. */
  move: number;
  /** Java 21 is needed and will be downloaded. */
  downloadJava: boolean;
  /** NeoForge's installer runs. */
  neoForge: boolean;
  /** Mod files already in another launcher's folder, on a first install. */
  foreign: number;
  problems: PlanProblemView[];
}

export interface InstallAnswers {
  extras?: string[];
  /** Move the mod files already in the folder out of the way. */
  moveForeign?: boolean;
}

export interface InstallSummary {
  kind: 'install' | 'update' | 'repair';
  version: string;
  added: number;
  alreadyRight: number;
  moved: number;
  theirs: number;
  installedNeoForge: boolean;
  downloadedJava: boolean;
  memoryGb: number | null;
}

/** The optional mods on Extras & graphics. */
export type ExtrasState =
  { state: 'not-installed' } | { state: 'no-pack-data' } | { state: 'ready'; extras: ExtraView[] };
