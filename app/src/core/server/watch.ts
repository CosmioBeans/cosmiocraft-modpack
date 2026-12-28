// Watches the server while the app runs: tells when it is online again and when a player joins.
import type { Log } from '../log.ts';
import type { ServerNotice, ServerStatus } from '../../shared/types.ts';

/** The time between two looks at the server. */
export const WATCH_EVERY_MS = 60_000;
/** Looks in a row without an answer before the server counts as down: one lost answer is not a server gone. */
export const DOWN_AFTER = 2;
/** Names in one notice; the players beyond them are counted. */
export const NAMES_IN_NOTICE = 3;

/**
 * A player's name as the game allows it, with the mark a server may put before a Bedrock player's. Some servers
 * put lines of text where the names go; those are not named in a notice.
 */
const PLAYER_NAME = /^[.*]?\w{1,32}$/;

/** What the last looks saw. */
export interface Watched {
  address: string;
  /** Looks in a row at which players could not join: no answer, or maintenance. */
  misses: number;
  /** Who was online at the last answer; null when the server shared only some of the names. */
  names: readonly string[] | null;
  playersOnline: number;
}

/** One look: what is remembered after it, and what it is worth telling. The first look of an address tells nothing. */
export function step(
  before: Watched | null,
  status: ServerStatus,
): { now: Watched | null; notice: ServerNotice | null } {
  if (status.state === 'no-address') return { now: null, notice: null };
  const { address } = status;
  const known = before !== null && before.address === address ? before : null;
  if (status.state === 'offline' || status.maintenance) {
    // Who was online is kept over a lost answer, so that the next answer doesn't count everyone as new.
    const now = known ?? { address, misses: 0, names: [], playersOnline: 0 };
    return { now: { ...now, misses: now.misses + 1 }, notice: null };
  }
  const { playersOnline } = status;
  // A full server shares a few names of many: who joined can then only be counted.
  const named =
    status.players.length === playersOnline && status.players.every((p) => PLAYER_NAME.test(p));
  const names = named ? status.players : null;
  const now: Watched = { address, misses: 0, names, playersOnline };
  if (known === null) return { now, notice: null };
  if (known.misses >= DOWN_AFTER) return { now, notice: { kind: 'back', address, playersOnline } };
  const joined = whoJoined(known, now);
  if (joined === null) return { now, notice: null };
  return { now, notice: { kind: 'joined', address, playersOnline, ...joined } };
}

function whoJoined(before: Watched, now: Watched): { names: string[]; others: number } | null {
  if (before.names !== null && now.names !== null) {
    const earlier = new Set(before.names);
    const added = now.names.filter((name) => !earlier.has(name));
    if (added.length === 0) return null;
    const names = added.slice(0, NAMES_IN_NOTICE);
    return { names, others: added.length - names.length };
  }
  const more = now.playersOnline - before.playersOnline;
  return more > 0 ? { names: [], others: more } : null;
}

export interface ServerWatchParts {
  check: (address: string | null) => Promise<ServerStatus>;
  address: () => string | null;
  /** Whether the game runs on this computer: its player sees the server from inside, and joins it too. */
  playing: () => Promise<boolean>;
  tell: (notice: ServerNotice) => void;
  log: Log;
  everyMs?: number;
}

export interface ServerWatch {
  /** Starts or stops the looks. Stopped, the watch forgets what it saw. */
  set(on: boolean): void;
  /** One look now. */
  look(): Promise<void>;
}

export function createServerWatch(parts: ServerWatchParts): ServerWatch {
  let seen: Watched | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let looking = false;

  async function look(): Promise<void> {
    // A look that takes longer than the time between two is not asked twice.
    if (looking) return;
    looking = true;
    try {
      const { now, notice } = step(seen, await parts.check(parts.address()));
      seen = now;
      if (notice !== null && !(await parts.playing())) parts.tell(notice);
    } catch (error) {
      parts.log.warn('The look at the server failed', error);
    } finally {
      looking = false;
    }
  }

  return {
    look,
    set(on) {
      if (on === (timer !== null)) return;
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
        seen = null;
        return;
      }
      timer = setInterval(() => void look(), parts.everyMs ?? WATCH_EVERY_MS);
      // The looks never keep the app from closing.
      timer.unref();
      void look();
    },
  };
}
