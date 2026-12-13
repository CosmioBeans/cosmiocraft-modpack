// The Help page: what happened to the last game, and a problem report for whoever runs the server.
import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { MemoryAccess } from './memory.ts';
import { attempt } from './problems.ts';
import { writeZip } from '../archive/zip.ts';
import { writeFileAtomic } from '../files.ts';
import type { UserDirs } from '../game/folders.ts';
import type { CrashRule } from '../help/crash-rules.ts';
import { lastGame } from '../help/crashes.ts';
import { gatherReport, reportFileName } from '../help/report.ts';
import { readStartTimes } from '../help/start-time.ts';
import { lastStop, readBreadcrumb, readSessionRecords } from '../game/sessions.ts';
import type { Log } from '../log.ts';
import { readInstalledPack } from '../pack/installed.ts';
import type { SettingsStore } from '../settings.ts';
import type { Handlers } from '../../shared/ipc.ts';
import type { AppInfo, SavedReport } from '../../shared/types.ts';

export interface HelpParts {
  appInfo: AppInfo;
  settings: SettingsStore;
  dirs: UserDirs;
  memory: MemoryAccess;
  log: Log;
  /** The app's own logs, which go into the report. */
  logFolder: string;
  /** Where a report is saved: the desktop when there is one, else the downloads folder. */
  reportFolders: { desktop: string | null; downloads: string };
  computer: { totalMemoryBytes: number; system: string };
  /** Shows a file in the computer's file manager. */
  showItem: (path: string) => void;
  now: () => number;
  /** The pack's crash rules: the newest release's, else the installed version's. */
  crashRules: () => Promise<readonly CrashRule[]>;
}

type HelpHandlers = Pick<Handlers, 'help:get' | 'help:make-report' | 'help:show-report'>;

/** The mod keeps 30 session files; all of them may hold the previous version's start. */
const KEPT_SESSIONS = 30;

export function helpHandlers(parts: HelpParts): HelpHandlers {
  const { settings, log } = parts;
  let lastReport: string | null = null;

  /** The game folder, when the pack is installed in it. */
  async function installedGameDir(): Promise<string | null> {
    const { gameDir } = settings.current;
    if (gameDir === null) return null;
    return (await readInstalledPack(gameDir)) === null ? null : gameDir;
  }

  async function reportFolder(): Promise<{ path: string; folder: SavedReport['folder'] }> {
    const { desktop, downloads } = parts.reportFolders;
    if (desktop !== null) {
      try {
        await access(desktop);
        return { path: desktop, folder: 'desktop' };
      } catch {
        // No desktop folder, as on some Linux systems.
      }
    }
    await mkdir(downloads, { recursive: true });
    return { path: downloads, folder: 'downloads' };
  }

  return {
    'help:get': async () => {
      const gameDir = await installedGameDir();
      const [game, memory, sessions, breadcrumb] = await Promise.all([
        gameDir === null ? null : lastGame(gameDir, parts.now(), await parts.crashRules()),
        parts.memory.info(),
        gameDir === null ? [] : readSessionRecords(gameDir, KEPT_SESSIONS),
        gameDir === null ? null : readBreadcrumb(gameDir),
      ]);
      const startTime = gameDir === null ? null : await readStartTimes(gameDir, sessions);
      // Where a game that crashed or stopped without closing was, from the mod's files.
      const stopped =
        game?.state === 'crashed' ||
        (game?.state === 'unknown' && game.reason === 'unfinished' && !game.maybeRunning)
          ? lastStop(sessions, breadcrumb, game.at)
          : null;
      return { lastGame: game, memory, startTime, stoppedAt: stopped };
    },

    'help:make-report': () =>
      attempt(log, 'Making a problem report', async () => {
        const now = parts.now();
        const memory = await parts.memory.info();
        const files = await gatherReport({
          gameDir: await installedGameDir(),
          appLogFolder: parts.logFolder,
          homeDir: parts.dirs.home,
          now,
          about: {
            appVersion: parts.appInfo.version,
            platform: parts.appInfo.platform,
            system: parts.computer.system,
            totalMemoryBytes: parts.computer.totalMemoryBytes,
            gameMemoryMB: memory.gameGb === null ? null : memory.gameGb * 1024,
          },
        });
        const { path, folder } = await reportFolder();
        const fileName = await freeName(path, reportFileName(now));
        const file = join(path, fileName);
        await writeFileAtomic(file, writeZip(files));
        lastReport = file;
        log.info(`Saved a problem report as ${fileName}`);
        return { fileName, folder };
      }),

    'help:show-report': () => {
      if (lastReport !== null) parts.showItem(lastReport);
      return Promise.resolve(undefined);
    },
  };
}

/** The name, or "name (2).zip" and so on when a report of that day is already there. */
async function freeName(folder: string, name: string): Promise<string> {
  const dot = name.lastIndexOf('.');
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? name : `${name.slice(0, dot)} (${String(n)})${name.slice(dot)}`;
    try {
      await access(join(folder, candidate));
    } catch {
      return candidate;
    }
  }
}
