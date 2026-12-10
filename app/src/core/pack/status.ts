// Is the pack installed, and is it the newest?
import { isNewer } from '../versions.ts';
import { readInstalledPack } from './installed.ts';
import type { PackStatus, Release, ReleaseProblem, Settings } from '../../shared/types.ts';

/** The newest pack release as the app last looked, and why it can't be installed, if it can't. */
export interface NewestRelease {
  release: Release | null;
  problem: ReleaseProblem | null;
  appMin: string | null;
  retryAt: number | null;
}

export async function getPackStatus(
  settings: Settings,
  newest: () => Promise<NewestRelease>,
): Promise<PackStatus> {
  const [installedPack, latest] = await Promise.all([
    settings.gameDir === null ? null : readInstalledPack(settings.gameDir),
    newest(),
  ]);

  // The launcher in the app's settings wins: the player may have moved the pack to another launcher.
  const installed =
    installedPack === null
      ? null
      : { ...installedPack, launcher: settings.launcher ?? installedPack.launcher };

  // A release that isn't newer than the installed pack is nothing to install, so what is wrong with it doesn't
  // matter to the player.
  const newer =
    latest.release !== null &&
    (installed === null || isNewer(latest.release.version, installed.version));
  const problem = latest.release === null || newer ? latest.problem : null;

  const state =
    installed === null ? 'not-installed' : newer && problem === null ? 'update' : 'ready';

  return {
    state,
    installed,
    latest: latest.release,
    latestProblem: problem,
    appMin: problem === 'needs-newer-app' ? latest.appMin : null,
    retryAt: problem === 'rate-limited' ? latest.retryAt : null,
  };
}
