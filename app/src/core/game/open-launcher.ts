// Starting the launcher the pack is installed in, from the Home page. Each launcher is started the way the system
// itself starts it: by the program file where its setup puts it, or, for the Microsoft Store launcher, by the
// name Windows knows the app by. A launcher the app can't find is not started; Home then says how to start it.
//
// How each launcher is found:
// - Windows, the Minecraft Launcher from the Microsoft Store: its package's data folder in %LOCALAPPDATA%\Packages.
//   Explorer starts it by its name in the Apps folder, as the Start menu does.
// - Windows, the older Minecraft Launcher: MinecraftLauncher.exe in "Minecraft Launcher" under Program Files.
// - Windows, SKlauncher 3: SKlauncher.exe in %APPDATA%\sklauncher, where its setup puts it.
// - macOS, the Minecraft Launcher: Minecraft.app in /Applications or the player's own Applications folder.
// - Linux, the Minecraft Launcher: minecraft-launcher in one of the folders of $PATH.
// SKlauncher on macOS and Linux is a jar run with the player's own Java, and other launchers keep instances of their
// own: the app starts neither.
import { spawn } from 'node:child_process';
import { readdir, stat } from 'node:fs/promises';
import { pathFor, type UserDirs } from './folders.ts';
import { LauncherProfiles } from './profiles.ts';
import { checkLaunchers, type OpenLauncher, type SystemProbe } from './running.ts';
import type { Log } from '../log.ts';
import type { LauncherId } from '../../shared/types.ts';

/** The Microsoft Store launcher's package, and the app in it, as its manifest names them. */
export const STORE_LAUNCHER_PACKAGE = 'Microsoft.4297127D64EC6_8wekyb3d8bbwe';
export const STORE_LAUNCHER_APP = `${STORE_LAUNCHER_PACKAGE}!Minecraft`;

/** Where the launchers' programs are looked for, beyond the player's own folders. */
export interface LauncherPlaces {
  /** Windows: %LOCALAPPDATA%, where the Microsoft Store keeps each app's data. null on other systems. */
  localAppData: string | null;
  /** Windows: the folders programs are installed in (%ProgramFiles(x86)%, %ProgramFiles%). */
  programFiles: string[];
  /** Windows' own folder, where explorer.exe is. */
  systemRoot: string;
  /** Linux: the folders of $PATH. */
  path: string[];
}

/** The environment variables the places come from. */
export interface LauncherEnvironment {
  readonly LOCALAPPDATA?: string | undefined;
  readonly 'ProgramFiles(x86)'?: string | undefined;
  readonly ProgramFiles?: string | undefined;
  readonly SystemRoot?: string | undefined;
  readonly PATH?: string | undefined;
}

export function launcherPlaces(dirs: UserDirs, env: LauncherEnvironment): LauncherPlaces {
  const windows = dirs.platform === 'windows';
  const set = (value: string | undefined) => value !== undefined && value.trim() !== '';
  return {
    localAppData: windows && set(env.LOCALAPPDATA) ? (env.LOCALAPPDATA ?? null) : null,
    programFiles: windows
      ? [env['ProgramFiles(x86)'], env.ProgramFiles].filter(
          (folder): folder is string => folder !== undefined && set(folder),
        )
      : [],
    systemRoot: set(env.SystemRoot) ? (env.SystemRoot ?? 'C:\\Windows') : 'C:\\Windows',
    path:
      dirs.platform === 'linux'
        ? (env.PATH ?? '').split(':').filter((folder) => folder !== '')
        : [],
  };
}

/** What the search reads from the disk. Tests replace it. */
export interface DiskLook {
  /** What is at a path, or null when nothing is. */
  kind: (path: string) => Promise<'file' | 'folder' | null>;
  /** The names of the files in a folder; none when it can't be read. */
  files: (folder: string) => Promise<string[]>;
}

export const diskLook: DiskLook = {
  kind: async (path) => {
    const found = await stat(path).catch(() => null);
    return found === null ? null : found.isDirectory() ? 'folder' : found.isFile() ? 'file' : null;
  },
  files: async (folder) => {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
    return entries.filter((e) => e.isFile()).map((e) => e.name);
  },
};

/** A program and its arguments: what starts a launcher. */
export interface LauncherStart {
  file: string;
  args: string[];
}

/** Starts a program that keeps running after the app closes. Rejects if it can't be started. */
export type StartProgram = (file: string, args: readonly string[]) => Promise<void>;

/**
 * How the launcher the pack is installed in is started on this computer, or null when the app can't start it: the
 * launcher isn't where its setup puts it, or it is one the app doesn't start.
 */
