// Java 21, which NeoForge's installer needs. The Minecraft Launcher's own Java comes first, then installed Java
// (JAVA_HOME, PATH, the usual folders of each system), then a copy the app downloaded itself. A Java whose
// "release" file or launcher folder names another version is skipped without running it; any other is asked its
// version with "java -version", which also shows it runs on this computer. When there is none, the app downloads
// Eclipse Temurin's Java 21 from api.adoptium.net into its own data folder, only after the player agrees: in Set up,
// or with a clean reinstall.
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import type { Dirent } from 'node:fs';
import { mkdir, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { extractTarGz } from '../archive/tar.ts';
import { extractZip } from '../archive/zip.ts';
import { isObject, renameWithRetry } from '../files.ts';
import { defaultMinecraftDir, pathFor, type UserDirs } from '../game/folders.ts';
import { isAllowedUrl, type Http } from '../http.ts';
import type { Log } from '../log.ts';
import { isSafeFileName } from '../pack/data.ts';
import { fileSize } from './hash.ts';
import type { Platform } from '../../shared/types.ts';

/** The Java version NeoForge's installer for Minecraft 1.21.1 needs. */
export const JAVA_MAJOR = 21;

/** Where a Java was found, for the log. */
export type JavaSource = 'launcher' | 'java-home' | 'path' | 'system' | 'app';

export interface JavaInstall {
  /** The Java folder, with bin/java in it. */
  home: string;
  /** The java program. */
  exe: string;
  major: number;
  source: JavaSource;
}

/** A folder to look for Java in: it, or a folder at most `depth` levels below it, has bin/java. */
export interface JavaPlace {
  folder: string;
  depth: number;
  source: JavaSource;
}

/** The environment variables the search reads. Pass process.env itself: on Windows it ignores case. */
export interface JavaEnvironment {
  readonly JAVA_HOME?: string | undefined;
  readonly PATH?: string | undefined;
  readonly Path?: string | undefined;
  readonly LOCALAPPDATA?: string | undefined;
  readonly ProgramFiles?: string | undefined;
  readonly 'ProgramFiles(x86)'?: string | undefined;
}

/** Runs java with fixed arguments and no shell, and gives its output (java -version writes to stderr). */
export type RunJava = (exe: string, args: readonly string[]) => Promise<string>;

export const runJava: RunJava = (exe, args) =>
  new Promise((resolve, reject) => {
    // windowsHide: java.exe is a console program, and its output is read here, so no console window is shown.
    execFile(
      exe,
      args,
      { encoding: 'utf8', timeout: 15_000, maxBuffer: 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        if (error === null) resolve(`${stderr}${stdout}`);
        else reject(new Error(`${exe} didn't run`, { cause: error }));
      },
    );
  });

export function javaExeName(platform: Platform): string {
  return platform === 'windows' ? 'java.exe' : 'java';
}

/** "21.0.5" is 21, "1.8.0_392" is 8, "17-ea" is 17. */
export function parseJavaMajor(version: string): number | null {
  const match = /^(\d+)(?:\.(\d+))?/.exec(version.trim());
  if (match === null) return null;
  const major = Number(match[1]);
  return major === 1 && match[2] !== undefined ? Number(match[2]) : major;
}

/** The major version in what "java -version" prints, such as 'openjdk version "21.0.5" 2024-10-15'. */
export function parseJavaVersionOutput(output: string): number | null {
  const match = /version "([^"]+)"/.exec(output);
  return match?.[1] === undefined ? null : parseJavaMajor(match[1]);
}

/** The Minecraft Launcher names its Java folders after the Java they hold. */
const LAUNCHER_RUNTIMES: readonly (readonly [string, number])[] = [
  ['java-runtime-delta', 21],
  ['java-runtime-gamma', 17],
  ['java-runtime-beta', 17],
  ['java-runtime-alpha', 16],
  ['jre-legacy', 8],
];

