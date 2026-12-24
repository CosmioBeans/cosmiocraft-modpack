// Installs, updates and repairs the pack in one game folder, in two steps. planInstall reads and checks, changes
// nothing, and says what will happen and what to ask the player; runInstall does it with the player's answers.
// Every download is fetched and checked into a staging folder first, and nothing in the game or the launcher changes
// until all of them are in. Old pack files go to a backup folder, never deleted, and the player's own mods, shader
// packs and gun packs stay. Mods go in mods; shader packs (which come with Iris) in shaderpacks; gun packs in tacz.
import { copyFile, mkdir, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { renameWithRetry } from '../files.ts';
import { applyClientSettings, type SettingsReport } from '../game/client-settings.ts';
import type { UserDirs } from '../game/folders.ts';
import {
  applyGraphicsLevel,
  suggestGraphicsLevel,
  type ComputerSize,
  type GraphicsLevel,
} from '../game/graphics.ts';
import { clampGb, suggestGb, totalGb } from '../game/memory.ts';
import { BACKUPS_FOLDER, backupStamp, fileStep, optionsPath } from '../game/options.ts';
import { findModBackups, pruneModBackups } from './backups.ts';
import { checkModsFolder, checkNeoForge, packFilesCheckOut } from './file-check.ts';
import { markCommitted } from '../tasks.ts';
import type { Trash } from './keep.ts';
import { LauncherProfiles } from '../game/profiles.ts';
import { ensureClosed, type SystemProbe } from '../game/running.ts';
import type { Http } from '../http.ts';
import { applyKeyLayout, type KeysReport } from '../keys/layout.ts';
import type { Log } from '../log.ts';
import {
  extraMods,
  missingRequirements,
  wantedMods,
  type ModEntry,
  type PackData,
} from '../pack/data.ts';
import { hasModList, readInstallerState, type InstallerState } from '../pack/installed.ts';
import type { Report } from '../tasks.ts';
import { compareVersions, parseVersion } from '../versions.ts';
import { freeBytes } from './disk.ts';
import {
  asInstallError,
  InstallError,
  type MissingRequirement,
  type SpaceNeeded,
} from './errors.ts';
import { fileMatches, fileSize } from './hash.ts';
import {
  createJavaFinder,
  type JavaEnvironment,
  type JavaFinder,
  type JavaInstall,
} from './java.ts';
import {
  createNeoForgeRunner,
  getNeoForgeInstaller,
  isNeoForgeInstalled,
  neoForgeVersionId,
  type NeoForgeJob,
  type NeoForgeRun,
  type NeoForgeRunner,
} from './neoforge.ts';
import {
  downloadBytes,
  extraChoices,
  inFolder,
  intactFiles,
  listModFiles,
  makeModPlan,
  makePackFolderPlan,
  MODS_FOLDER,
  packExtras,
  packModsForPlayers,
  readPackFolders,
  withForeign,
  type ExtraChoice,
  type ModPlan,
  type PackFolderFiles,
  type PackFolderPlan,
} from './plan.ts';
import { saveReleaseCopy } from './release-copy.ts';
import { saveInstallRecord } from './state.ts';
import type { FileCheckView, LauncherId } from '../../shared/types.ts';

/** Downloads wait here, inside the game folder, until all of them are in. */
export const STAGING_FOLDER = '.cosmiocraft-staging';

const MB = 1024 * 1024;
/** Room NeoForge's installer needs in the Minecraft folder for its libraries. */
const NEOFORGE_BYTES = 400 * MB;
/** Room a downloaded Java needs: the archive and the unpacked runtime. */
const JAVA_BYTES = 250 * MB;
const SPARE_BYTES = 64 * MB;
/** Mods are downloaded a few at a time. */
const PARALLEL_DOWNLOADS = 4;

/** How the screens word it: a first install, an update to a new version, or a repair of the same version. */
export type InstallKind = 'install' | 'update' | 'repair';

/** What the player asked for. */
export interface InstallRequest {
  pack: PackData;
  launcher: LauncherId;
  dirs: UserDirs;
  minecraftDir: string;
  /** The game folder: instances/CosmioCraft in the Minecraft folder, or another launcher's instance. */
  gameDir: string;
  /**
   * The extras chosen, by slug. null keeps the ones the game has (none on a first install) and asks about the
   * extras the player has never been offered.
   */
  extras: readonly string[] | null;
  /** The launcher installation's memory in GB; left out, it keeps what it has, or a new one gets a suggestion. */
  memoryGb?: number;
  /**
   * Also move the .jar files the player added to the mods folder to backups/added-mods-<stamp>, so the folder
   * holds the pack's list and nothing else. Left out, they stay where they are.
   */
  moveAdded?: boolean;
}

/** Where files the player added to the mods folder go when they are moved aside: never to the Trash. */
export const ADDED_MODS_PREFIX = 'added-mods-';

/** What the install uses from the computer. Tests replace all of it. */
export interface InstallEnv {
  http: Http;
  log: Log;
  /** How the app looks at running programs, to leave a running game alone. */
  probe: SystemProbe;
  java: JavaFinder;
  neoForge: NeoForgeRunner;
  /** The app's cache folder; the NeoForge installer is kept in its "neoforge" folder. */
  cacheDir: string;
  computer: ComputerSize;
  now: () => Date;
  freeBytes: (path: string) => Promise<number | null>;
  /** Moves a file or folder to the Trash: older mod backups go there. */
  trash: Trash;
}

export interface InstallEnvParts {
  http: Http;
  log: Log;
  probe: SystemProbe;
  dirs: UserDirs;
  /** The app's own folders: a downloaded Java, the cache, its logs, and the system's temporary folder. */
  folders: { java: string; cache: string; logs: string; temp: string };
  /** process.env, for JAVA_HOME, PATH and the system's folders. */
  environment: JavaEnvironment;
  /** process.arch. */
  arch: string;
  /** os.totalmem() and os.availableParallelism(). */
  computer: ComputerSize;
  trash: Trash;
  now?: () => Date;
}

/** The real computer's parts. */
export function createInstallEnv(parts: InstallEnvParts): InstallEnv {
  const now = parts.now ?? (() => new Date());
  return {
    http: parts.http,
    log: parts.log,
    probe: parts.probe,
    java: createJavaFinder({
      dirs: parts.dirs,
      env: parts.environment,
      folder: parts.folders.java,
      http: parts.http,
      arch: parts.arch,
      log: parts.log,
    }),
    neoForge: createNeoForgeRunner({
      logsDir: parts.folders.logs,
      tempDir: parts.folders.temp,
      log: parts.log,
      now,
    }),
    cacheDir: parts.folders.cache,
    computer: parts.computer,
    now,
    freeBytes,
    trash: parts.trash,
  };
}

/** What the player is asked before the install. Empty lists and false mean nothing to ask. */
export interface InstallQuestions {
  /**
   * Extras to ask about: on a first install every one, on an update those never offered before. Each one's
   * `chosenBefore` is the answer to start from. Answered with InstallAnswers.extras.
   */
  extras: ExtraChoice[];
  /**
   * On a first install into another launcher's folder: the mod files already there. Move them to a backup folder,
   * or leave them? Answered with InstallAnswers.moveForeign.
   */
  foreign: string[];
  /** NeoForge needs Java 21 and there is none: may the app download it (about 50 MB)? InstallAnswers.downloadJava. */
  downloadJava: boolean;
}

export interface InstallAnswers {
  /** The extras the player chose, by slug. Left out, the plan's extras stay. */
  extras?: readonly string[];
  /** Move the files already in another launcher's folder; left out, they stay where they are. */
  moveForeign?: boolean;
  /** The player agreed to download Java 21. */
  downloadJava?: boolean;
  /** The player says the game and the launchers are closed, after the app couldn't tell ('cant-tell'). */
  closedConfirmed?: boolean;
  /** The player's own options.txt is copied in afterwards (a clean reinstall), so no graphics level is chosen. */
  optionsComeBack?: boolean;
}

/** Something that stops the install as planned. runInstall refuses with the same problem. */
export type PlanProblem =
  | { problem: 'no-minecraft-folder'; folder: string }
  | { problem: 'launcher-not-set-up' }
  | { problem: 'missing-requirement'; missing: MissingRequirement[] }
  | { problem: 'not-enough-space'; space: SpaceNeeded };

export interface InstallPlan {
  readonly request: InstallRequest;
  readonly kind: InstallKind;
  /** The pack version it installs. */
  readonly version: string;
  /** The version installed now, or null. */
  readonly installedVersion: string | null;
  /** cosmiocraft-installer.json as it was, or null. */
  readonly state: InstallerState | null;
  /** The extras the mods below are worked out for, by slug. */
  readonly extras: readonly string[];
  readonly mods: ModPlan;
  /** The pack's other folders (shaderpacks, tacz), each worked out like the mods folder. */
  readonly packs: readonly PackFolderPlan[];
  /** The bytes the files to download add up to, without those the newest mod backup has. */
  readonly downloadBytes: number;
  /**
   * Files to get that the newest backup of the mods folder has intact, by backupKey: they are copied from there
   * instead of downloaded. The way back to the previous version needs few or no downloads this way.
   */
  readonly reuse: ReadonlyMap<string, string>;
  /** NeoForge's installer runs: the launcher has no NeoForge of the pack's version yet. */
  readonly needNeoForge: boolean;
  /** The Java 21 NeoForge's installer runs with, when it runs and the computer has one. */
  readonly java: JavaInstall | null;
  /** The memory the launcher installation gets, in GB; null for another launcher. */
  readonly memoryGb: number | null;
  readonly questions: InstallQuestions;
  readonly problems: readonly PlanProblem[];
  /** The .jar files in the mods folder, and those that are the pack's own files intact. */
  readonly present: readonly string[];
  readonly intact: ReadonlySet<string>;
  /** The same for the pack's other folders. */
  readonly packFolders: readonly PackFolderFiles[];
}

export interface InstallResult {
  kind: InstallKind;
  version: string;
  launcher: LauncherId;
  gameDir: string;
  /** Files downloaded and put in place: a mod by its name, any other file with its folder ("tacz/name.zip"). */
  added: string[];
  /** Files that were already right. */
  alreadyRight: number;
  /** Old pack files moved to `movedTo`, named as in `added`; the others than mods are in a folder of their own name. */
  moved: string[];
  movedTo: string | null;
  /**
   * Older mod backup folders moved to the Trash, by name: only the newest is kept, and none go until the new set
   * checks out.
   */
  removedBackups: string[];
  /** The player's own files, left where they are (or moved to `addedTo`, when the request said so). */
  theirs: string[];
  /** The player's own files moved to `addedTo`. */
  movedAdded: string[];
  addedTo: string | null;
  /** The game's files against the pack's list, once everything is in. */
  check: FileCheckView;
  installedNeoForge: boolean;
  downloadedJava: boolean;
  /** The launcher's CosmioCraft installation was added or updated. */
  updatedLauncher: boolean;
  memoryGb: number | null;
  keys: KeysReport;
  settings: SettingsReport;
  /** The graphics level a first install started the game with, or null. */
  graphics: GraphicsLevel | null;
}

function sameVersion(a: string | null, b: string): boolean {
  if (a === b) return true;
  return parseVersion(a) !== null && parseVersion(b) !== null && compareVersions(a, b) === 0;
}

async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() === true;
}

