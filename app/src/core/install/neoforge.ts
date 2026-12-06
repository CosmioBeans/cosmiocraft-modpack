// NeoForge in the Minecraft folder, put there by NeoForge's own installer, which the app runs with Java 21 when the
// pack's NeoForge version isn't installed yet. Only for the Minecraft Launcher and SKlauncher: other launchers
// install NeoForge themselves. The installer's output goes to a log file of its own, with sign-in secrets hidden.
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { backupStamp } from '../game/options.ts';
import { redactSecrets } from '../help/redact.ts';
import type { Http } from '../http.ts';
import type { Log } from '../log.ts';
import type { NeoForgeInfo } from '../pack/data.ts';
import { fileMatches, fileSize } from './hash.ts';

/** The launcher's version id for a NeoForge version, such as "neoforge-21.1.267". */
export function neoForgeVersionId(version: string): string {
  return `neoforge-${version}`;
}

/** The version file the launcher reads. */
export function neoForgeVersionJson(minecraftDir: string, version: string): string {
  const id = neoForgeVersionId(version);
  return join(minecraftDir, 'versions', id, `${id}.json`);
}

/** The game jar the installer builds last, so it is only there when the installer finished. */
export function neoForgeClientJar(minecraftDir: string, version: string): string {
  return join(
    minecraftDir,
    'libraries',
    'net',
    'neoforged',
    'neoforge',
    version,
    `neoforge-${version}-client.jar`,
  );
}

/** NeoForge counts as installed when both its version file and its client jar are there. */
export async function isNeoForgeInstalled(minecraftDir: string, version: string): Promise<boolean> {
  const [json, jar] = await Promise.all([
    fileSize(neoForgeVersionJson(minecraftDir, version)),
    fileSize(neoForgeClientJar(minecraftDir, version)),
  ]);
  return json !== null && jar !== null;
}

/**
 * The installer jar, kept in the "neoforge" folder of the app's cache folder: downloaded and checked first if it
 * isn't there yet.
 */
export async function getNeoForgeInstaller(
  http: Http,
  info: NeoForgeInfo,
  cacheDir: string,
  options: {
    signal?: AbortSignal;
    onProgress?: (received: number, total: number | null) => void;
  } = {},
): Promise<string> {
  const file = join(cacheDir, 'neoforge', `neoforge-${info.version}-installer.jar`);
  const hash = { algorithm: 'sha256', hex: info.installerSha256 } as const;
  if (await fileMatches(file, hash, options.signal)) return file;
  await http.download(info.installerUrl, file, { hash, ...options });
  return file;
}

/** What the installer is asked to do. */
export interface NeoForgeJob {
  /** The java program to run it with. */
  java: string;
  installer: string;
  minecraftDir: string;
  version: string;
}

export interface NeoForgeRun {
  /** It finished, and NeoForge is installed. */
  ok: boolean;
  /** null when it didn't start or was stopped. */
  exitCode: number | null;
  /** It took too long and was stopped. */
  timedOut: boolean;
  /** Its whole output, or null if no log file could be written. */
  logFile: string | null;
  /** Its last lines, with secrets hidden, to show when it fails. */
  lastLines: string[];
}

export type NeoForgeRunner = (job: NeoForgeJob) => Promise<NeoForgeRun>;

/** A program started with fixed arguments and no shell. */
export interface RunningProgram {
  stdout: Readable;
  stderr: Readable;
  /** Its exit code, or null if it was stopped. Rejects if it couldn't start. */
  exit: Promise<number | null>;
  kill(): void;
}

export type StartProgram = (file: string, args: readonly string[], cwd: string) => RunningProgram;

