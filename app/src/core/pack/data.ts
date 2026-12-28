// The pack's data: release.json, mods.json, keybinds.json and settings.json, as a release carries them. The files
// come from a checked download, but they still decide file names and paths on the player's computer, so anything
// odd is refused here.
import {
  CRASH_RULES_FILE,
  crashRulesJson,
  readCrashRules,
  type CrashRule,
} from '../help/crash-rules.ts';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ArchiveError, type Archive } from '../archive/common.ts';
import { isObject, writeFileAtomic, type JsonObject } from '../files.ts';
import { isJsonValueText } from '../game/json-config.ts';
import { isCssSetting } from '../game/css-config.ts';
import { isLineSetting } from '../game/lines-config.ts';
import { compareVersions } from '../versions.ts';
import {
  QUEST_BOOK_FOLDER,
  QUEST_LOCALES,
  readQuestBook,
  readQuestBookJson,
  SnbtError,
  type QuestBookInfo,
} from './quests.ts';
import { isModPage, isWikiLink, PACK_NAME } from '../../shared/app.ts';
import {
  LANGUAGES,
  type Language,
  type PackText,
  type ShaderPackView,
} from '../../shared/types.ts';

export type PackDataProblem =
  /** A file isn't in the release or the folder. */
  | 'missing'
  /** A file is larger than any pack file should be. */
  | 'too-big'
  /** A file isn't JSON, or holds something the app won't use. */
  | 'bad-data'
  /** The release was made for a newer version of the app. */
  | 'needs-newer-app'
  /** release.json names another version than the release it came in. */
  | 'wrong-version'
  /** GitHub lists no pack release. */
  | 'no-release'
  /** The release's SHA256SUMS has no line for its zip. */
  | 'no-checksum'
  /** The release isn't signed by one of the app's keys (release-signature.ts). */
  | 'not-signed'
  /** The files can't be read or written. */
  | 'disk';

export class PackDataError extends Error {
  readonly problem: PackDataProblem;
  /** The file at fault, such as "mods.json" or "SHA256SUMS", when there is one. */
  readonly file: string | null;
  /** For 'needs-newer-app': the pack version. */
  readonly packVersion: string | null;
  /** For 'needs-newer-app': the oldest app version that reads the release, if it says. */
  readonly appMin: string | null;

  constructor(
    problem: PackDataProblem,
    message: string,
    options?: ErrorOptions & { file?: string; packVersion?: string; appMin?: string | null },
  ) {
    super(message, options);
    this.name = 'PackDataError';
    this.problem = problem;
    this.file = options?.file ?? null;
    this.packVersion = options?.packVersion ?? null;
    this.appMin = options?.appMin ?? null;
  }
}

export type ModSide = 'client' | 'server' | 'both' | 'unknown';
export type ModStatus = 'included' | 'optional' | 'proposed' | 'rejected' | 'unknown';

/**
 * The kinds of file mods.json pins ("type"; an entry without one is a mod). Shader packs are for Iris; gun packs are
 * for Timeless and Classics Zero (TaCZ).
 */
export type PackFileType = 'mod' | 'shaderpack' | 'gunpack';
export const PACK_FILE_TYPES: readonly PackFileType[] = ['mod', 'shaderpack', 'gunpack'];

/**
 * The folder in the game folder each kind of file goes in, as tools/check-mods.py has it: Iris lists the zips in
 * shaderpacks, and TaCZ loads gun packs from tacz.
 */
export const TYPE_FOLDERS: Readonly<Record<PackFileType, string>> = {
  mod: 'mods',
  shaderpack: 'shaderpacks',
  gunpack: 'tacz',
};

/** The ending each kind's file name has. */
export const TYPE_ENDINGS: Readonly<Record<PackFileType, string>> = {
  mod: '.jar',
  shaderpack: '.zip',
  gunpack: '.zip',
};

/** One entry of mods.json: a mod, or another file the pack pins (see `type`). */
export interface ModEntry {
  name: string;
  slug: string;
  /** What kind of file it is; 'unknown' for a kind this app doesn't know, which it never installs. */
  type: PackFileType | 'unknown';
  /** The mod's own version, or "" when mods.json doesn't say. */
  version: string;
  /** A plain file name ending in ".jar" for a mod and ".zip" for a shader pack or gun pack. */
  fileName: string;
  /** An https address. */
  url: string;
  /** 128 lowercase hex characters. */
  sha512: string;
  size: number;
  side: ModSide;
  status: ModStatus;
  /** Slugs of the mods this one needs. */
  requires: string[];
  /** For the pack's maintainers. */
  notes: string;
  /** The mod's page (an https address), or "". */
  page: string;
  /** The mod's own wiki or documentation (an https address, on any site), or "". */
  wiki: string;
  /** What the mod adds, written for players: in English and in Spanish, or "" where mods.json has no line. */
  about: { en: string; es: string };
  /** A library other mods need, which adds nothing of its own. */
  library: boolean;
  /**
   * The optional extras it comes with, by slug: an included entry that requires an extra is in a game exactly when
   * every extra it requires is chosen (Iris's shader packs come with Iris). Empty for every other entry.
   */
  comesWith: string[];
}