function stopped(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true)
    throw new InstallError('cancelled', 'Stopped before anything changed');
}

function requirements(wanted: readonly ModEntry[]): MissingRequirement[] {
  return missingRequirements(wanted).map(({ mod, needs }) => ({ mod: mod.name, needs }));
}

/** The memory the installation gets: the player's choice, else what it has, else the suggestion. */
function memoryFor(chosen: number | undefined, current: number | null, env: InstallEnv): number {
  if (chosen !== undefined) return clampGb(chosen);
  if (current !== null) return clampGb(current);
  return suggestGb(totalGb(env.computer.totalMemoryBytes));
}

/** Every file to get: the mods, then the pack's other files, each with the folder it goes in. */
function filesToGet(
  mods: ModPlan,
  packs: readonly PackFolderPlan[],
): { mod: ModEntry; folder: string }[] {
  return [
    ...mods.toGet.map((mod) => ({ mod, folder: MODS_FOLDER })),
    ...packs.flatMap((p) => p.toGet.map((mod) => ({ mod, folder: p.folder }))),
  ];
}

/**
 * A file's place in the staging folder and in a backup of the mods folder: a mod at the top, any other file in a
 * folder of its folder's name ("tacz/name.zip"). Lowercase, it is also the file's key in InstallPlan.reuse.
 */
