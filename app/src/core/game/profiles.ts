// The launcher's list of installations: launcher_profiles.json in the Minecraft folder, which SKlauncher 3 reads and
// writes too, and on Windows launcher_profiles_microsoft_store.json, which older Microsoft Store launchers use. The
// pack's installation is the profile "cosmiocraft". The app changes only that profile: every other profile and every
// field it doesn't know, numbers included, is written back as it was.
import { constants } from 'node:fs';
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { isObject, writeFileAtomic, type JsonObject } from '../files.ts';
import { samePath } from './folders.ts';
import { readXmxGb, withXmxGb } from './memory.ts';
import type { Platform } from '../../shared/types.ts';

/** The pack's installation. Existing installs use this key, so it never changes. */
export const PACK_PROFILE_KEY = 'cosmiocraft';
export const PROFILES_FILE = 'launcher_profiles.json';
export const STORE_PROFILES_FILE = 'launcher_profiles_microsoft_store.json';
/**
 * The official launcher's Quick Play shortcuts, in its left sidebar: quickPlayData.<account>[], each pointing at an
 * installation by javaInstance.configId. A shortcut whose installation is gone still shows, as an unnamed one.
 */
export const QUICK_PLAY_FILE = 'launcher_quick_play.json';

/** The profiles files a launcher may keep. The Microsoft Store launcher exists only on Windows. */
export function profileFileNames(platform: Platform): string[] {
  return platform === 'windows' ? [PROFILES_FILE, STORE_PROFILES_FILE] : [PROFILES_FILE];
}

export type LauncherFileProblem = 'missing' | 'unreadable' | 'damaged' | 'unwritable';

/** A profiles file the app won't change, because it can't read it or can't write it. */
export class LauncherFileError extends Error {
  readonly problem: LauncherFileProblem;
  readonly file: string;

  constructor(problem: LauncherFileProblem, file: string, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'LauncherFileError';
    this.problem = problem;
    this.file = file;
  }
}

/** What the pack's installation is called, and the game folder it is known by. */
export interface PackName {
  /** The pack's name. The installation is named "<name> <version>"; a name the player gave it is kept. */
  name: string;
  /** The pack's version, such as "1.3.0". */
  version: string;
  gameDir: string;
}

/** What the pack's installation points at. */
export interface PackProfile extends PackName {
  /** NeoForge's version id, for example "neoforge-21.1.267". */
  versionId: string;
  memoryGb: number;
  now: Date;
}

/** Another installation, found by its version. */
export interface ProfileRef {
  file: string;
  key: string;
  name: string;
  /** Its own game folder, or null when it uses the Minecraft folder. */
  gameDir: string | null;
}

/** Every file's profiles at one moment, to put back after the NeoForge installer has run. */
export type ProfilesSnapshot = ReadonlyMap<string, JsonObject>;

export class LauncherProfiles {
  readonly platform: Platform;
  readonly minecraftDir: string;

  constructor(platform: Platform, minecraftDir: string) {
    this.platform = platform;
    this.minecraftDir = minecraftDir;
  }

  /** The profiles files that exist now. */
  async existingFiles(): Promise<string[]> {
    const files = profileFileNames(this.platform).map((name) => join(this.minecraftDir, name));
    const exists = await Promise.all(files.map(isFile));
    return files.filter((_, i) => exists[i]);
  }

  async anyExists(): Promise<boolean> {
    return (await this.existingFiles()).length > 0;
  }

  /**
   * Makes an empty launcher_profiles.json if there is none, as SKlauncher has none before its first install. The
   * NeoForge installer refuses to run without one.
   */
  async ensureExists(): Promise<void> {
    if (await this.anyExists()) return;
    const file = join(this.minecraftDir, PROFILES_FILE);
    await write(file, { root: { profiles: {}, settings: {}, version: 3 }, newline: '\n' });
  }

  /**
   * Copies each profiles file into the game folder's backups: "<name>-original.json" the first time only,
   * "<name>-previous.json" every time. Returns the backups folder.
   */
  async backup(gameDir: string): Promise<string> {
    const backups = join(gameDir, 'backups');
    await mkdir(backups, { recursive: true });
    for (const file of await this.existingFiles()) {
      const stem = basename(file, '.json');
      await copyFile(file, join(backups, `${stem}-original.json`), constants.COPYFILE_EXCL).catch(
        (error: unknown) => {
          if (errorCode(error) !== 'EEXIST') throw error;
        },
      );
      await copyFile(file, join(backups, `${stem}-previous.json`));
    }
    return backups;
  }

  async snapshot(): Promise<ProfilesSnapshot> {
    const snapshot = new Map<string, JsonObject>();
    for (const file of await this.existingFiles()) {
      snapshot.set(file, profilesOf((await read(file)).root) ?? {});
    }
    return snapshot;
  }