/** Starts a program the real way. windowsHide: java.exe is a console program, so no console window shows. */
export const startProgram: StartProgram = (file, args, cwd) => {
  const child = spawn(file, args, {
    cwd,
    windowsHide: true,
    shell: false,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exit = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  return {
    stdout: child.stdout,
    stderr: child.stderr,
    exit,
    kill: () => {
      child.kill();
    },
  };
};

/** The installer's arguments, as the earlier app ran it. */
export function neoForgeArguments(installer: string, minecraftDir: string): string[] {
  return [
    '-Dstdout.encoding=UTF-8',
    '-Dstderr.encoding=UTF-8',
    // No window and, on macOS, no Dock icon: the installer works from the command line.
    '-Djava.awt.headless=true',
    '-jar',
    installer,
    '--install-client',
    minecraftDir,
  ];
}

export interface NeoForgeRunnerOptions {
  /** The app's logs folder, where each run gets its own log file. */
  logsDir: string;
  /** The system's temporary folder, where the installer leaves folders of its own. */
  tempDir: string;
  log: Log;
  now?: () => Date;
  /** It downloads NeoForge's libraries, which takes a while on a slow connection. */
  timeoutMs?: number;
  start?: StartProgram;
}

const TAIL_LINES = 15;

export function createNeoForgeRunner(options: NeoForgeRunnerOptions): NeoForgeRunner {
  const { logsDir, tempDir, log } = options;
  const now = options.now ?? (() => new Date());
  const timeoutMs = options.timeoutMs ?? 15 * 60 * 1000;
  const start = options.start ?? startProgram;

  return async (job) => {
    const tempBefore = new Set(await installerTempFolders(tempDir));
    const args = neoForgeArguments(job.installer, job.minecraftDir);
    const tail: string[] = [];
    const file = join(logsDir, `neoforge-install-${backupStamp(now())}.log`);
    // Changed by callbacks, so kept in an object.
    const run = { logWorks: true, timedOut: false };
    let out: ReturnType<typeof createWriteStream> | null = null;
    try {
      await mkdir(logsDir, { recursive: true });
      out = createWriteStream(file, { encoding: 'utf8' });
      out.on('error', (error) => {
        log.warn(`Can't write ${file}`, error);
        run.logWorks = false;
      });
    } catch (error) {
      log.warn(`Can't write ${file}`, error);
      run.logWorks = false;
    }
    const onLine = (raw: string) => {
      const line = redactSecrets(raw);
      out?.write(`${line}\n`);
      tail.push(line);
      if (tail.length > TAIL_LINES) tail.shift();
    };

    log.info(`Running ${job.java} ${args.join(' ')}`);
    let exitCode: number | null = null;
    try {
      const program = start(job.java, args, dirname(job.installer));
      const reading = [program.stdout, program.stderr].map(
        (stream) =>
          new Promise<void>((resolve) => {
            const lines = createInterface({ input: stream, crlfDelay: Infinity });
            lines.on('line', onLine);
            lines.on('close', resolve);
          }),
      );
      const timer = setTimeout(() => {
        run.timedOut = true;
        program.kill();
      }, timeoutMs);
      try {
        exitCode = await program.exit;
      } finally {
        clearTimeout(timer);
      }
      // The last lines may still be on their way; a stream that never closes doesn't hold things up.
      await new Promise<void>((resolve) => {
        const wait = setTimeout(resolve, 2000);
        void Promise.all(reading).then(() => {
          clearTimeout(wait);
          resolve();
        });
      });
    } catch (error) {
      log.warn("The NeoForge installer didn't start", error);
      onLine(
        `The installer didn't start: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    if (out !== null) {
      out.end();
      await finished(out).catch(() => undefined);
    }

    // The installer leaves folders in the temporary folder; the ones this run made are removed.
    for (const folder of await installerTempFolders(tempDir)) {
      if (tempBefore.has(folder)) continue;
      await rm(join(tempDir, folder), { recursive: true, force: true }).catch((error: unknown) => {
        log.warn(`Couldn't remove ${join(tempDir, folder)}`, error);
      });
    }

    const installed = await isNeoForgeInstalled(job.minecraftDir, job.version);
    const { timedOut } = run;
    const ok = exitCode === 0 && !timedOut && installed;
    const logFile = run.logWorks ? file : null;
    log.info(
      `The NeoForge installer finished with exit code ${exitCode ?? 'none'}` +
        `${timedOut ? ' (it took too long)' : ''}; NeoForge ${job.version} is` +
        `${installed ? '' : ' not'} installed. Its log is ${logFile ?? 'missing'}.`,
    );
    if (!ok) log.warn(`The NeoForge installer's last lines:\n${tail.join('\n')}`);
    return { ok, exitCode, timedOut, logFile, lastLines: [...tail] };
  };
}

async function installerTempFolders(tempDir: string): Promise<string[]> {
  const names = await readdir(tempDir).catch((): string[] => []);
  return names.filter((name) => name.toLowerCase().startsWith('neoforge_installer'));
}