function backupPath(folder: string, fileName: string): string {
  return folder === MODS_FOLDER ? fileName : join(folder, fileName);
}

function backupKey(folder: string, fileName: string): string {
  return backupPath(folder, fileName).toLowerCase();
}

/** "tacz/name.zip" for a file outside mods, as results and the log name it. */
function shownName(folder: string, fileName: string): string {
  return folder === MODS_FOLDER ? fileName : `${folder}/${fileName}`;
}

function neededBytes(
  mods: ModPlan,
  packs: readonly PackFolderPlan[],
  needNeoForge: boolean,
): number {
  const packBytes = packs.reduce(
    (sum, p) => sum + p.toGet.reduce((bytes, file) => bytes + file.size, 0),
    0,
  );
  return downloadBytes(mods) + packBytes + (needNeoForge ? NEOFORGE_BYTES : 0) + SPARE_BYTES;
}

/**
 * Works out what an install would do. It reads the mods folder and checks every pack file there by SHA-512 (a few
 * seconds), looks for Java when NeoForge's installer has to run, and changes nothing.
 */
export async function planInstall(
  env: InstallEnv,
  request: InstallRequest,
  report: Report = () => undefined,
  signal?: AbortSignal,
): Promise<InstallPlan> {
  const { pack, launcher, dirs, minecraftDir, gameDir } = request;
  const { log } = env;
  const usesLauncher = launcher !== 'other';
  const version = pack.release.version;
  report('checking');

  const state = await readInstallerState(gameDir, log);
  const installedVersion = hasModList(state) ? state.version : null;
  const kind: InstallKind = !hasModList(state)
    ? 'install'
    : sameVersion(state.version, version)
      ? 'repair'
      : 'update';

  const choices = extraChoices(extraMods(pack), state, false);
  const extras =
    request.extras === null
      ? choices.filter((c) => c.chosenBefore).map((c) => c.mod.slug)
      : packExtras(pack, request.extras);
  const wanted = wantedMods(pack, extras);
  const forPlayers = packModsForPlayers(pack);

  const present = await listModFiles(gameDir);
  const intact = await intactFiles(gameDir, present, forPlayers.filter(inFolder(MODS_FOLDER)), {
    hashes: true,
    report,
    log,
    ...(signal === undefined ? {} : { signal }),
  });
  const mods = makeModPlan({
    wanted: wanted.filter(inFolder(MODS_FOLDER)),
    present,
    intact,
    state,
    launcher,
  });
  const packFolders = await readPackFolders(gameDir, forPlayers, {
    hashes: true,
    log,
    ...(signal === undefined ? {} : { signal }),
  });
  const packs = packFolders.map((files) => makePackFolderPlan(files, wanted, state));
  const reuse = await reusableFromBackup(gameDir, filesToGet(mods, packs), signal);

  const problems: PlanProblem[] = [];
  const missing = requirements(wanted);
  if (missing.length > 0) problems.push({ problem: 'missing-requirement', missing });

  let needNeoForge = false;
  let java: JavaInstall | null = null;
  let profileMemoryGb: number | null = null;
  if (usesLauncher) {
    if (await isFolder(minecraftDir)) {
      const profiles = new LauncherProfiles(dirs.platform, minecraftDir);
      if (launcher === 'official' && !(await profiles.anyExists())) {
        problems.push({ problem: 'launcher-not-set-up' });
      }
      profileMemoryGb = await profiles.readMemoryGb().catch((error: unknown) => {
        log.warn("Can't read the launcher installation's memory", error);
        return null;
      });
    } else {
      problems.push({ problem: 'no-minecraft-folder', folder: minecraftDir });
    }
    needNeoForge = !(await isNeoForgeInstalled(minecraftDir, pack.release.neoForge.version));
    if (needNeoForge) {
      report('java');
      java = await env.java.find(minecraftDir);
    }
  }
  stopped(signal);

  const needBytes = neededBytes(mods, packs, needNeoForge);
  const free = await env.freeBytes(gameDir);
  if (free !== null && free < needBytes) {
    problems.push({
      problem: 'not-enough-space',
      space: { folder: gameDir, needBytes, freeBytes: free },
    });
  }

  const plan: InstallPlan = {
    request,
    kind,
    version,
    installedVersion,
    state,
    extras,
    mods,
    packs,
    downloadBytes: filesToGet(mods, packs)
      .filter(({ mod, folder }) => !reuse.has(backupKey(folder, mod.fileName)))
      .reduce((sum, { mod }) => sum + mod.size, 0),
    reuse,
    needNeoForge,
    java,
    memoryGb: usesLauncher ? memoryFor(request.memoryGb, profileMemoryGb, env) : null,
    questions: {
      extras: request.extras === null ? choices.filter((c) => c.ask) : [],
      foreign: mods.foreign,
      downloadJava: needNeoForge && java === null,
    },
    problems,
    present,
    intact,
    packFolders,
  };
  log.info(
    `Plan (${kind}) for pack ${version} in ${gameDir} (${launcher}): ${mods.toGet.length} to get ` +
      `(${reuse.size} files from the newest mod backup), ` +
      `${mods.keep.length} already right, ${mods.toMove.length} to move aside, ${mods.theirs.length} the ` +
      `player's, ${mods.foreign.length} to ask about${packsLog(packs)}; NeoForge ` +
      (needNeoForge ? 'to install' : 'ready') +
      `${problems.length > 0 ? `; problems: ${problems.map((p) => p.problem).join(', ')}` : ''}.`,
  );
  return plan;
}

