// What older ways of installing the pack left behind, for "Clean up old files": downloaded releases, the one-off
// helper scripts, temporary files, the PowerShell menu's files, launcher installations the NeoForge installer added,
// and other game folders where the pack was played. What the player ticks goes to the Trash, and an installation
// leaves its profiles file; nothing is deleted outright. The rules come from the one-off Reinstalar script.
import type { Dirent } from 'node:fs';
import { copyFile, lstat, mkdir, readdir } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { isInside, samePath, type UserDirs } from '../game/folders.ts';
import { findPlayedFolders } from '../game/launchers.ts';
import { LauncherProfiles, QUICK_PLAY_FILE } from '../game/profiles.ts';
import { ensureClosed, type SystemProbe } from '../game/running.ts';
import type { Log } from '../log.ts';
import type { Report } from '../tasks.ts';
import { PACK_NAME } from '../../shared/app.ts';
import { exists, findReinstallBackups, sendToTrash, type Trash } from './keep.ts';
import { removeQuickPlay } from './uninstall.ts';

export type FileLeftoverKind =
  /** A downloaded release zip, or an unzipped release folder. */
  | 'release-download'
  /** A one-off helper script: Install-CosmioCraft.ps1, Reinstalar-CosmioCraft.ps1, a loose CosmioCraft.cmd. */
  | 'helper-script'
  /** cosmiocraft-* and neoforge_installer* in the temporary folder. */
  | 'temp-files'
  /** The PowerShell menu's files next to the app, its .old and .new copies, and its state.json. */
  | 'old-menu';

interface LeftoverBase {
  /** Unique within a scan, so the screens can send back which ones the player ticked. */
  id: string;
  /** The file or folder; for 'launcher-profile', the launcher's profiles file. */
  path: string;
  /** What the screens call it: the file or folder's own name, or the installation's name in the launcher. */
  name: string;
  /** Ticked when the list is shown. */
  ticked: boolean;
}

export interface FileLeftover extends LeftoverBase {
  kind: FileLeftoverKind;
  folder: boolean;
  /** In bytes. */
  size: number;
}

/** A launcher installation the NeoForge installer added on one of the pack's NeoForge versions. */
export interface ProfileLeftover extends LeftoverBase {
  kind: 'launcher-profile';
  /** The installation's key in the profiles file. */
  key: string;
  versionId: string;
}

/** Another game folder where the pack was played. Never ticked by default: it may hold worlds. */
export interface GameFolderLeftover extends LeftoverBase {
  kind: 'other-game-folder';
  size: number;
  worlds: number;
  screenshots: number;
}

export type Leftover = FileLeftover | ProfileLeftover | GameFolderLeftover;

/** The places the scan looks. Tests point them at a throwaway folder. */
export interface LeftoverPlaces {
  dirs: UserDirs;
  /** Downloads, Desktop and Documents, where releases and helper scripts were saved. */
  userFolders: readonly string[];
  /** The system's temporary folder. */
  temp: string | null;
  /** Windows: %LOCALAPPDATA%\Programs\CosmioCraft, where the PowerShell menu lived. Null elsewhere. */
  oldMenuFolder: string | null;
  /** Windows: the menu's state.json (see oldMenuStateFile). Null elsewhere. */
  oldMenuState: string | null;
  minecraftDir: string;
}

export interface ScanOptions {
  places: LeftoverPlaces;
  /** The folder the pack is played from now. It, anything in it and its reinstall backups are never listed. */
  currentGameDir: string | null;
  /** The NeoForge version ids the pack uses or used, such as "neoforge-21.1.267". */
  neoForgeVersionIds: readonly string[];
}

const RELEASE_ZIP = /^CosmioCraft-\d[\w.+-]*\.zip$/i;
const OLD_MENU_COPY = /^CosmioCraft\.(old|new)(-[0-9_-]+)?$/i;
const HELPER_SCRIPTS = ['Install-CosmioCraft.ps1', 'Reinstalar-CosmioCraft.ps1', 'CosmioCraft.cmd'];
/** What the menu kept next to it. LICENSE.txt is left alone: the earlier Windows app installed one there too. */
const OLD_MENU_PARTS = [
  'client',
  'server',
  'pack',
  'CosmioCraft.cmd',
  'README.txt',
  'KEYBINDS.txt',
];
const TEMP_PREFIXES = ['cosmiocraft-', 'neoforge_installer'];
/** Sizes stop counting after this many files, so a huge folder doesn't hold the scan up. */
const MAX_FILES_COUNTED = 200_000;

