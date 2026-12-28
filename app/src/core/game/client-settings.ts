// The pack's settings in mods' config files in a player's game folder: TOML files (the "client" list of
// pack/settings.json), and JSON, plain "key: value", INI and style-sheet files (its "client_other" list). A value the
// player changed is kept: only a value that is missing, or still what the pack set last time, is changed. A file that
// isn't valid JSON is left alone. "client_other" also turns built-in resource packs on or off, one by one, in
// options.txt's list; the player's own packs stay as they are. Its "client_low" list is for the Low graphics level
// alone: Medium and High put the mods' own values back, and with the player's own mix of video settings they stay as
// they are. What the pack set is recorded with the keys (see keys/record.ts). The game must be closed meanwhile, or a
// mod may write its own file over these when the game quits.
import { join } from 'node:path';
import { getCssValue, setCssValue } from './css-config.ts';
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
import { readGraphicsLevel } from './graphics.ts';
import type { PackLowSetting, PackOtherSetting } from '../pack/data.ts';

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

/** A setting in a JSON, plain, INI or style-sheet file (the "client_other" list of pack/settings.json). */
export type OtherClientSetting = PackOtherSetting;

/** A setting of the Low graphics level (the "client_low" list of pack/settings.json). */
export type LowSetting = PackLowSetting;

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
 * How a setting is named in the record: "file|section|key" for TOML, INI and style-sheet files, "file|name.name" (the
 * JSON path), "file|key" for plain files and "options.txt|resourcePacks|id" for a resource pack. The file's ending
 * keeps them apart.
 */
export function settingId(setting: ClientSetting | OtherClientSetting): string {
  if (inBlock(setting) || inSection(setting))
    return `${setting.file}|${setting.section}|${setting.key}`;
  if (setting.format === 'resource_pack')
    return `${setting.file}|${RESOURCE_PACKS}|${setting.pack}`;
  return setting.format === 'json'
    ? `${setting.file}|${setting.path.join('.')}`
    : `${setting.file}|${setting.key}`;
}

/** The options.txt line with the resource packs that are on, lowest first: resourcePacks:["vanilla","file/a.zip"]. */
const RESOURCE_PACKS = 'resourcePacks';