/**
 * Installs, updates or repairs as planned, with the player's answers. It stops with an InstallError, and nothing
 * changed, when the game or a launcher is open, the drive is too full, a download fails, there is no Java and no
 * agreement to download it, or the player stops it during the downloads. Once everything is in, it runs to the end.
 */
export async function runInstall(
  env: InstallEnv,
  plan: InstallPlan,
  answers: InstallAnswers = {},
  report: Report = () => undefined,
  signal?: AbortSignal,
): Promise<InstallResult> {
  try {
    return await install(env, plan, answers, report, signal);
  } catch (error) {
    throw asInstallError(error);
  }
}

async function install(
  env: InstallEnv,
  plan: InstallPlan,
  answers: InstallAnswers,
  report: Report,
  signal: AbortSignal | undefined,
): Promise<InstallResult> {
  const { request } = plan;
  const { pack, launcher, dirs, minecraftDir, gameDir } = request;
  const { log } = env;
  const usesLauncher = launcher !== 'other';
  const neoForgeVersion = pack.release.neoForge.version;
  const now = env.now();
  const stamp = backupStamp(now);
  stopped(signal);
  report('checking');

  // The player's answers.
  const extras = answers.extras === undefined ? plan.extras : packExtras(pack, answers.extras);
  const wanted = wantedMods(pack, extras);
  const missing = requirements(wanted);
  if (missing.length > 0) {
    const list = missing.map((m) => `${m.mod} needs ${m.needs}`).join('; ');
    throw new InstallError('missing-requirement', `A mod it needs isn't chosen: ${list}`, {
      missing,
    });
  }
  const sameExtras = extras.join('\n') === plan.extras.join('\n');
  let mods = sameExtras
    ? plan.mods
    : makeModPlan({
        wanted: wanted.filter(inFolder(MODS_FOLDER)),
        present: plan.present,
        intact: plan.intact,
        state: plan.state,
        launcher,
      });
  mods = withForeign(mods, answers.moveForeign === true);
  const packs = sameExtras
    ? plan.packs
    : plan.packFolders.map((files) => makePackFolderPlan(files, wanted, plan.state));

  const profiles = new LauncherProfiles(dirs.platform, minecraftDir);
  if (usesLauncher && !(await isFolder(minecraftDir))) {
    throw new InstallError(
      'no-minecraft-folder',
      `There's no Minecraft folder at ${minecraftDir}`,
      {
        path: minecraftDir,
      },
    );
  }
  if (launcher === 'official' && !(await profiles.anyExists())) {
    throw new InstallError(
      'launcher-not-set-up',
      "The Minecraft Launcher hasn't been set up on this computer yet",
      { path: minecraftDir },
    );
  }
  const closed = {
    gameDir,
    launchers: usesLauncher,
    acceptUnknown: answers.closedConfirmed === true,
  };
  await ensureClosed(dirs, closed, env.probe);

  // NeoForge's installer needs Java 21. Without one, and without the player's yes to download it, nothing starts.
  const needNeoForge = usesLauncher && !(await isNeoForgeInstalled(minecraftDir, neoForgeVersion));
  let java: JavaInstall | null = null;
  if (needNeoForge) {
    java = plan.java !== null && (await fileSize(plan.java.exe)) !== null ? plan.java : null;
    java ??= await env.java.find(minecraftDir);
    if (java === null && answers.downloadJava !== true) {
      throw new InstallError('no-java', `Java 21 wasn't found, and NeoForge's installer needs it`);
    }
  }

  await fileStep(gameDir, () => mkdir(gameDir, { recursive: true }));
  await checkSpace(env, gameDir, neededBytes(mods, packs, needNeoForge));
  if (needNeoForge && java === null) await checkSpace(env, env.java.folder, JAVA_BYTES);

  log.info(
    `Installing pack ${pack.release.version} in ${gameDir} (${launcher}): ${mods.toGet.length} to ` +
      `download, ${mods.toMove.length} to move aside${packsLog(packs)}.`,
  );
  const staging = join(gameDir, STAGING_FOLDER);
  await removeFolder(staging, log);
  try {
    // 1. Every download, checked, into the staging folder: mods at its top, other files in a folder of their
    // folder's name. Files the newest mod backup has intact are copied from there instead.
    const toGet = filesToGet(mods, packs);
    const copied = await copyFromBackup(plan.reuse, toGet, staging, log);
    await downloadMods(
      env.http,
      toGet
        .filter(({ mod, folder }) => !copied.has(backupKey(folder, mod.fileName)))
        .map(({ mod, folder }) => ({ mod, to: join(staging, backupPath(folder, mod.fileName)) })),
      report,
      signal,
    );
    let installer: string | null = null;
    let downloadedJava = false;
    if (needNeoForge) {
      report('neoforge');
      installer = await getNeoForgeInstaller(env.http, pack.release.neoForge, env.cacheDir, {
        ...(signal === undefined ? {} : { signal }),
      });
      if (java === null) {
        java = await downloadJava(env, report, signal);
        downloadedJava = true;
      }
      log.info(`Java for NeoForge's installer: ${java.home} (${java.source})`);
    }
    stopped(signal);
    await ensureClosed(dirs, closed, env.probe);

    // From here on the install runs to the end: stopping half-way would leave the game half-updated.
    markCommitted(signal);
    // 2. The launcher's installation, and NeoForge.
    let installedNeoForge = false;
    let memoryGb: number | null = null;
    if (usesLauncher) {
      report(needNeoForge ? 'neoforge' : 'profile');
      if (launcher === 'sklauncher') await profiles.ensureExists();
      await profiles.backup(gameDir);
      if (installer !== null && java !== null) {
        await runNeoForge(env, profiles, {
          java: java.exe,
          installer,
          minecraftDir,
          version: neoForgeVersion,
        });
        installedNeoForge = true;
      }
      report('profile');
      memoryGb = plan.memoryGb ?? memoryFor(request.memoryGb, null, env);
      await profiles.setPackProfile({
        name: pack.release.name,
        version: pack.release.version,
        versionId: neoForgeVersionId(neoForgeVersion),
        gameDir,
        memoryGb,
        now,
      });
    }

    // 3. The mods, shader packs and gun packs. The player's own files move aside only when asked.
    report('moving');
    const placed = await placeMods(gameDir, staging, mods, stamp);
    const moved = [...placed.moved];
    let movedTo = placed.movedTo;
    for (const p of packs) {
      const aside = await placePackFiles(gameDir, staging, p, stamp);
      moved.push(...aside.moved);
      movedTo ??= aside.movedTo;
    }
    const added =
      request.moveAdded === true
        ? await moveAside(gameDir, mods.theirs, `${ADDED_MODS_PREFIX}${stamp}`)
        : { moved: [], movedTo: null };

    // The new set is checked against the pack's list. Until it checks out, the older backups of the mods folder
    // stay: one of them may be the way back.
    report('checking');
    const files = await checkModsFolder(gameDir, pack, { extras, report, log });
    const check: FileCheckView = {
      ...files,
      neoForge: await checkNeoForge({
        platform: dirs.platform,
        minecraftDir,
        gameDir,
        launcher,
        needed: neoForgeVersion,
      }),
    };
    let removedBackups: string[] = [];
    if (packFilesCheckOut(files)) {
      removedBackups = (await pruneModBackups(gameDir, env.trash, log)).removed;
    } else {
      log.warn(
        `After the install, the pack's files don't check out (${String(files.missing.length)} missing, ` +
          `${String(files.changed.length)} changed, ${String(files.disabled.length)} switched off): ` +
          'the older mod backups stay.',
      );
    }

    // 4. The record and the copy of the release data the pack's own mod reads, then keys, graphics and
    // settings. A new game starts with graphics that suit the computer.
    report('settings');
    await saveInstallRecord(
      gameDir,
      {
        pack: pack.release.name,
        version: pack.release.version,
        launcher,
        installed: mods.wanted.map((m) => m.fileName),
        installedPacks: Object.fromEntries(
          packs.map((p) => [p.folder, p.wanted.map((m) => m.fileName)]),
        ),
        extras,
        extrasOffered: offeredExtras(plan, answers, extras),
        // The version before an update, for the way back to it; a repair keeps the one recorded.
        ...(plan.kind === 'update' && plan.installedVersion !== null
          ? { previous: plan.installedVersion }
          : {}),
        now,
      },
      log,
    );
    await saveReleaseCopy(gameDir, pack, log);
    const newOptions =
      plan.kind === 'install' &&
      answers.optionsComeBack !== true &&
      (await fileSize(optionsPath(gameDir))) === null;
    const keys = await applyKeyLayout(gameDir, pack.keybinds, { stamp });
    let graphics: GraphicsLevel | null = null;
    if (newOptions) {
      graphics = suggestGraphicsLevel(env.computer);
      await applyGraphicsLevel(gameDir, graphics, pack.keybinds.optionsVersion);
    }
    // After the graphics level, since Low has mod settings of its own.
    const settings = await applyClientSettings(
      gameDir,
      pack.settings.client,
      stamp,
      pack.settings.clientOther,
      pack.settings.clientLow,
    );

    const addedFiles = filesToGet(mods, packs).map(({ mod, folder }) =>
      shownName(folder, mod.fileName),
    );
    const alreadyRight = mods.keep.length + packs.reduce((sum, p) => sum + p.keep.length, 0);
    log.info(
      `Installed pack ${pack.release.version}: ${addedFiles.length} added or updated, ` +
        `${alreadyRight} already right, ${moved.length} moved aside` +
        `${graphics === null ? '' : `, graphics ${graphics}`}.`,
    );
    return {
      kind: plan.kind,
      version: pack.release.version,
      launcher,
      gameDir,
      added: addedFiles,
      alreadyRight,
      moved,
      movedTo,
      removedBackups,
      theirs: mods.theirs,
      movedAdded: added.moved,
      addedTo: added.movedTo,
      check,
      installedNeoForge,
      downloadedJava,
      updatedLauncher: usesLauncher,
      memoryGb,
      keys,
      settings,
      graphics,
    };
  } finally {
    await removeFolder(staging, log);
  }
}