/** The Java version a folder says it holds, without running anything, or null if it doesn't say. */
export async function readJavaMajor(home: string): Promise<number | null> {
  const release = await readFile(join(home, 'release'), 'utf8').catch(() => null);
  const version = release === null ? null : /^JAVA_VERSION="?([^"\s]+)"?/m.exec(release)?.[1];
  if (version !== undefined && version !== null) return parseJavaMajor(version);
  const path = home.toLowerCase();
  return LAUNCHER_RUNTIMES.find(([name]) => path.includes(name))?.[1] ?? null;
}

/** Asks a java program its version. null if it doesn't run or doesn't say. */
export async function askJavaMajor(run: RunJava, exe: string): Promise<number | null> {
  try {
    return parseJavaVersionOutput(await run(exe, ['-version']));
  } catch {
    return null;
  }
}

/** Where to look on each system, in order. */
export function javaPlaces(
  dirs: UserDirs,
  minecraftDir: string,
  appJavaDir: string,
  env: JavaEnvironment,
): JavaPlace[] {
  const p = pathFor(dirs.platform);
  const absolute = (value: string | undefined): string | null => {
    const path = value?.trim().replace(/^"+|"+$/g, '');
    return path !== undefined && path !== '' && p.isAbsolute(path) ? path : null;
  };
  const places: JavaPlace[] = [];
  const add = (folder: string | null, depth: number, source: JavaSource) => {
    if (folder !== null) places.push({ folder, depth, source });
  };
  const { home } = dirs;

  // The launchers' own Java. Under "runtime" a Java folder is a few levels down, deepest in macOS's jre.bundle.
  add(p.join(minecraftDir, 'runtime'), 6, 'launcher');
  const usual = defaultMinecraftDir(dirs);
  if (usual !== minecraftDir) add(p.join(usual, 'runtime'), 6, 'launcher');
  if (dirs.platform === 'windows') {
    const local = absolute(env.LOCALAPPDATA) ?? p.join(home, 'AppData', 'Local');
    const store = p.join(local, 'Packages', 'Microsoft.4297127D64EC6_8wekyb3d8bbwe');
    add(p.join(store, 'LocalCache', 'Local', 'runtime'), 6, 'launcher');
    const x86 = absolute(env['ProgramFiles(x86)']);
    if (x86 !== null) add(p.join(x86, 'Minecraft Launcher', 'runtime'), 6, 'launcher');
    add(p.join(dirs.appData, 'sklauncher'), 5, 'launcher');
  }
  if (dirs.platform === 'linux') {
    add(
      p.join(home, '.var', 'app', 'com.mojang.Minecraft', '.minecraft', 'runtime'),
      6,
      'launcher',
    );
  }

  add(absolute(env.JAVA_HOME), 0, 'java-home');

  // PATH lists bin folders; the Java folder is the one above. macOS's /usr/bin/java only offers to install Java.
  const separator = dirs.platform === 'windows' ? ';' : ':';
  for (const entry of (env.PATH ?? env.Path ?? '').split(separator)) {
    const bin = absolute(entry);
    if (bin === null || p.basename(bin).toLowerCase() !== 'bin') continue;
    if (dirs.platform === 'mac' && p.normalize(bin) === '/usr/bin') continue;
    add(p.dirname(bin), 0, 'path');
  }

  switch (dirs.platform) {
    case 'windows':
      for (const programFiles of [absolute(env.ProgramFiles), absolute(env['ProgramFiles(x86)'])]) {
        if (programFiles === null) continue;
        for (const vendor of WINDOWS_VENDORS) add(p.join(programFiles, vendor), 2, 'system');
      }
      add(p.join(home, '.jdks'), 1, 'system');
      break;
    case 'mac':
      add('/Library/Java/JavaVirtualMachines', 3, 'system');
      add(p.join(home, 'Library', 'Java', 'JavaVirtualMachines'), 3, 'system');
      for (const brew of ['/opt/homebrew/opt', '/usr/local/opt']) {
        add(p.join(brew, 'openjdk@21'), 4, 'system');
        add(p.join(brew, 'openjdk'), 4, 'system');
      }
      add(p.join(home, '.sdkman', 'candidates', 'java'), 1, 'system');
      break;
    case 'linux':
      add('/usr/lib/jvm', 1, 'system');
      add('/usr/lib64/jvm', 1, 'system');
      add('/usr/java', 1, 'system');
      add('/opt', 2, 'system');
      add(p.join(home, '.sdkman', 'candidates', 'java'), 1, 'system');
      add(p.join(home, '.jdks'), 1, 'system');
      break;
  }

  // The app's own download: java/21, or java/21/Contents/Home on macOS.
  add(appJavaDir, 3, 'app');
  return places;
}