  /**
   * Undoes what the NeoForge installer did to other installations: each one goes back to how it was, and one it
   * added for `versionId` is removed, since the pack's own installation replaces it. This runs whether the
   * installer worked or not.
   */
  async revertOthers(before: ProfilesSnapshot, versionId: string): Promise<void> {
    for (const file of await this.existingFiles()) {
      const contents = await read(file);
      const profiles = profilesOf(contents.root);
      if (profiles === null) continue;
      const old = before.get(file);
      let changed = false;
      for (const key of Object.keys(profiles)) {
        if (key.toLowerCase() === PACK_PROFILE_KEY) continue;
        if (old !== undefined && Object.hasOwn(old, key)) {
          const then = old[key];
          if (JSON.stringify(then) !== JSON.stringify(profiles[key])) {
            profiles[key] = then;
            changed = true;
          }
        } else {
          const profile = profiles[key];
          if (isJsonObject(profile) && profile.lastVersionId === versionId) {
            // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- profile keys are the launcher's ids
            delete profiles[key];
            changed = true;
          }
        }
      }
      if (changed) await write(file, contents);
    }
  }

  /** The memory the pack's installation has now, in GB, or null if it has none. */
  async readMemoryGb(): Promise<number | null> {
    for (const file of await this.existingFiles()) {
      const profile = packProfileIn((await read(file)).root);
      if (profile === null) continue;
      const gb = readXmxGb(stringOf(profile.javaArgs));
      if (gb !== null) return gb;
    }
    return null;
  }

  /** The version the pack's installation starts, such as "neoforge-21.1.267", or null when none says. */
  async readPackVersionId(): Promise<string | null> {
    for (const file of await this.existingFiles()) {
      const profile = packProfileIn((await read(file)).root);
      const id = profile === null ? null : stringOf(profile.lastVersionId);
      if (id !== null && id !== '') return id;
    }
    return null;
  }

  /** True if some profiles file has the pack's installation. */
  async hasPackProfile(): Promise<boolean> {
    for (const file of await this.existingFiles()) {
      if (packProfileIn((await read(file)).root) !== null) return true;
    }
    return false;
  }

  /**
   * Adds or updates the pack's installation in every profiles file: its name with the pack's version, its NeoForge
   * version, game folder and memory. Anything else the player changed in it (a name of their own, icon, their own
   * Java arguments) stays.
   */
  async setPackProfile(pack: PackProfile): Promise<void> {
    const files = await this.existingFiles();
    if (files.length === 0) {
      const file = join(this.minecraftDir, PROFILES_FILE);
      throw new LauncherFileError('missing', file, `${file} doesn't exist`);
    }
    const now = pack.now.toISOString();
    for (const file of files) {
      const contents = await read(file);
      let profiles = profilesOf(contents.root);
      if (profiles === null) {
        profiles = {};
        contents.root.profiles = profiles;
      }
      const key = findKey(profiles, PACK_PROFILE_KEY) ?? PACK_PROFILE_KEY;
      const existing = profiles[key];
      const profile: JsonObject = isJsonObject(existing)
        ? existing
        : {
            name: packProfileName(null, pack.name, pack.version),
            created: now,
            icon: 'Crafting_Table',
          };
      profiles[key] = profile;
      profile.name = packProfileName(profile.name, pack.name, pack.version);
      profile.type = 'custom';
      profile.lastVersionId = pack.versionId;
      profile.gameDir = pack.gameDir;
      profile.lastUsed = now;
      profile.javaArgs = withXmxGb(stringOf(profile.javaArgs), pack.memoryGb);
      await write(file, contents);
    }
  }

  /**
   * Whether an installation of the pack carries another version in its name than this one. A launcher that was open
   * during an update writes its own list back when it closes, with the name from before.
   */
  async packNameIsOld(pack: PackName): Promise<boolean> {
    for (const file of await this.existingFiles()) {
      if (this.#oldNames((await read(file)).root, pack).length > 0) return true;
    }
    return false;
  }

  /** Gives every installation of the pack its name with this version, where packNameIsOld. True if one changed. */
  async updatePackName(pack: PackName): Promise<boolean> {
    let changed = false;
    for (const file of await this.existingFiles()) {
      const contents = await read(file);
      const old = this.#oldNames(contents.root, pack);
      if (old.length === 0) continue;
      for (const profile of old)
        profile.name = packProfileName(profile.name, pack.name, pack.version);
      await write(file, contents);
      changed = true;
    }
    return changed;
  }

  /**
   * The installations of the pack with another version in their name: its own, and one a launcher listed again under
   * a key of its own, which has the same game folder. A name of the player's own is never old.
   */
  #oldNames(root: JsonObject, pack: PackName): JsonObject[] {
    return Object.entries(profilesOf(root) ?? {}).flatMap(([key, profile]) => {
      if (!isJsonObject(profile)) return [];
      const name = stringOf(profile.name);
      const gameDir = stringOf(profile.gameDir);
      const own = key.toLowerCase() === PACK_PROFILE_KEY;
      const same = gameDir !== null && samePath(this.platform, gameDir, pack.gameDir);
      if (name === null || !(own || same)) return [];
      return packProfileName(name, pack.name, pack.version) === name ? [] : [profile];
    });
  }