export interface ModsManifest {
  name: string;
  minecraft: string;
  mods: ModEntry[];
}

/** The NeoForge version a release uses, and where its installer comes from. */
export interface NeoForgeInfo {
  version: string;
  installerUrl: string;
  /** 64 lowercase hex characters. */
  installerSha256: string;
}

/** release.json, which the release build writes. */
export interface ReleaseInfo {
  name: string;
  /** The pack version, for example "1.0.2". A build from a working copy says "dev". */
  version: string;
  /** Where the pack is released, as GitHub OWNER/NAME. */
  repository: string;
  minecraft: string;
  neoForge: NeoForgeInfo;
  /** The Java version players' games need, for example "21". */
  clientJava: string;
  /** The release's data format. Releases from before the app have none, which counts as 1. */
  format: number;
  /** The oldest app version that understands this release, if the release says. */
  appMin: string | null;
}

export type KeyModifier = '' | 'ALT' | 'CONTROL' | 'SHIFT';
const KEY_MODIFIERS: readonly KeyModifier[] = ['', 'ALT', 'CONTROL', 'SHIFT'];

/** One key of keybinds.json. */
export interface KeyBinding {
  /** The options.txt name without "key_", for example "key.jump". */
  name: string;
  /** "key.keyboard.*" or "key.mouse.*"; "key.keyboard.unknown" means not bound. */
  key: string;
  modifier: KeyModifier;
  /** The group's English name, which is also its id. */
  group: string;
  /** The group's name; "es" is "" in releases without "groups_es", and other languages come from "groups_<code>". */
  groupName: PackText;
  /** The key's name: "label", "label_es" ("" in releases without it) and "label_<code>" for other languages. */
  label: PackText;
  /** What the key does ("about"), with "about_es" and "about_<code>"; "" in releases without the line. */
  about: PackText;
  /** Why the key is where it is, when the layout says ("note", "note_es", "note_<code>"). */
  note: PackText;
}

/** A key layout text: its English, and each other language's from the field `of` names ("" for missing Spanish). */
function inLanguages(english: unknown, of: (language: Language) => unknown): PackText {
  const out: PackText = { en: optionalText(english).trim(), es: optionalText(of('es')).trim() };
  for (const language of LANGUAGES) {
    if (language === 'en' || language === 'es') continue;
    const value = optionalText(of(language)).trim();
    if (value !== '') out[language] = value;
  }
  return out;
}

/**
 * The clash rules of the layout at the time, for releases whose keybinds.json doesn't have them: C was the weapon
 * abilities' shared key then (today's layout shares G instead).
 */
const EARLIER_NOT_CLASHES = String.raw`^(key\.)?(jei|sophisticatedcore|ponder|simplytooltips|ftbquests\.gui|trashslot)|xaero_quick_confirm|quark\.keybind\.back`;
const EARLIER_SHARED_KEYS = [
  'key.keyboard.c',
  'key.keyboard.c:ALT',
  'key.keyboard.left.alt',
  'key.keyboard.left.control',
  'key.keyboard.left.shift',
  'key.keyboard.r',
  'key.keyboard.space',
  'key.mouse.left',
  'key.mouse.right',
];

export interface KeybindsFile {
  optionsVersion: number;
  keys: KeyBinding[];
  /**
   * A pattern, to match ignoring case, for keys that only work in their own screens, so sharing a key with an
   * in-game action is fine. null when the file has none.
   */
  notClashes: string | null;
  /** Keys the layout shares on purpose, such as "key.keyboard.space". */
  sharedKeys: string[];
}

/** One entry of settings.json: one key in one [section] of a TOML file. */
export interface PackSetting {
  /** A path inside the game (or server) folder, with "/", for example "config/foo.toml". */
  file: string;
  /** "" is the top of the file. */
  section: string;
  key: string;
  /** The value as TOML text, for example "true" or "\"ftb_teams\"". */
  value: string;
  /** Why the pack sets it, in a sentence the player can read. */
  why: string;
}

/**
 * One entry of settings.json's "client_other" or "server_other": a setting in a mod's JSON file (one value, found by
 * the member names leading to it), plain file ("key<separator>value" lines), INI file ("key = value" under a
 * [section]) or style-sheet file ("key: value;" in a "#section { }" block, as EMI's emi.css), or, in "client_other", a
 * built-in resource pack turned "on" or "off" in options.txt. Entries of a format this app doesn't know are left out
 * when it reads the file, so a later pack can add formats.
 */
export type PackOtherSetting =
  | { format: 'json'; file: string; path: string[]; value: string; why: string }
  | { format: 'lines'; file: string; key: string; separator: string; value: string; why: string }
  | { format: 'ini'; file: string; section: string; key: string; value: string; why: string }
  | { format: 'css'; file: string; section: string; key: string; value: string; why: string }
  | { format: 'resource_pack'; file: string; pack: string; value: 'on' | 'off'; why: string };