/**
 * The extras the player has now been asked about: every one when they answered or chose the extras themselves;
 * otherwise only those asked before, so the question comes again next time.
 */
function offeredExtras(
  plan: InstallPlan,
  answers: InstallAnswers,
  chosen: readonly string[],
): string[] {
  const all = extraMods(plan.request.pack).map((m) => m.slug);
  if (answers.extras !== undefined || plan.questions.extras.length === 0) return all;
  const asked = new Set(plan.questions.extras.map((c) => c.mod.slug.toLowerCase()));
  const keep = new Set(chosen.map((s) => s.toLowerCase()));
  return all.filter((slug) => !asked.has(slug.toLowerCase()) || keep.has(slug.toLowerCase()));
}

async function checkSpace(env: InstallEnv, folder: string, needBytes: number): Promise<void> {
  const free = await env.freeBytes(folder);
  if (free !== null && free < needBytes) {
    throw new InstallError(
      'not-enough-space',
      `The drive with ${folder} needs ${needBytes} bytes free but has ${free}`,
      { space: { folder, needBytes, freeBytes: free }, path: folder },
    );
  }
}

/**
 * The files to get that the newest mod backup folder has intact (size and SHA-512), by backupKey. A mod is at the
 * folder's top; a shader pack or gun pack in a folder of its folder's name.
 */
