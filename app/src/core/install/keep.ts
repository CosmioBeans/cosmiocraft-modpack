// The player's own things in a game folder: what a clean reinstall copies back and what an uninstall offers to
// keep. Items are paths inside the game folder with forward slashes. Nothing here deletes anything: a folder is set
// aside or moved, and whatever goes away goes to the system's Trash (the Recycle Bin on Windows).
import type { Dirent } from 'node:fs';
import { cp, lstat, mkdir, readdir, stat } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { renameWithRetry } from '../files.ts';
import { hashFile } from './hash.ts';
import { fileStep } from '../game/options.ts';
import { PACK_NAME } from '../../shared/app.ts';

export const KEEP_ITEMS: readonly string[] = [
  // Whole folders
  'saves',
  'screenshots',
  'schematics',
  'resourcepacks',
  'shaderpacks',
  // Gun packs for Timeless and Classics Zero: the pack's are checked again, the player's own stay.
  'tacz',
  'xaero',
  'XaeroWaypoints',
  'XaeroWorldMap',
  'Distant_Horizons_server_data',
  'exposures',
  'emotes',
  'paintings',

  // Files
  'options.txt',
  'servers.dat',
  'hotbar.nbt',
  'command_history.txt',
  // EMI's favorites, its chosen recipes and the items the player hid from its list.
  'emi.json',

  // Settings that belong to the player, not the pack. Checked in December 2026 against the pack's jars and a real
  // install: EMI keeps its settings and its keys in config/emi.css; JEI 19, the recipe viewer up to pack 1.8.1,
  // kept its settings in config/jei/client and bookmarks under config/jei/world; Xaero's maps keep theirs in
  // config/xaero, plus the HUD layout in xaerohud.txt; emotecraft_emote_map.json is the emote wheel.
  'config/voicechat',
  'config/emi.css',
  'config/jei/client',
  'config/jei/world',
  'config/iris.properties',
  'config/sodium-options.json',
  'config/sodium-extra-options.json',
  'config/xaero',
  'config/xaerohud.txt',
  'config/pingwheel.json',
  'config/MouseTweaks.cfg',
  'config/ftbquests-client.snbt',
  'config/jade',
  'config/emotecraft.json',
  'config/emotecraft_emote_map.json',
  // What Are They Up To: what the player's game shares with others (typing, screens, items moved, idle).
  'config/watut-client.toml',

  // CurseForge keeps its record of an instance in the game folder itself. Without it, CurseForge no longer lists
  // the instance after a clean reinstall.
  'minecraftinstance.json',
];

/** Sends a file or folder to the system's Trash. The app passes Electron's shell.trashItem. */
export type Trash = (path: string) => Promise<void>;

/** The Trash refused something, or it was still there afterwards. `cause` says why, when the Trash said. */
export class TrashError extends Error {
  readonly path: string;

  constructor(path: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'TrashError';
    this.path = path;
  }
}

/** Sends `path` to the Trash and makes sure it is gone. Throws a TrashError if it isn't. */
export async function sendToTrash(path: string, trash: Trash): Promise<void> {
  try {
    await trash(path);
  } catch (error) {
    throw new TrashError(path, `Couldn't move ${path} to the Trash`, { cause: error });
  }
  if (await exists(path)) {
    throw new TrashError(path, `${path} is still there after moving it to the Trash`);
  }
}

/** The items that exist in `gameDir` and aren't empty, in KEEP_ITEMS order. */
export async function presentKeepItems(gameDir: string): Promise<string[]> {
  const present: string[] = [];
  for (const item of KEEP_ITEMS) {
    if (await hasContent(itemPath(gameDir, item))) present.push(item);
  }
  return present;
}

/** Copies the player's things from an old game folder into a new one, replacing what is there. */
export async function copyBack(fromDir: string, toDir: string): Promise<string[]> {
  const copied: string[] = [];
  for (const item of await presentKeepItems(fromDir)) {
    const to = itemPath(toDir, item);
    await fileStep(to, async () => {
      await mkdir(dirname(to), { recursive: true });
      // A folder is merged into one the install made; a link (a saves folder on another drive) stays a link.
      await cp(itemPath(fromDir, item), to, { recursive: true, force: true });
    });
    copied.push(item);
  }
  return copied;
}