/**
 * One entry of settings.json's "client_low": a setting in any of those files that only the Low graphics level uses.
 * `value` is what Low sets, and `normal` the mod's own default, which comes back with Medium or High.
 */
export type PackLowSetting = (PackSetting | PackOtherSetting) & { normal: string };

export interface SettingsFile {
  client: PackSetting[];
  server: PackSetting[];
  clientOther: PackOtherSetting[];
  serverOther: PackOtherSetting[];
  /** Empty for a release before 1.4.5. */
  clientLow: PackLowSetting[];
}

/** Everything the app knows about one pack release. */
export interface PackData {
  release: ReleaseInfo;
  mods: ModsManifest;
  keybinds: KeybindsFile;
  settings: SettingsFile;
  /** The files' text as released, so a saved copy holds the same text. */
  texts: Readonly<Record<PackFileName, string>>;
  /**
   * The quest book's chapters, from the release zip; null when they weren't read, as in a cache an older app made.
   * A release without a quest book has none.
   */
  quests: QuestBookInfo | null;
  /**
   * The pack's crash rules (pack/crash-rules.json); none in a release without the file, and null when they weren't
   * read, as in a cache an older app made.
   */
  crashRules: CrashRule[] | null;
}

export const PACK_FILES = ['release.json', 'mods.json', 'keybinds.json', 'settings.json'] as const;
export type PackFileName = (typeof PACK_FILES)[number];

/** The quest book's chapters, as the app keeps them in its cache beside the pack files. */
export const QUESTS_FILE = 'quests.json';

/**
 * The newest release format this app understands. Format 3 adds entries of other kinds to mods.json ("type":
 * shader packs and gun packs) and entries that come with an optional extra.
 */
export const SUPPORTED_FORMAT = 3;

/** Far more than any pack file needs. */
export const MAX_PACK_FILE_BYTES = 8 * 1024 * 1024;

const REPOSITORY_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const KEY_PATTERN = /^key\.[a-z]+\.[A-Za-z0-9._-]+$/;
const KEY_NAME_PATTERN = /^[A-Za-z0-9._-]+$/;
const WINDOWS_DEVICE = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

// ---------------------------------------------------------------- reading the files

function bad(file: string, problem: string, cause?: unknown): PackDataError {
  return new PackDataError('bad-data', `${file}: ${problem}`, {
    file,
    ...(cause === undefined ? {} : { cause }),
  });
}

function parseRoot(text: string, file: string): JsonObject {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw bad(file, "isn't JSON", error);
  }
  if (!isObject(value)) throw bad(file, 'is not a JSON object');
  return value;
}

/** A text field; it must be there and, unless `allowEmpty`, hold more than spaces. */
function text(o: JsonObject, key: string, file: string, where: string, allowEmpty = false): string {
  const value = o[key];
  if (typeof value !== 'string') throw bad(file, `${where} has no "${key}"`);
  if (!allowEmpty && value.trim() === '') throw bad(file, `${where} has an empty "${key}"`);
  return value;
}

const optionalText = (value: unknown): string => (typeof value === 'string' ? value : '');

function httpsUrl(value: string, file: string, where: string): string {
  if (!URL.canParse(value) || new URL(value).protocol !== 'https:') {
    throw bad(file, `${where} has a download address that isn't https: ${value}`);
  }
  return value;
}

export function readRelease(content: string): ReleaseInfo {
  const F = 'release.json';
  const root = parseRoot(content, F);
  const neoforge = root.neoforge;
  if (!isObject(neoforge)) throw bad(F, 'has no "neoforge" section');
  let format = 1;
  if (root.format !== undefined) {
    const value = root.format;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 1000) {
      throw bad(F, `has a "format" that isn't a whole number`);
    }
    format = value;
  }
  const repository = text(root, 'repository', F, 'the release');
  if (!REPOSITORY_PATTERN.test(repository)) throw bad(F, "has a repository that isn't OWNER/NAME");
  const installerSha256 = text(neoforge, 'installer_sha256', F, 'neoforge').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(installerSha256)) {
    throw bad(F, 'has a bad NeoForge installer checksum');
  }
  const neoForgeVersion = text(neoforge, 'version', F, 'neoforge');
  if (!KEY_NAME_PATTERN.test(neoForgeVersion)) {
    throw bad(F, `has a NeoForge version with odd characters: ${neoForgeVersion}`);
  }
  return {
    name: text(root, 'name', F, 'the release'),
    version: text(root, 'version', F, 'the release'),
    repository,
    minecraft: text(root, 'minecraft', F, 'the release'),
    neoForge: {
      version: neoForgeVersion,
      installerUrl: httpsUrl(text(neoforge, 'installer_url', F, 'neoforge'), F, 'neoforge'),
      installerSha256,
    },
    clientJava: typeof root.client_java === 'string' ? root.client_java : '21',
    format,
    appMin: typeof root.app_min === 'string' ? root.app_min : null,
  };
}

function readSide(value: unknown): ModSide {
  const side = typeof value === 'string' ? value.toLowerCase() : '';
  return side === 'client' || side === 'server' || side === 'both' ? side : 'unknown';
}