async function reusableFromBackup(
  gameDir: string,
  toGet: readonly { mod: ModEntry; folder: string }[],
  signal: AbortSignal | undefined,
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const [newest] = toGet.length === 0 ? [] : await findModBackups(gameDir);
  if (newest === undefined) return found;
  const backup = join(gameDir, BACKUPS_FOLDER, newest);
  for (const { mod, folder } of toGet) {
    const path = join(backup, backupPath(folder, mod.fileName));
    const expected = { size: mod.size, algorithm: 'sha512' as const, hex: mod.sha512 };
    if (await fileMatches(path, expected, signal)) found.set(backupKey(folder, mod.fileName), path);
  }
  return found;
}

/**
 * Copies the files a backup has into the staging folder, checked again after the copy. The backup keeps its copy.
 * Answers with the ones copied, by backupKey; the others are downloaded.
 */
async function copyFromBackup(
  reuse: ReadonlyMap<string, string>,
  files: readonly { mod: ModEntry; folder: string }[],
  staging: string,
  log: Log,
): Promise<Set<string>> {
  const copied = new Set<string>();
  for (const { mod, folder } of files) {
    const key = backupKey(folder, mod.fileName);
    const from = reuse.get(key);
    if (from === undefined) continue;
    const to = join(staging, backupPath(folder, mod.fileName));
    try {
      await mkdir(dirname(to), { recursive: true });
      await copyFile(from, to);
      if (await fileMatches(to, { size: mod.size, algorithm: 'sha512', hex: mod.sha512 })) {
        copied.add(key);
        continue;
      }
    } catch (error) {
      log.warn(
        `Couldn't copy ${mod.fileName} from the mod backup; it is downloaded instead`,
        error,
      );
    }
    await rm(to, { force: true });
  }
  if (copied.size > 0) log.info(`Copied ${String(copied.size)} files from the newest mod backup.`);
  return copied;
}

