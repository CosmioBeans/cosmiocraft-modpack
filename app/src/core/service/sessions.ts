// The Performance page's game sessions and live figures, from the files the pack's CosmioCraft mod writes in the
// game folder (game/sessions.ts and game/live.ts).
import { checkGame, type SystemProbe } from '../game/running.ts';
import { readLiveLines, type LiveFeed } from '../game/live.ts';
import {
  KEPT_SESSIONS,
  readBreadcrumb,
  readSessionRecords,
  shareableSession,
  withEnds,
} from '../game/sessions.ts';
import { attempt } from './problems.ts';
import type { ReportFiles } from './reports.ts';
import type { Log } from '../log.ts';
import { readInstalledPack } from '../pack/installed.ts';
import { RequestError } from '../request-error.ts';
import type { SettingsStore } from '../settings.ts';
import type { Handlers } from '../../shared/ipc.ts';
import { versionTimes } from '../../shared/run-times.ts';
import { LIVE_WINDOW_S, type LiveLine, type Platform } from '../../shared/types.ts';

export interface SessionsParts {
  platform: Platform;
  settings: SettingsStore;
  probe: SystemProbe;
  feed: LiveFeed;
  reports: ReportFiles;
  log: Log;
  now: () => number;
}

type SessionsHandlers = Pick<
  Handlers,
  'sessions:list' | 'sessions:save-report' | 'live:read' | 'live:stop'
>;

/** The recent sessions the page lists. The mod keeps 30, and the times by pack version are of all of them. */
export const SHOWN_SESSIONS = 10;
/** The page asks every 2 s; a hold it doesn't renew ends after this, as when the window closes. */
const PAGE_HOLD_MS = 10_000;
/** A line this recent shows that the game runs, without asking the computer. */
const FRESH_MS = 6000;
/**
 * The mod notes "loading" in its breadcrumb soon after the game starts, and sends lines once the game has loaded. A
 * game that does neither for this long since the app asked has no mod.
 */
const WITHOUT_MOD_MS = 60_000;
/** The page's hold on the live figures; a performance check has its own. */
const PAGE = 'page';

export function sessionsHandlers(parts: SessionsParts): SessionsHandlers {
  const { settings, feed, now } = parts;

  async function installedGameDir(): Promise<string | null> {
    const { gameDir } = settings.current;
    if (gameDir === null) return null;
    return (await readInstalledPack(gameDir)) === null ? null : gameDir;
  }

  async function gameState(gameDir: string): Promise<'running' | 'closed' | 'unknown'> {
    return (
      (await checkGame(parts.platform, gameDir, parts.probe).catch(() => null))?.state ?? 'unknown'
    );
  }

  return {
    'sessions:list': async () => {
      const gameDir = await installedGameDir();
      if (gameDir === null) return { state: 'not-installed' };
      const [records, breadcrumb, game] = await Promise.all([
        readSessionRecords(gameDir, KEPT_SESSIONS),
        readBreadcrumb(gameDir),
        gameState(gameDir),
      ]);
      return {
        state: 'ready',
        game,
        sessions: withEnds(records.slice(0, SHOWN_SESSIONS), breadcrumb, game !== 'closed'),
        versions: versionTimes(records.map((record) => record.session)),
      };
    },

    'sessions:save-report': (id) =>
      attempt(parts.log, 'Saving a game session', async () => {
        const gameDir = await installedGameDir();
        if (typeof id !== 'string' || gameDir === null) {
          throw new RequestError(`Not a game session: ${JSON.stringify(id)}`);
        }
        const content = await shareableSession(gameDir, id);
        if (content === null) throw new RequestError(`No game session ${JSON.stringify(id)}`);
        const saved = await parts.reports.save(`cosmiocraft-${id}.json`, content);
        parts.log.info(`Saved a game session as ${saved.fileName}`);
        return saved;
      }),

    'live:read': async () => {
      const gameDir = await installedGameDir();
      if (gameDir === null) {
        await feed.letGo(PAGE);
        return { state: 'not-installed' };
      }
      const time = now();
      const lines = await readLiveLines(gameDir);
      const last = lines.at(-1);
      const fresh = last !== undefined && time - last.at < FRESH_MS && last.phase !== 'clean-exit';
      if (!fresh && (await gameState(gameDir)) === 'closed') {
        // Nothing is asked of a game that isn't running; the page's next look asks again.
        await feed.pause();
        return { state: 'closed' };
      }
      await feed.hold(PAGE, gameDir, time + PAGE_HOLD_MS);
      const since = feed.since() ?? time;
      const shown = recent(lines, since, time);
      let withoutMod = false;
      if (shown.length === 0 && time - since >= WITHOUT_MOD_MS) {
        const crumb = await readBreadcrumb(gameDir);
        withoutMod = crumb === null || crumb.phase === 'clean-exit';
      }
      return { state: 'running', since, lines: shown, withoutMod };
    },

    'live:stop': async () => {
      await feed.letGo(PAGE);
      return null;
    },
  };
}

/**
 * The lines of the last LIVE_WINDOW_S seconds that came after the request: older ones may be from an earlier game.
 * The mod notes the time to the second, so a line of the request's own second counts.
 */
export function recent(lines: readonly LiveLine[], since: number, time: number): LiveLine[] {
  const from = Math.max(since - 2000, time - LIVE_WINDOW_S * 1000);
  return lines.filter((line) => line.at >= from);
}
