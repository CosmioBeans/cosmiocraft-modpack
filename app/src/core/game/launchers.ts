// Which launchers are on this computer, and where the pack is already installed, if anywhere. The app finds an
// install made by the PowerShell menu, the earlier Windows app or by hand, and looks after it where it is.
import type { Dirent } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, win32 } from 'node:path';
import { readJsonObject, stringOrNull } from '../files.ts';
import { readInstalledPack } from '../pack/installed.ts';
import { normalizeFolder, packInstanceDir, pathFor, samePath, type UserDirs } from './folders.ts';
import { LauncherProfiles } from './profiles.ts';
import { LAUNCHER_IDS, type LauncherId, type Platform } from '../../shared/types.ts';

/** Launchers with instances of their own, which the player may pick from for "another launcher". */
export type OtherLauncher = 'prism' | 'curseforge' | 'modrinth' | 'sklauncher4';

/** Where a launcher with instances of its own keeps them. */
export interface InstanceRoot {
  launcher: OtherLauncher;
  folder: string;
}

/**
 * Folders only SKlauncher 3 makes. It shares the Minecraft folder and keeps its own settings and log in the
 * "sklauncher" folder there; its Windows setup puts the program in %APPDATA%\sklauncher.
 */
export function sklauncherFolders(dirs: UserDirs, minecraftDir: string): string[] {
  const p = pathFor(dirs.platform);
  const folders = [p.join(minecraftDir, 'sklauncher')];
  if (dirs.platform === 'windows') folders.push(p.join(dirs.appData, 'sklauncher'));
  return folders;
}

/**
 * Where launchers with instances of their own keep them on this system. SKlauncher 4's folders are the ones its
 * documentation names for each system.
 */
export function instanceRoots(dirs: UserDirs): InstanceRoot[] {
  const p = pathFor(dirs.platform);
  const { home, appData } = dirs;
  const prism = [p.join(appData, 'PrismLauncher', 'instances')];
  if (dirs.platform === 'linux') {
    // The Flatpak build keeps its data inside its own sandbox folder.
    prism.push(
      p.join(
        home,
        '.var',
        'app',
        'org.prismlauncher.PrismLauncher',
        'data',
        'PrismLauncher',
        'instances',
      ),
    );
  }
  const curseforge =
    dirs.platform === 'mac'
      ? p.join(home, 'Documents', 'curseforge', 'minecraft', 'Instances')
      : p.join(home, 'curseforge', 'minecraft', 'Instances');
  const sklauncher4 =
    dirs.platform === 'windows'
      ? p.join(appData, '.sklauncher', 'instances')
      : dirs.platform === 'mac'
        ? p.join(appData, 'sklauncher', 'instances')
        : p.join(home, '.sklauncher', 'instances');
  return [
    ...prism.map((folder) => ({ launcher: 'prism' as const, folder })),
    { launcher: 'curseforge', folder: curseforge },
    { launcher: 'modrinth', folder: p.join(appData, 'ModrinthApp', 'profiles') },
    { launcher: 'sklauncher4', folder: sklauncher4 },
  ];
}

/** The two launchers the app sets up itself, and whether each is on this computer. */
export interface FoundLaunchers {
  /** A profiles file is in the Minecraft folder. SKlauncher 3 uses the same file, so it may have made it. */
  official: boolean;
  sklauncher: boolean;
}

export async function findLaunchers(dirs: UserDirs, minecraftDir: string): Promise<FoundLaunchers> {
  const [official, sklauncher] = await Promise.all([
    new LauncherProfiles(dirs.platform, minecraftDir).anyExists(),
    Promise.all(sklauncherFolders(dirs, minecraftDir).map(isFolder)).then((found) =>
      found.includes(true),
    ),
  ]);
  return { official, sklauncher };
}

/** An instance another launcher made, offered when the player plays the pack there. */
export interface OtherInstance {
  launcher: OtherLauncher;
  name: string;
  gameDir: string;
}

export async function findOtherInstances(dirs: UserDirs): Promise<OtherInstance[]> {
  const found: OtherInstance[] = [];
  for (const { launcher, folder } of instanceRoots(dirs)) {
    for (const dir of await subFolders(folder)) {
      // A Prism Launcher folder without instance.cfg is something else, such as its _MMC_TEMP folder.
      if (launcher === 'prism' && !(await isFile(join(dir, 'instance.cfg')))) continue;
      found.push({ launcher, name: basename(dir), gameDir: await instanceGameDir(launcher, dir) });
    }
  }
  return found;
}

/**
 * Key names only the pack's mods add. An options.txt with at least 4 of them is in a folder the pack was played
 * in.
 */
export const PACK_MARKERS: readonly string[] = [
  'key_key.pingwheel.',
  'key_gui.xaero_pac_',
  'key_key.sophisticatedbackpacks.',
  'key_key.cataclysm.',
  'key_key.simplyswords.',
  'key_key.deeperdarker.',
  'key_key.aether.',
];

/** The pack has been played in this folder: its options.txt has at least 4 of the pack's key names. */
export async function looksLikePackFolder(dir: string): Promise<boolean> {
  let text: string;
  try {
    text = await readFile(join(dir, 'options.txt'), 'utf8');
  } catch {
    return false;
  }
  return PACK_MARKERS.filter((marker) => text.includes(marker)).length >= 4;
}