/** "; shader and gun packs: 2 to download, ..." for the log, or "" when the pack has none. */
function packsLog(packs: readonly PackFolderPlan[]): string {
  const get = packs.reduce((sum, p) => sum + p.toGet.length, 0);
  const move = packs.reduce((sum, p) => sum + p.toMove.length, 0);
  const keep = packs.reduce((sum, p) => sum + p.keep.length, 0);
  if (get + move + keep === 0) return '';
  return `; shader and gun packs: ${get} to get, ${keep} already right, ${move} to move aside`;
}

/** Downloads files into the staging folder, a few at a time. One failure stops the rest. */
async function downloadMods(
  http: Http,
  files: readonly { mod: ModEntry; to: string }[],
  report: Report,
  signal: AbortSignal | undefined,
): Promise<void> {
  const mods = files.map((file) => file.mod);
  const total = mods.reduce((sum, mod) => sum + mod.size, 0);
  report('mods', 0, total);
  stopped(signal);
  if (mods.length === 0) return;
  const stop = new AbortController();
  const both = signal === undefined ? stop.signal : AbortSignal.any([signal, stop.signal]);
  let done = 0;
  let next = 0;
  const failures: unknown[] = [];
  const worker = async () => {
    for (
      let file = files[next++];
      file !== undefined && failures.length === 0;
      file = files[next++]
    ) {
      const { mod } = file;
      let last = 0;
      try {
        await http.download(mod.url, file.to, {
          hash: { algorithm: 'sha512', hex: mod.sha512 },
          size: mod.size,
          signal: both,
          onProgress: (received) => {
            // A download that starts again counts from 0 again.
            done += received - last;
            last = received;
            report('mods', done, total);
          },
        });
        done += mod.size - last;
        report('mods', done, total);
      } catch (error) {
        failures.push(error);
        stop.abort();
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL_DOWNLOADS, mods.length) }, worker));
  stopped(signal);
  // The first failure is the real one; the others were stopped because of it.
  if (failures.length > 0) throw failures[0];
}