export async function findLauncherStart(
  dirs: UserDirs,
  launcher: LauncherId | null,
  places: LauncherPlaces,
  disk: DiskLook = diskLook,
): Promise<LauncherStart | null> {
  const p = pathFor(dirs.platform);
  const isFile = async (path: string) => (await disk.kind(path)) === 'file';
  const isFolder = async (path: string) => (await disk.kind(path)) === 'folder';
  // An install from before the record named its launcher is one the Minecraft Launcher plays.
  const id = launcher ?? 'official';
  if (id === 'other') return null;

  if (dirs.platform === 'windows') {
    if (id === 'sklauncher') {
      // Found by its name whatever its capitals, as Windows itself finds it.
      const folder = p.join(dirs.appData, 'sklauncher');
      const name = (await disk.files(folder)).find((n) => n.toLowerCase() === 'sklauncher.exe');
      return name === undefined ? null : { file: p.join(folder, name), args: [] };
    }
    if (
      places.localAppData !== null &&
      (await isFolder(p.join(places.localAppData, 'Packages', STORE_LAUNCHER_PACKAGE)))
    ) {
      return {
        file: p.join(places.systemRoot, 'explorer.exe'),
        args: [`shell:AppsFolder\\${STORE_LAUNCHER_APP}`],
      };
    }
    for (const folder of places.programFiles) {
      const program = p.join(folder, 'Minecraft Launcher', 'MinecraftLauncher.exe');
      if (await isFile(program)) return { file: program, args: [] };
    }
    return null;
  }

  if (id === 'sklauncher') return null;

  if (dirs.platform === 'mac') {
    for (const folder of ['/Applications', p.join(dirs.home, 'Applications')]) {
      const app = p.join(folder, 'Minecraft.app');
      if (await isFolder(app)) return { file: '/usr/bin/open', args: ['-a', app] };
    }
    return null;
  }

  for (const folder of places.path) {
    const program = p.join(folder, 'minecraft-launcher');
    if (await isFile(program)) return { file: program, args: [] };
  }
  return null;
}

/** How long the app waits to see the launcher it started, and how often it looks. */
export const SEEN_WITHIN_MS = 20_000;
const LOOK_EVERY_MS = 500;

/** The launcher was started and didn't appear among the running programs in time. */
export class LauncherNotSeenError extends Error {
  constructor(file: string) {
    super(`${file} was started, but no launcher appeared`);
    this.name = 'LauncherNotSeenError';
  }
}

export interface OpenLauncherParts {
  dirs: UserDirs;
  /** The Minecraft folder, where the launcher keeps its list of installations. */
  minecraftDir: string;
  launcher: LauncherId | null;
  start: LauncherStart;
  startProgram: StartProgram;
  probe: SystemProbe;
  log: Log;
  now: Date;
}

/**
 * Starts the launcher, with the pack's installation marked as the last one used, so that the launcher shows it
 * selected. The mark is made only while no launcher is open: an open launcher writes its list of installations
 * over when it closes. A launcher that is already open is started again all the same, which brings its window to
 * the front. Throws LauncherNotSeenError when the launcher doesn't appear among the running programs.
 */
export async function openLauncher(parts: OpenLauncherParts): Promise<void> {
  const { dirs, probe, log, start } = parts;
  const wanted: OpenLauncher = parts.launcher === 'sklauncher' ? 'sklauncher' : 'official';
  const before = await checkLaunchers(dirs, probe);

  if (before.complete && before.open.length === 0) {
    try {
      const marked = await new LauncherProfiles(dirs.platform, parts.minecraftDir).markPackUsed(
        parts.now,
      );
      if (!marked) log.info("The launcher's list has no CosmioCraft installation to select");
    } catch (error) {
      // The launcher still opens; the player selects the installation there.
      log.warn("Couldn't mark the CosmioCraft installation as the last one used", error);
    }
  }

  await parts.startProgram(start.file, start.args);
  // Where the system can't list its programs, the start itself is all the app knows.
  if (!before.complete || before.open.includes(wanted)) return;
  for (let waited = 0; waited < SEEN_WITHIN_MS; waited += LOOK_EVERY_MS) {
    await probe.wait(LOOK_EVERY_MS);
    const now = await checkLaunchers(dirs, probe);
    if (!now.complete || now.open.includes(wanted)) return;
  }
  throw new LauncherNotSeenError(start.file);
}

/**
 * Starts a program of its own, apart from the app: it keeps running when the app closes, and its output goes
 * nowhere. Resolves once the system has started it.
 */
export const startDetached: StartProgram = (file, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(file, [...args], { detached: true, stdio: 'ignore' });
    child.once('error', (error) => {
      reject(new Error(`${file} didn't start`, { cause: error }));
    });
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