export async function scanLeftovers(options: ScanOptions): Promise<Leftover[]> {
  const { places, neoForgeVersionIds } = options;
  const { platform } = places.dirs;
  const current = options.currentGameDir === null ? null : resolve(options.currentGameDir);
  const minecraftDir = resolve(places.minecraftDir);
  const backups = current === null ? [] : await findReinstallBackups(current);
  const found: Leftover[] = [];
  const listed: string[] = [];
  const isListed = (path: string) => listed.some((p) => samePath(platform, p, path));

  /**
   * Never the current game folder or anything around it, the Minecraft folder or anything holding it, or a reinstall
   * backup, which the clean reinstall section looks after.
   */
  const offLimits = (path: string): boolean =>
    (current !== null &&
      (isInside(platform, path, current) || isInside(platform, current, path))) ||
    isInside(platform, minecraftDir, path) ||
    backups.some((b) => isInside(platform, path, b));

  async function add(kind: FileLeftoverKind, path: string): Promise<void> {
    const full = resolve(path);
    if (isListed(full) || offLimits(full)) return;
    listed.push(full);
    const info = await lstat(full).catch(() => null);
    if (info === null) return;
    found.push({
      id: `${kind}:${full}`,
      kind,
      path: full,
      name: basename(full),
      ticked: true,
      folder: info.isDirectory(),
      size: await sizeOf(full),
    });
  }

  for (const root of places.userFolders) {
    for (const file of await files(root)) {
      if (RELEASE_ZIP.test(basename(file))) await add('release-download', file);
    }
    const subfolders = await folders(root);
    for (const dir of subfolders) {
      if (await isUnzippedRelease(dir)) await add('release-download', dir);
    }
    for (const dir of [root, ...subfolders.filter((d) => !isListed(resolve(d)))]) {
      for (const name of HELPER_SCRIPTS) {
        const script = join(dir, name);
        if (await isFile(script)) await add('helper-script', script);
      }
    }
  }

  if (places.temp !== null) {
    for (const entry of [...(await files(places.temp)), ...(await folders(places.temp))]) {
      const name = basename(entry).toLowerCase();
      if (TEMP_PREFIXES.some((prefix) => name.startsWith(prefix))) await add('temp-files', entry);
    }
  }

  if (places.oldMenuFolder !== null) {
    for (const part of OLD_MENU_PARTS) {
      const path = join(places.oldMenuFolder, part);
      if (await exists(path)) await add('old-menu', path);
    }
    // The menu updated itself through CosmioCraft.new and CosmioCraft.old* folders next to its own.
    for (const dir of await folders(dirname(resolve(places.oldMenuFolder)))) {
      if (OLD_MENU_COPY.test(basename(dir))) await add('old-menu', dir);
    }
  }
  // The app reads the menu's state.json to find an install, and never changes it, so it stays until cleaned up.
  if (places.oldMenuState !== null && (await isFile(places.oldMenuState))) {
    await add('old-menu', places.oldMenuState);
  }

  const profiles = new LauncherProfiles(platform, minecraftDir);
  for (const versionId of new Set(neoForgeVersionIds)) {
    for (const { file, key, name, gameDir } of await profiles.profilesOnVersion(versionId)) {
      found.push({
        id: `launcher-profile:${file}:${key}`,
        kind: 'launcher-profile',
        path: file,
        name,
        // The one the NeoForge installer leaves has no game folder; one that has may be another modpack's.
        ticked: gameDir === null,
        key,
        versionId,
      });
    }
  }

  for (const dir of await findPlayedFolders(places.dirs, minecraftDir)) {
    const full = resolve(dir);
    if (isListed(full) || offLimits(full)) continue;
    listed.push(full);
    found.push({
      id: `other-game-folder:${full}`,
      kind: 'other-game-folder',
      path: full,
      name: basename(full),
      ticked: false,
      size: await sizeOf(full),
      worlds: (await folders(join(full, 'saves'))).length,
      screenshots: (await files(join(full, 'screenshots'))).length,
    });
  }

  return found;
}

export interface RemoveLeftoversOptions {
  /** The leftovers the player ticked. Only ones from the app's own last scan: never paths the screens made up. */
  items: readonly Leftover[];
  dirs: UserDirs;
  probe: SystemProbe;
  /** The player has said everything is closed, after the app couldn't tell. */
  acceptUnknown?: boolean;
  /** The current game folder, whose backups folder gets a copy of a profiles file before it changes. */
  gameDir: string | null;
  trash: Trash;
  report: Report;
  log?: Log;
}