async function downloadJava(
  env: InstallEnv,
  report: Report,
  signal: AbortSignal | undefined,
): Promise<JavaInstall> {
  report('java', 0, null);
  try {
    return await env.java.download({
      onProgress: (received, total) => {
        report('java', received, total);
      },
      ...(signal === undefined ? {} : { signal }),
    });
  } catch (error) {
    stopped(signal);
    const converted = asInstallError(error);
    if (converted instanceof InstallError && converted.problem === 'cancelled') throw converted;
    const message = error instanceof Error ? error.message : String(error);
    throw new InstallError('java-download', `Java couldn't be downloaded: ${message}`, {
      cause: error,
    });
  }
}

/**
 * Runs NeoForge's installer. Whatever it does to the player's other installations is undone afterwards, whether it
 * worked or not.
 */
async function runNeoForge(
  env: InstallEnv,
  profiles: LauncherProfiles,
  job: NeoForgeJob,
): Promise<void> {
  const before = await profiles.snapshot();
  let run: NeoForgeRun;
  try {
    run = await env.neoForge(job);
  } finally {
    await profiles.ensureExists();
    await profiles.revertOthers(before, neoForgeVersionId(job.version));
  }
  if (!run.ok) {
    const why = run.timedOut ? 'it took too long' : `exit code ${run.exitCode ?? 'none'}`;
    throw new InstallError('neoforge', `NeoForge didn't install (${why})`, {
      neoForge: run,
      path: run.logFile,
    });
  }
}

/** Moves old pack files to backups/mods-<stamp>, then puts the downloads in the mods folder. */
async function placeMods(
  gameDir: string,
  staging: string,
  mods: ModPlan,
  stamp: string,
): Promise<{ moved: string[]; movedTo: string | null }> {
  const modsDir = join(gameDir, MODS_FOLDER);
  await fileStep(modsDir, () => mkdir(modsDir, { recursive: true }));
  const aside = await moveAside(gameDir, mods.toMove, `mods-${stamp}`);
  for (const mod of mods.toGet) {
    const to = join(modsDir, mod.fileName);
    await fileStep(to, async () => {
      await rm(to, { force: true });
      await renameWithRetry(join(staging, mod.fileName), to);
    });
  }
  return aside;
}

/**
 * Moves the pack's old files in one of its other folders to backups/mods-<stamp>/<folder>, beside the mods an update
 * moves aside (so the way back finds them, and they go with that backup), then puts the downloads in the folder.
 */
async function placePackFiles(
  gameDir: string,
  staging: string,
  plan: PackFolderPlan,
  stamp: string,
): Promise<{ moved: string[]; movedTo: string | null }> {
  if (plan.toGet.length === 0 && plan.toMove.length === 0) return { moved: [], movedTo: null };
  const dir = join(gameDir, plan.folder);
  await fileStep(dir, () => mkdir(dir, { recursive: true }));
  const backup = join(gameDir, BACKUPS_FOLDER, `mods-${stamp}`);
  const aside = join(backup, plan.folder);
  const moved: string[] = [];
  for (const file of plan.toMove) {
    const from = join(dir, file);
    if ((await fileSize(from)) === null) continue;
    const to = join(aside, file);
    await fileStep(from, async () => {
      await mkdir(aside, { recursive: true });
      await rm(to, { force: true });
      await renameWithRetry(from, to);
    });
    moved.push(shownName(plan.folder, file));
  }
  for (const mod of plan.toGet) {
    const to = join(dir, mod.fileName);
    await fileStep(to, async () => {
      await rm(to, { force: true });
      await renameWithRetry(join(staging, plan.folder, mod.fileName), to);
    });
  }
  return { moved, movedTo: moved.length > 0 ? backup : null };
}

/** Moves files from the mods folder to a folder in backups; files that are gone already are skipped. */
export async function moveAside(
  gameDir: string,
  files: readonly string[],
  folderName: string,
): Promise<{ moved: string[]; movedTo: string | null }> {
  const modsDir = join(gameDir, MODS_FOLDER);
  const aside = join(gameDir, BACKUPS_FOLDER, folderName);
  const moved: string[] = [];
  for (const file of files) {
    const from = join(modsDir, file);
    if ((await fileSize(from)) === null) continue;
    const to = join(aside, file);
    await fileStep(from, async () => {
      await mkdir(aside, { recursive: true });
      await rm(to, { force: true });
      await renameWithRetry(from, to);
    });
    moved.push(file);
  }
  return { moved, movedTo: moved.length > 0 ? aside : null };
}

async function removeFolder(folder: string, log: Log): Promise<void> {
  await rm(folder, { recursive: true, force: true }).catch((error: unknown) => {
    log.warn(`Couldn't remove ${folder}`, error);
  });
}