/** Every folder on this computer where the pack has been played, in the places launchers keep game folders. */
export async function findPlayedFolders(dirs: UserDirs, minecraftDir: string): Promise<string[]> {
  const { platform } = dirs;
  const candidates = [
    minecraftDir,
    packInstanceDir(platform, minecraftDir),
    ...(await new LauncherProfiles(platform, minecraftDir).gameDirs()),
  ];
  const parents = [
    minecraftDir,
    join(minecraftDir, 'instances'),
    ...instanceRoots(dirs).map((root) => root.folder),
  ];
  for (const parent of parents) {
    for (const dir of await subFolders(parent)) {
      // Prism Launcher and some others keep the game folder one level down.
      candidates.push(dir, join(dir, 'minecraft'), join(dir, '.minecraft'));
    }
  }

  const found: string[] = [];
  for (const candidate of candidates) {
    if (!(await isFolder(candidate)) || !(await looksLikePackFolder(candidate))) continue;
    const full = normalizeFolder(platform, candidate);
    if (!found.some((dir) => samePath(platform, dir, full))) found.push(full);
  }
  return found;
}

/** What the PowerShell menu remembered: its state.json, which only Windows has. */
export interface OldMenuState {
  gameDir: string | null;
  launcher: LauncherId | null;
}

export function oldMenuStateFile(localAppData: string): string {
  return win32.join(localAppData, 'CosmioCraft', 'state.json');
}

/** The menu's state, or null if there is none. The file is only read. */
export async function readOldMenuState(file: string): Promise<OldMenuState | null> {
  const state = await readJsonObject(file);
  if (state === null) return null;
  return {
    gameDir: stringOrNull(state.gameDir),
    launcher: LAUNCHER_IDS.find((l) => l === state.launcher) ?? null,
  };
}

/** How an existing install was found, for the log. */
export type FoundBy = 'settings' | 'old-menu' | 'launcher-profile' | 'pack-instance' | 'played';

export type ExistingInstall =
  | {
      found: 'one';
      gameDir: string;
      launcher: LauncherId;
      /** The pack version cosmiocraft-installer.json records, if any. */
      packVersion: string | null;
      foundBy: FoundBy;
    }
  /** The pack was played in several folders and it isn't clear which one is current: the player picks. */
  | { found: 'several'; choices: string[] }
  | { found: 'none' };

export interface FindExistingOptions {
  dirs: UserDirs;
  minecraftDir: string;
  /** The game folder in the app's settings. */
  settingsGameDir: string | null;
  oldMenu: OldMenuState | null;
}

/**
 * Where the pack is already installed. It tries in order: the app's settings, the PowerShell menu's state, the
 * launcher installation's game folder, the pack's own folder in the Minecraft folder, then every folder the pack
 * was played in.
 */
export async function findExistingInstall(options: FindExistingOptions): Promise<ExistingInstall> {
  const { dirs, minecraftDir, settingsGameDir, oldMenu } = options;
  const { platform } = dirs;
  const tries: [string | null, FoundBy][] = [
    [settingsGameDir, 'settings'],
    [oldMenu?.gameDir ?? null, 'old-menu'],
    [await new LauncherProfiles(platform, minecraftDir).packGameDir(), 'launcher-profile'],
    [packInstanceDir(platform, minecraftDir), 'pack-instance'],
  ];
  const fromOldMenu = oldMenu?.launcher ?? null;

  for (const [dir, foundBy] of tries) {
    if (dir === null || dir.trim() === '') continue;
    const full = normalizeFolder(platform, dir);
    if (await isPackFolder(full)) {
      return await describe(platform, full, foundBy, fromOldMenu, minecraftDir);
    }
  }

  const played = await findPlayedFolders(dirs, minecraftDir);
  const [only] = played;
  if (played.length === 1 && only !== undefined) {
    return await describe(platform, only, 'played', fromOldMenu, minecraftDir);
  }
  if (played.length > 1) return { found: 'several', choices: played };
  return { found: 'none' };
}

/**
 * The launcher a game folder is played with: what the menu remembered, else what the pack's record says, else the
 * Minecraft Launcher for the pack's own folder and another launcher for any other.
 */
export async function guessLauncher(
  platform: Platform,
  gameDir: string,
  minecraftDir: string,
  fromOldMenu: LauncherId | null,
): Promise<LauncherId> {
  if (fromOldMenu !== null) return fromOldMenu;
  const recorded = (await readInstalledPack(gameDir))?.launcher ?? null;
  if (recorded !== null) return recorded;
  return samePath(platform, gameDir, packInstanceDir(platform, minecraftDir))
    ? 'official'
    : 'other';
}

async function describe(
  platform: Platform,
  gameDir: string,
  foundBy: FoundBy,
  fromOldMenu: LauncherId | null,
  minecraftDir: string,
): Promise<ExistingInstall> {
  return {
    found: 'one',
    gameDir,
    launcher: await guessLauncher(platform, gameDir, minecraftDir, fromOldMenu),
    packVersion: (await readInstalledPack(gameDir))?.version ?? null,
    foundBy,
  };
}

/** A folder with the pack's record of its mods, or with its keys in options.txt. */
async function isPackFolder(dir: string): Promise<boolean> {
  if (!(await isFolder(dir))) return false;
  if ((await readInstalledPack(dir)) !== null) return true;
  return await looksLikePackFolder(dir);
}

/** The game folder inside an instance: Prism Launcher's is "minecraft" (".minecraft" in older ones). */
async function instanceGameDir(launcher: OtherLauncher, dir: string): Promise<string> {
  if (launcher !== 'prism' && launcher !== 'sklauncher4') return dir;
  for (const name of ['minecraft', '.minecraft']) {
    if (await isFolder(join(dir, name))) return join(dir, name);
  }
  // A Prism Launcher instance makes its "minecraft" folder on its first start.
  return launcher === 'prism' ? join(dir, 'minecraft') : dir;
}

async function subFolders(parent: string): Promise<string[]> {
  const entries = await readdir(parent, { withFileTypes: true }).catch((): Dirent[] => []);
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((name) => join(parent, name));
}

async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() === true;
}

async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isFile() === true;
}