  /** Changes only the memory of the pack's installation, in every file that has it. True if one was there. */
  async setPackMemory(memoryGb: number): Promise<boolean> {
    let changed = false;
    for (const file of await this.existingFiles()) {
      const contents = await read(file);
      const profile = packProfileIn(contents.root);
      if (profile === null) continue;
      profile.javaArgs = withXmxGb(stringOf(profile.javaArgs), memoryGb);
      await write(file, contents);
      changed = true;
    }
    return changed;
  }

  /**
   * Marks the pack's installation as the last one used, in every file that has it: the launcher opens with that
   * installation selected. True if one was there.
   */
  async markPackUsed(now: Date): Promise<boolean> {
    let marked = false;
    for (const file of await this.existingFiles()) {
      const contents = await read(file);
      const profile = packProfileIn(contents.root);
      if (profile === null) continue;
      profile.lastUsed = now.toISOString();
      await write(file, contents);
      marked = true;
    }
    return marked;
  }

  /**
   * Removes the pack's installation from every profiles file, except one for which `keep` answers true when given
   * the installation's game folder (null when it names none). True if one was removed.
   */
  async removePackProfile(
    keep: (gameDir: string | null) => Promise<boolean> = () => Promise.resolve(false),
  ): Promise<boolean> {
    let removed = false;
    for (const file of await this.existingFiles()) {
      const contents = await read(file);
      const profiles = profilesOf(contents.root);
      const key = profiles === null ? null : findKey(profiles, PACK_PROFILE_KEY);
      if (profiles === null || key === null) continue;
      const profile = profiles[key];
      if (await keep(isJsonObject(profile) ? stringOf(profile.gameDir) : null)) continue;
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the key was found in this object
      delete profiles[key];
      await write(file, contents);
      removed = true;
    }
    return removed;
  }

  /** Other installations on a version, such as the "NeoForge" one the NeoForge installer leaves. */
  async profilesOnVersion(versionId: string): Promise<ProfileRef[]> {
    const found: ProfileRef[] = [];
    for (const file of await this.existingFiles()) {
      const root = await tryRead(file);
      const profiles = root === null ? null : profilesOf(root);
      if (profiles === null) continue;
      for (const [key, profile] of Object.entries(profiles)) {
        if (key.toLowerCase() === PACK_PROFILE_KEY || !isJsonObject(profile)) continue;
        if (profile.lastVersionId === versionId) {
          const gameDir = stringOf(profile.gameDir);
          found.push({ file, key, name: stringOf(profile.name) ?? key, gameDir });
        }
      }
    }
    return found;
  }

  /** The pack installation's game folder, or null. Files that can't be read are skipped. */
  async packGameDir(): Promise<string | null> {
    for (const file of await this.existingFiles()) {
      const root = await tryRead(file);
      const dir = root === null ? null : stringOf(packProfileIn(root)?.gameDir);
      if (dir !== null && dir.trim() !== '') return dir;
    }
    return null;
  }

  /** Every installation's own game folder. Files that can't be read are skipped. */
  async gameDirs(): Promise<string[]> {
    const dirs: string[] = [];
    for (const file of await this.existingFiles()) {
      const root = await tryRead(file);
      const profiles = root === null ? null : profilesOf(root);
      for (const profile of Object.values(profiles ?? {})) {
        const dir = isJsonObject(profile) ? stringOf(profile.gameDir) : null;
        if (dir !== null && dir.trim() !== '') dirs.push(dir);
      }
    }
    return dirs;
  }

  /**
   * Removes the Quick Play shortcuts that start one of these installations, by key. Returns how many went. A file
   * that isn't there, or can't be read, is left alone.
   */
  static async removeQuickPlay(minecraftDir: string, keys: readonly string[]): Promise<number> {
    const file = join(minecraftDir, QUICK_PLAY_FILE);
    if (!(await isFile(file))) return 0;
    let contents: Contents;
    try {
      contents = await read(file);
    } catch (error) {
      if (error instanceof LauncherFileError) return 0;
      throw error;
    }
    const accounts = contents.root.quickPlayData;
    if (!isJsonObject(accounts)) return 0;
    const gone = new Set(keys.map((key) => key.toLowerCase()));
    let removed = 0;
    for (const [account, shortcuts] of Object.entries(accounts)) {
      if (!Array.isArray(shortcuts)) continue;
      const kept = shortcuts.filter((shortcut: unknown) => {
        const instance = isJsonObject(shortcut) ? shortcut.javaInstance : null;
        const key = isJsonObject(instance) ? stringOf(instance.configId) : null;
        return key === null || !gone.has(key.toLowerCase());
      });
      if (kept.length === shortcuts.length) continue;
      removed += shortcuts.length - kept.length;
      accounts[account] = kept;
    }
    if (removed > 0) await write(file, contents);
    return removed;
  }

