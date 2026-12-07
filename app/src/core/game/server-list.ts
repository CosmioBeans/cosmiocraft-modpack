// servers.dat in a game folder: the game's Multiplayer list. The app puts the player's server at the top of it, so it
// is there the first time they open Multiplayer. Every other server, and everything the game keeps about each one
// (its icon, the answer about its resource pack), stays as it is. Servers the game hides (ones started from a
// launcher's Quick Play) don't count as shown.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isFolder, writeFileAtomic } from '../files.ts';
import type { Log } from '../log.ts';
import { NbtError, readNbt, writeNbt, type Tag } from './nbt.ts';
import { BACKUPS_FOLDER, backUpFile, backupStamp } from './options.ts';
import { DEFAULT_SERVER_PORT, parseServerAddress } from '../../shared/server-address.ts';

export const SERVERS_FILE = 'servers.dat';

/** The name the server gets in the list. */
export const SERVER_NAME = 'CosmioCraft';

export type ServerListChange = 'added' | 'changed' | 'already-there';

/**
 * Puts `address` at the top of the game's server list, unless the list already shows it. With `replacing`, the app's
 * own entry for that earlier address (named CosmioCraft) gets the new address instead, so a corrected address doesn't
 * leave the wrong one behind. A changed file is copied to the game folder's backups first. Throws when the file can't
 * be read or written, and then leaves it as it was.
 */
export async function addToServerList(
  gameDir: string,
  address: string,
  replacing: string | null = null,
  now: Date = new Date(),
): Promise<ServerListChange> {
  const path = join(gameDir, SERVERS_FILE);
  const bytes = await readIfThere(path);
  const root = bytes === null ? new Map<string, Tag>() : readNbt(bytes);
  const list = root.get('servers');
  if (list !== undefined && (list.type !== 'list' || !list.value.every(isCompound))) {
    throw new NbtError(`${SERVERS_FILE} has no list of servers`);
  }
  const servers: Tag[] = list?.type === 'list' ? list.value : [];
  const shown = servers.filter(isCompound).filter((entry) => !hidden(entry));
  if (shown.some((entry) => sameServer(text(entry, 'ip'), address))) return 'already-there';

  const earlier =
    replacing === null
      ? undefined
      : shown.find(
          (entry) =>
            text(entry, 'name') === SERVER_NAME && sameServer(text(entry, 'ip'), replacing),
        );
  let change: ServerListChange;
  if (earlier === undefined) {
    // The game writes a server's name and address, and leaves out the resource pack answer until the player gives one.
    const entry: Tag = {
      type: 'compound',
      value: new Map<string, Tag>([
        ['name', { type: 'string', value: SERVER_NAME }],
        ['ip', { type: 'string', value: address }],
      ]),
    };
    servers.unshift(entry);
    change = 'added';
  } else {
    earlier.value.set('ip', { type: 'string', value: address });
    change = 'changed';
  }
  root.set('servers', { type: 'list', of: 'compound', value: servers });

  if (bytes !== null) {
    await backUpFile(path, join(gameDir, BACKUPS_FOLDER, `servers-${backupStamp(now)}.dat`));
  }
  await writeFileAtomic(path, writeNbt(root));
  return change;
}

/**
 * addToServerList as a step of something else: does nothing without an installed game folder or an address, and a
 * failure is only logged, so what it is part of still goes on.
 */
export async function putServerInGame(
  gameDir: string | null,
  address: string | null,
  log: Log,
  replacing: string | null = null,
): Promise<void> {
  if (gameDir === null || address === null || !(await isFolder(gameDir))) return;
  try {
    const change = await addToServerList(gameDir, address, replacing);
    if (change === 'added') log.info(`Added ${address} to the game's server list`);
    if (change === 'changed')
      log.info(`Changed ${replacing ?? ''} to ${address} in the game's server list`);
  } catch (error) {
    log.warn(`Couldn't add ${address} to the game's server list`, error);
  }
}

/** Whether two addresses reach the same server: the same host, and the same port, 25565 when none is given. */
export function sameServer(a: string, b: string): boolean {
  const x = parseServerAddress(a);
  const y = parseServerAddress(b);
  if (x === null || y === null) return a.trim().toLowerCase() === b.trim().toLowerCase();
  return x.host === y.host && (x.port ?? DEFAULT_SERVER_PORT) === (y.port ?? DEFAULT_SERVER_PORT);
}

type Compound = Extract<Tag, { type: 'compound' }>;

function isCompound(tag: Tag): tag is Compound {
  return tag.type === 'compound';
}

function hidden(entry: Compound): boolean {
  const flag = entry.value.get('hidden');
  return flag?.type === 'byte' && flag.value !== 0;
}

function text(entry: Compound, key: string): string {
  const tag = entry.value.get(key);
  return tag?.type === 'string' ? tag.value : '';
}

async function readIfThere(path: string): Promise<Uint8Array | null> {
  try {
    return await readFile(path);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
    throw error;
  }
}