export interface RemoveLeftoversResult {
  removed: Leftover[];
  failed: Leftover[];
}

/**
 * Removes the ticked leftovers: an installation from its profiles file, anything else to the Trash. Throws a
 * GameOpenError before anything changes if a launcher is open (for installations) or the game runs from a game
 * folder about to go.
 */
export async function removeLeftovers(
  options: RemoveLeftoversOptions,
): Promise<RemoveLeftoversResult> {
  const { items, dirs, probe, trash, report, log } = options;
  const acceptUnknown = options.acceptUnknown === true;
  if (items.some((i) => i.kind === 'launcher-profile')) {
    await ensureClosed(dirs, { gameDir: null, launchers: true, acceptUnknown }, probe);
  }
  for (const item of items) {
    if (item.kind === 'other-game-folder') {
      await ensureClosed(dirs, { gameDir: item.path, launchers: false, acceptUnknown }, probe);
    }
  }

  const removed: Leftover[] = [];
  const failed: Leftover[] = [];
  const backedUp = new Set<string>();
  report('removing', 0, items.length);
  for (const [index, item] of items.entries()) {
    try {
      if (item.kind === 'launcher-profile') {
        if (options.gameDir !== null && !backedUp.has(item.path)) {
          await backUpProfiles(item.path, options.gameDir);
          backedUp.add(item.path);
        }
        // An installation that is already gone counts as removed.
        await LauncherProfiles.removeProfile(item.path, item.key);
        await removeQuickPlay(dirname(item.path), [item.key], log);
      } else if (await exists(item.path)) {
        await sendToTrash(item.path, trash);
      }
      removed.push(item);
      log?.info(
        `Removed leftover ${item.path}${item.kind === 'launcher-profile' ? ` (${item.key})` : ''}`,
      );
    } catch (error) {
      log?.warn(`Couldn't remove leftover ${item.path}`, error);
      failed.push(item);
    }
    report('removing', index + 1, items.length);
  }
  return { removed, failed };
}

/**
 * "launcher_profiles.json-before-cleanup" in the game folder's backups, as it was before the first change, and the
 * launcher's Quick Play shortcuts next to it.
 */
async function backUpProfiles(file: string, gameDir: string): Promise<void> {
  if (!(await isFolder(gameDir))) return;
  const backups = join(gameDir, 'backups');
  await mkdir(backups, { recursive: true });
  const quickPlay = join(dirname(file), QUICK_PLAY_FILE);
  for (const each of (await isFile(quickPlay)) ? [file, quickPlay] : [file]) {
    await copyFile(each, join(backups, `${basename(each)}-before-cleanup`));
  }
}

/** An unzipped release: the old menu's files, at the top or one folder down. */
export async function isUnzippedRelease(dir: string): Promise<boolean> {
  for (const root of [dir, join(dir, PACK_NAME)]) {
    if (await isFile(join(root, 'client', 'CosmioCraft.ps1'))) return true;
    if ((await isFile(join(root, 'CosmioCraft.cmd'))) && (await isFolder(join(root, 'pack')))) {
      return true;
    }
  }
  return false;
}

/** The size of a file, or of everything in a folder, in bytes. Links aren't followed. */
export async function sizeOf(path: string): Promise<number> {
  const info = await lstat(path).catch(() => null);
  if (info === null) return 0;
  if (!info.isDirectory()) return info.size;
  let total = 0;
  let counted = 0;
  const pending = [path];
  while (pending.length > 0 && counted <= MAX_FILES_COUNTED) {
    const dir = pending.pop();
    if (dir === undefined) break;
    for (const entry of await entries(dir)) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) pending.push(full);
      else if (entry.isFile()) {
        total += (await lstat(full).catch(() => null))?.size ?? 0;
        if (++counted > MAX_FILES_COUNTED) break;
      }
    }
  }
  return total;
}

async function entries(dir: string): Promise<Dirent[]> {
  return await readdir(dir, { withFileTypes: true }).catch((): Dirent[] => []);
}

async function files(dir: string): Promise<string[]> {
  return (await entries(dir))
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .sort()
    .map((name) => join(dir, name));
}

async function folders(dir: string): Promise<string[]> {
  return (await entries(dir))
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((name) => join(dir, name));
}

async function isFile(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null))?.isFile() === true;
}

async function isFolder(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null))?.isDirectory() === true;
}