const WINDOWS_VENDORS = [
  'Java',
  'Eclipse Adoptium',
  'Eclipse Foundation',
  'Microsoft',
  'Zulu',
  'BellSoft',
  'Amazon Corretto',
  'Semeru',
];

/** Enough for the launchers' runtime folders and the usual Java folders; a huge folder isn't read to the end. */
const MAX_FOLDERS_PER_PLACE = 3000;

/** Java folders (with bin/java) in a place, nearest first. */
export async function javaHomes(place: JavaPlace, exeName: string): Promise<string[]> {
  const homes: string[] = [];
  const queue: { dir: string; level: number }[] = [{ dir: place.folder, level: 0 }];
  for (let visited = 0; visited < MAX_FOLDERS_PER_PLACE; visited++) {
    const next = queue.shift();
    if (next === undefined) break;
    if ((await fileSize(join(next.dir, 'bin', exeName))) !== null) {
      homes.push(next.dir);
      continue;
    }
    if (next.level >= place.depth) continue;
    const entries = await readdir(next.dir, { withFileTypes: true }).catch((): Dirent[] => []);
    const folders = entries
      .filter((e) => e.isDirectory() || e.isSymbolicLink())
      .map((e) => e.name)
      .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase(), 'en'));
    for (const name of folders) queue.push({ dir: join(next.dir, name), level: next.level + 1 });
  }
  return homes;
}

export interface FindJavaOptions {
  platform: Platform;
  places: readonly JavaPlace[];
  run: RunJava;
  log?: Log;
}

/** The first Java 21 in the places, or null. */
export async function findJava(options: FindJavaOptions): Promise<JavaInstall | null> {
  const { platform, places, run, log } = options;
  const exeName = javaExeName(platform);
  const seen = new Set<string>();
  for (const place of places) {
    for (const home of await javaHomes(place, exeName)) {
      const real = await realpath(home).catch(() => home);
      const key = platform === 'linux' ? real : real.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const exe = join(home, 'bin', exeName);
      const said = await readJavaMajor(home);
      if (said !== null && said !== JAVA_MAJOR) {
        log?.info(`Java ${said} in ${home} (${place.source})`);
        continue;
      }
      const major = await askJavaMajor(run, exe);
      log?.info(`Java ${major ?? '?'} in ${home} (${place.source})`);
      if (major === JAVA_MAJOR) return { home, exe, major, source: place.source };
    }
  }
  return null;
}

// ---------------------------------------------------------------- downloading Temurin

export type JavaDownloadProblem =
  /** This computer's processor has no Temurin build. */
  | 'unsupported'
  /** Adoptium lists no Java 21 for this computer. */
  | 'not-listed'
  /** Adoptium's answer isn't what the app expects. */
  | 'bad-answer'
  /** The download holds no Java 21 that runs here. */
  | 'not-java'
  /** The app's Java folder can't be written. */
  | 'disk';

export class JavaDownloadError extends Error {
  readonly problem: JavaDownloadProblem;

  constructor(problem: JavaDownloadProblem, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'JavaDownloadError';
    this.problem = problem;
  }
}