function readType(value: unknown): PackFileType | 'unknown' {
  if (value === undefined) return 'mod';
  return PACK_FILE_TYPES.find((t) => t === value) ?? 'unknown';
}

function readStatus(value: unknown): ModStatus {
  const status = typeof value === 'string' ? value.toLowerCase() : '';
  return status === 'included' ||
    status === 'optional' ||
    status === 'proposed' ||
    status === 'rejected'
    ? status
    : 'unknown';
}

export function readMods(content: string): ModsManifest {
  const F = 'mods.json';
  const root = parseRoot(content, F);
  const list = root.mods;
  if (!Array.isArray(list)) throw bad(F, 'has no "mods" list');
  const mods: ModEntry[] = [];
  list.forEach((item: unknown, index) => {
    if (!isObject(item)) throw bad(F, `entry ${index + 1} is not an object`);
    const name = text(item, 'name', F, `entry ${index + 1}`);
    const where = `mod "${name}"`;
    const type = readType(item.type);
    const fileName = text(item, 'filename', F, where);
    // An entry of a kind this app doesn't know is never installed, so only its name has to be safe.
    const ending = type === 'unknown' ? '' : TYPE_ENDINGS[type];
    if (!isSafeFileName(fileName) || !fileName.toLowerCase().endsWith(ending)) {
      throw bad(F, `${where} has a file name the app won't use: ${fileName}`);
    }
    const sha512 = text(item, 'sha512', F, where).toLowerCase();
    if (!/^[0-9a-f]{128}$/.test(sha512)) throw bad(F, `${where} has a bad sha512`);
    const size = item.size;
    if (typeof size !== 'number' || !Number.isSafeInteger(size)) {
      throw bad(F, `${where} has no size`);
    }
    if (size < 0) throw bad(F, `${where} has a negative size`);
    const requires = Array.isArray(item.requires)
      ? item.requires.filter((r: unknown): r is string => typeof r === 'string' && r !== '')
      : [];
    const notes = optionalText(item.notes);
    const page = optionalText(item.page);
    const wiki = optionalText(item.wiki);
    const mod: ModEntry = {
      name,
      slug: text(item, 'slug', F, where),
      type,
      version: optionalText(item.version),
      fileName,
      url: httpsUrl(text(item, 'url', F, where), F, where),
      sha512,
      size,
      side: readSide(item.side),
      status: readStatus(item.status),
      requires,
      notes,
      // A page elsewhere than the mod sites isn't shown: the app opens only those.
      page: isModPage(page) ? page : '',
      // Any site, as a plain https address; releases before the field have none.
      wiki: isWikiLink(wiki) ? wiki : '',
      about: { en: optionalText(item.about).trim(), es: optionalText(item.about_es).trim() },
      // Releases before "library" was in mods.json say so in the notes.
      library: typeof item.library === 'boolean' ? item.library : /^library\b/i.test(notes.trim()),
      comesWith: [],
    };
    mods.push(mod);
  });
  // An included entry that requires an extra comes with it.
  const extras = new Set(mods.filter(isExtraMod).map((mod) => mod.slug.toLowerCase()));
  for (const mod of mods) {
    if (mod.status === 'included') {
      mod.comesWith = mod.requires.filter((slug) => extras.has(slug.toLowerCase()));
    }
  }
  // Two files in one folder of a player's game can't share a name. Windows ignores case, so neither does this.
  const fileNames = new Set<string>();
  for (const mod of mods) {
    if (!isCoreMod(mod) && !isExtraMod(mod) && !comesWithExtra(mod)) continue;
    const key = `${typeFolder(mod)}/${mod.fileName.toLowerCase()}`;
    if (fileNames.has(key)) throw bad(F, `two entries use the file name ${mod.fileName}`);
    fileNames.add(key);
  }
  return {
    name: text(root, 'name', F, 'the pack'),
    minecraft: text(root, 'minecraft', F, 'the pack'),
    mods,
  };
}

