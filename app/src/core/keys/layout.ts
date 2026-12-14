// The pack's key layout in a game folder's options.txt. Installs and updates set the layout but keep any key the
// player changed; "reset" puts every key back; one key can go back on its own. The game must be closed meanwhile,
// or it writes its own keys over these when it quits.
//
// A key's line is "key_<name>:<key>" or, with a NeoForge modifier, "key_<name>:<key>:<MODIFIER>". Key codes stay
// codes here ("key.keyboard.left.alt", "key.mouse.middle"); the screens put them into words.
import { join } from 'node:path';
import {
  BACKUPS_FOLDER,
  addVersionIfNew,
  backUpFile,
  readLinesFile,
  readOptions,
  saveLinesFile,
} from '../game/options.ts';
import { readPackRecord, recordName, recordPackValue, writePackRecord } from './record.ts';

/** One key of pack/keybinds.json. */
export interface LayoutKey {
  /** The options.txt name without "key_", for example "key.jump". */
  name: string;
  /** "key.keyboard.*" or "key.mouse.*"; "key.keyboard.unknown" means not set. */
  key: string;
  /** "", "ALT", "CONTROL" or "SHIFT". */
  modifier: string;
  /** The group's English name, which is also its id. */
  group: string;
  /** The group's name, the key's name, what it does and the note, each in English and in Spanish. */
  groupName: { en: string; es: string };
  label: { en: string; es: string };
  about: { en: string; es: string };
  note: { en: string; es: string };
}

/** What decides a clash, from pack/keybinds.json ("not_clashes" and "shared_keys"). */
export interface ClashRules {
  /**
   * A pattern for keys that only work inside their own screens (JEI's, the quest book's), matched without case;
   * null when there is none.
   */
  notClashes: string | null;
  /** Keys the layout shares on purpose, with any modifier as in options.txt ("key.keyboard.space"). */
  sharedKeys: readonly string[];
}

/** pack/keybinds.json. */
export interface KeyLayout extends ClashRules {
  /** "options_version": the data version a new options.txt starts with. */
  optionsVersion: number;
  keys: readonly LayoutKey[];
}

/** A key code and its modifier. */
export interface Binding {
  key: string;
  /** "" for none. */
  modifier: string;
}

/** Two or more actions on the same key and modifier. */
export interface KeyClash extends Binding {
  /** The actions' options.txt names, without "key_", in the order options.txt lists them. */
  names: string[];
}

export type KeyLayoutProblem = 'unknown-key' | 'bad-pattern';

export class KeyLayoutError extends Error {
  readonly problem: KeyLayoutProblem;

  constructor(problem: KeyLayoutProblem, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'KeyLayoutError';
    this.problem = problem;
  }
}

const NOT_SET = 'key.keyboard.unknown';
const KEY_LINE = /^key_([^:]+):(.*)$/i;

/** A binding as options.txt writes it: "key.keyboard.z" or "key.keyboard.z:ALT". */
export function keyValue(binding: Binding): string {
  return binding.modifier === '' ? binding.key : `${binding.key}:${binding.modifier}`;
}

/** Reads "key.keyboard.z:ALT". NeoForge may write ":NONE" for no modifier, which means the same as none. */
export function parseKeyValue(value: string): Binding {
  const at = value.indexOf(':');
  if (at < 0) return { key: value, modifier: '' };
  const modifier = value.slice(at + 1);
  return { key: value.slice(0, at), modifier: modifier.toUpperCase() === 'NONE' ? '' : modifier };
}

function pick(binding: Binding): Binding {
  return { key: binding.key, modifier: binding.modifier };
}

function sameBinding(a: Binding, b: Binding): boolean {
  return keyValue(a).toLowerCase() === keyValue(b).toLowerCase();
}

export function isNotSet(binding: Binding): boolean {
  return binding.key.toLowerCase().startsWith(NOT_SET);
}

interface KeyLine extends Binding {
  name: string;
  /** Its line in options.txt. */
  index: number;
}

/** Every key in options.txt by recordName; a name there twice counts once, at its last line, as Minecraft reads it. */
function readKeyLines(lines: readonly string[]): Map<string, KeyLine> {
  const keys = new Map<string, KeyLine>();
  lines.forEach((line, index) => {
    const match = KEY_LINE.exec(line);
    const name = match?.[1];
    if (match === null || name === undefined) return;
    keys.set(recordName(name), { name, index, ...parseKeyValue(match[2] ?? '') });
  });
  return keys;
}

