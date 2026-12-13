// The pack's settings in mods' config files in a player's game folder: TOML files (the "client" list of
// pack/settings.json), and JSON and plain "key: value" files (its "client_other" list). A value the player changed
// is kept: only a value that is missing, or still what the pack set last time, is changed. A file that isn't valid
// JSON is left alone. What the pack set is recorded with the keys (see keys/record.ts). The game must be closed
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
import { JsonConfigError, getJsonValue, sameJsonValue, setJsonValue } from './json-config.ts';
import { getLineValue, setLineValue } from './lines-config.ts';
import { getTomlValue, setTomlValue } from './toml.ts';
import type { PackOtherSetting } from '../pack/data.ts';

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

/** A setting in a JSON or plain file (the "client_other" list of pack/settings.json). */
export type OtherClientSetting = PackOtherSetting;

/** What setting the pack's settings did. */
export interface SettingsReport {
  /** The settings set now. */
  applied: (ClientSetting | OtherClientSetting)[];
  /** Settings the player changed themselves, and settings in a file that isn't valid JSON: both left as they are. */
  kept: (ClientSetting | OtherClientSetting)[];
  /** The folder with copies of the files as they were, or null if no existing file changed. */
  backup: string | null;
}

/**
 * How a setting is named in the record: "file|section|key" for TOML, "file|name.name" (the JSON path) or "file|key"
 * for the others. The file's ending keeps them apart.
 */
export function settingId(setting: ClientSetting | OtherClientSetting): string {
  if (!('format' in setting)) return `${setting.file}|${setting.section}|${setting.key}`;
  return setting.format === 'json'
    ? `${setting.file}|${setting.path.join('.')}`
    : `${setting.file}|${setting.key}`;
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

/** The value as the file has it: null when it isn't there, undefined when the file isn't valid JSON. */
function otherValue(file: LinesFile, setting: OtherClientSetting): string | null | undefined {
  if (setting.format === 'lines') return getLineValue(file.lines, setting.key);
  try {
    return getJsonValue(file.lines.join('\n'), setting.path);
  } catch (error) {
    if (error instanceof JsonConfigError) return undefined;
    throw error;
  }
}

function setOtherValue(file: LinesFile, setting: OtherClientSetting): void {
  if (setting.format === 'lines') {
    setLineValue(file.lines, setting.key, setting.separator, setting.value);
    return;
  }
  file.lines = setJsonValue(file.lines.join('\n'), setting.path, setting.value).split('\n');
}

function sameOther(setting: OtherClientSetting, a: string, b: string): boolean {
  return setting.format === 'json' ? sameJsonValue(a, b) : same(a, b);
}

/**
 * Sets the pack's client settings in a game folder: `settings` in TOML files, `other` in JSON and plain files.
 * `stamp` names the backup folder (see backupStamp).
 */
export async function applyClientSettings(
  gameDir: string,
  settings: readonly ClientSetting[],
  stamp: string,
  other: readonly OtherClientSetting[] = [],
): Promise<SettingsReport> {
  const record = await readPackRecord(gameDir);
  const files = new Map<string, LinesFile>();
  const changed = new Set<string>();
  const applied: (ClientSetting | OtherClientSetting)[] = [];
  const kept: (ClientSetting | OtherClientSetting)[] = [];
  const read = async (relative: string): Promise<LinesFile> => {
    let file = files.get(relative);
    if (file === undefined) {
      file = await readLinesFile(settingPath(gameDir, relative));
      files.set(relative, file);
    }
    return file;
  };

  for (const setting of settings) {
    const file = await read(setting.file);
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

  for (const setting of other) {
    const file = await read(setting.file);
    const now = otherValue(file, setting);
    if (now === undefined) {
      kept.push(setting);
      continue;
    }
    if (now !== null && sameOther(setting, now, setting.value)) continue;
    const before = record.settings.get(recordName(settingId(setting)));
    if (now !== null && before !== undefined && !sameOther(setting, now, before)) {
      kept.push(setting);
      continue;
    }
    setOtherValue(file, setting);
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
    [...settings, ...other].map((s) => [settingId(s), s.value] as const),
  );
  return { applied, kept, backup };
}