export type TemurinArch = 'x64' | 'aarch64';

/** Temurin's name for Node's process.arch, or null for a processor it has no build for. */
export function temurinArch(arch: string): TemurinArch | null {
  if (arch === 'x64') return 'x64';
  if (arch === 'arm64') return 'aarch64';
  return null;
}

const TEMURIN_OS: Readonly<Record<Platform, string>> = {
  windows: 'windows',
  mac: 'mac',
  linux: 'linux',
};

/** Adoptium's list of the newest Temurin Java 21 runtime (JRE) for a system and processor. */
export function temurinListUrl(platform: Platform, arch: TemurinArch): string {
  const query = `architecture=${arch}&image_type=jre&os=${TEMURIN_OS[platform]}&vendor=eclipse`;
  return `https://api.adoptium.net/v3/assets/latest/${JAVA_MAJOR}/hotspot?${query}`;
}

export interface TemurinPackage {
  name: string;
  link: string;
  /** Lowercase hex. */
  sha256: string;
  size: number;
}

/** The archive each system's Temurin comes in. */
function archiveExtension(platform: Platform): string {
  return platform === 'windows' ? '.zip' : '.tar.gz';
}

/** The first usable package in Adoptium's answer, or null. */
export function pickTemurinPackage(answer: unknown, platform: Platform): TemurinPackage | null {
  if (!Array.isArray(answer)) return null;
  for (const item of answer as unknown[]) {
    const binary = isObject(item) ? item.binary : null;
    const pack = isObject(binary) ? binary.package : null;
    if (!isObject(pack)) continue;
    const { name, link, checksum, size } = pack;
    if (typeof name !== 'string' || typeof link !== 'string' || typeof checksum !== 'string') {
      continue;
    }
    if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) continue;
    if (!name.toLowerCase().endsWith(archiveExtension(platform)) || !isSafeFileName(name)) continue;
    if (!isAllowedUrl(link) || !/^[0-9a-fA-F]{64}$/.test(checksum)) continue;
    return { name, link, sha256: checksum.toLowerCase(), size };
  }
  return null;
}

export interface DownloadJavaOptions {
  http: Http;
  platform: Platform;
  /** Node's process.arch. */
  arch: string;
  /** The app's Java folder; the runtime goes in its "21" folder. */
  javaRoot: string;
  run: RunJava;
  log?: Log;
  onProgress?: (received: number, total: number | null) => void;
  signal?: AbortSignal;
}

/**
 * Downloads Temurin's Java 21 runtime (about 50 MB), checks it against Adoptium's SHA-256, unpacks it and puts it
 * in the app's Java folder, replacing an earlier copy. Throws HttpError, ArchiveError or JavaDownloadError.
 */
