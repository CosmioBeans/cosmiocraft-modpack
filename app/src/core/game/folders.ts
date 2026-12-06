// Where Minecraft keeps its files on each system, and where the pack's game folder goes. Every function gets the
// system and the player's folders as arguments, so tests can check any system's rules on any computer.
import { stat } from 'node:fs/promises';
import { posix, win32, type PlatformPath } from 'node:path';
import { isObject, readJsonObject, stringOrNull } from '../files.ts';
import { PACK_NAME } from '../../shared/app.ts';
import type { Platform } from '../../shared/types.ts';

/** The player's own folders, as the system names them. */
export interface UserDirs {
  platform: Platform;
  /** The home folder. */
  home: string;
  /**
   * Where programs keep their data: %APPDATA% on Windows, ~/Library/Application Support on macOS, and
   * $XDG_DATA_HOME or ~/.local/share on Linux.
   */
  appData: string;
}

/** The environment variables the folders depend on. */
export interface FolderEnvironment {
  readonly APPDATA?: string | undefined;
  readonly XDG_DATA_HOME?: string | undefined;
}

/** Windows paths for Windows, POSIX paths for macOS and Linux, whatever computer the code runs on. */
export function pathFor(platform: Platform): PlatformPath {
  return platform === 'windows' ? win32 : posix;
}

export function userDirs(platform: Platform, home: string, env: FolderEnvironment): UserDirs {
  const p = pathFor(platform);
  // An empty or relative value is a broken setting; the system's usual folder is used instead.
  const fromEnv = (value: string | undefined): string | null =>
    value !== undefined && p.isAbsolute(value) ? value : null;
  switch (platform) {
    case 'windows':
      return {
        platform,
        home,
        appData: fromEnv(env.APPDATA) ?? p.join(home, 'AppData', 'Roaming'),
      };
    case 'mac':
      return { platform, home, appData: p.join(home, 'Library', 'Application Support') };
    case 'linux':
      return {
        platform,
        home,
        appData: fromEnv(env.XDG_DATA_HOME) ?? p.join(home, '.local', 'share'),
      };
  }
}

/** The Minecraft Launcher's own folder. SKlauncher 3 uses the same one. */
export function defaultMinecraftDir(dirs: UserDirs): string {
  const p = pathFor(dirs.platform);
  switch (dirs.platform) {
    case 'windows':
      return p.join(dirs.appData, '.minecraft');
    case 'mac':
      return p.join(dirs.home, 'Library', 'Application Support', 'minecraft');
    case 'linux':
      return p.join(dirs.home, '.minecraft');
  }
}

/** The Minecraft folder the app works with: the one the player chose in the settings, or the usual one. */
export function minecraftDir(dirs: UserDirs, chosen: string | null): string {
  return chosen ?? defaultMinecraftDir(dirs);
}

/** The pack's game folder for the Minecraft Launcher and SKlauncher: instances/CosmioCraft in the Minecraft folder. */
export function packInstanceDir(platform: Platform, minecraftDir: string): string {
  return pathFor(platform).join(minecraftDir, 'instances', PACK_NAME);
}

export type GameDirChoice =
  { launcher: 'official' | 'sklauncher' } | { launcher: 'other'; folder: string };

/** Where the pack goes: its own folder for the two launchers the app sets up, the instance for any other. */
export function packGameDir(
  platform: Platform,
  minecraftDir: string,
  choice: GameDirChoice,
): string {
  return choice.launcher === 'other'
    ? normalizeFolder(platform, choice.folder)
    : packInstanceDir(platform, minecraftDir);
}

/**
 * A full path without quotes or a trailing separator. A "mods" folder means the game folder above it, since
 * players often pick the folder they put mods in.
 */
export function normalizeFolder(platform: Platform, dir: string): string {
  const p = pathFor(platform);
  const full = fullPath(platform, unquote(dir));
  return sameName(platform, p.basename(full), 'mods') ? p.dirname(full) : full;
}

/** True if both paths name the same folder. Windows and macOS ignore case in names; Linux doesn't. */
export function samePath(platform: Platform, a: string, b: string): boolean {
  return comparable(platform, a) === comparable(platform, b);
}

/** True if `path` is `folder` or inside it, comparing whole names. */
export function isInside(platform: Platform, path: string, folder: string): boolean {
  const sep = pathFor(platform).sep;
  const inner = comparable(platform, path);
  const outer = comparable(platform, folder);
  return inner === outer || inner.startsWith(outer.endsWith(sep) ? outer : outer + sep);
}

/** What a Prism Launcher or MultiMC instance says about NeoForge: its version, or null if it has none. */
export interface MmcInstance {
  neoForge: string | null;
}

/**
 * For a Prism Launcher or MultiMC instance: what mmc-pack.json next to the game folder says about NeoForge. Null if
 * there is no such file, or it can't be read.
 */
export async function readMmcInstance(
  platform: Platform,
  gameDir: string,
): Promise<MmcInstance | null> {
  const p = pathFor(platform);
  const game = normalizeFolder(platform, gameDir);
  const parent = p.dirname(game);
  if (parent === game) return null;
  const pack = await readJsonObject(p.join(parent, 'mmc-pack.json'));
  if (pack === null) return null;
  const components = Array.isArray(pack.components) ? (pack.components as unknown[]) : [];
  const neoForge = components.find((c) => isObject(c) && c.uid === 'net.neoforged');
  return { neoForge: isObject(neoForge) ? stringOrNull(neoForge.version) : null };
}

export type OtherFolderProblem = 'empty' | 'not-absolute' | 'not-found' | 'not-a-folder';

export type OtherFolderCheck =
  | {
      ok: true;
      /** The game folder the pack goes in. */
      gameDir: string;
      /** What the instance says about NeoForge, when it is a Prism Launcher or MultiMC instance. */
      instance: MmcInstance | null;
    }
  | { ok: false; problem: OtherFolderProblem };

/** Checks the folder the player picked for another launcher's instance. */
export async function checkOtherFolder(
  platform: Platform,
  picked: string,
): Promise<OtherFolderCheck> {
  const p = pathFor(platform);
  const trimmed = unquote(picked);
  if (trimmed === '') return { ok: false, problem: 'empty' };
  if (!p.isAbsolute(trimmed)) return { ok: false, problem: 'not-absolute' };
  // The mods folder doesn't have to exist yet: the folder above it is the one that counts.
  const gameDir = normalizeFolder(platform, trimmed);
  const info = await stat(gameDir).catch(() => null);
  if (info === null) return { ok: false, problem: 'not-found' };
  if (!info.isDirectory()) return { ok: false, problem: 'not-a-folder' };
  return { ok: true, gameDir, instance: await readMmcInstance(platform, gameDir) };
}

function unquote(dir: string): string {
  return dir
    .trim()
    .replace(/^"+|"+$/g, '')
    .trim();
}

function fullPath(platform: Platform, dir: string): string {
  const p = pathFor(platform);
  let full = p.isAbsolute(dir) ? p.normalize(dir) : p.resolve(dir);
  const root = p.parse(full).root;
  while (full.length > root.length && full.endsWith(p.sep)) full = full.slice(0, -1);
  return full;
}

function ignoresCase(platform: Platform): boolean {
  return platform !== 'linux';
}

function sameName(platform: Platform, a: string, b: string): boolean {
  return ignoresCase(platform) ? a.toLowerCase() === b.toLowerCase() : a === b;
}

function comparable(platform: Platform, path: string): string {
  const full = fullPath(platform, path);
  return ignoresCase(platform) ? full.toLowerCase() : full;
}
