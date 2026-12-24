// The app's own updates: where one stands, for the screens.

/** Why the last look for, or download of, a newer app failed. */
export type AppUpdateProblem =
  | 'offline'
  | 'rate-limited'
  | 'damaged'
  /** The newer version on GitHub isn't signed by one of the app's keys: it is left alone. */
  | 'unsigned'
  | 'disk'
  | 'unknown';

export type AppUpdateState =
  /** A development build, which never updates itself. */
  | { state: 'off' }
  /** Not looked yet. */
  | { state: 'idle' }
  /** Looking on GitHub for a newer version. */
  | { state: 'checking' }
  /** Looked: this is the newest version. */
  | { state: 'current' }
  /** A newer version is downloading in the background. */
  | { state: 'downloading'; version: string; done: number; total: number | null }
  /** The newer version is here and checked: a restart puts it in place. It also goes in when the app closes. */
  | { state: 'ready'; version: string }
  /** A newer version is out, but this copy can't replace itself (a Mac app that wasn't moved to Applications). */
  | { state: 'manual'; version: string; page: string }
  /**
   * The last look or download failed; the app looks again at the next regular look, or when the player asks.
   * retryAt: for 'rate-limited', when GitHub takes requests again, if it says.
   */
  | { state: 'failed'; problem: AppUpdateProblem; retryAt: number | null };
