// What the core tells the screens. Problems are codes, never sentences: the screens word them in each language.

/**
 * The app's languages, as BCP 47 tags: they also set the page's lang, which picks the right Chinese, Japanese or
 * Korean font. Spanish is neutral Latin American Spanish; Portuguese is Brazil's; Chinese is Simplified.
 */
export type Language =
  'de' | 'en' | 'es' | 'fr' | 'it' | 'pl' | 'pt-BR' | 'tr' | 'ru' | 'zh-Hans' | 'ja' | 'ko';

/**
 * A text from the pack's own data files: English, Spanish ("" when the release has no Spanish for it) and, where the
 * release has them, the app's other languages. A screen shows the app's language, or the English in its place.
 */
export type PackText = { en: string; es: string } & Partial<
  Record<Exclude<Language, 'en' | 'es'>, string>
>;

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
  /** The name a settings file that couldn't be read was kept under at this start, or null. */
  settingsSetAside: string | null;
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
  /** System notices about the server; with them on, the app stays open after its window closes. */
  serverNotices: boolean;
}

/** One change of a release, as plain text, with the points listed under it. */
export interface ReleaseChange {
  text: string;
  points: string[];
}

export interface Release {
  version: string;
  /** The release's page on GitHub. */
  page: string;
  /** The first paragraph of the release notes, or "" if they start with a list. */
  summary: string;
  /** The changes listed for players. */
  forPlayers: ReleaseChange[];
}

export interface InstalledPack {
  version: string;
  gameDir: string;
  launcher: LauncherId | null;
  /** The version the last update replaced, when the record says. */
  previous: string | null;
}

export type PackState = 'not-installed' | 'update' | 'ready';

/**
 * Why the newest pack release can't be used: GitHub can't be reached, or limits this address for now; it has no
 * pack release; the release needs a newer app; its files are missing or damaged; or the app's cache can't be
 * written.
 */
export type ReleaseProblem =
  'offline' | 'rate-limited' | 'no-release' | 'needs-newer-app' | 'bad-release' | 'disk';

export interface PackStatus {
  /** 'update' only when the newest release can be installed: Update now installs `latest`, never another. */
  state: PackState;
  installed: InstalledPack | null;
  /** The newest pack release, when GitHub told; it may be one that can't be used (latestProblem says why). */
  latest: Release | null;
  /** null when `latest` can be installed. */
  latestProblem: ReleaseProblem | null;
  /** For 'needs-newer-app': the oldest app version that reads the newest release, if it says. */
  appMin: string | null;
  /** For 'rate-limited': when GitHub takes requests again (ms since 1970), if it says. */
  retryAt: number | null;
  /**
   * The version the last update replaced, when it is older than the installed one and the app's cache has its
   * data: the way back to it.
   */
  back: string | null;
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
      /** The server's icon, a PNG as a data: address, or null. */
      icon: string | null;
      /** The pack version the server runs, when it says. */
      pack: string | null;
      /** A planned restart, in ms since 1970, when the server says. */
      restartAt: number | null;
      maintenance: boolean;
      /** The world's day, when the server says. */
      day: number | null;
      /** The world's firsts and common goals, when the server shares them. */
      milestones: ServerMilestones | null;
    }
  | { state: 'offline'; address: string; problem: ServerProblem };

/** The first player in a dimension, the first to earn an advancement, or the first party to complete a chapter. */
export type ServerFirst =
  | { kind: 'dimension'; id: string; who: string; time: number }
  /** The titles are the server's, in its own language. */
  | { kind: 'advancement' | 'chapter'; id: string; title: string; who: string; time: number };

/** A goal every player adds to: its score, and the next threshold, or null when every one is passed. */
export interface CommonWork {
  goal: string;
  score: number;
  next: number | null;
}

/** What a server shares of its world's story in its status: the newest firsts, newest first, and the Common Works. */
export interface ServerMilestones {
  firsts: ServerFirst[];
  works: CommonWork[];
}

/** What the app's watch of the server found worth telling, for the screens to word. */
export type ServerNotice =
  /** The server answers again after it was down or in maintenance. */
  | { kind: 'back'; address: string; playersOnline: number }
  /** Players joined: the first of them by name, the rest counted. Without names, all of them are counted. */
  | { kind: 'joined'; address: string; playersOnline: number; names: string[]; others: number };

/** A notice as the system shows it. */
export interface NoticeText {
  title: string;
  body: string;
}

/** The menu of the app's icon in the system's tray. */
export interface TrayLabels {
  open: string;
  quit: string;
}

