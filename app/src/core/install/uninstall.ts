// Takes the pack off the game side: its launcher installation, then the pack's mods (with its shader packs, gun
// packs, record and release copy) or, for the app's own game folder when the player asks, the whole folder.
// Minecraft, other installations and NeoForge stay. Everything that goes, goes to the Trash; the player's worlds and
// settings stay in the game folder, or are moved to Documents/CosmioCraft (kept) first when the whole folder goes.
// The app itself is removed the system's own way.
import { copyFile, mkdir, rmdir, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { renameWithRetry } from '../files.ts';
import { packInstanceDir, samePath, type UserDirs } from '../game/folders.ts';
import { LauncherProfiles, QUICK_PLAY_FILE, PACK_PROFILE_KEY } from '../game/profiles.ts';
import { ensureClosed, type SystemProbe } from '../game/running.ts';
import type { Log } from '../log.ts';
import { isSafeFileName } from '../pack/data.ts';
import { PACK_FOLDERS, STATE_FILE } from '../pack/installed.ts';
import type { Report } from '../tasks.ts';
import { PACK_NAME } from '../../shared/app.ts';
import type { Platform } from '../../shared/types.ts';
import { exists, freePath, keptFolder, moveToKept, sendToTrash, type Trash } from './keep.ts';
import { RELEASE_COPY_FOLDER } from './release-copy.ts';

/** A file the pack put in the game folder: in mods, or in one of PACK_FOLDERS. */
interface PackFile {
  folder: string;
  file: string;
}

/** What the player chose. The screens offer each one only where it applies (see isOwnFolder). */
export interface UninstallChoices {
  /** Remove the pack's installation from the launcher's profiles files. */
  removeProfile: boolean;
  /**
   * Take the pack's mods, shader packs and gun packs out of the game folder, to the Trash. The player's own stay.
   */
  removeMods: boolean;
  /** Only for the app's own game folder: send the whole folder to the Trash. */
  removeGameFolder: boolean;
  /** With removeGameFolder: first move the player's worlds, screenshots and settings to the kept folder. */
  keepPlayersThings: boolean;
}

export interface UninstallOptions {
  dirs: UserDirs;
  minecraftDir: string;
  /** The game folder the pack is installed in, or null if the app doesn't know one. */
  gameDir: string | null;
  choices: UninstallChoices;
  /** The mod file names the pack's record (cosmiocraft-installer.json, "installed") says it put in mods. */
  packMods: readonly string[];
  /** The other files the record ("installed_packs") says it put in the game folder, by folder. */
  packFiles?: Readonly<Record<string, readonly string[]>>;
  /** The player's Documents folder, for the kept folder. */
  documentsDir: string;
  probe: SystemProbe;
  /** The player has said everything is closed, after the app couldn't tell. */
  acceptUnknown?: boolean;
  trash: Trash;
  report: Report;
  log?: Log;
}

export interface UninstallResult {
  /** The pack's installation was in a profiles file, and is gone. */
  removedProfile: boolean;
  /** Where the player's things were moved, or null if nothing was. */
  keptIn: string | null;
  /** The items of KEEP_ITEMS moved there. */
  kept: string[];
  gameFolderRemoved: boolean;
  /** The game folder had to stay: something in it couldn't be moved out, or the Trash refused it. */
  gameFolderLeft: string | null;
  /** How many of the pack's mods went to the Trash. */
  modsRemoved: number;
  /** Where the pack's mods are when the Trash refused them. */
  modsLeftIn: string | null;
  /** The pack is gone from the game folder (or there is none), so the app forgets its game folder and launcher. */
  forget: boolean;
}

/** The game folder is instances/CosmioCraft in the Minecraft folder, which the app made and may remove whole. */
export function isOwnFolder(platform: Platform, gameDir: string, minecraftDir: string): boolean {
  return samePath(platform, gameDir, packInstanceDir(platform, minecraftDir));
}

/** The folder the pack's mods are gathered in before they go to the Trash together, so they are easy to restore. */
export const UNINSTALLED_MODS_FOLDER = `${PACK_NAME} mods (uninstalled)`;

/**
 * Uninstalls the pack on the game side. Throws a GameOpenError before anything changes if the game runs from the
 * game folder, or a launcher is open when its profiles file or the app's own folder is about to change.
 */
export async function uninstall(options: UninstallOptions): Promise<UninstallResult> {
  const { dirs, minecraftDir, choices, trash, report, log } = options;
  const { platform } = dirs;
  const gameDir = options.gameDir === null ? null : resolve(options.gameDir);
  const own = gameDir !== null && isOwnFolder(platform, gameDir, minecraftDir);
  await ensureClosed(
    dirs,
    {
      gameDir,
      launchers: choices.removeProfile || gameDir === null || own,
      acceptUnknown: options.acceptUnknown === true,
    },
    options.probe,
  );

  const result: UninstallResult = {
    removedProfile: false,
    keptIn: null,
    kept: [],
    gameFolderRemoved: false,
    gameFolderLeft: null,
    modsRemoved: 0,
    modsLeftIn: null,
    forget: false,
  };
  const present = gameDir !== null && (await isFolder(gameDir));
  const profileCopies: string[] = [];

  if (choices.removeProfile) {
    report('profile');
    const profiles = new LauncherProfiles(platform, minecraftDir);
    if (present) {
      // The profiles files as they were, in case the player wants the installation back.
      const backups = join(gameDir, 'backups');
      await mkdir(backups, { recursive: true });
      const quickPlay = join(minecraftDir, QUICK_PLAY_FILE);
      const files = await profiles.existingFiles();
      if (await exists(quickPlay)) files.push(quickPlay);
      for (const file of files) {
        const copy = join(backups, `${basename(file)}-before-uninstall`);
        await copyFile(file, copy);
        profileCopies.push(copy);
      }
    }
    result.removedProfile = await profiles.removePackProfile();
    await removeQuickPlay(minecraftDir, [PACK_PROFILE_KEY], log);
  }

  if (!present) {
    result.forget = true;
    return finish(result, log);
  }

  // A mod by its name in mods, any other file by folder and name; only the folders the app knows, and plain names.
  const files: PackFile[] = [
    ...options.packMods.filter(isSafeFileName).map((file) => ({ folder: 'mods', file })),
    ...PACK_FOLDERS.flatMap((folder) =>
      (options.packFiles?.[folder] ?? []).filter(isSafeFileName).map((file) => ({ folder, file })),
    ),
  ];

  if (own && choices.removeGameFolder) {
    if (choices.keepPlayersThings) {
      report('moving');
      // shaderpacks and tacz are kept whole, so the pack's own files leave them first: they stay in the game
      // folder and go to the Trash with it.
      const packOwn = files.filter(({ folder }) => folder !== 'mods');
      if (packOwn.length > 0) await gatherPackFiles(gameDir, packOwn, log);
      const moved = await moveToKept(gameDir, keptFolder(options.documentsDir), (item, error) => {
        log?.warn(`Couldn't move ${item} to the kept folder`, error);
      });
      for (const copy of profileCopies) {
        await copyFile(copy, join(moved.folder, basename(copy)));
      }
      result.keptIn = moved.folder;
      result.kept = moved.kept;
      if (moved.failed.length > 0) {
        result.gameFolderLeft = gameDir;
        return finish(result, log);
      }
    }
    report('removing');
    try {
      await sendToTrash(gameDir, trash);
      result.gameFolderRemoved = true;
      result.forget = true;
    } catch (error) {
      log?.warn(`Couldn't move the game folder to the Trash`, error);
      result.gameFolderLeft = gameDir;
    }
    return finish(result, log);
  }

  if (choices.removeMods && files.length > 0) {
    report('removing');
    await removePackMods(gameDir, files, trash, result, log);
  }
  return finish(result, log);
}

/**
 * The pack's mods, its record and the copy of its release data go into one folder in the game folder, and that
 * folder to the Trash. Its shader packs and gun packs go in that folder too, each in a folder of its own folder's
 * name. The player's own files stay. If the Trash refuses it, the folder stays where it is, and the pack still
 * counts as gone.
 */
async function removePackMods(
  gameDir: string,
  files: readonly PackFile[],
  trash: Trash,
  result: UninstallResult,
  log: Log | undefined,
): Promise<void> {
  const { out, mods: moved } = await gatherPackFiles(gameDir, files, log);
  const record = join(gameDir, STATE_FILE);
  if (await exists(record)) await renameWithRetry(record, join(out, STATE_FILE));
  await gatherReleaseCopy(gameDir, out, log);
  result.forget = true;
  try {
    await sendToTrash(out, trash);
    result.modsRemoved = moved;
  } catch (error) {
    log?.warn(`Couldn't move ${out} to the Trash`, error);
    result.modsLeftIn = out;
  }
}

/**
 * Moves the pack's files into a new UNINSTALLED_MODS_FOLDER in the game folder: mods at its top, as they always
 * were, any other file in a folder of its own folder's name. A file that is gone already is skipped, and one that
 * can't be moved stays. Answers with the folder and how many mods went into it.
 */
async function gatherPackFiles(
  gameDir: string,
  files: readonly PackFile[],
  log: Log | undefined,
): Promise<{ out: string; mods: number }> {
  const out = await freePath(gameDir, UNINSTALLED_MODS_FOLDER);
  await mkdir(out, { recursive: true });
  let mods = 0;
  for (const { folder, file } of files) {
    const from = join(gameDir, folder, file);
    if (!(await exists(from))) continue;
    const to = folder === 'mods' ? out : join(out, folder);
    try {
      await mkdir(to, { recursive: true });
      await renameWithRetry(from, join(to, file));
      if (folder === 'mods') mods++;
    } catch (error) {
      log?.warn(`Couldn't move ${from}`, error);
    }
  }
  return { out, mods };
}

/**
 * The copy of the release data the app writes for the pack's mod (RELEASE_COPY_FOLDER) goes into `out` at the same
 * place. The folders above it go only when nothing else is in them: the mod keeps its sessions beside it.
 */
async function gatherReleaseCopy(
  gameDir: string,
  out: string,
  log: Log | undefined,
): Promise<void> {
  const copy = join(gameDir, RELEASE_COPY_FOLDER);
  if (!(await exists(copy))) return;
  try {
    const to = join(out, RELEASE_COPY_FOLDER);
    await mkdir(dirname(to), { recursive: true });
    await renameWithRetry(copy, to);
  } catch (error) {
    log?.warn(`Couldn't move ${copy}`, error);
    return;
  }
  for (const parent of [dirname(copy), dirname(dirname(copy))]) {
    await rmdir(parent).catch(() => undefined);
  }
}

/**
 * The launcher's Quick Play shortcuts to removed installations go too, or its sidebar keeps listing them as unnamed
 * installations. A file the app can't change doesn't stop the rest.
 */
export async function removeQuickPlay(
  minecraftDir: string,
  keys: readonly string[],
  log: Log | undefined,
): Promise<void> {
  try {
    const removed = await LauncherProfiles.removeQuickPlay(minecraftDir, keys);
    if (removed > 0)
      log?.info(`Removed ${String(removed)} Quick Play shortcuts to ${keys.join(', ')}`);
  } catch (error) {
    log?.warn(`Couldn't remove the Quick Play shortcuts to ${keys.join(', ')}`, error);
  }
}

function finish(result: UninstallResult, log: Log | undefined): UninstallResult {
  log?.info(
    `Uninstalled: installation ${result.removedProfile ? 'removed' : 'not there'}, game folder ${
      result.gameFolderRemoved ? 'removed' : 'kept'
    }, ${String(result.modsRemoved)} mods removed.`,
  );
  return result;
}

async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() === true;
}
