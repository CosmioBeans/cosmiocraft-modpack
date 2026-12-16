// A clean reinstall, for an install that Repair can't fix. The game folder is set aside under a new name (nothing
// is deleted), the pack is installed fresh, and the player's things are copied back, with the pack's keys and
// settings applied again on top so the keys the player changed stay theirs. The old folder stays until the player
// has checked the new one and removes it, to the Trash. If the install fails, the old folder is put back as it was.
import type { Dirent } from 'node:fs';
import { readdir, rmdir, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { isObject, readJsonObject, renameWithRetry } from '../files.ts';
import { applyClientSettings, type SettingsReport } from '../game/client-settings.ts';
import { isInside, samePath, type UserDirs } from '../game/folders.ts';
import { backupStamp, optionsPath } from '../game/options.ts';
import { ensureClosed, type SystemProbe } from '../game/running.ts';
import { applyKeyLayout, type KeysReport } from '../keys/layout.ts';
import { writePackRecord } from '../keys/record.ts';
import type { Log } from '../log.ts';
import type { PackData } from '../pack/data.ts';
import { STATE_FILE } from '../pack/installed.ts';
import type { Report } from '../tasks.ts';
import type { Platform } from '../../shared/types.ts';
import {
  copyBack,
  exists,
  findReinstallBackups,
  moveAside,
  sendToTrash,
  type Trash,
} from './keep.ts';

export type ReinstallProblem =
  /** The game folder isn't there. */
  | 'not-installed'
  /** The game folder is the Minecraft folder, the home folder or a drive, which hold far more than the pack. */
  | 'shared-folder'
  /** The game folder couldn't be set aside, so nothing changed. `cause` is a GameFileError. */
  | 'set-aside'
  /** The install failed. `cause` is the install's own error; `putBack` says whether the old folder is back. */
  | 'install'
  /** The pack is installed, but the player's things couldn't all be copied back. They are all in `oldFolder`. */
  | 'copy-back'
  /** The folder to remove isn't one a clean reinstall set aside. */
  | 'not-a-backup'
  /** The Trash refused the old folder. `cause` is a TrashError. */
  | 'trash';

export class ReinstallError extends Error {
  readonly problem: ReinstallProblem;
  /** The game folder as it was, set aside; null when nothing was moved. */
  readonly oldFolder: string | null;
  /** For 'install': the old folder is back in its place. */
  readonly putBack: boolean;

  constructor(
    problem: ReinstallProblem,
    message: string,
    facts: { oldFolder: string | null; putBack: boolean },
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ReinstallError';
    this.problem = problem;
    this.oldFolder = facts.oldFolder;
    this.putBack = facts.putBack;
  }
}

/** What the pack sets in a game folder on top of what the player has: its keys and its client settings. */
export type PackDefaults = Pick<PackData, 'keybinds' | 'settings'>;

export interface CleanReinstallOptions<T> {
  dirs: UserDirs;
  minecraftDir: string;
  gameDir: string;
  pack: PackDefaults;
  /**
   * Installs the pack fresh into `gameDir`, which is missing by then, with the launcher and extras it had.
   * `optionsComeBack`: the player's options.txt is copied back afterwards. Its result is passed on.
   */
  install: (gameDir: string, optionsComeBack: boolean) => Promise<T>;
  /** True when the install changes a launcher's profiles file, so the launchers must be closed too. */
  launchers: boolean;
  probe: SystemProbe;
  /** The player has said everything is closed, after the app couldn't tell. */
  acceptUnknown?: boolean;
  trash: Trash;
  now: Date;
  report: Report;
  log?: Log;
}

export interface RestoreReport {
  /** The items of KEEP_ITEMS copied back. */
  copied: string[];
  keys: KeysReport;
  settings: SettingsReport;
}

export interface CleanReinstallResult<T> extends RestoreReport {
  /** The game folder as it was, set aside, until the player removes it. */
  oldFolder: string;
  installed: T;
}

/** Throws a ReinstallError, or a GameOpenError from ensureClosed before anything changed. */
export async function cleanReinstall<T>(
  options: CleanReinstallOptions<T>,
): Promise<CleanReinstallResult<T>> {
  const { dirs, pack, install, trash, now, report, log } = options;
  const gameDir = resolve(options.gameDir);
  const none = { oldFolder: null, putBack: false };
  if (!(await isFolder(gameDir))) {
    throw new ReinstallError('not-installed', `${gameDir} isn't there`, none);
  }
  if (holdsMoreThanThePack(dirs, options.minecraftDir, gameDir)) {
    throw new ReinstallError('shared-folder', `${gameDir} holds more than the pack`, none);
  }
  await ensureClosed(
    dirs,
    { gameDir, launchers: options.launchers, acceptUnknown: options.acceptUnknown === true },
    options.probe,
  );

  const optionsComeBack = await exists(optionsPath(gameDir));
  report('moving');
  let oldFolder: string;
  try {
    oldFolder = await moveAside(gameDir, now);
  } catch (error) {
    throw new ReinstallError('set-aside', `Couldn't set ${gameDir} aside`, none, { cause: error });
  }
  log?.info(`Clean reinstall: the old game folder is now ${oldFolder}`);

  let installed: T;
  try {
    installed = await install(gameDir, optionsComeBack);
  } catch (error) {
    report('moving');
    const putBack = await putOldFolderBack(gameDir, oldFolder, trash, log);
    throw new ReinstallError(
      'install',
      'The clean reinstall failed',
      { oldFolder, putBack },
      { cause: error },
    );
  }

  report('settings');
  let restored: RestoreReport;
  try {
    restored = await restoreAfterReinstall(oldFolder, gameDir, pack, backupStamp(now));
  } catch (error) {
    throw new ReinstallError(
      'copy-back',
      `Couldn't copy the player's things back from ${oldFolder}`,
      { oldFolder, putBack: false },
      { cause: error },
    );
  }
  log?.info(`Clean reinstall done; copied back: ${restored.copied.join(', ')}`);
  return { oldFolder, installed, ...restored };
}

/**
 * After a fresh install: the player's things come back from the old folder, with the pack's record of the keys and
 * settings it set there, and the keys and settings are applied again on top. A key still at what the pack set
 * follows the layout; one the player changed stays theirs.
 */
export async function restoreAfterReinstall(
  oldDir: string,
  newDir: string,
  pack: PackDefaults,
  stamp: string,
): Promise<RestoreReport> {
  const copied = await copyBack(oldDir, newDir);
  await carryRecordOver(oldDir, newDir);
  const keys = await applyKeyLayout(newDir, pack.keybinds, { stamp });
  const settings = await applyClientSettings(
    newDir,
    pack.settings.client,
    stamp,
    pack.settings.clientOther,
    pack.settings.clientLow,
  );
  return { copied, keys, settings };
}

/**
 * Once the player has checked the new game folder: the folder a clean reinstall set aside goes to the Trash. A
 * folder that is already gone is fine. Throws a ReinstallError for any folder that isn't such a backup of `gameDir`.
 */
export async function removeReinstallBackup(
  platform: Platform,
  gameDir: string,
  folder: string,
  trash: Trash,
): Promise<void> {
  if (!(await exists(folder))) return;
  const backups = await findReinstallBackups(gameDir);
  if (!backups.some((b) => samePath(platform, b, folder))) {
    throw new ReinstallError('not-a-backup', `${folder} isn't a reinstall backup`, {
      oldFolder: null,
      putBack: false,
    });
  }
  try {
    await sendToTrash(folder, trash);
  } catch (error) {
    throw new ReinstallError(
      'trash',
      `Couldn't move ${folder} to the Trash`,
      { oldFolder: folder, putBack: false },
      { cause: error },
    );
  }
}

/** The Minecraft folder, the home folder or a drive: setting one aside would take the launcher's files with it. */
export function holdsMoreThanThePack(
  dirs: UserDirs,
  minecraftDir: string,
  gameDir: string,
): boolean {
  const { platform } = dirs;
  return (
    dirname(gameDir) === gameDir ||
    isInside(platform, minecraftDir, gameDir) ||
    isInside(platform, dirs.home, gameDir)
  );
}

/**
 * The record of what the pack set (the "defaults" of cosmiocraft-installer.json) comes over from the old folder,
 * since the options.txt and config files that came back are the old folder's. Only when both folders have a record.
 */
async function carryRecordOver(oldDir: string, newDir: string): Promise<void> {
  const old = await readJsonObject(join(oldDir, STATE_FILE));
  const now = await readJsonObject(join(newDir, STATE_FILE));
  if (old === null || now === null) return;
  const defaults = isObject(old.defaults) ? old.defaults : {};
  await writePackRecord(newDir, 'keys', textEntries(defaults.keys));
  await writePackRecord(newDir, 'settings', textEntries(defaults.settings));
}

function textEntries(value: unknown): [string, string][] {
  if (!isObject(value)) return [];
  return Object.entries(value).filter((e): e is [string, string] => typeof e[1] === 'string');
}

/**
 * After a failed install: what it left goes to the Trash (a tree of empty folders is deleted), and the old
 * folder takes its place again. False if that couldn't be done; the old folder then stays where it was set aside.
 */
async function putOldFolderBack(
  gameDir: string,
  oldFolder: string,
  trash: Trash,
  log: Log | undefined,
): Promise<boolean> {
  try {
    if (await exists(gameDir)) {
      if (await holdsFiles(gameDir)) await sendToTrash(gameDir, trash);
      else await removeEmptyFolders(gameDir);
    }
    await renameWithRetry(oldFolder, gameDir, 8);
    log?.info('The old game folder was put back.');
    return true;
  } catch (error) {
    log?.warn(`Couldn't put the old game folder back from ${oldFolder}`, error);
    return false;
  }
}

/** True if anything other than folders is in `dir`, at any depth. */
async function holdsFiles(dir: string): Promise<boolean> {
  const entries = await readdir(dir, { withFileTypes: true }).catch((): Dirent[] => []);
  for (const entry of entries) {
    if (!entry.isDirectory()) return true;
    if (await holdsFiles(join(dir, entry.name))) return true;
  }
  return false;
}

/** Removes a tree of folders with nothing in them. rmdir refuses any folder that isn't empty. */
async function removeEmptyFolders(dir: string): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) await removeEmptyFolders(join(dir, entry.name));
  }
  await rmdir(dir);
}

async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() === true;
}