/** What changes from the installed version to another, by name, for Home to show before it is installed. */
export interface PackChanges {
  from: string;
  to: string;
  /** Mods players have, by name. */
  added: string[];
  removed: string[];
  updated: { name: string; from: string; to: string }[];
  /** Quest Chapters by title; empty when either version's chapters aren't known. */
  chaptersAdded: string[];
  chaptersRemoved: string[];
  /**
   * Keys in the layout that the installed version doesn't have, by label in each language the release has; the
   * English is the key's name when it has no label.
   */
  keysAdded: PackText[];
}

/** Whether a pack version is a published release: the server may run one that isn't. */
export type ReleaseCheck =
  | { state: 'published'; version: string }
  | { state: 'not-published'; version: string }
  /** GitHub couldn't say, and the app's cache doesn't have it. */
  | { state: 'unknown'; version: string; problem: ReleaseProblem };

/** The jobs that change the game folder. They run one at a time; 'settings' is a quick change of keys or graphics. */
export type TaskKind =
  | 'install'
  | 'update'
  | 'repair'
  | 'reinstall'
  | 'extras'
  | 'uninstall'
  | 'cleanup'
  | 'settings'
  | 'check';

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
  /** Stop still works: false once the job is past its point of no return, and for quick jobs. */
  stoppable: boolean;
}

