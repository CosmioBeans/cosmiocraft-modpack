// The pack's settings in mods' TOML config files in a player's game folder (the "client" list of
// pack/settings.json). A value the player changed is kept: only a value that is missing, or still what the pack set
// last time, is changed. What the pack set is recorded with the keys (see keys/record.ts). The game must be closed
// meanwhile, or a mod may write its own file over these when the game quits.
import { join } from 'node:path';
import { readPackRecord, recordName, writePackRecord } from '../keys/record.ts';
import {
  BACKUPS_FOLDER,
  GameFileError,
  backUpFile,
  readLinesFile,
  saveLinesFile,
  type LinesFile,
} from './options.ts';
import { getTomlValue, setTomlValue } from './toml.ts';

/** One "client" entry of pack/settings.json: one key in one [section] of a TOML file. */
export interface ClientSetting {
  /** A path inside the game folder with forward slashes, for example "config/foo.toml". */
  file: string;
  /** The [section], or "" for the top of the file. */
  section: string;
  key: string;
  /** The value as TOML text, for example "true" or "\"ftb_teams\"". */
  value: string;
  /** Why the pack sets it, in a sentence the player can read. */
  why: string;
}

/** What setting the pack's settings did. */
export interface SettingsReport {
  /** The settings set now. */
  applied: ClientSetting[];
  /** Settings the player changed themselves, which were kept. */
  kept: ClientSetting[];
  /** The folder with copies of the files as they were, or null if no existing file changed. */
  backup: string | null;
}

/** How a setting is named in the record: "file|section|key". */
export function settingId(setting: ClientSetting): string {
  return `${setting.file}|${setting.section}|${setting.key}`;
}

/** The setting's file in the game folder. The pack's data may never reach outside it. */
function settingPath(gameDir: string, relative: string): string {
  const parts = relative.split('/');
  if (
    relative.includes('\\') ||
    relative.includes(':') ||
    parts.some((p) => ['', '.', '..'].includes(p))
  ) {
    throw new GameFileError(
      'bad-path',
      relative,
      `A pack setting names a file outside the game folder: ${relative}`,
    );
  }
  return join(gameDir, ...parts);
}

function same(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Sets the pack's client settings in a game folder. `stamp` names the backup folder (see backupStamp). */
export async function applyClientSettings(
  gameDir: string,
  settings: readonly ClientSetting[],
  stamp: string,
): Promise<SettingsReport> {
  const record = await readPackRecord(gameDir);
  const files = new Map<string, LinesFile>();
  const changed = new Set<string>();
  const applied: ClientSetting[] = [];
  const kept: ClientSetting[] = [];

  for (const setting of settings) {
    let file = files.get(setting.file);
    if (file === undefined) {
      file = await readLinesFile(settingPath(gameDir, setting.file));
      files.set(setting.file, file);
    }
    const now = getTomlValue(file.lines, setting.section, setting.key);
    if (now !== null && same(now, setting.value)) continue;
    const before = record.settings.get(recordName(settingId(setting)));
    if (now !== null && before !== undefined && !same(now, before)) {
      kept.push(setting);
      continue;
    }
    setTomlValue(file.lines, setting.section, setting.key, setting.value);
    changed.add(setting.file);
    applied.push(setting);
  }

  let backup: string | null = null;
  const copies = join(gameDir, BACKUPS_FOLDER, `settings-${stamp}`);
  for (const relative of changed) {
    const file = files.get(relative);
    if (file === undefined) continue;
    if (file.existed) {
      await backUpFile(file.path, join(copies, ...relative.split('/')));
      backup = copies;
    }
    await saveLinesFile(file);
  }

  // What the pack set, for every setting: the ones kept as the player's too.
  await writePackRecord(
    gameDir,
    'settings',
    settings.map((s) => [settingId(s), s.value] as const),
  );
  return { applied, kept, backup };
}
