// Is the pack installed, and is it the newest?
import { HttpError } from '../http.ts';
import { isNewer } from '../versions.ts';
import { readInstalledPack } from './installed.ts';
import type { PackStatus, Release, Settings } from '../../shared/types.ts';

export async function getPackStatus(
  settings: Settings,
  latestRelease: () => Promise<Release | null>,
): Promise<PackStatus> {
  const [installedPack, latest] = await Promise.all([
    settings.gameDir === null ? null : readInstalledPack(settings.gameDir),
    latestRelease().then(
      (release) => ({ release, problem: release === null ? ('no-release' as const) : null }),
      (error: unknown) => {
        if (error instanceof HttpError) return { release: null, problem: 'offline' as const };
        throw error;
      },
    ),
  ]);

  // The launcher in the app's settings wins: the player may have moved the pack to another launcher.
  const installed =
    installedPack === null
      ? null
      : { ...installedPack, launcher: settings.launcher ?? installedPack.launcher };

  const state =
    installed === null
      ? 'not-installed'
      : latest.release !== null && isNewer(latest.release.version, installed.version)
        ? 'update'
        : 'ready';

  return { state, installed, latest: latest.release, latestProblem: latest.problem };
}