/** The job running now, as the sidebar and the window's close question show it. */
export interface RunningTask {
  task: TaskKind;
  /** null until the job reports its first step. */
  step: TaskStep | null;
  done: number | null;
  total: number | null;
  stoppable: boolean;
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
  /** GitHub limits how often this address may ask, for now. */
  | 'rate-limited'
  /** The pack release needs a newer version of the app. */
  | 'needs-newer-app'
  /** The pack release's files on GitHub are missing or damaged. */
  | 'bad-release'
  /** The app can't tell whether Minecraft is running; the player may confirm it is closed (game:confirm-closed). */
  | 'cant-tell'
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
  /** The launcher's program wasn't found, didn't start, or never appeared among the running programs. */
  | 'launcher-start'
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
  | {
      state: 'ready';
      level: GraphicsLevel | null;
      /** The game is at Low without all of the mod settings that go with it: applying Low again sets them. */
      incomplete: boolean;
      suggested: GraphicsLevel;
    };

/** A key and its modifier as the game stores them: 'key.keyboard.j' and 'ALT', or '' for none. */
export interface Binding {
  key: string;
  modifier: string;
}

/** One key of the pack's layout, next to what the player's game has. */
export interface KeyRowView {
  name: string;
  /** The group's English name, which is also its id. */
  group: string;
  /**
   * The group's name, the key's name and the note, from the pack's key list, in each language the release has.
   */
  groupName: PackText;
  label: PackText;
  /** What the key does; "" when the release has no line for it. */
  about: PackText;
  note: PackText;
  pack: Binding;
  /** null when the game has no setting for it yet: it starts with the pack's. */
  current: Binding | null;
  /** The player set another key than the pack's. */
  changed: boolean;
  /** Other actions on the same key: with the label the pack's key list gives them, when it lists them. */
  clashesWith: { name: string; label: PackText | null }[];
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
      /** The pack's crash rule that knows this failure, if one does. */
      rule: CrashRuleMatch | null;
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

/** A time over several game runs: their median in seconds, and how many runs it is of. */
export interface RunMedian {
  seconds: number;
  count: number;
}

/** One pack version's start and server-join times over its recent sessions; null for a time no session has. */
export interface VersionTimes {
  version: string;
  starts: RunMedian | null;
  joins: RunMedian | null;
}

/**
 * How long the game took to start: the last start, and the medians of the recent sessions by pack version. From
 * the mod's session files, else from the logs (ModernFix's "Game took N seconds to start").
 */
export interface StartTimeView {
  /**
   * The last start, from the mod's newest session file or latest.log. `version` is the pack version the session
   * ran, or, from the log, the installed one when the game ran after the last install.
   */
  last: { seconds: number; version: string | null } | null;
  /** The version the last update replaced, from its newest session file or the newest archived log before the update. */
  previous: { seconds: number; version: string } | null;
  /** The recent sessions' times by pack version, newest version first (shared/run-times.ts); empty without sessions. */
  versions: VersionTimes[];
}

/** Simple Voice Chat in the game folder, as the app can see it. */
export interface VoiceChatView {
  installed: boolean;
  /** Turned off in the mod's own settings. */
  disabled: boolean;
  activation: 'push-to-talk' | 'voice' | null;
  /** The push-to-talk key as options.txt names it ("key.keyboard.z"); null when it is not bound or not set. */
  pushToTalk: string | null;
  /**
   * How the last game's voice connection went: acknowledged by the server, never answered (usually the server's
   * UDP voice port is closed), or not tried (no server joined). Null without a game log.
   */
  last: 'connected' | 'no-answer' | 'not-tried' | null;
}

/** The game log, cleaned for upload (Help's "Upload Log"). */
export interface CleanedLogView {
  /** The file it came from, by name. */
  file: string;
  text: string;
  lines: number;
  /** The log was longer than the paste site keeps: part of it was left out. */
  cut: boolean;
}

/** What a crash rule's button does (see pack/crash-rules.toml). Each one can be undone. */
export type CrashFix = 'move-added-jars' | 'restore-pinned' | 'raise-memory' | 'shaders-off';

/** A crash rule that knows the last crash: the owner's words for it, by language code, and its fix. */
export interface CrashRuleMatch {
  id: string;
  /** By language code; 'en' is always there. */
  title: Readonly<Record<string, string>>;
  advice: Readonly<Record<string, string>>;
  fix: CrashFix | null;
  /** The jar files the rule is about: hand-added ones to move, or the pack's own that are missing. */
  jars: string[];
}

/** What a crash rule's fix changed, which crash:undo puts back. */
export type CrashFixDone =
  | { fix: 'move-added-jars'; moved: string[]; folder: string }
  | { fix: 'raise-memory'; fromGb: number | null; toGb: number }
  | { fix: 'shaders-off' }
  | { fix: 'restore-pinned' };

export interface HelpState {
  /** null when the pack isn't installed. */
  lastGame: LastGame | null;
  memory: MemoryInfo;
  /** null when the pack isn't installed or the logs have no start time. */
  startTime: StartTimeView | null;
  /**
   * Where the last game was when it crashed or stopped without closing, as the pack's CosmioCraft mod noted it; null
   * without the mod's files for that game.
   */
  stoppedAt: GamePlace | null;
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
  /** How many folders a clean reinstall set aside beside the game folder; the uninstall sends them to the Trash. */
  setAside: number;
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
  /** The folders a clean reinstall set aside that the Trash refused. */
  setAsideLeft: string[];
}

/** The launchers on this computer, for the first-run question. */
/** Launchers with instances of their own, which the player may pick from for "another launcher". */
export type InstanceLauncher = 'prism' | 'curseforge' | 'modrinth' | 'sklauncher4';

/** What a Prism Launcher or MultiMC instance's mmc-pack.json says about NeoForge: null when it has none. */
export interface InstanceLoader {
  neoForge: string | null;
}

/** An instance another launcher made, which the pack could go in. */
export interface InstanceView {
  launcher: InstanceLauncher;
  name: string;
  gameDir: string;
  /** null when the instance isn't Prism Launcher's or MultiMC's, so the app can't tell. */
  loader: InstanceLoader | null;
}

/**
 * Where the pack already is before the first install: installed (by the PowerShell menu, the earlier app or by
 * hand), only played in some folders, or nowhere.
 */
export type ExistingInstallView =
  | { found: 'installed'; gameDir: string; launcher: LauncherId; version: string }
  | { found: 'played'; folders: { gameDir: string; launcher: LauncherId }[] }
  | { found: 'none' };

/** The Minecraft and NeoForge versions the pack needs, which another launcher's instance must have. */
export interface PackNeeds {
  minecraft: string;
  neoForge: string;
}

export interface LauncherScan {
  /** The Minecraft folder the two launchers the app sets up share. */
  minecraftDir: string;
  official: boolean;
  sklauncher: boolean;
  /** Instances other launchers made, which the pack could go in. */
  instances: InstanceView[];
  existing: ExistingInstallView;
  /** null when no pack data is at hand (offline, nothing cached). */
  needs: PackNeeds | null;
}

export type PickedFolder =
  | { ok: true; gameDir: string; loader: InstanceLoader | null }
  | { ok: false; problem: 'not-found' | 'not-a-folder' | 'not-absolute' | 'empty' }
  /** The player closed the dialog. */
  | null;

/** What the player asked for: a first install, an update, a repair, or other extras. */
export type InstallChoice =
  | {
      kind: 'install';
      launcher: LauncherId;
      gameDir: string | null;
      extras: string[];
      /** The pack version to install; the newest when left out. */
      version?: string;
    }
  /** version: the one the screen announced (Home's "Update now"); the newest when left out. */
  | { kind: 'update'; version?: string }
  /** moveAdded: also move the .jar files the player added to a backup folder, so only the pack's list stays. */
  | { kind: 'repair'; moveAdded?: boolean }
  | { kind: 'extras'; extras: string[] };

export interface ExtraView {
  slug: string;
  name: string;
  /** What it does for players, from the pack's mods.json (about and about_es); empty when the pack has none. */
  about: { en: string; es: string };
  /** Installed now, or chosen before. */
  chosen: boolean;
  /** Ask about it now: on a first install every one, on an update the new ones. */
  ask: boolean;
  /** Slugs of the other extras it needs. */
  requires: string[];
  /** The names of what comes with it: shader packs and mods that are installed and removed with it. */
  comesWith: string[];
  /** The shader packs among them, for the pictures on Extras & Graphics. */
  shaderPacks: ShaderPackView[];
}

/** A shader pack that comes with an extra. */
export interface ShaderPackView {
  slug: string;
  name: string;
  /** What it looks like and costs, from the pack's mods.json (about and about_es); empty when the pack has none. */
  about: { en: string; es: string };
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
  /** Older backups of the mods folder that went to the Trash, by name ("mods-2026-12-06_12-00-00"). */
  removedBackups: string[];
  theirs: number;
  /** Files the player added that moved to a backup folder, and that folder's name ("added-mods-<date>"). */
  movedAdded: number;
  addedTo: string | null;
  /** The game's files against the pack's list once the install was done. */
  check: FileCheckView;
  installedNeoForge: boolean;
  downloadedJava: boolean;
  memoryGb: number | null;
}

/** NeoForge isn't the version the pack needs. */
export interface NeoForgeCheck {
  needed: string;
  /** The version the game starts with, or null when the pack's installation has none installed. */
  found: string | null;
}

/** The game's files against the release's pinned list. The lists hold file names. */
export interface FileCheckView {
  /** The pack version the files are checked against. */
  version: string;
  /** The pack's files that are there and intact. */
  intact: number;
  /** By file name: a mod's alone, a shader pack's or gun pack's with its folder ("tacz/name.zip"). */
  missing: string[];
  /** There under the pack's name, with other content: damaged, or another build. */
  changed: string[];
  /** Switched off: there as "<name>.disabled". */
  disabled: string[];
  /** .jar files the pack's list doesn't have: added by hand, or left from an older version. */
  extra: string[];
  /** Null when NeoForge is right, or nothing says which one the game starts with. */
  neoForge: NeoForgeCheck | null;
}

/** The optional mods on Extras & Graphics. */
export type ExtrasState =
  { state: 'not-installed' } | { state: 'no-pack-data' } | { state: 'ready'; extras: ExtraView[] };

// ---------------------------------------------------------------- Screenshots

/** A picture in the game folder's screenshots folder. */
export interface Screenshot {
  /** The file's name, such as "2026-12-08_16.41.22.png". It is how the screens ask for the picture. */
  name: string;
  /** When it was taken: the file's time, in milliseconds. */
  at: number;
  /** In bytes. */
  size: number;
}

/** The game's screenshots, newest first. */
export type ScreenshotsState = { state: 'not-installed' } | { state: 'ready'; shots: Screenshot[] };

// ---------------------------------------------------------------- Performance

/** How long a performance check records, in minutes. */
export type CheckLength = 2 | 5 | 10;
export const CHECK_LENGTHS: readonly CheckLength[] = [2, 5, 10];

/** Seconds the mod's fixed test runs. */
export const FIXED_TEST_S = 60;

/** Seconds between two readings. */
export const CHECK_INTERVAL_S = 2;

/** A check of the game as it is played, for a chosen time, or the mod's fixed test: the same minute every time. */
export type CheckKind = CheckLength | 'fixed';

/**
 * What held the frame rate back. processor-or-graphics: the game's busiest thread was at its limit on a computer
 * whose graphics card can't be read, so either one may be. freezes: nothing was at its limit for long, but the
 * picture stood still. frame-limit: the game reached the frame rate its own settings allow.
 */
export type CheckLimit =
  | 'processor'
  | 'graphics'
  | 'processor-or-graphics'
  | 'computer-memory'
  | 'freezes'
  | 'frame-limit'
  | 'none';

/**
 * Where a check's game figures come from. mod: the pack's CosmioCraft mod sends the frame rate, the render thread's
 * use and the Java heap (the computer still gives the graphics card and its own memory). system: the computer gives
 * everything, the game's busiest thread and its process memory, and the frame rate is unknown. Checks from before the
 * mod have no source: system.
 */
export type CheckSource = 'mod' | 'system';

/** One moment of a check. Percentages run from 0 to 100; null when the computer couldn't say. */
export interface CheckReading {
  /** The game's busiest thread (system) or its render thread (mod), as a share of one processor core. */
  thread: number | null;
  /** The graphics card. */
  graphics: number | null;
  /** The memory the game's process uses (system) or its Java heap in use (mod), in bytes. */
  gameMemory: number | null;
  /** The computer's memory in use, in bytes. */
  computerMemory: number;
  /** Frames per second over the reading's 2 s (mod only); null while frames aren't counted. */
  fps?: number | null;
  /** The slowest frame of those 2 s, in ms (mod only). */
  slowestMs?: number | null;
  /** Why frames weren't counted (mod only); null while they were. */
  notCounted?: NotCounted | null;
  /** The graphics card's use is worked out from how far the card trailed the game, as the computer doesn't say it. */
  graphicsEstimated?: boolean;
  /** Garbage collection in the 2 s, in ms (mod only). */
  gcMs?: number | null;
  /** Memory read back from the disk, in bytes a second. */
  paging?: number | null;
  /** All programs' use of all processors. */
  processor?: number | null;
  /** The processor's speed, as a percentage of its rated one; above 100 while it boosts (Windows only). */
  clock?: number | null;
  /** The graphics card's own memory in use (mod only, where the driver says). */
  videoMemory?: number | null;
  /** The server's last reported average tick, in ms (mod only). */
  serverTickMs?: number | null;
}

/** The part that was busy in most of the moments the game ran slowly. */
export type SlowPart = 'processor' | 'graphics' | 'computer-memory' | 'garbage-collection';

/** The moments of a check that ran slowly: well under its usual frame rate, or with a frame of 100 ms or more. */
export interface SlowMoments {
  /** Readings. */
  count: number;
  /** null when no part was busy in most of them. */
  part: SlowPart | null;
}

/** The highest frame rate the game's own settings allow. */
export interface FrameCap {
  fps: number;
  by: 'limit' | 'vsync';
}

/** The game and computer a check ran with, as the mod and the computer tell; null where they don't. */
export interface CheckConditions {
  renderDistance: number | null;
  simulationDistance: number | null;
  /** null: no limit, or unknown. */
  cap: FrameCap | null;
  /** Whether the game told its frame limit and vertical sync. */
  capKnown: boolean;
  shaders: boolean | null;
  distantHorizons: boolean | null;
  /** The graphics card the game draws with, and its driver. */
  graphicsCard: string | null;
  graphicsDriver: string | null;
  /** A card for games that the computer has too while the game draws with the processor's own. */
  strongerCard: string | null;
  /** The computer ran on its battery. */
  onBattery: boolean | null;
  /** Why the computer doesn't say how busy its graphics card is; null when it does. */
  graphicsMissing: 'no-counters' | 'failed' | null;
}

/** The average and the highest of one kind of reading. */
export interface CheckStat {
  average: number;
  peak: number;
}

/** The change a check suggests: a lower graphics level, or less memory for the game. */
export type CheckFix =
  { kind: 'graphics'; level: GraphicsLevel } | { kind: 'memory'; gb: number } | null;

export interface CheckResult {
  limit: CheckLimit;
  /** The share of the check, 0 to 1, that the part named by limit was at its limit. */
  share: number;
  thread: CheckStat | null;
  graphics: CheckStat | null;
  gameMemory: CheckStat | null;
  computerMemory: CheckStat;
  /** The frame rate's average and its lowest 2-s reading, when the mod sent it. */
  frames?: {
    average: number;
    lowest: number;
    /** The frame rate of the slowest 1% of frames. */
    low1?: number | null;
    slowestMs?: number | null;
  } | null;
  slow?: SlowMoments | null;
  /** The least memory the computer had free, in bytes, and whether that was too little. */
  memoryLeft?: number;
  memoryLow?: boolean;
  /** The most memory read back from the disk, in bytes a second. */
  pagingPeak?: number | null;
  /** The slowest the processor ran while the game kept it busy, as a percentage of its rated speed. */
  clockLow?: number | null;
  videoMemoryPeak?: number | null;
  serverTickPeak?: number | null;
  fix: CheckFix;
}

/** What this computer's earlier checks averaged at another graphics level. */
export interface LevelFrames {
  level: GraphicsLevel;
  /** Frames a second: the middle one of the newest comparable checks. */
  fps: number;
  /** Whole frames a second more than this check; negative when fewer. */
  more: number;
  /** How many checks the figure is from. */
  checks: number;
}

/** A finished check, as the app keeps it. */
export interface PerformanceCheck {
  /** Unique: made from the time it started. */
  id: string;
  startedAt: number;
  endedAt: number;
  /** The length the player chose, in minutes (the check may have ended earlier), or the fixed test. */
  length: CheckKind;
  /** The game closed, or the player stopped the check, before the time was up. */
  endedEarly: boolean;
  packVersion: string | null;
  graphicsLevel: GraphicsLevel | null;
  /** What the launcher gave the game, when it says. */
  gameMemoryGb: number | null;
  computerMemoryBytes: number;
  cpuCores: number;
  /** Iris shaders, an optional mod, are installed. */
  shaders: boolean;
  /** One reading every CHECK_INTERVAL_S seconds. */
  readings: CheckReading[];
  result: CheckResult;
  source?: CheckSource;
  conditions?: CheckConditions;
  freezes?: Freeze[];
  /** For a fixed test: what the mod measured. */
  test?: FixedTestResult | null;
  /** The mod's session the check ran in. */
  session?: string | null;
  /**
   * The other graphics levels this computer was checked at before, with their frame rates, as they stood when
   * this check ended (src/core/perf/levels.ts).
   */
  otherLevels?: LevelFrames[];
}

/** A check in the list of earlier ones. */
export interface CheckSummary {
  id: string;
  startedAt: number;
  length: CheckKind;
  limit: CheckLimit;
  graphicsLevel: GraphicsLevel | null;
  gameMemoryGb: number | null;
  test: FixedTestResult | null;
}

/** A check that is recording now. */
export interface CheckRecording {
  /** The fixed test: waiting for the game's window, or running. null for a check of the game as played. */
  test: 'waiting' | 'running' | null;
  length: CheckKind;
  startedAt: number;
  /** Seconds recorded so far. */
  elapsed: number;
  /** The newest reading, once there is one. */
  now: CheckReading | null;
  computerMemoryBytes: number;
  gameMemoryGb: number | null;
  source: CheckSource;
}

/** Why a check couldn't start or stopped without a result. */
export type CheckProblem =
  /** Minecraft isn't running from the pack's game folder. */
  | 'game-not-running'
  /** The game is running, but the computer won't say how its process is doing. */
  | 'cant-measure'
  | 'not-installed'
  /** A check is already recording. */
  | 'busy'
  /** The check ended before it had half a minute of readings. */
  | 'too-short'
  /** The fixed test needs the pack's CosmioCraft mod in the running game. */
  | 'test-needs-mod'
  /** The player moved, a screen opened or the game lost the focus during the fixed test, or it never had it. */
  | 'test-stopped';

export interface PerformanceState {
  installed: boolean;
  /** Whether Minecraft runs from the pack's game folder now; unknown when the computer can't tell. */
  game: 'running' | 'closed' | 'unknown';
  recording: CheckRecording | null;
  /** The check that finished last, until the player starts a new one or closes its result. */
  finished: string | null;
  /** Why the last check stopped without a result, until the next one starts. */
  problem: CheckProblem | null;
  /** Earlier Checks, newest first. */
  checks: CheckSummary[];
}

export type CheckStart = { ok: true } | { ok: false; problem: CheckProblem };

// ---------------------------------------------------------------- Pack Guide

/** A mod players have in their game, as the pack guide lists it. */
export interface GuideMod {
  slug: string;
  name: string;
  /** What it adds, in English and in Spanish; "" where the pack's data has no line. */
  about: { en: string; es: string };
  /** A library other mods need; it adds nothing of its own. */
  library: boolean;
  /** For a library: the names of the pack's mods that need it. */
  neededBy: string[];
  /** One of the extras on Extras & Graphics. */
  optional: boolean;
  /** What kind of file it is. */
  type: 'mod' | 'shaderpack' | 'gunpack';
  /** The names of the extras it comes with: it is in a game exactly when they are. */
  comesWith: string[];
  /** The mod has a page the guide can open. */
  hasPage: boolean;
  /** The mod has a wiki or documentation of its own that the guide can open. */
  hasWiki: boolean;
  /** Added in this pack version. */
  isNew: boolean;
}

/** One thing a quest asks for. */
export interface GuideQuestTask {
  /**
   * FTB Quests' task type: "item", "kill", "advancement", "structure", "biome", "dimension", "stat" or "checkmark";
   * another type as the book names it.
   */
  kind: string;
  /** The ID of the item, mob, advancement, place or statistic ("aether:skyroot_pickaxe"); a checkmark's words. */
  what: string;
  /** How many items, kills or the statistic's value; 1 for the rest. */
  count: number;
}

/** A quest as the book has it, in English, without the book's color codes. */
export interface GuideQuest {
  /** "" when the book gives none: the game then names the quest after its first task. */
  title: string;
  subtitle: string;
  /** The description, one paragraph each. */
  text: string[];
  optional: boolean;
  repeatable: boolean;
  tasks: GuideQuestTask[];
  /** The titles of the quests it waits for, from any chapter. */
  after: string[];
}

export interface GuideChapter {
  key: string;
  title: string;
  subtitle: string;
  /** In the book's order. */
  quests: GuideQuest[];
  isNew: boolean;
}

export interface GuideGroup {
  title: string;
  chapters: GuideChapter[];
}

/** Why the newest pack release can't be used, as Home and the guide explain it. */
export interface ReleaseTrouble {
  problem: ReleaseProblem;
  /** The newest release's version, when GitHub told. */
  version: string | null;
  /** For 'needs-newer-app': the oldest app version that reads it, if it says. */
  appMin: string | null;
  /** For 'rate-limited': when GitHub takes requests again (ms since 1970), if it says. */
  retryAt: number | null;
}

export type GuideState =
  | {
      state: 'no-pack-data';
      /** Why, when the pack isn't installed and the newest release can't be read. */
      trouble: ReleaseTrouble | null;
    }
  | {
      state: 'ready';
      /** The pack version the guide is about: the installed one, else the newest release. */
      version: string;
      installed: boolean;
      /**
       * Before an install, when the newest release can't be used: why. The guide is then about the newest copy
       * in the app's cache.
       */
      trouble: ReleaseTrouble | null;
      mods: GuideMod[];
      /** The quest book's groups in order; empty when the release carries no quest book. */
      groups: GuideGroup[];
      /** Whether "new" marks could be worked out: false without the release before this one. */
      marksNew: boolean;
    };

// ---------------------------------------------------------------- Game sessions

// What the pack's CosmioCraft mod writes in <game>/cosmiocraft/sessions/ (src/core/game/sessions.ts reads it).

/** Where the game is: loading, at the title screen (any menu outside a world), joining, in a world, or closed. */
export type GamePhase = 'loading' | 'title-screen' | 'joining' | 'in-world' | 'clean-exit';

/** Where the game was, as the mod's breadcrumb notes it. */
export interface GamePlace {
  phase: GamePhase;
  /** The server's name in the server list, or "singleplayer"; null when the game didn't know it yet. */
  where: string | null;
  /** When the game got there, in ms since 1970; null when the file doesn't say. */
  since: number | null;
}

/**
 * Frame times over a session or one world. A frame counts only while a world shows, the window has the focus and no
 * screen is open. Each figure is null when no frame was counted.
 */
export interface SessionFrames {
  counted: number;
  seconds: number;
  fpsAverage: number | null;
  /** 1000 / msP99: the frame rate of the slowest 1% of frames. */
  fpsLow1: number | null;
  fpsLow01: number | null;
  msP50: number | null;
  msP95: number | null;
  msP99: number | null;
  msP999: number | null;
  msLongest: number | null;
}

/** The server's own tick times, as its CosmioCraft mod reported them every 5 s. */
export interface SessionServerTick {
  /** 0 when the server sent none (a server without the mod). */
  reports: number;
  msAverage: number | null;
  /** The highest average over 100 ticks that one report gave. */
  msAverageWorst: number | null;
  msTickWorst: number | null;
  /** Reports whose average was over 50 ms, the length of a tick at 20 ticks a second. */
  reportsOver50: number;
}

/** A world joined during a session. */
export interface SessionWorld {
  kind: 'server' | 'singleplayer';
  /** The server's name in the server list. */
  name: string | null;
  /** The server is the app's own entry in the server list. */
  appServer: boolean;
  /** The pack version the server's CosmioCraft mod reported. */
  serverPack: string | null;
  joined: number | null;
  /** From the connect screen to the first frame with terrain; null when the join didn't finish. */
  joinMs: number | null;
  /** From the join to leaving, or to the session's last update. */
  seconds: number | null;
  frames: SessionFrames | null;
  /** Time per dimension, longest first. */
  dimensions: { id: string; seconds: number }[];
  serverTick: SessionServerTick | null;
  /** null: no Simple Voice Chat on one side, voice chat turned off, or not checked yet. */
  voiceChat: 'connected' | 'not-connected' | null;
}

/** Why the picture stood still, as the mod worked it out (its docs/session-files.md). */
export type FreezeCause =
  | 'memory'
  | 'paused'
  | 'garbage-collection'
  | 'window'
  | 'graphics-driver'
  | 'waiting'
  | 'loading'
  | 'game';

/** A frame that took a quarter of a second or longer. */
export interface Freeze {
  at: number;
  ms: number;
  cause: FreezeCause;
  dimension: string | null;
  /** The id of the mod the game was most likely busy with. */
  mod: string | null;
}

export interface SessionFreezes {
  count: number;
  /** All of them together. */
  seconds: number;
  /** The longest ones, in the order they happened. */
  longest: Freeze[];
}

/** Two fixed tests compare when their players stood this close, in blocks. */
export const SAME_TEST_PLACE = 8;

/** What one fixed test measured, and where. */
export interface FixedTestResult {
  fpsAverage: number;
  fpsLow1: number | null;
  msLongest: number | null;
  dimension: string | null;
  place: [number, number, number] | null;
  renderDistance: number | null;
  window: { width: number; height: number } | null;
  shaders: boolean | null;
}

export interface SessionMemory {
  heapUsedMbAverage: number | null;
  heapUsedMbMax: number | null;
  /** The most memory the game may use: what the launcher gave it. */
  heapMaxMb: number | null;
  gcCount: number | null;
  gcMs: number | null;
  /** The most garbage collection time in one 2-s interval. */
  gcMsWorst2s: number | null;
}

/** One game run, from start to close, as the mod recorded it. */
export interface GameSession {
  /** "session-20261210-140305", unique in the game folder. */
  id: string;
  started: number;
  /** The mod's last write: every 60 s, and at the close. */
  updated: number | null;
  /** Closed normally; still running; or stopped without closing (a crash, or the game was ended). */
  end: 'clean-exit' | 'running' | 'stopped';
  /** For a stopped session: where the game was when it stopped, when the mod's files say. */
  stoppedAt: GamePlace | null;
  packVersion: string | null;
  minecraft: string | null;
  neoForge: string | null;
  /** Mods NeoForge loaded, Minecraft and NeoForge included. */
  mods: number | null;
  java: string | null;
  /** From the start of Java to the first title screen; null until then. */
  startupMs: number | null;
  extras: { iris: boolean | null; shaders: boolean | null; distantHorizons: boolean | null };
  settings: {
    renderDistance: number | null;
    simulationDistance: number | null;
    maxFps: number | null;
    vsync: boolean | null;
    refreshRate: number | null;
  };
  graphicsCard: string | null;
  graphicsDriver: string | null;
  frames: SessionFrames | null;
  /** null: the session is from a mod version that didn't note them. */
  freezes: SessionFreezes | null;
  memory: SessionMemory | null;
  cpu: { processPercent: number | null; renderThreadPercent: number | null };
  worlds: SessionWorld[];
}

/** The game's recent sessions, newest first, for the Performance page. */
export type SessionsState =
  | { state: 'not-installed' }
  | {
      state: 'ready';
      /** Whether Minecraft runs from the pack's game folder now; unknown when the computer can't tell. */
      game: 'running' | 'closed' | 'unknown';
      sessions: GameSession[];
      /** The start and join times by pack version, over every session the mod keeps (shared/run-times.ts). */
      versions: VersionTimes[];
    };

/** Why the mod isn't counting frames at a moment. */
export type NotCounted = 'not-focused' | 'screen-open' | 'no-world';

/**
 * One line of live.jsonl, which the mod writes every 2 s while the app asks for it. The frame figures cover the
 * frames counted in those 2 s.
 */
export interface LiveLine {
  at: number;
  phase: GamePhase | null;
  where: string | null;
  /** Why frames aren't counted now; null while they are. */
  notCounted: NotCounted | null;
  frames: number;
  fps: number | null;
  msP99: number | null;
  msLongest: number | null;
  heapUsedMb: number | null;
  heapMaxMb: number | null;
  /** Garbage collection time in the 2 s. */
  gcMs: number | null;
  /** The game's share of all processors. */
  cpuProcess: number | null;
  /** The render thread's use of one processor core. */
  cpuRenderThread: number | null;
  /** The server's last reported average tick; null without one. */
  serverTickMs: number | null;
  dimension: string | null;
  /** All programs' share of all processors. */
  cpuComputer: number | null;
  /** How far the graphics card trailed the game. */
  graphicsLagMs: number | null;
  videoMemoryMb: number | null;
  videoMemoryFreeMb: number | null;
  /** The 2 s' frames by how long they took: [at most this many ms (null: longer than all), frames]. */
  buckets: [number | null, number][];
  settings: GameSession['settings'] | null;
  /** The freezes since the line before. */
  freezes: Freeze[];
  test: {
    state: 'waiting' | 'running' | 'done' | 'stopped';
    result: FixedTestResult | null;
  } | null;
}

/** How many seconds of live lines the screens get: the newest two minutes. */
export const LIVE_WINDOW_S = 120;

/** The running game's figures as they come, for the Performance page while it is open. */
export type LiveState =
  | { state: 'not-installed' }
  /** The game isn't running from the pack's game folder: nothing is asked of it. */
  | { state: 'closed' }
  | {
      state: 'running';
      /** When the app asked the game for lines, in ms since 1970. */
      since: number;
      /** The lines of the last LIVE_WINDOW_S seconds, oldest first; empty until the game sends one. */
      lines: LiveLine[];
      /**
       * No line came within a minute of asking, and the mod's breadcrumb doesn't say a game runs: the running game
       * has no CosmioCraft mod, as with a pack version from before it.
       */
      withoutMod: boolean;
    };
