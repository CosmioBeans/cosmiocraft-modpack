// Is Minecraft, or a launcher, open? Checked right before anything in a game folder or a launcher file changes: the
// game writes its options.txt over the new one when it quits, and a launcher rewrites its profiles file. Java lets
// a mod jar be replaced under the running game, so this check, not a failing move, is what keeps the game folder
// safe. The app never reads other programs' command lines: antiviruses dislike it, and the game's holds the
// player's login.
//
// How each system is asked:
// - Windows: the game's files are opened with no sharing, which fails while anything has them open. The launchers
//   are found by name in tasklist's list, and SKlauncher, which runs in Java, by its program jar or its log being
//   open.
// - macOS: lsof says which processes have the game's files open; ps names the launchers, and lsof finds a Java
//   process that has an SKlauncher jar open.
// - Linux: /proc says which processes have the game's files open and names the launchers; SKlauncher runs in Java,
//   so it is found by its jar being open.
import { execFile } from 'node:child_process';
import { constants, type Dirent } from 'node:fs';
import { open, readdir, readFile, readlink, realpath, stat } from 'node:fs/promises';
import { join, posix, win32 } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { isObject } from '../files.ts';
import type { UserDirs } from './folders.ts';
import type { Platform } from '../../shared/types.ts';

export type RunState = 'running' | 'closed' | 'unknown';

/** A launcher the app may have to wait for: the two whose profiles file it changes. */
export type OpenLauncher = 'official' | 'sklauncher';

export interface GameCheck {
  /** 'unknown' when the system couldn't say. */
  state: RunState;
  /** The programs that have the game's files open, where the system names them. */
  holders: string[];
}

export interface LauncherCheck {
  open: OpenLauncher[];
  /** False when the list of programs couldn't be read, so a launcher may be open unseen. */
  complete: boolean;
}

export interface CommandResult {
  /** The exit code. */
  code: number;
  stdout: string;
}

/** Runs a program with fixed arguments and no shell. Rejects only if it can't start or doesn't finish. */
export type CommandRunner = (file: string, args: readonly string[]) => Promise<CommandResult>;

/** Reads Linux's /proc. */
export interface ProcReader {
  readdir: (path: string) => Promise<string[]>;
  readlink: (path: string) => Promise<string>;
  readFile: (path: string) => Promise<string>;
}

/** What the checks use from the computer. Tests replace all of it. */
export interface SystemProbe {
  run: CommandRunner;
  proc: ProcReader;
  /** Windows only: true if something has the file open, so that opening it with no sharing fails. */
  heldElsewhere: (file: string) => Promise<boolean>;
  wait: (ms: number) => Promise<void>;
  /** The app's own process, which never counts as the game. */
  ownPid: number;
  /** Windows' own folder, where tasklist.exe is. */
  systemRoot: string;
}

export function createSystemProbe(systemRoot: string | undefined): SystemProbe {
  return {
    run: runCommand,
    proc: {
      readdir: (path) => readdir(path),
      readlink: (path) => readlink(path),
      readFile: (path) => readFile(path, 'utf8'),
    },
    heldElsewhere,
    wait: (ms) => sleep(ms),
    ownPid: process.pid,
    systemRoot: systemRoot ?? 'C:\\Windows',
  };
}

/** Whether the game is running from this game folder. */
export async function checkGame(
  platform: Platform,
  gameDir: string,
  probe: SystemProbe,
): Promise<GameCheck> {
  const files = await gameFiles(gameDir);
  if (files.length === 0) return { state: 'closed', holders: [] };
  switch (platform) {
    case 'windows':
      return await checkGameWindows(files, probe);
    case 'mac':
      return await checkGameMac(files, probe);
    case 'linux':
      return await checkGameLinux(files, probe);
  }
}

/**
 * The process id of the game running from this game folder, on macOS and Linux, which name the processes that have
 * its files open. null on Windows, and when the game isn't running or the system won't say.
 */
export async function findGamePid(
  platform: Platform,
  gameDir: string,
  probe: SystemProbe,
): Promise<number | null> {
  const files = await gameFiles(gameDir);
  if (files.length === 0 || platform === 'windows') return null;
  const targets = await Promise.all(files.map((f) => realpath(f).catch(() => f)));
  if (platform === 'mac') {
    const result = await probe
      .run('/usr/sbin/lsof', ['-w', '-F', 'pc', '--', ...targets])
      .catch(() => null);
    const found = parseLsof(result?.stdout ?? '').find((p) => p.pid !== probe.ownPid);
    return found?.pid ?? null;
  }
  const wanted = new Set(targets);
  const processes = await scanProc(probe);
  return processes?.find((p) => p.files.some((file) => wanted.has(file)))?.pid ?? null;
}