  /** Removes one installation from one profiles file. True if it was there. */
  static async removeProfile(file: string, key: string): Promise<boolean> {
    const contents = await read(file);
    const profiles = profilesOf(contents.root);
    if (profiles === null || !Object.hasOwn(profiles, key)) return false;
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the key was checked above
    delete profiles[key];
    await write(file, contents);
    return true;
  }
}

/**
 * The installation's name: "<name> <version>", such as "CosmioCraft 1.3.0". A name the app gave it before (the
 * pack's name alone, as apps before 0.5.0 named it, or with an earlier version) becomes the new one; any other name
 * is the player's own and stays.
 */
export function packProfileName(current: unknown, name: string, version: string): string {
  const wanted = `${name} ${version}`;
  if (typeof current !== 'string' || current.trim() === '' || current === name) return wanted;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped} \\d+\\.\\d+\\.\\d+(?:[-+][0-9A-Za-z.-]+)?$`).test(current)
    ? wanted
    : current;
}

/** A profiles file as read, with the line ending it uses, so it is written back the same way. */
interface Contents {
  root: JsonObject;
  newline: string;
}

// JSON.parse can hand over each number's own text, and JSON.rawJSON writes that text back, so 1.0 stays 1.0 and
// large numbers keep every digit. TypeScript's library doesn't describe either yet.
interface RawJson {
  rawJSON?: (text: string) => unknown;
  isRawJSON?: (value: unknown) => boolean;
}
const rawJson = JSON as JSON & RawJson;

function parseKeepingNumbers(text: string): unknown {
  const raw = rawJson.rawJSON;
  if (raw === undefined) return JSON.parse(text);
  return JSON.parse(text, (_key: string, value: unknown, context?: { source?: string }) =>
    typeof value === 'number' && context?.source !== undefined ? raw(context.source) : value,
  );
}

async function read(file: string): Promise<Contents> {
  let text: string;
  try {
    text = await readFile(file, 'utf8');
  } catch (error) {
    const problem = errorCode(error) === 'ENOENT' ? 'missing' : 'unreadable';
    throw new LauncherFileError(problem, file, `Can't read ${file}`, { cause: error });
  }
  let root: unknown;
  try {
    // Windows PowerShell wrote some of these files with a byte order mark.
    root = parseKeepingNumbers(stripByteOrderMark(text));
  } catch (error) {
    throw new LauncherFileError('damaged', file, `${file} is damaged`, { cause: error });
  }
  if (!isJsonObject(root)) {
    throw new LauncherFileError('damaged', file, `${file} isn't a JSON object`);
  }
  return { root, newline: text.includes('\r\n') ? '\r\n' : '\n' };
}

function stripByteOrderMark(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

async function tryRead(file: string): Promise<JsonObject | null> {
  try {
    return (await read(file)).root;
  } catch (error) {
    if (error instanceof LauncherFileError) return null;
    throw error;
  }
}

async function write(file: string, { root, newline }: Contents): Promise<void> {
  const text = JSON.stringify(root, null, 2).replaceAll('\n', newline) + newline;
  try {
    await writeFileAtomic(file, text);
  } catch (error) {
    throw new LauncherFileError('unwritable', file, `Can't write ${file}`, { cause: error });
  }
  // Read it back: a launcher file the app broke would lose every installation.
  await read(file);
}

/** A JSON object the app may change. Numbers kept as their own text are objects too, but frozen ones. */
function isJsonObject(value: unknown): value is JsonObject {
  return isObject(value) && rawJson.isRawJSON?.(value) !== true;
}

function profilesOf(root: JsonObject): JsonObject | null {
  return isJsonObject(root.profiles) ? root.profiles : null;
}

function packProfileIn(root: JsonObject): JsonObject | null {
  const profiles = profilesOf(root);
  const key = profiles === null ? null : findKey(profiles, PACK_PROFILE_KEY);
  const profile = key === null ? null : profiles?.[key];
  return isJsonObject(profile) ? profile : null;
}

/** The key itself, or else the first one that differs only in case, such as "CosmioCraft". */
function findKey(object: JsonObject, key: string): string | null {
  if (Object.hasOwn(object, key)) return key;
  return Object.keys(object).find((k) => k.toLowerCase() === key.toLowerCase()) ?? null;
}

function stringOf(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isFile() === true;
}

function errorCode(error: unknown): unknown {
  return isObject(error) ? error.code : undefined;
}