/** The not_clashes pattern, or null when the layout has none. */
function notClashesPattern(rules: ClashRules): RegExp | null {
  if (rules.notClashes === null) return null;
  try {
    return new RegExp(rules.notClashes, 'i');
  } catch (error) {
    throw new KeyLayoutError('bad-pattern', `not_clashes isn't a pattern: ${rules.notClashes}`, {
      cause: error,
    });
  }
}

/**
 * Keys bound to the same key and modifier, across every key in options.txt (the game's own too). Keys that only
 * work in their own screens, keys not set, and the keys the layout shares on purpose don't count.
 */
export function findClashes(lines: readonly string[], rules: ClashRules): KeyClash[] {
  const notClashes = notClashesPattern(rules);
  const shared = new Set(rules.sharedKeys.map((k) => k.toLowerCase()));
  const groups = new Map<string, KeyClash>();
  for (const line of readKeyLines(lines).values()) {
    if (notClashes?.test(line.name) === true || isNotSet(line)) continue;
    const value = keyValue(line).toLowerCase();
    const group = groups.get(value);
    if (group === undefined)
      groups.set(value, { key: line.key, modifier: line.modifier, names: [line.name] });
    else group.names.push(line.name);
  }
  return [...groups]
    .filter(([value, group]) => group.names.length > 1 && !shared.has(value))
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, group]) => group);
}

/** What happened when the layout was set. */
export interface KeysReport {
  /** Keys written now. */
  changed: number;
  /** Keys that already had the pack's binding. */
  same: number;
  /** Names of keys the player changed themselves, which were kept. */
  kept: string[];
  /** The copy of options.txt as it was before, or null if nothing changed or there was no options.txt yet. */
  backup: string | null;
  /** Layout keys missing from options.txt when it is read back: something else (the game) wrote it meanwhile. */
  missingAfter: number;
  clashes: KeyClash[];
}

/**
 * Sets the pack's layout in options.txt. A key the player changed is kept unless `reset` is true; a key still at
 * what the pack set last time follows the layout. `stamp` names the backup copy (see backupStamp).
 */
export async function applyKeyLayout(
  gameDir: string,
  layout: KeyLayout,
  options: { stamp: string; reset?: boolean },
): Promise<KeysReport> {
  const reset = options.reset ?? false;
  const record = await readPackRecord(gameDir);
  const file = await readOptions(gameDir);
  addVersionIfNew(file, layout.optionsVersion);
  const current = readKeyLines(file.lines);
  let changed = 0;
  let same = 0;
  const kept: string[] = [];

  for (const key of layout.keys) {
    const line = `key_${key.name}:${keyValue(key)}`;
    const now = current.get(recordName(key.name));
    if (now === undefined) {
      file.lines.push(line);
      const index = file.lines.length - 1;
      current.set(recordName(key.name), { name: key.name, index, ...pick(key) });
      changed++;
      continue;
    }
    if (sameBinding(now, key)) {
      same++;
      continue;
    }
    const before = record.keys.get(recordName(key.name));
    if (reset || before === undefined || sameBinding(now, parseKeyValue(before))) {
      file.lines[now.index] = line;
      changed++;
    } else {
      kept.push(key.name);
    }
  }

  let backup: string | null = null;
  if (changed > 0) {
    if (file.existed) {
      backup = join(gameDir, BACKUPS_FOLDER, `options-${options.stamp}.txt`);
      await backUpFile(file.path, backup);
    }
    await saveLinesFile(file);
  }

  // What the pack set, for every key: the ones kept as the player's too.
  await writePackRecord(
    gameDir,
    'keys',
    layout.keys.map((k) => [k.name, keyValue(k)] as const),
  );

  // A read-only file or a game still running would lose the keys, so options.txt is read back.
  const after = readKeyLines((await readLinesFile(file.path)).lines);
  const missingAfter = layout.keys.filter((k) => !after.has(recordName(k.name))).length;
  return { changed, same, kept, backup, missingAfter, clashes: findClashes(file.lines, layout) };
}

/** Sets every key to the pack's layout, the keys the player changed too. A copy of options.txt is kept. */
export async function resetKeys(
  gameDir: string,
  layout: KeyLayout,
  stamp: string,
): Promise<KeysReport> {
  return await applyKeyLayout(gameDir, layout, { stamp, reset: true });
}

/**
 * Sets one key back to the pack's binding. True if options.txt changed. One key is easy to set again in the game,
 * so no copy is kept.
 */