/** The launchers that are open, including SKlauncher hidden in the system tray. */
export async function checkLaunchers(dirs: UserDirs, probe: SystemProbe): Promise<LauncherCheck> {
  switch (dirs.platform) {
    case 'windows':
      return await checkLaunchersWindows(dirs, probe);
    case 'mac':
      return await checkLaunchersMac(probe);
    case 'linux':
      return await checkLaunchersLinux(probe);
  }
}

export type GameOpenProblem = 'game-running' | 'launcher-open' | 'cant-tell';

/** Minecraft or a launcher is open, or the app can't tell. The player closes it and checks again. */
export class GameOpenError extends Error {
  readonly problem: GameOpenProblem;
  /** The launchers that are open, for 'launcher-open'. */
  readonly launchers: OpenLauncher[];

  constructor(problem: GameOpenProblem, message: string, launchers: OpenLauncher[] = []) {
    super(message);
    this.name = 'GameOpenError';
    this.problem = problem;
    this.launchers = launchers;
  }
}

export interface EnsureClosedOptions {
  /** The game folder about to change, or null when only launcher files change. */
  gameDir: string | null;
  /** True when a launcher's profiles file is about to change too. */
  launchers: boolean;
  /** The player has said everything is closed, after the app couldn't tell. */
  acceptUnknown?: boolean;
}

/** Throws a GameOpenError unless the game (in this folder) and, when asked, the launchers are closed. */
export async function ensureClosed(
  dirs: UserDirs,
  options: EnsureClosedOptions,
  probe: SystemProbe,
): Promise<void> {
  const acceptUnknown = options.acceptUnknown === true;
  if (options.gameDir !== null && (await isFolder(options.gameDir))) {
    const game = await checkGame(dirs.platform, options.gameDir, probe);
    if (game.state === 'running') {
      const who = game.holders.length > 0 ? ` (${game.holders.join(', ')})` : '';
      throw new GameOpenError('game-running', `Minecraft is running from ${options.gameDir}${who}`);
    }
    if (game.state === 'unknown' && !acceptUnknown) {
      throw new GameOpenError(
        'cant-tell',
        `Can't tell whether Minecraft is running from ${options.gameDir}`,
      );
    }
  }
  if (!options.launchers) return;
  const launchers = await checkLaunchers(dirs, probe);
  if (launchers.open.length > 0) {
    throw new GameOpenError(
      'launcher-open',
      `A launcher is open: ${launchers.open.join(', ')}`,
      launchers.open,
    );
  }
  if (!launchers.complete && !acceptUnknown) {
    throw new GameOpenError('cant-tell', "Can't tell whether a launcher is open");
  }
}

/**
 * The files the game keeps open while it runs: logs/latest.log and its mod jars (NeoForge keeps every jar open for
 * the whole session). A few jars are enough.
 */
async function gameFiles(gameDir: string): Promise<string[]> {
  const files: string[] = [];
  const log = join(gameDir, 'logs', 'latest.log');
  if (await isFile(log)) files.push(log);
  const mods = join(gameDir, 'mods');
  const entries = await readdir(mods, { withFileTypes: true }).catch((): Dirent[] => []);
  const jars = entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.jar'))
    .map((e) => e.name)
    .sort()
    .slice(0, 5);
  return [...files, ...jars.map((name) => join(mods, name))];
}

// Windows can't always name the program: a game started by the Microsoft Store launcher holds its files through
// the launcher's package, and Windows lists no process for them. Opening with no sharing sees it anyway.
async function checkGameWindows(files: string[], probe: SystemProbe): Promise<GameCheck> {
  for (const file of files) {
    if (await isHeld(file, probe)) return { state: 'running', holders: [] };
  }
  return { state: 'closed', holders: [] };
}

/** A virus scanner can hold a file for a moment, so a file counts only if it is still held after two more tries. */
async function isHeld(file: string, probe: SystemProbe): Promise<boolean> {
  for (let attempt = 1; ; attempt++) {
    if (!(await probe.heldElsewhere(file))) return false;
    if (attempt === 3) return true;
    await probe.wait(200);
  }
}

async function checkGameMac(files: string[], probe: SystemProbe): Promise<GameCheck> {
  const targets = await Promise.all(files.map((f) => realpath(f).catch(() => f)));
  // lsof exits with 1 when no process has the files open, so only its output counts.
  const result = await probe
    .run('/usr/sbin/lsof', ['-w', '-F', 'pc', '--', ...targets])
    .catch(() => null);
  if (result === null) return { state: 'unknown', holders: [] };
  const holders = parseLsof(result.stdout)
    .filter((p) => p.pid !== probe.ownPid)
    .map((p) => p.command);
  return holders.length > 0
    ? { state: 'running', holders: [...new Set(holders)] }
    : { state: 'closed', holders: [] };
}