/** The packs the resourcePacks line lists: null without the line, undefined when it isn't a list of names. */
function resourcePacks(file: LinesFile): string[] | null | undefined {
  const text = getLineValue(file.lines, RESOURCE_PACKS);
  if (text === null) return null;
  try {
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) && list.every((p) => typeof p === 'string') ? list : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Turns one resource pack on or off. One turned on goes below the player's own packs ("file/..."), which stay on top,
 * and above the rest.
 */
function setResourcePack(file: LinesFile, pack: string, on: boolean): void {
  const list = (resourcePacks(file) ?? []).filter((p) => p !== pack);
  if (on) {
    const own = list.findIndex((p) => p.startsWith('file/'));
    list.splice(own === -1 ? list.length : own, 0, pack);
  }
  setLineValue(file.lines, RESOURCE_PACKS, ':', JSON.stringify(list));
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

/**
 * A setting written as "key = value" under a [section]: a TOML one, and an INI one, which the same line-by-line
 * reader finds and sets (an INI file's sections and keys look the same, and its values have no quotes to keep).
 */
function inSection(
  setting: ClientSetting | OtherClientSetting,
): setting is ClientSetting | Extract<OtherClientSetting, { format: 'ini' }> {
  return !('format' in setting) || setting.format === 'ini';
}

/**
 * A setting written as "key: value;" in a "#section { }" block of a style-sheet file, which EMI's emi.css is. It is
 * asked for before inSection, whose answer covers by its shape every setting that has a section and a key.
 */
function inBlock(
  setting: ClientSetting | OtherClientSetting,
): setting is Extract<OtherClientSetting, { format: 'css' }> {
  return 'format' in setting && setting.format === 'css';
}

/** The value as the file has it: null when it isn't there, undefined when the file isn't valid JSON. */
function valueNow(
  file: LinesFile,
  setting: ClientSetting | OtherClientSetting,
): string | null | undefined {
  if (inBlock(setting)) return getCssValue(file.lines, setting.section, setting.key);
  if (inSection(setting)) return getTomlValue(file.lines, setting.section, setting.key);
  if (setting.format === 'lines') return getLineValue(file.lines, setting.key);
  if (setting.format === 'resource_pack') {
    const list = resourcePacks(file);
    return list === null || list === undefined ? list : list.includes(setting.pack) ? 'on' : 'off';
  }
  try {
    return getJsonValue(file.lines.join('\n'), setting.path);
  } catch (error) {
    if (error instanceof JsonConfigError) return undefined;
    throw error;
  }
}

function setValue(
  file: LinesFile,
  setting: ClientSetting | OtherClientSetting,
  value: string,
): void {
  if (inBlock(setting)) setCssValue(file.lines, setting.section, setting.key, value);
  else if (inSection(setting)) setTomlValue(file.lines, setting.section, setting.key, value);
  else if (setting.format === 'lines')
    setLineValue(file.lines, setting.key, setting.separator, value);
  else if (setting.format === 'resource_pack') setResourcePack(file, setting.pack, value === 'on');
  else file.lines = setJsonValue(file.lines.join('\n'), setting.path, value).split('\n');
}

function sameValue(setting: ClientSetting | OtherClientSetting, a: string, b: string): boolean {
  return 'format' in setting && setting.format === 'json' ? sameJsonValue(a, b) : same(a, b);
}

/**
 * A JSON value that isn't there yet waits for the mod to make its file: ATMOSPHERICS takes whatever a file lacks as
 * off, its whole sky included. Mods fill in what a file of another kind lacks.
 */
function leftToMod(setting: LowSetting): boolean {
  return 'format' in setting && setting.format === 'json';
}

/**
 * Whether the game is at the Low graphics level without all of that level's mod settings, as after a pack update by an
 * app that doesn't know them. One the player changed themselves doesn't count.
 */
export async function lowSettingsMissing(
  gameDir: string,
  low: readonly LowSetting[],
): Promise<boolean> {
  if (low.length === 0 || (await readGraphicsLevel(gameDir)) !== 'low') return false;
  const record = await readPackRecord(gameDir);
  for (const setting of low) {
    const now = valueNow(await readLinesFile(settingPath(gameDir, setting.file)), setting);
    if (now === undefined || (now === null && leftToMod(setting))) continue;
    if (now !== null && sameValue(setting, now, setting.value)) continue;
    const before = record.settings.get(recordName(settingId(setting))) ?? setting.normal;
    if (now === null || sameValue(setting, now, before)) return true;
  }
  return false;
}

/**
 * Sets the pack's client settings in a game folder: `settings` in TOML files, `other` in files of the other kinds, and
 * `low` as the folder's graphics level asks. `stamp` names the backup folder (see backupStamp).
 */
export async function applyClientSettings(
  gameDir: string,
  settings: readonly ClientSetting[],
  stamp: string,
  other: readonly OtherClientSetting[] = [],
  low: readonly LowSetting[] = [],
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

  for (const setting of [...settings, ...other]) {
    const file = await read(setting.file);
    const now = valueNow(file, setting);
    if (now === undefined) {
      kept.push(setting);
      continue;
    }
    if (now !== null && sameValue(setting, now, setting.value)) continue;
    const before = record.settings.get(recordName(settingId(setting)));
    if (now !== null && before !== undefined && !sameValue(setting, now, before)) {
      kept.push(setting);
      continue;
    }
    setValue(file, setting, setting.value);
    changed.add(setting.file);
    applied.push(setting);
  }

  // The Low level's own settings. Their normal values are known, so one that is neither that nor what the pack set is
  // the player's, the first time too. At another level only what the pack set here before goes back.
  const level = low.length === 0 ? null : await readGraphicsLevel(gameDir);
  const recorded: [string, string][] = [];
  for (const setting of low) {
    const id = settingId(setting);
    const before = record.settings.get(recordName(id));
    if (level !== 'low' && before === undefined) continue;
    if (level === null) {
      if (before !== undefined) recorded.push([id, before]);
      continue;
    }
    const file = await read(setting.file);
    const now = valueNow(file, setting);
    const wanted = level === 'low' ? setting.value : setting.normal;
    if (now === null && (level !== 'low' || leftToMod(setting))) continue;
    if (level === 'low') recorded.push([id, setting.value]);
    if (now !== null && now !== undefined && sameValue(setting, now, wanted)) continue;
    if (now === undefined || (now !== null && !sameValue(setting, now, before ?? setting.normal))) {
      kept.push(setting);
      continue;
    }
    setValue(file, setting, wanted);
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
  await writePackRecord(gameDir, 'settings', [
    ...[...settings, ...other].map((s) => [settingId(s), s.value] as const),
    ...recorded,
  ]);
  return { applied, kept, backup };
}
