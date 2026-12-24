// The app updates itself, the way chat apps do: now and then it looks for a newer version, downloads it in the
// background and checks it against the release's SHA256SUMS, and SHA256SUMS against the keys releases are signed
// with (release-signature.ts). A restart puts it in place, and so does closing the
// app. How it goes in depends on how the app was installed:
// - Windows: the new setup runs silently once the app has closed, and starts the app again after a restart.
// - Mac: the new app is unpacked next to the download, and a small script swaps it in once the app has closed.
//   The app downloads it itself, so the Mac doesn't hold it back the way it holds back a file from a browser.
// - Linux: the new AppImage replaces the old file at once; the running app keeps the old one open until it closes.
import { execFile, spawn } from 'node:child_process';
import { access, chmod, constants, copyFile, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { HttpError, type Http } from '../http.ts';
import { fileMatches } from '../install/hash.ts';
import type { Log } from '../log.ts';
import { readReleaseList } from '../pack/releases.ts';
import {
  isSigned,
  SIGNATURE_FILE,
  SIGNATURE_MAX_BYTES,
  signingOff,
  type ReleaseKeys,
} from '../release-signature.ts';
import {
  CHECKSUMS_FILE,
  findNewestAppRelease,
  hasAppRelease,
  parseChecksums,
  updateFileName,
  type AppRelease,
} from './release.ts';
import type { Platform } from '../../shared/types.ts';
import type { AppUpdateProblem, AppUpdateState } from '../../shared/update.ts';

/** How this copy of the app was installed, which decides how a new version replaces it. */
export type AppInstall =
  /** The Windows setup's install, for this user. */
  | { kind: 'windows' }
  /** A Mac app; `bundle` is its CosmioCraft.app folder. */
  | { kind: 'mac'; bundle: string }
  /** A Linux AppImage; `file` is the AppImage itself. */
  | { kind: 'appimage'; file: string };

export interface UpdateProcesses {
  /** Runs a program to the end. Rejects if it fails. */
  run(command: string, args: string[]): Promise<void>;
  /** Starts a program that carries on after the app has closed. */
  startDetached(command: string, args: string[]): void;
}

export interface AppUpdaterOptions {
  http: Http;
  log: Log;
  /** This copy's version. */
  current: string;
  platform: Platform;
  arch: string;
  /** null for a development build, which never updates itself. */
  install: AppInstall | null;
  /** Where downloads wait until they go in. Only the updater uses it. */
  folder: string;
  /** The app's process id, which the Mac swap waits on. */
  pid: number;
  /** Tells the screens. */
  onChange: (state: AppUpdateState) => void;
  processes?: UpdateProcesses;
  /** The keys a release must be signed with; the app's own unless a test names others. */
  releaseKeys?: ReleaseKeys | undefined;
}

export interface AppUpdater {
  readonly state: AppUpdateState;
  /**
   * Looks for a newer version and gets it ready. Never throws: a look that fails ends in the 'failed' state, and
   * is tried again at the next.
   */
  check(): Promise<AppUpdateState>;
  /**
   * Starts putting the ready version in; the app must close right after. With `restart`, the new version starts
   * once it's in: `relaunch` is then a program for the app to start as it closes (the AppImage), or null when the
   * update starts the app itself. null when no version is ready, or one is already going in.
   */
  install(restart: boolean): { relaunch: string | null } | null;
}

/** A downloaded version, checked and ready to go in. */
type Ready =
  | { kind: 'windows'; version: string; setup: string }
  | { kind: 'mac'; version: string; staged: string }
  | { kind: 'appimage'; version: string };

/**
 * Swaps the Mac app once it has closed: waits for the app's process, moves the old app aside, copies the new one
 * in (putting the old one back if that fails) and opens it when asked. Run as `sh -c SCRIPT name pid app new open`,
 * so no path is ever part of the script's text.
 */
export const MAC_SWAP_SCRIPT = `pid="$1"; app="$2"; new="$3"; start="$4"
n=0
while kill -0 "$pid" 2>/dev/null; do
  n=$((n + 1))
  if [ "$n" -gt 600 ]; then exit 1; fi
  sleep 0.1
done
old="$app.replaced"
rm -rf "$old"
mv "$app" "$old" || exit 1
if ditto "$new" "$app"; then
  rm -rf "$old" "$new"
else
  rm -rf "$app"
  mv "$old" "$app"
fi
xattr -dr com.apple.quarantine "$app" 2>/dev/null
if [ "$start" = 1 ]; then open "$app"; fi
`;

export function createAppUpdater(options: AppUpdaterOptions): AppUpdater {
  const { http, log, current, platform, arch, install, folder, pid, onChange, releaseKeys } =
    options;
  const processes = options.processes ?? nodeProcesses(log);
  let state: AppUpdateState = install === null ? { state: 'off' } : { state: 'idle' };
  let looking: Promise<AppUpdateState> | null = null;
  let ready: Ready | null = null;
  let installing = false;

  function set(next: AppUpdateState): void {
    state = next;
    onChange(next);
  }

  async function look(at: AppInstall): Promise<void> {
    const list = await readReleaseList(http, (entries) => hasAppRelease(entries, current));
    const release = findNewestAppRelease(list, current);
    if (release === null) {
      await clearDownloads(folder, null);
      set({ state: 'current' });
      return;
    }
    const manual = () => {
      set({ state: 'manual', version: release.version, page: release.page });
    };
    const name = updateFileName(platform, arch);
    const file = release.files.find((f) => f.name === name);
    const sums = release.files.find((f) => f.name === CHECKSUMS_FILE);
    const readSums = (from: { url: string }) =>
      http.getText(from.url, { maxBytes: 64 * 1024, retry: true });
    let sumsText: string | null = null;
    // Before anything is offered, even the release's page: a release that isn't the pack's own is left alone.
    if (!signingOff(releaseKeys)) {
      const signature = release.files.find((f) => f.name === SIGNATURE_FILE);
      if (sums !== undefined) sumsText = await readSums(sums);
      const signed =
        sumsText !== null &&
        signature !== undefined &&
        isSigned(
          sumsText,
          await http.getText(signature.url, { maxBytes: SIGNATURE_MAX_BYTES, retry: true }),
          releaseKeys,
        );
      if (!signed) {
        log.warn(
          `App ${release.version} on GitHub isn't signed by one of the app's keys: left alone`,
        );
        await clearDownloads(folder, null);
        set({ state: 'failed', problem: 'unsigned', retryAt: null });
        return;
      }
    }
    if (file === undefined || sums === undefined) {
      log.warn(`App ${release.version} has no ${name ?? 'build'} or ${CHECKSUMS_FILE} for here`);
      manual();
      return;
    }
    if (!(await canReplace(at))) {
      log.info(`App ${release.version} is out, but this copy can't replace itself`);
      manual();
      return;
    }
    sumsText ??= await readSums(sums);
    const hex = parseChecksums(sumsText).get(file.name);
    if (hex === undefined) {
      log.warn(`${CHECKSUMS_FILE} of app ${release.version} doesn't list ${file.name}`);
      manual();
      return;
    }

    await clearDownloads(folder, release.version);
    const dir = join(folder, release.version);
    const download = join(dir, file.name);
    const expected = { size: file.size, algorithm: 'sha256' as const, hex };
    if (!(await fileMatches(download, expected))) {
      await fetchVersion(release, file.url, download, expected);
    }
    ready = await prepare(at, release.version, dir, download);
    log.info(`App ${release.version} is ready to go in`);
    set({ state: 'ready', version: release.version });
  }

  async function fetchVersion(
    release: AppRelease,
    url: string,
    file: string,
    expected: { size: number; hex: string },
  ): Promise<void> {
    log.info(`Downloading app ${release.version}`);
    let shownPercent = -1;
    set({ state: 'downloading', version: release.version, done: 0, total: expected.size });
    await http.download(url, file, {
      hash: { algorithm: 'sha256', hex: expected.hex },
      size: expected.size,
      onProgress: (done, total) => {
        // The screens hear about each whole percent, not each piece that arrives.
        const percent = total === null ? -1 : Math.floor((done / total) * 100);
        if (percent === shownPercent) return;
        shownPercent = percent;
        set({ state: 'downloading', version: release.version, done, total });
      },
    });
  }

  async function prepare(
    at: AppInstall,
    version: string,
    dir: string,
    download: string,
  ): Promise<Ready> {
    switch (at.kind) {
      case 'windows':
        return { kind: 'windows', version, setup: download };
      case 'mac': {
        const unpacked = join(dir, 'app');
        await rm(unpacked, { recursive: true, force: true });
        await mkdir(unpacked, { recursive: true });
        // ditto keeps the app's links and permissions, which a plain unzip can lose.
        await processes.run('ditto', ['-x', '-k', download, unpacked]);
        const app = (await readdir(unpacked)).find((entry) => entry.endsWith('.app'));
        if (app === undefined) throw new Error(`No app in ${download}`);
        return { kind: 'mac', version, staged: join(unpacked, app) };
      }
      case 'appimage': {
        // Copied next to the old file first, so the rename that replaces it is a single step.
        const next = `${at.file}.update`;
        await copyFile(download, next);
        await chmod(next, 0o755);
        await rename(next, at.file);
        await rm(dir, { recursive: true, force: true });
        return { kind: 'appimage', version };
      }
    }
  }

  return {
    get state() {
      return state;
    },

    check() {
      if (install === null || ready !== null) return Promise.resolve(state);
      if (looking === null) set({ state: 'checking' });
      looking ??= look(install)
        .catch((error: unknown) => {
          log.warn("Couldn't update the app", error);
          set({
            state: 'failed',
            problem: updateProblem(error),
            retryAt: error instanceof HttpError ? error.retryAt : null,
          });
        })
        .then(() => state)
        .finally(() => {
          looking = null;
        });
      return looking;
    },

    install(restart) {
      if (install === null || ready === null || installing) return null;
      installing = true;
      log.info(`Putting app ${ready.version} in${restart ? ' and restarting' : ''}`);
      switch (ready.kind) {
        case 'windows':
          // The setup's own switches: silent, an update, and start the app when done.
          processes.startDetached(ready.setup, [
            '/S',
            '--updated',
            ...(restart ? ['--force-run'] : []),
          ]);
          return { relaunch: null };
        case 'mac': {
          if (install.kind !== 'mac') return null;
          processes.startDetached('/bin/sh', [
            '-c',
            MAC_SWAP_SCRIPT,
            'cosmiocraft-update',
            String(pid),
            install.bundle,
            ready.staged,
            restart ? '1' : '0',
          ]);
          return { relaunch: null };
        }
        case 'appimage':
          return { relaunch: restart && install.kind === 'appimage' ? install.file : null };
      }
    },
  };
}

/** What a failed look or download means for the player. */
function updateProblem(error: unknown): AppUpdateProblem {
  if (error instanceof HttpError) {
    switch (error.problem) {
      case 'offline':
      case 'status':
        return 'offline';
      case 'rate-limited':
        return 'rate-limited';
      case 'damaged':
      case 'too-big':
        return 'damaged';
      case 'disk':
        return 'disk';
      default:
        return 'unknown';
    }
  }
  const code = error instanceof Error && 'code' in error ? error.code : null;
  if (code === 'ENOSPC' || code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return 'disk';
  return 'unknown';
}

/** Whether a new version can take this copy's place. */
async function canReplace(at: AppInstall): Promise<boolean> {
  switch (at.kind) {
    case 'windows':
      return true;
    case 'mac':
      // A Mac runs an app that was never moved out of Downloads from a hidden read-only copy.
      return (
        !at.bundle.includes('/AppTranslocation/') &&
        (await writable(at.bundle)) &&
        (await writable(dirname(at.bundle)))
      );
    case 'appimage':
      return await writable(dirname(at.file));
  }
}

async function writable(path: string): Promise<boolean> {
  try {
    await access(path, constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

/** Removes earlier downloads, all but `keep`'s. */
async function clearDownloads(folder: string, keep: string | null): Promise<void> {
  const entries = await readdir(folder).catch((): string[] => []);
  for (const entry of entries) {
    if (entry !== keep) await rm(join(folder, entry), { recursive: true, force: true });
  }
}

function nodeProcesses(log: Log): UpdateProcesses {
  return {
    run: async (command, args) => {
      await promisify(execFile)(command, args, { windowsHide: true });
    },
    startDetached: (command, args) => {
      const child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
      child.on('error', (error) => {
        log.warn(`Couldn't start ${command}`, error);
      });
      child.unref();
    },
  };
}
