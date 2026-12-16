// cosmiocraft-installer.json in a game folder: which mod files the pack put there ("installed"), which other files it
// put in which folder ("installed_packs": shader packs and gun packs), which extras the player chose and was asked
// about, and under "defaults" the keys and settings the pack set (see keys/record.ts). The PowerShell menu and the
// earlier Windows app wrote the same file, so its fields never change meaning; apps before installed_packs keep it as
// it is. This side only reads it; an install writes it with install/state.ts.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isObject, stringOrNull, whenNotBusy, type JsonObject } from '../files.ts';
import type { Log } from '../log.ts';
import { isSafeFileName, TYPE_FOLDERS } from './data.ts';
import { LAUNCHER_IDS, type InstalledPack, type LauncherId } from '../../shared/types.ts';

export const STATE_FILE = 'cosmiocraft-installer.json';

/** The record as read. Every field is null when the file doesn't say. */
export interface InstallerState {
  pack: string | null;
  version: string | null;
  /** The launcher the pack was installed for, when it is one the app knows. */
  launcher: LauncherId | null;
  /** When the pack was last installed, in the computer's own time, as "2026-12-05T13:04:05". */
  updated: string | null;
  /** The mod files the pack put in the mods folder; null when the file has no mod list. */
  installed: string[] | null;
  /**
   * The other files the pack put in the game folder, by folder ("shaderpacks", "tacz"): only the folders the app
   * knows, and plain file names. Empty when the file has none.
   */
  installedPacks: Record<string, string[]>;
  /** The extras chosen last time, by slug. */
  extras: string[] | null;
  /** Every extra the player has been asked about, by slug. */
  extrasOffered: string[] | null;
  /** The version the last update replaced, for the way back to it. Older apps didn't write it. */
  previous: string | null;
}

/** A record of an install. One without a mod list was written only for keys and settings. */
export type InstalledState = InstallerState & { installed: string[] };

export function hasModList(state: InstallerState | null): state is InstalledState {
  return state !== null && state.installed !== null;
}

export function stateFile(gameDir: string): string {
  return join(gameDir, STATE_FILE);
}

/** The file's JSON object, or null if there is none or it can't be read; a damaged file is logged. */
export async function readStateObject(gameDir: string, log?: Log): Promise<JsonObject | null> {
  try {
    return await readStateForChange(gameDir, log);
  } catch (error) {
    log?.warn(`${stateFile(gameDir)} can't be read; it is treated as missing`, error);
    return null;
  }
}

/**
 * The same for a change to the file: null only if there is none or it is damaged. Throws when the file is there and
 * can't be read, since writing it anew would lose the install it records.
 */
export async function readStateForChange(gameDir: string, log?: Log): Promise<JsonObject | null> {
  const file = stateFile(gameDir);
  let text: string;
  try {
    text = await whenNotBusy(() => readFile(file, 'utf8'));
  } catch (error) {
    if (isObject(error) && error.code === 'ENOENT') return null;
    throw error;
  }
  try {
    // Windows PowerShell wrote it with a byte order mark.
    const value: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    if (isObject(value)) return value;
    log?.warn(`${file} isn't a JSON object; it is treated as missing`);
  } catch (error) {
    log?.warn(`${file} isn't JSON; it is treated as missing`, error);
  }
  return null;
}

/** A list of text, or null. Windows PowerShell could write a list of one as a plain string. */
function strings(value: unknown): string[] | null {
  if (typeof value === 'string') return [value];
  if (!Array.isArray(value)) return null;
  return value.filter((item: unknown): item is string => typeof item === 'string');
}

function launcherId(value: unknown): LauncherId | null {
  const id = typeof value === 'string' ? value.toLowerCase() : '';
  return LAUNCHER_IDS.find((l) => l === id) ?? null;
}

/** The folders other than mods that the pack puts files in. */
export const PACK_FOLDERS: readonly string[] = [
  ...new Set(Object.values(TYPE_FOLDERS).filter((folder) => folder !== TYPE_FOLDERS.mod)),
];

/** installed_packs, keeping only folders the app knows and file names that stay in them. */
function packFiles(value: unknown): Record<string, string[]> {
  const files: Record<string, string[]> = {};
  if (!isObject(value)) return files;
  for (const folder of PACK_FOLDERS) {
    const names = strings(value[folder])?.filter(isSafeFileName) ?? [];
    if (names.length > 0) files[folder] = names;
  }
  return files;
}

export function parseInstallerState(root: JsonObject): InstallerState {
  return {
    pack: stringOrNull(root.pack),
    version: stringOrNull(root.version),
    launcher: launcherId(root.launcher),
    updated: stringOrNull(root.updated),
    installed: strings(root.installed),
    installedPacks: packFiles(root.installed_packs),
    extras: strings(root.extras),
    extrasOffered: strings(root.extras_offered),
    previous: stringOrNull(root.previous),
  };
}

/** The record in a game folder, or null if there is none or it can't be read. */
export async function readInstallerState(
  gameDir: string,
  log?: Log,
): Promise<InstallerState | null> {
  const root = await readStateObject(gameDir, log);
  return root === null ? null : parseInstallerState(root);
}

/** The pack installed in a game folder, or null if it isn't: a record without a mod list doesn't count. */
export async function readInstalledPack(gameDir: string): Promise<InstalledPack | null> {
  const state = await readInstallerState(gameDir);
  if (!hasModList(state) || state.version === null) return null;
  return { version: state.version, gameDir, launcher: state.launcher, previous: state.previous };
}
