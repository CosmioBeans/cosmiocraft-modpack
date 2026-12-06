// The earlier Windows app kept its settings in %LOCALAPPDATA%\CosmioCraft\settings.json. On its first run this app
// starts from them, so a player who used it doesn't have to set anything up again. That file is only read.
import { join } from 'node:path';
import { readJsonObject, stringOrNull } from './files.ts';
import { LANGUAGES, LAUNCHER_IDS, type Settings } from '../shared/types.ts';

export function earlierAppSettingsFile(localAppData: string): string {
  return join(localAppData, 'CosmioCraft', 'settings.json');
}

export async function readEarlierAppSettings(file: string): Promise<Partial<Settings> | null> {
  const old = await readJsonObject(file);
  if (old === null) return null;
  return {
    language: LANGUAGES.find((l) => l === old.language) ?? null,
    launcher: LAUNCHER_IDS.find((l) => l === old.launcher) ?? null,
    gameDir: stringOrNull(old.gameDir),
    minecraftDir: stringOrNull(old.minecraftDir),
  };
}