export function readKeybinds(content: string): KeybindsFile {
  const F = 'keybinds.json';
  const root = parseRoot(content, F);
  const optionsVersion = root.options_version;
  if (typeof optionsVersion !== 'number' || !Number.isSafeInteger(optionsVersion)) {
    throw bad(F, 'has no options_version');
  }
  const list = root.keys;
  if (!Array.isArray(list)) throw bad(F, 'has no "keys" list');
  // The groups' names in other languages, by English name ("groups_es", "groups_de"...). Releases up to 1.4.0 have
  // none; up to 1.4.1, Spanish only.
  const groupNames = new Map<string, JsonObject>();
  for (const language of LANGUAGES) {
    const names = root[`groups_${language}`];
    if (language !== 'en' && isObject(names)) groupNames.set(language, names);
  }
  const keys: KeyBinding[] = [];
  const names = new Set<string>();
  list.forEach((item: unknown, index) => {
    if (!isObject(item)) throw bad(F, `entry ${index + 1} is not an object`);
    const name = text(item, 'name', F, `entry ${index + 1}`);
    if (!KEY_NAME_PATTERN.test(name)) throw bad(F, `key ${index + 1} has a bad name: ${name}`);
    if (names.has(name.toLowerCase())) throw bad(F, `key ${name} is listed twice`);
    names.add(name.toLowerCase());
    const key = text(item, 'key', F, name);
    if (!KEY_PATTERN.test(key)) throw bad(F, `key ${name} has a bad value: ${key}`);
    const modifier = KEY_MODIFIERS.find((m) => m === optionalText(item.modifier));
    if (modifier === undefined) {
      throw bad(F, `key ${name} has a bad modifier: ${optionalText(item.modifier)}`);
    }
    const group = optionalText(item.group);
    keys.push({
      name,
      key,
      modifier,
      group,
      groupName: inLanguages(group, (language) => {
        const names = groupNames.get(language);
        return names !== undefined && Object.hasOwn(names, group) ? names[group] : undefined;
      }),
      // Releases up to 1.4.0 have the key's name and note in English only, up to 1.4.1 in English and Spanish.
      label: inLanguages(item.label, (language) => item[`label_${language}`]),
      // What the key does. Releases up to 1.2.0 have no such line.
      about: inLanguages(item.about, (language) => item[`about_${language}`]),
      note: inLanguages(item.note, (language) => item[`note_${language}`]),
    });
  });

  // Both are used when the app looks for keys that do more than one thing. Releases up to 1.0.2 have neither,
  // and the app that installed them knew these rules itself: the same rules stand in for them here.
  let notClashes: string | null = root.not_clashes === undefined ? EARLIER_NOT_CLASHES : null;
  if (root.not_clashes !== undefined) {
    if (typeof root.not_clashes !== 'string') throw bad(F, '"not_clashes" must be a pattern');
    try {
      new RegExp(root.not_clashes, 'i');
    } catch (error) {
      throw bad(F, `"not_clashes" isn't a valid pattern`, error);
    }
    notClashes = root.not_clashes;
  }
  const shared: unknown = root.shared_keys ?? EARLIER_SHARED_KEYS;
  const sharedKeys = Array.isArray(shared)
    ? shared.filter((s: unknown): s is string => typeof s === 'string')
    : [];
  if (!Array.isArray(shared) || sharedKeys.length !== shared.length) {
    throw bad(F, '"shared_keys" must be a list of keys');
  }
  return { optionsVersion, keys, notClashes, sharedKeys };
}

function readSettingList(value: unknown, file: string, side: string): PackSetting[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw bad(file, `"${side}" is not a list`);
  return value.map((item: unknown, index) => {
    const where = `${side} entry ${index + 1}`;
    if (!isObject(item)) throw bad(file, `${where} is not an object`);
    return readTomlSetting(item, file, where);
  });
}

function readTomlSetting(item: JsonObject, file: string, where: string): PackSetting {
  const setting: PackSetting = {
    file: text(item, 'file', file, where),
    section: text(item, 'section', file, where, true),
    key: text(item, 'key', file, where),
    value: text(item, 'value', file, where),
    why: optionalText(item.why),
  };
  if (!isSafeRelativePath(setting.file) || !setting.file.toLowerCase().endsWith('.toml')) {
    throw bad(file, `${where} names a file the app won't touch: ${setting.file}`);
  }
  // Each setting is written as one line of a TOML file.
  if ([setting.section, setting.key, setting.value].some((t) => /[\r\n]/.test(t))) {
    throw bad(file, `${where} has a line break in it`);
  }
  return setting;
}