export async function downloadTemurin(options: DownloadJavaOptions): Promise<JavaInstall> {
  const { http, platform, javaRoot, run, log, signal } = options;
  const arch = temurinArch(options.arch);
  if (arch === null) {
    throw new JavaDownloadError(
      'unsupported',
      `Temurin has no Java for a ${options.arch} processor`,
    );
  }
  // Windows and macOS on ARM also run x64 programs, so that build will do when there is no ARM one.
  const tries: TemurinArch[] = arch === 'aarch64' && platform !== 'linux' ? [arch, 'x64'] : [arch];
  let found: TemurinPackage | null = null;
  for (const a of tries) {
    const url = temurinListUrl(platform, a);
    const text = await http.getText(url, {
      accept: 'application/json',
      maxBytes: 1024 * 1024,
      retry: true,
    });
    let answer: unknown;
    try {
      answer = JSON.parse(text);
    } catch (error) {
      throw new JavaDownloadError('bad-answer', `${url} didn't answer with JSON`, { cause: error });
    }
    found = pickTemurinPackage(answer, platform);
    if (found !== null) break;
  }
  if (found === null) {
    throw new JavaDownloadError(
      'not-listed',
      `Adoptium lists no Java ${JAVA_MAJOR} for ${platform}`,
    );
  }

  const work = join(javaRoot, `download-${randomBytes(4).toString('hex')}`);
  const target = join(javaRoot, String(JAVA_MAJOR));
  try {
    await mkdir(work, { recursive: true }).catch((error: unknown) => {
      throw new JavaDownloadError('disk', `Can't make ${work}`, { cause: error });
    });
    const archive = join(work, found.name);
    log?.info(`Downloading Java: ${found.link}`);
    await http.download(found.link, archive, {
      hash: { algorithm: 'sha256', hex: found.sha256 },
      size: found.size,
      ...(options.onProgress === undefined ? {} : { onProgress: options.onProgress }),
      ...(signal === undefined ? {} : { signal }),
    });
    const bytes = await readFile(archive);
    await rm(archive, { force: true });
    const unpacked = join(work, 'unpacked');
    if (platform === 'windows') await extractZip(bytes, unpacked);
    else await extractTarGz(bytes, unpacked);

    const exeName = javaExeName(platform);
    const inside = (top: string) => (platform === 'mac' ? join(top, 'Contents', 'Home') : top);
    const tops = await readdir(unpacked, { withFileTypes: true });
    let top: string | null = null;
    for (const entry of tops) {
      if (!entry.isDirectory()) continue;
      const candidate = join(unpacked, entry.name);
      if ((await fileSize(join(inside(candidate), 'bin', exeName))) !== null) {
        top = candidate;
        break;
      }
    }
    if (top === null)
      throw new JavaDownloadError('not-java', `The Java download has no bin/${exeName}`);
    const major = await askJavaMajor(run, join(inside(top), 'bin', exeName));
    if (major !== JAVA_MAJOR) {
      throw new JavaDownloadError(
        'not-java',
        `The Java download isn't a Java ${JAVA_MAJOR} that runs here`,
      );
    }
    try {
      await rm(target, { recursive: true, force: true });
      await renameWithRetry(top, target);
    } catch (error) {
      throw new JavaDownloadError('disk', `Can't put Java in ${target}`, { cause: error });
    }
    const home = inside(target);
    log?.info(`Java ${JAVA_MAJOR} is now in ${home}`);
    return { home, exe: join(home, 'bin', exeName), major: JAVA_MAJOR, source: 'app' };
  } finally {
    await rm(work, { recursive: true, force: true }).catch((error: unknown) => {
      log?.warn(`Couldn't remove ${work}`, error);
    });
  }
}

// ---------------------------------------------------------------- both together

/** Finds Java 21, or downloads it. */
export interface JavaFinder {
  /** The app's Java folder, where a downloaded Java goes. */
  readonly folder: string;
  /** Java 21 on this computer, or null. */
  find(minecraftDir: string): Promise<JavaInstall | null>;
  /** Downloads Temurin's Java 21. Only after the player agreed. */
  download(options?: {
    onProgress?: (received: number, total: number | null) => void;
    signal?: AbortSignal;
  }): Promise<JavaInstall>;
}

export interface JavaFinderOptions {
  dirs: UserDirs;
  env: JavaEnvironment;
  /** The app's Java folder. */
  folder: string;
  http: Http;
  /** Node's process.arch. */
  arch: string;
  run?: RunJava;
  log?: Log;
}

export function createJavaFinder(options: JavaFinderOptions): JavaFinder {
  const { dirs, env, folder, http, arch, log } = options;
  const run = options.run ?? runJava;
  return {
    folder,
    find: (minecraftDir) =>
      findJava({
        platform: dirs.platform,
        places: javaPlaces(dirs, minecraftDir, folder, env),
        run,
        ...(log === undefined ? {} : { log }),
      }),
    download: (more = {}) =>
      downloadTemurin({
        http,
        platform: dirs.platform,
        arch,
        javaRoot: folder,
        run,
        ...(log === undefined ? {} : { log }),
        ...more,
      }),
  };
}