async function checkGameLinux(files: string[], probe: SystemProbe): Promise<GameCheck> {
  const targets = new Set(await Promise.all(files.map((f) => realpath(f).catch(() => f))));
  const processes = await scanProc(probe);
  if (processes === null) return { state: 'unknown', holders: [] };
  const holders = processes
    .filter((p) => p.files.some((file) => targets.has(file)))
    .map((p) => p.name);
  return holders.length > 0
    ? { state: 'running', holders: [...new Set(holders)] }
    : { state: 'closed', holders: [] };
}

/**
 * MinecraftLauncher.exe is the older standalone launcher, Minecraft.exe the Microsoft Store one (its package starts
 * it through GameLaunchHelper.exe, which every Xbox PC game has, so that one isn't listed). Bedrock is
 * Minecraft.Windows.exe, so it isn't taken for the launcher.
 */
const WINDOWS_LAUNCHERS: ReadonlyMap<string, OpenLauncher> = new Map([
  ['minecraftlauncher.exe', 'official'],
  ['minecraft.exe', 'official'],
]);

/** SKlauncher.exe, and a downloaded copy under a name such as "SKlauncher-3.2.18.exe". */
const WINDOWS_SKLAUNCHER = /^sklauncher.*\.exe$/;

/** SKlauncher 3's log: in the Minecraft folder, which is under %APPDATA% for SKlauncher. */
const SKLAUNCHER_LOG = ['.minecraft', 'sklauncher', 'sklauncher_logs.txt'];

async function checkLaunchersWindows(dirs: UserDirs, probe: SystemProbe): Promise<LauncherCheck> {
  const open = new Set<OpenLauncher>();
  // tasklist prints names and ids only, never command lines.
  const tasklist = win32.join(probe.systemRoot, 'System32', 'tasklist.exe');
  const result = await probe.run(tasklist, ['/FO', 'CSV', '/NH']).catch(() => null);
  const complete = result !== null && result.code === 0;
  if (complete) {
    for (const line of result.stdout.split(/\r?\n/)) {
      const name = /^"([^"]*)","\d+"/.exec(line.trim())?.[1]?.toLowerCase();
      if (name === undefined) continue;
      const launcher = WINDOWS_LAUNCHERS.get(name);
      if (launcher !== undefined) open.add(launcher);
      if (WINDOWS_SKLAUNCHER.test(name)) open.add('sklauncher');
    }
  }
  // SKlauncher's setup runs it in its own Java, which keeps the program jar open while it sits in the system tray.
  // A jar the player downloaded can be in any folder; its log is always in the same one.
  if (!open.has('sklauncher')) {
    const jars = await sklauncherJars(join(dirs.appData, 'sklauncher'));
    const log = join(dirs.appData, ...SKLAUNCHER_LOG);
    for (const file of (await isFile(log)) ? [...jars, log] : jars) {
      if (await isHeld(file, probe)) {
        open.add('sklauncher');
        break;
      }
    }
  }
  return { open: [...open], complete };
}

/**
 * The Minecraft Launcher on macOS is Minecraft.app, whose program and helpers all run from inside the app. The
 * game itself runs Java from the Minecraft folder, so it isn't taken for the launcher.
 */
const MAC_OFFICIAL = /\/Minecraft( Launcher)?\.app\//i;
const MAC_SKLAUNCHER = /\/SKlauncher\.app\//i;

async function checkLaunchersMac(probe: SystemProbe): Promise<LauncherCheck> {
  const open = new Set<OpenLauncher>();
  // comm is the program's path, without its arguments.
  const ps = await probe.run('/bin/ps', ['-A', '-o', 'pid=', '-o', 'comm=']).catch(() => null);
  const complete = ps !== null && ps.code === 0;
  if (complete) {
    for (const line of ps.stdout.split('\n')) {
      const match = /^\s*(\d+)\s+(.+)$/.exec(line);
      const program = match?.[2]?.trim();
      if (program === undefined || Number(match?.[1]) === probe.ownPid) continue;
      if (MAC_OFFICIAL.test(program)) open.add('official');
      if (MAC_SKLAUNCHER.test(program) || posix.basename(program).toLowerCase() === 'sklauncher') {
        open.add('sklauncher');
      }
    }
  }
  if (!open.has('sklauncher')) {
    // SKlauncher's jar, run with the player's own Java.
    const lsof = await probe
      .run('/usr/sbin/lsof', ['-w', '-F', 'pn', '-c', 'java'])
      .catch(() => null);
    const names = (lsof?.stdout ?? '').split('\n').filter((l) => l.startsWith('n'));
    if (names.some((l) => isSklauncherJar(l.slice(1)))) open.add('sklauncher');
  }
  return { open: [...open], complete };
}