const LINES_FILE = /\.(txt|properties|cfg|ini)$/i;
/** A section's or key's name in an INI file. */
const INI_NAME = /^[A-Za-z0-9_.-]+$/;
/** A value in an INI file: one line without a comment sign, the same after trimming. */
const INI_VALUE = /^[^\s#;]([^\r\n#;]*[^\s#;])?$/;

function readOtherSettingList(value: unknown, file: string, side: string): PackOtherSetting[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw bad(file, `"${side}" is not a list`);
  return value.flatMap((item: unknown, index) => {
    const where = `${side} entry ${index + 1}`;
    if (!isObject(item)) throw bad(file, `${where} is not an object`);
    return readOtherSetting(item, file, where) ?? [];
  });
}

/** null for a format this app doesn't know. */
function readOtherSetting(item: JsonObject, file: string, where: string): PackOtherSetting | null {
  const target = text(item, 'file', file, where);
  const why = optionalText(item.why);
  const value = text(item, 'value', file, where, true);
  if (item.format === 'json') {
    const path = item.path;
    if (
      !Array.isArray(path) ||
      path.length === 0 ||
      !path.every((p) => typeof p === 'string' && p !== '')
    ) {
      throw bad(file, `${where} needs "path", a list of member names`);
    }
    if (!isSafeRelativePath(target) || !target.toLowerCase().endsWith('.json')) {
      throw bad(file, `${where} names a file the app won't touch: ${target}`);
    }
    if (!isJsonValueText(value))
      throw bad(file, `${where} has a value that isn't JSON on one line`);
    return { format: 'json', file: target, path: path as string[], value, why };
  }
  if (item.format === 'lines') {
    const key = text(item, 'key', file, where);
    const separator = text(item, 'separator', file, where);
    if (!isSafeRelativePath(target) || !LINES_FILE.test(target)) {
      throw bad(file, `${where} names a file the app won't touch: ${target}`);
    }
    if (!isLineSetting(key, separator, value))
      throw bad(file, `${where} can't be written as one line`);
    return { format: 'lines', file: target, key, separator, value, why };
  }
  if (item.format === 'ini') {
    const section = text(item, 'section', file, where);
    const key = text(item, 'key', file, where);
    if (!isSafeRelativePath(target) || !target.toLowerCase().endsWith('.ini')) {
      throw bad(file, `${where} names a file the app won't touch: ${target}`);
    }
    if (!INI_NAME.test(section) || !INI_NAME.test(key) || !INI_VALUE.test(value))
      throw bad(file, `${where} can't be written as one line of a section`);
    return { format: 'ini', file: target, section, key, value, why };
  }
  if (item.format === 'css') {
    const section = text(item, 'section', file, where);
    const key = text(item, 'key', file, where);
    if (!isSafeRelativePath(target) || !target.toLowerCase().endsWith('.css')) {
      throw bad(file, `${where} names a file the app won't touch: ${target}`);
    }
    if (!isCssSetting(section, key, value))
      throw bad(file, `${where} can't be written as one line of a block`);
    return { format: 'css', file: target, section, key, value, why };
  }
  if (item.format === 'resource_pack') {
    const pack = text(item, 'pack', file, where);
    if (target !== 'options.txt') {
      throw bad(file, `${where} names a file the app won't touch: ${target}`);
    }
    if (!isResourcePackId(pack))
      throw bad(file, `${where} names a resource pack the app won't touch`);
    if (value !== 'on' && value !== 'off')
      throw bad(file, `${where} has a value other than on or off`);
    return { format: 'resource_pack', file: target, pack, value, why };
  }
  return null;
}

/** A built-in resource pack's id as options.txt lists it; the player's own packs ("file/...") stay theirs. */
function isResourcePackId(id: string): boolean {
  return /^[^\s"\\]+$/.test(id) && !id.startsWith('file/');
}

/** "client_low": TOML settings have no format, the others have theirs. */
function readLowSettingList(value: unknown, file: string): PackLowSetting[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw bad(file, '"client_low" is not a list');
  return value.flatMap((item: unknown, index) => {
    const where = `client_low entry ${index + 1}`;
    if (!isObject(item)) throw bad(file, `${where} is not an object`);
    const read = (one: JsonObject) =>
      one.format === undefined
        ? readTomlSetting(one, file, where)
        : readOtherSetting(one, file, where);
    if (item.format === 'resource_pack')
      throw bad(file, `${where} is a resource pack, which no level changes`);
    const setting = read(item);
    // The normal value is written the same way, so it has to pass the same checks.
    const normal = read({ ...item, value: item.normal });
    return setting === null || normal === null ? [] : { ...setting, normal: normal.value };
  });
}

export function readSettings(content: string): SettingsFile {
  const F = 'settings.json';
  const root = parseRoot(content, F);
  return {
    client: readSettingList(root.client, F, 'client'),
    server: readSettingList(root.server, F, 'server'),
    clientOther: readOtherSettingList(root.client_other, F, 'client_other'),
    serverOther: readOtherSettingList(root.server_other, F, 'server_other'),
    clientLow: readLowSettingList(root.client_low, F),
  };
}

/** A plain file name that works on Windows, macOS and Linux: no folders, nothing Windows treats specially. */
export function isSafeFileName(name: string): boolean {
  if (name === '' || name.length > 200 || name === '.' || name === '..') return false;
  if (name.endsWith('.') || name.endsWith(' ')) return false;
  for (let k = 0; k < name.length; k++) {
    if (name.charCodeAt(k) < 0x20) return false;
  }
  if (/[<>:"/\\|?*]/.test(name)) return false;
  return !WINDOWS_DEVICE.test((name.split('.')[0] ?? '').trimEnd());
}

/** A relative path that stays inside the folder it is joined to, such as "config/foo.toml". */
export function isSafeRelativePath(path: string): boolean {
  if (path === '' || path.length > 260) return false;
  if (path.startsWith('/') || path.startsWith('\\') || path.includes(':')) return false;
  return path.split(/[/\\]/).every(isSafeFileName);
}

// ---------------------------------------------------------------- the four files together

/**
 * Reads the four files' text. Throws PackDataError: 'needs-newer-app' for a release made for a newer app than
 * `appVersion`, else 'missing' or 'bad-data'.
 */
export function packDataFromTexts(
  texts: Partial<Record<PackFileName, string>>,
  appVersion: string,
): PackData {
  const all = {} as Record<PackFileName, string>;
  for (const name of PACK_FILES) {
    const content = texts[name];
    if (content === undefined) {
      throw new PackDataError('missing', `${name}: is missing from the release`, { file: name });
    }
    all[name] = content;
  }
  // The format comes first: a newer format may not even read the way this app expects.
  checkAppVersion(all['release.json'], appVersion);
  return {
    release: readRelease(all['release.json']),
    mods: readMods(all['mods.json']),
    keybinds: readKeybinds(all['keybinds.json']),
    settings: readSettings(all['settings.json']),
    texts: all,
    quests: null,
    crashRules: null,
  };
}

function checkAppVersion(releaseText: string, appVersion: string): void {
  const root = parseRoot(releaseText, 'release.json');
  const format = root.format;
  const appMin = typeof root.app_min === 'string' ? root.app_min : null;
  const tooNew =
    typeof format === 'number' && Number.isInteger(format) && format > SUPPORTED_FORMAT;
  if (tooNew || (appMin !== null && compareVersions(appVersion, appMin) < 0)) {
    const packVersion = typeof root.version === 'string' ? root.version : '?';
    throw new PackDataError(
      'needs-newer-app',
      `Pack ${packVersion} needs a newer version of the CosmioCraft app` +
        (appMin === null ? '.' : ` (${appMin} or later).`),
      { file: 'release.json', packVersion, appMin },
    );
  }
}

function decode(bytes: Uint8Array, file: string): string {
  if (bytes.length > MAX_PACK_FILE_BYTES) {
    throw new PackDataError('too-big', `${file}: is too big`, { file });
  }
  try {
    // A byte order mark is dropped.
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch (error) {
    throw bad(file, "isn't UTF-8 text", error);
  }
}

/** Reads the files from a folder, such as the app's cache of a release. */
export async function readPackData(folder: string, appVersion: string): Promise<PackData> {
  const texts: Partial<Record<PackFileName, string>> = {};
  for (const name of PACK_FILES) {
    let bytes: Uint8Array;
    try {
      bytes = await readFile(join(folder, name));
    } catch (error) {
      const missing = error instanceof Error && 'code' in error && error.code === 'ENOENT';
      throw new PackDataError(
        missing ? 'missing' : 'disk',
        `${name}: ${missing ? 'is missing from' : "can't be read in"} ${folder}`,
        { file: name, cause: error },
      );
    }
    texts[name] = decode(bytes, name);
  }
  const data = packDataFromTexts(texts, appVersion);
  // Kept by an app that reads the quest book; an older one's cache has none, and the release is read again.
  const quests = await readFile(join(folder, QUESTS_FILE), 'utf8').catch(() => null);
  const rules = await readFile(join(folder, CRASH_RULES_FILE), 'utf8').catch(() => null);
  return {
    ...data,
    quests: quests === null ? null : readQuestBookJson(quests),
    crashRules: rules === null ? null : readCrashRules(rules),
  };
}

/** Reads the files from a release zip, where they are "<packName>/pack/<file>". */
export function packDataFromZip(
  zip: Archive,
  appVersion: string,
  packName: string = PACK_NAME,
): PackData {
  const texts: Partial<Record<PackFileName, string>> = {};
  for (const name of PACK_FILES) {
    const entry = zip.find(`${packName}/pack/${name}`);
    if (entry?.type !== 'file') {
      throw new PackDataError('missing', `${name}: is missing from the release zip`, {
        file: name,
      });
    }
    if (entry.size > MAX_PACK_FILE_BYTES) {
      throw new PackDataError('too-big', `${name}: is too big`, { file: name });
    }
    let bytes: Uint8Array;
    try {
      bytes = zip.read(entry);
    } catch (error) {
      if (error instanceof ArchiveError) throw bad(name, error.message, error);
      throw error;
    }
    texts[name] = decode(bytes, name);
  }
  return {
    ...packDataFromTexts(texts, appVersion),
    quests: questBookFromZip(zip, packName),
    crashRules: crashRulesFromZip(zip, packName),
  };
}

/** The crash rules a release zip carries; none when it has no rules file (older releases) or can't be read. */
export function crashRulesFromZip(zip: Archive, packName: string = PACK_NAME): CrashRule[] {
  const entry = zip.find(`${packName}/pack/${CRASH_RULES_FILE}`);
  if (entry?.type !== 'file' || entry.size > MAX_PACK_FILE_BYTES) return [];
  try {
    return readCrashRules(new TextDecoder('utf-8', { fatal: true }).decode(zip.read(entry)));
  } catch {
    return [];
  }
}

/**
 * The quest book a release zip carries for servers. A book that can't be read leaves the guide without chapters,
 * not the player without the pack: it is logged by the caller as missing.
 */
export function questBookFromZip(zip: Archive, packName: string = PACK_NAME): QuestBookInfo {
  const base = `${packName}/${QUEST_BOOK_FOLDER}/`;
  const text = (name: string): string | null => {
    const entry = zip.find(base + name);
    if (entry?.type !== 'file' || entry.size > MAX_PACK_FILE_BYTES) return null;
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(zip.read(entry));
    } catch {
      return null;
    }
  };
  const chapters = new Map<string, string>();
  for (const entry of zip.entries) {
    if (entry.type !== 'file' || !entry.name.startsWith(`${base}chapters/`)) continue;
    const fileName = entry.name.slice(base.length + 'chapters/'.length);
    if (fileName.includes('/') || !fileName.toLowerCase().endsWith('.snbt')) continue;
    const content = text(`chapters/${fileName}`);
    if (content !== null) chapters.set(fileName, content);
  }
  // A release without a book is read all the same: its copy in the cache is whole.
  if (chapters.size === 0) return { groups: [], texts: {} };
  try {
    const own = new Map<Language, string>();
    for (const [language, locale] of Object.entries(QUEST_LOCALES) as [Language, string][]) {
      const content = text(`lang/${locale}.snbt`);
      if (content !== null) own.set(language, content);
    }
    return readQuestBook({
      groups: text('chapter_groups.snbt'),
      chapters,
      lang: text('lang/en_us.snbt'),
      own,
    });
  } catch (error) {
    if (error instanceof SnbtError) return { groups: [], texts: {} };
    throw error;
  }
}

/** Writes the four files, and the quest book's chapters when they were read, to a folder, each replaced whole. */
export async function savePackData(data: PackData, folder: string): Promise<void> {
  const files: [string, string][] = PACK_FILES.map((name) => [name, data.texts[name]]);
  if (data.quests !== null) files.push([QUESTS_FILE, JSON.stringify(data.quests)]);
  if (data.crashRules !== null) files.push([CRASH_RULES_FILE, crashRulesJson(data.crashRules)]);
  for (const [name, text] of files) {
    try {
      await writeFileAtomic(join(folder, name), text);
    } catch (error) {
      throw new PackDataError('disk', `${name}: can't be written in ${folder}`, {
        file: name,
        cause: error,
      });
    }
  }
}

// ---------------------------------------------------------------- the mods a game gets

/** Players have it in their game: it is not a server-only mod, and the app knows its kind. */
export function isForPlayers(mod: ModEntry): boolean {
  return (mod.side === 'client' || mod.side === 'both') && mod.type !== 'unknown';
}

/** Every player's game gets it. */
export function isCoreMod(mod: ModEntry): boolean {
  return isForPlayers(mod) && mod.status === 'included' && mod.comesWith.length === 0;
}

/** An extra the player may choose. */
export function isExtraMod(mod: ModEntry): boolean {
  return isForPlayers(mod) && mod.status === 'optional';
}

/** It comes with one or more extras: a game has it exactly when every one of them is chosen. */
export function comesWithExtra(mod: ModEntry): boolean {
  return isForPlayers(mod) && mod.status === 'included' && mod.comesWith.length > 0;
}

/** The folder in the game folder the entry's file goes in ("mods" for a kind the app doesn't know). */
export function typeFolder(mod: ModEntry): string {
  return TYPE_FOLDERS[mod.type === 'unknown' ? 'mod' : mod.type];
}

/** The entries that come with an extra (by slug, ignoring case), in mods.json order. */
export function comingWith(data: PackData, slug: string): ModEntry[] {
  const extra = slug.toLowerCase();
  return data.mods.mods.filter(
    (mod) => comesWithExtra(mod) && mod.comesWith.some((s) => s.toLowerCase() === extra),
  );
}

/** The shader packs that come with an extra, as the screens show them. */
export function shaderPacksWith(data: PackData, slug: string): ShaderPackView[] {
  return comingWith(data, slug)
    .filter((mod) => mod.type === 'shaderpack')
    .map((mod) => ({ slug: mod.slug, name: mod.name, about: mod.about }));
}

/** The mods every player's game gets, in mods.json order. */
export function coreMods(data: PackData): ModEntry[] {
  return data.mods.mods.filter(isCoreMod);
}

/** The extras a player may choose, in mods.json order. Each lists in `requires` the slugs it needs. */
export function extraMods(data: PackData): ModEntry[] {
  return data.mods.mods.filter(isExtraMod);
}

/**
 * The files a game gets: every core mod, the chosen extras (by slug, ignoring case) and what comes with them, in
 * mods.json order.
 */
export function wantedMods(data: PackData, extras: Iterable<string>): ModEntry[] {
  const chosen = new Set([...extras].map((slug) => slug.toLowerCase()));
  return data.mods.mods.filter(
    (mod) =>
      isCoreMod(mod) ||
      (isExtraMod(mod) && chosen.has(mod.slug.toLowerCase())) ||
      (comesWithExtra(mod) && mod.comesWith.every((slug) => chosen.has(slug.toLowerCase()))),
  );
}

/** Every mod in `wanted` that needs a slug that isn't in `wanted`, with that slug. */
export function missingRequirements(
  wanted: readonly ModEntry[],
): { mod: ModEntry; needs: string }[] {
  const slugs = new Set(wanted.map((mod) => mod.slug.toLowerCase()));
  return wanted.flatMap((mod) =>
    mod.requires
      .filter((needs) => !slugs.has(needs.toLowerCase()))
      .map((needs) => ({ mod, needs })),
  );
}
