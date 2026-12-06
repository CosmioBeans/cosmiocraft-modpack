// cosmiocraft-installer.json in a game folder: what the pack installed there. The PowerShell menu and the
// earlier Windows app wrote the same file, so its format never changes.
import { join } from 'node:path';
import { readJsonObject, stringOrNull } from '../files.ts';
import { LAUNCHER_IDS, type InstalledPack } from '../../shared/types.ts';

export const STATE_FILE = 'cosmiocraft-installer.json';

/**
 * The pack installed in a game folder, or null if it isn't. A state file without a mod list was written only for
 * keys and settings, so it doesn't count.
 */
export async function readInstalledPack(gameDir: string): Promise<InstalledPack | null> {
  const state = await readJsonObject(join(gameDir, STATE_FILE));
  if (state === null) return null;
  // Windows PowerShell could write a list of one as a plain string.
  const hasModList = Array.isArray(state.installed) || typeof state.installed === 'string';
  const version = stringOrNull(state.version);
  if (!hasModList || version === null) return null;
  return {
    version,
    gameDir,
    launcher: LAUNCHER_IDS.find((l) => l === state.launcher) ?? null,
  };
}
