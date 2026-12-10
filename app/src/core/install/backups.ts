// The mods an update moves out of the mods folder go to backups/mods-<date and time> in the game folder. Only the
// newest of those folders is kept: it is the previous pack's mods, which a way back to the previous pack can use.
// Older ones go to the Trash, never straight to deletion, because a folder may also hold mods of the player's own.
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { BACKUPS_FOLDER } from '../game/options.ts';
import type { Log } from '../log.ts';
import type { Trash } from './keep.ts';

/** "mods-" and backupStamp's "YYYY-MM-DD_HH-MM-SS", which sorts by time as text. */
const MOD_BACKUP = /^mods-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;

/** The game folder's mod backup folders by name, newest first. */
export async function findModBackups(gameDir: string): Promise<string[]> {
  const entries = await readdir(join(gameDir, BACKUPS_FOLDER), { withFileTypes: true }).catch(
    () => [],
  );
  return entries
    .filter((entry) => entry.isDirectory() && MOD_BACKUP.test(entry.name))
    .map((entry) => entry.name)
    .sort()
    .reverse();
}

export interface PrunedBackups {
  /** The folders that went to the Trash, by name. */
  removed: string[];
  /** The folders the Trash refused, by name; they stay, and the next install tries again. */
  failed: string[];
}

/** Moves every mod backup folder but the newest to the Trash. */
export async function pruneModBackups(
  gameDir: string,
  trash: Trash,
  log: Log,
): Promise<PrunedBackups> {
  const [, ...older] = await findModBackups(gameDir);
  const removed: string[] = [];
  const failed: string[] = [];
  for (const name of older) {
    try {
      await trash(join(gameDir, BACKUPS_FOLDER, name));
      removed.push(name);
    } catch (error) {
      log.warn(`Couldn't move the old mod backup ${name} to the Trash`, error);
      failed.push(name);
    }
  }
  if (removed.length > 0) log.info(`Moved older mod backups to the Trash: ${removed.join(', ')}`);
  return { removed, failed };
}
