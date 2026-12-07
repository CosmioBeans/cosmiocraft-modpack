// The app's own updates: where one stands, for the screens.

export type AppUpdateState =
  /** A development build, which never updates itself. */
  | { state: 'off' }
  /** Up to date, or not looked yet. */
  | { state: 'idle' }
  /** A newer version is downloading in the background. */
  | { state: 'downloading'; version: string; done: number; total: number | null }
  /** The newer version is here and checked: a restart puts it in place. It also goes in when the app closes. */
  | { state: 'ready'; version: string }
  /** A newer version is out, but this copy can't replace itself (a Mac app that wasn't moved to Applications). */
  | { state: 'manual'; version: string; page: string };