export async function resetKey(gameDir: string, layout: KeyLayout, name: string): Promise<boolean> {
  const key = layout.keys.find((k) => recordName(k.name) === recordName(name));
  if (key === undefined)
    throw new KeyLayoutError('unknown-key', `Not a key of the layout: ${name}`);
  const file = await readOptions(gameDir);
  addVersionIfNew(file, layout.optionsVersion);
  const now = readKeyLines(file.lines).get(recordName(key.name));
  const line = `key_${key.name}:${keyValue(key)}`;
  if (now !== undefined && sameBinding(now, key)) return false;
  if (now === undefined) file.lines.push(line);
  else file.lines[now.index] = line;
  await saveLinesFile(file);
  // The key follows the layout again, so the record says the pack set it.
  await recordPackValue(gameDir, 'keys', key.name, keyValue(key));
  return true;
}

/** NeoForge's modifiers, as options.txt writes them after a key. */
export const MODIFIERS = ['', 'ALT', 'CONTROL', 'SHIFT'] as const;

/** A key code the game can read: "key.keyboard.<name>" or "key.mouse.<name>", in lowercase. */
const KEY_CODE = /^key\.(keyboard|mouse)\.[a-z0-9]+(\.[a-z0-9]+)*$/;

/** Whether a binding is one options.txt can hold: a key code and one of NeoForge's modifiers. */
export function isValidBinding(binding: Binding): boolean {
  return KEY_CODE.test(binding.key) && (MODIFIERS as readonly string[]).includes(binding.modifier);
}

/**
 * Sets one key of the layout to the player's own binding, as the game's Controls screen would. The record of what
 * the pack set stays, so an update keeps this key as the player's. True if options.txt changed.
 */
export async function setKey(
  gameDir: string,
  layout: KeyLayout,
  name: string,
  binding: Binding,
): Promise<boolean> {
  const key = layout.keys.find((k) => recordName(k.name) === recordName(name));
  if (key === undefined)
    throw new KeyLayoutError('unknown-key', `Not a key of the layout: ${name}`);
  if (!isValidBinding(binding)) {
    throw new KeyLayoutError('unknown-key', `Not a binding: ${keyValue(binding)}`);
  }
  const file = await readOptions(gameDir);
  addVersionIfNew(file, layout.optionsVersion);
  const now = readKeyLines(file.lines).get(recordName(key.name));
  const line = `key_${key.name}:${keyValue(binding)}`;
  if (now !== undefined && sameBinding(now, binding)) return false;
  if (now === undefined) file.lines.push(line);
  else file.lines[now.index] = line;
  await saveLinesFile(file);
  return true;
}

/** One key of the layout as the Controls page shows it. */
export interface KeyRow {
  name: string;
  /** The group's English name, which is also its id. */
  group: string;
  groupName: { en: string; es: string };
  label: { en: string; es: string };
  about: { en: string; es: string };
  note: { en: string; es: string };
  /** The pack's binding. */
  pack: Binding;
  /** The binding in options.txt, or null if options.txt doesn't have this key yet. */
  current: Binding | null;
  /** True when options.txt has a binding other than the pack's. */
  changed: boolean;
  /** Other actions on the same key and modifier, with their layout label when they have one. */
  clashesWith: { name: string; label: { en: string; es: string } | null }[];
}

/** Every key of the layout, in its order, next to what options.txt has. */
export function keyRows(layout: KeyLayout, optionLines: readonly string[]): KeyRow[] {
  const current = readKeyLines(optionLines);
  const labels = new Map(layout.keys.map((k) => [recordName(k.name), k.label]));
  const clashOf = new Map<string, KeyClash>();
  for (const clash of findClashes(optionLines, layout)) {
    for (const name of clash.names) clashOf.set(recordName(name), clash);
  }
  return layout.keys.map((k) => {
    const now = current.get(recordName(k.name));
    const others = clashOf.get(recordName(k.name))?.names ?? [];
    return {
      name: k.name,
      group: k.group,
      groupName: k.groupName,
      label: k.label,
      about: k.about,
      note: k.note,
      pack: pick(k),
      current: now === undefined ? null : pick(now),
      changed: now !== undefined && !sameBinding(now, k),
      clashesWith: others
        .filter((n) => recordName(n) !== recordName(k.name))
        .map((n) => ({ name: n, label: labels.get(recordName(n)) ?? null })),
    };
  });
}

/** keyRows for a game folder; without an options.txt every key shows the pack's binding only. */
export async function readKeyRows(gameDir: string, layout: KeyLayout): Promise<KeyRow[]> {
  return keyRows(layout, (await readOptions(gameDir)).lines);
}

/** findClashes for a game folder; none without an options.txt. */
export async function readClashes(gameDir: string, rules: ClashRules): Promise<KeyClash[]> {
  return findClashes((await readOptions(gameDir)).lines, rules);
}
