// The app's own data on macOS and Linux, which deleting the app leaves behind: its data folder, its log, and what
// macOS keeps for it. On Windows the uninstaller removes them (nsis.deleteAppDataOnUninstall, build/installer.nsh).
import { posix } from 'node:path';
import type { UserDirs } from './game/folders.ts';
import { APP_NAME } from '../shared/app.ts';

/** Electron's folders for the app. */
export interface AppFolders {
  userData: string;
  logs: string;
}

/**
 * What to remove, or null when there is nothing to remove from here: on Windows, or when a folder isn't the app's
 * own (it was started with another data folder), as this may never reach the player's files.
 */
export function appDataPaths(dirs: UserDirs, folders: AppFolders, appId: string): string[] | null {
  if (dirs.platform === 'windows') return null;
  const logsInside = folders.logs.startsWith(`${folders.userData}/`);
  const paths = logsInside ? [folders.userData] : [folders.userData, folders.logs];
  const own = (path: string) =>
    posix.isAbsolute(path) && posix.basename(path) === APP_NAME && path !== dirs.home;
  if (!paths.every(own)) return null;
  if (dirs.platform === 'mac') {
    const library = posix.join(dirs.home, 'Library');
    paths.push(
      posix.join(library, 'Preferences', `${appId}.plist`),
      posix.join(library, 'Saved Application State', `${appId}.savedState`),
      posix.join(library, 'Caches', appId),
    );
  }
  return paths;
}

/**
 * The command that removes them once the app (process `pid`) has closed, since the app writes to its data folder
 * until then. It gives up after a minute, so an app that stays open keeps its data.
 */
export function removeAfterClosing(paths: string[], pid: number): [string, string[]] {
  const script = [
    'pid=$1; shift; tries=0',
    'while kill -0 "$pid" 2>/dev/null; do',
    '  tries=$((tries + 1)); [ "$tries" -gt 60 ] && exit 1',
    '  sleep 1',
    'done',
    // The app's helper processes close a moment after it.
    'sleep 1',
    'exec rm -rf -- "$@"',
  ].join('\n');
  return ['/bin/sh', ['-c', script, 'cosmiocraft', String(pid), ...paths]];
}