/** Linux keeps 15 characters of a program's name in /proc: "minecraft-launc". */
const LINUX_OFFICIAL = 'minecraft-launcher';

async function checkLaunchersLinux(probe: SystemProbe): Promise<LauncherCheck> {
  const processes = await scanProc(probe);
  if (processes === null) return { open: [], complete: false };
  const open = new Set<OpenLauncher>();
  for (const p of processes) {
    const program = p.program === null ? null : posix.basename(p.program);
    if (program === LINUX_OFFICIAL || p.name === LINUX_OFFICIAL.slice(0, 15)) open.add('official');
    if (p.name.toLowerCase() === 'sklauncher' || p.files.some(isSklauncherJar)) {
      open.add('sklauncher');
    }
  }
  return { open: [...open], complete: true };
}

/** SKlauncher.jar, SKlauncher-3.2.jar, sklauncher-fx.jar and the like. */
function isSklauncherJar(path: string): boolean {
  return /^sklauncher[^/\\]*\.jar$/i.test(posix.basename(win32.basename(path)));
}

async function sklauncherJars(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true }).catch((): Dirent[] => []);
  return entries
    .filter((e) => e.isFile() && isSklauncherJar(e.name))
    .map((e) => join(folder, e.name));
}

/** A process in /proc: its short name, its program when it is the player's own, and the files it has open. */
interface ProcProcess {
  pid: number;
  name: string;
  program: string | null;
  files: string[];
}

/**
 * Every process in /proc, or null if /proc can't be read. Only the player's own processes show their program and
 * open files, which is where the game and the launchers run.
 */
async function scanProc(probe: SystemProbe): Promise<ProcProcess[] | null> {
  const { proc } = probe;
  let entries: string[];
  try {
    entries = await proc.readdir('/proc');
  } catch {
    return null;
  }
  const pids = entries.filter((e) => /^\d+$/.test(e) && Number(e) !== probe.ownPid);
  const found = await Promise.all(
    pids.map(async (pid): Promise<ProcProcess | null> => {
      const dir = posix.join('/proc', pid);
      // A process that has ended since the list was read is skipped.
      const name = await proc.readFile(posix.join(dir, 'comm')).catch(() => null);
      if (name === null) return null;
      const program = await proc.readlink(posix.join(dir, 'exe')).catch(() => null);
      const fds = await proc.readdir(posix.join(dir, 'fd')).catch((): string[] => []);
      const files = await Promise.all(
        fds.map((fd) => proc.readlink(posix.join(dir, 'fd', fd)).catch(() => '')),
      );
      return { pid: Number(pid), name: name.trim(), program, files: files.filter((f) => f !== '') };
    }),
  );
  return found.filter((p) => p !== null);
}

/** lsof's field output: a "p" line with the process id, then a "c" line with its name. */
function parseLsof(stdout: string): { pid: number; command: string }[] {
  const found: { pid: number; command: string }[] = [];
  let pid: number | null = null;
  for (const line of stdout.split('\n')) {
    if (line.startsWith('p')) {
      pid = Number(line.slice(1));
    } else if (line.startsWith('c') && pid !== null && Number.isInteger(pid)) {
      found.push({ pid, command: line.slice(1) });
      pid = null;
    }
  }
  return found;
}

// libuv's UV_FS_O_EXLOCK, which Node doesn't name: on Windows it opens a file with no sharing at all.
const WINDOWS_NO_SHARING = 0x10000000;

/** Windows only. Node opens files with full sharing, so its own reads never count here. */
async function heldElsewhere(file: string): Promise<boolean> {
  try {
    const handle = await open(file, constants.O_RDONLY | WINDOWS_NO_SHARING);
    await handle.close();
    return false;
  } catch (error) {
    // EBUSY is a sharing violation. A file that is gone or can't be read is nothing the game holds.
    return isObject(error) && error.code === 'EBUSY';
  }
}

function runCommand(file: string, args: readonly string[]): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    // windowsHide: tasklist is a console program, and its output is read here, so no console window is shown.
    execFile(
      file,
      args,
      { encoding: 'utf8', timeout: 15_000, maxBuffer: 32 * 1024 * 1024, windowsHide: true },
      (error, stdout) => {
        if (error === null) resolve({ code: 0, stdout });
        else if (typeof error.code === 'number' && error.killed !== true) {
          resolve({ code: error.code, stdout });
        } else reject(new Error(`${file} didn't run`, { cause: error }));
      },
    );
  });
}

async function isFile(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isFile() === true;
}

async function isFolder(path: string): Promise<boolean> {
  return (await stat(path).catch(() => null))?.isDirectory() === true;
}
