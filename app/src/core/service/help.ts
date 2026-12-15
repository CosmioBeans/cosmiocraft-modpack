// The Help page: what happened to the last game, and a problem report for whoever runs the server.
import type { MemoryAccess } from './memory.ts';
import { attempt } from './problems.ts';
import { createReportFiles, type ReportFolders } from './reports.ts';
import { writeZip } from '../archive/zip.ts';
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
import type { AppInfo } from '../../shared/types.ts';

export interface HelpParts {
  appInfo: AppInfo;
  settings: SettingsStore;
  dirs: UserDirs;
  memory: MemoryAccess;
  log: Log;
  /** The app's own logs, which go into the report. */
  logFolder: string;
  reportFolders: ReportFolders;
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
  const reports = createReportFiles({ folders: parts.reportFolders, showItem: parts.showItem });

  /** The game folder, when the pack is installed in it. */
  async function installedGameDir(): Promise<string | null> {
    const { gameDir } = settings.current;
    if (gameDir === null) return null;
    return (await readInstalledPack(gameDir)) === null ? null : gameDir;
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
        const saved = await reports.save(reportFileName(now), writeZip(files), { keepOlder: true });
        log.info(`Saved a problem report as ${saved.fileName}`);
        return saved;
      }),

    'help:show-report': () => {
      reports.show();
      return Promise.resolve(undefined);
    },
  };
}