/** "CosmioCraft (before reinstall 2026-12-05 14-30)", in the computer's own time. */
export function reinstallBackupName(name: string, now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${String(now.getFullYear())}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${name} (before reinstall ${day} ${two(now.getHours())}-${two(now.getMinutes())})`;
}

/**
 * Renames the game folder to "<name> (before reinstall <date>)" next to it. A rename is instant and loses nothing.
 * Returns the new path. A failure is a GameFileError.
 */
export async function moveAside(gameDir: string, now: Date): Promise<string> {
  const dir = resolve(gameDir);
  const target = await freePath(dirname(dir), reinstallBackupName(basename(dir), now));
  // An antivirus or the search indexer can hold a file in the folder for a moment.
  await fileStep(dir, () => renameWithRetry(dir, target, 8));
  return target;
}

/** The folders a clean reinstall set aside next to `gameDir`, newest first. */
export async function findReinstallBackups(gameDir: string): Promise<string[]> {
  const dir = resolve(gameDir);
  const parent = dirname(dir);
  if (parent === dir) return [];
  const pattern = new RegExp(
    `^${escapeRegExp(basename(dir))} \\(before reinstall \\d{4}-\\d{2}-\\d{2} \\d{2}-\\d{2}\\)(?: \\(\\d+\\))?$`,
    'i',
  );
  const entries = await readdir(parent, { withFileTypes: true }).catch((): Dirent[] => []);
  return entries
    .filter((e) => e.isDirectory() && pattern.test(e.name))
    .map((e) => e.name)
    .sort()
    .reverse()
    .map((name) => join(parent, name));
}

/** Where an uninstall keeps the player's things: "CosmioCraft (kept)" in their Documents folder. */
export function keptFolder(documentsDir: string): string {
  return join(documentsDir, `${PACK_NAME} (kept)`);
}

export interface KeptResult {
  /** The folder the player's things went to. */
  folder: string;
  /** The items moved there. */
  kept: string[];
  /** The items that couldn't be moved; they are still in the game folder. */
  failed: string[];
}

/**
 * For an uninstall: moves the player's things into `keptDir`. An item whose name is taken there gets a free one,
 * unless what is there is the same.
 * When `keptDir` is on another drive an item is copied instead, and the original goes to the Trash with the game
 * folder, so nothing is ever deleted for good.
 */
export async function moveToKept(
  gameDir: string,
  keptDir: string,
  onFailure?: (item: string, error: unknown) => void,
): Promise<KeptResult> {
  const kept: string[] = [];
  const failed: string[] = [];
  await mkdir(keptDir, { recursive: true });
  for (const item of await presentKeepItems(gameDir)) {
    try {
      let to = itemPath(keptDir, item);
      await mkdir(dirname(to), { recursive: true });
      if (await exists(to)) {
        // Kept the same by an earlier uninstall: nothing to add. The game folder's copy goes to the Trash with it.
        if (await sameContent(itemPath(gameDir, item), to)) {
          kept.push(item);
          continue;
        }
        to = await freePath(dirname(to), basename(to));
      }
      await moveItem(itemPath(gameDir, item), to);
      kept.push(item);
    } catch (error) {
      onFailure?.(item, error);
      failed.push(item);
    }
  }
  return { folder: keptDir, kept, failed };
}

/**
 * "dir/name", or "dir/name (2)" and so on if that is taken. A file keeps its extension last: "servers (2).dat".
 */
export async function freePath(dir: string, name: string): Promise<string> {
  const first = join(dir, name);
  const info = await lstat(first).catch(() => null);
  if (info === null) return first;
  const ext = info.isFile() ? extname(name) : '';
  const stem = name.slice(0, name.length - ext.length);
  for (let n = 2; ; n++) {
    const path = join(dir, `${stem} (${String(n)})${ext}`);
    if (!(await exists(path))) return path;
  }
}

/** Moves a file or folder. Across drives, where a rename can't, it copies; the caller deals with the original. */
async function moveItem(from: string, to: string): Promise<void> {
  try {
    await renameWithRetry(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    await cp(from, to, { recursive: true, errorOnExist: true, force: false });
  }
}

function itemPath(dir: string, item: string): string {
  return join(dir, ...item.split('/'));
}

/** A file, or a folder with something in it. A link counts by what it points at. */
async function hasContent(path: string): Promise<boolean> {
  const info = await stat(path).catch(() => null);
  if (info === null) return false;
  if (!info.isDirectory()) return true;
  return (await readdir(path).catch((): string[] => [])).length > 0;
}

/** True if two files, or two folders and everything in them, hold the same bytes. Links count by what they point at. */
export async function sameContent(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([stat(a).catch(() => null), stat(b).catch(() => null)]);
  if (x === null || y === null) return false;
  if (x.isDirectory() !== y.isDirectory()) return false;
  if (!x.isDirectory()) {
    if (x.size !== y.size) return false;
    const hashA = await hashFile(a, 'sha256');
    return hashA !== null && hashA === (await hashFile(b, 'sha256'));
  }
  const [inA, inB] = await Promise.all([readdir(a), readdir(b)]);
  if (inA.length !== inB.length) return false;
  const names = new Set(inB);
  for (const name of inA) {
    if (!names.has(name) || !(await sameContent(join(a, name), join(b, name)))) return false;
  }
  return true;
}

/** True if something is at `path`, a broken link included. */
export async function exists(path: string): Promise<boolean> {
  return (await lstat(path).catch(() => null)) !== null;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
