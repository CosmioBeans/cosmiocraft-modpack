// What the pack last set in a game folder. It tells a value the player changed apart from one the pack set and the
// player never touched: only the second follows a new layout. It lives in the game folder's
// cosmiocraft-installer.json, under "defaults": "keys" maps each key's options.txt name to the value the pack set,
// and "settings" maps "file|section|key" to the TOML value the pack set. The PowerShell menu and the Windows app
// before this one wrote the same fields, so their format never changes. Everything else in the file is kept.
import { isObject, writeFileAtomic, type JsonObject } from '../files.ts';
import { fileStep } from '../game/options.ts';
import { readStateForChange, stateFile } from '../pack/installed.ts';
import { PACK_NAME } from '../../shared/app.ts';

export type RecordPart = 'keys' | 'settings';

/** Names to values, found whatever the case of the name. */
export type PackRecord = Record<RecordPart, ReadonlyMap<string, string>>;

/** How a name is looked up in a PackRecord. */
export function recordName(name: string): string {
  return name.toLowerCase();
}

function values(source: unknown): Map<string, string> {
  const map = new Map<string, string>();
  if (!isObject(source)) return map;
  for (const [name, value] of Object.entries(source)) {
    if (typeof value === 'string') map.set(recordName(name), value);
  }
  return map;
}

/** Throws GameFileError when the file is there and can't be read: without the record, no value is known as the player's. */
export async function readPackRecord(gameDir: string): Promise<PackRecord> {
  const state = await fileStep(stateFile(gameDir), () => readStateForChange(gameDir));
  const defaults = state !== null && isObject(state.defaults) ? state.defaults : {};
  return { keys: values(defaults.keys), settings: values(defaults.settings) };
}

// Changes to one state file run one after the other, so keys and settings saved together don't undo each other.
const queues = new Map<string, Promise<void>>();

async function changeRecord(
  gameDir: string,
  part: RecordPart,
  change: (before: JsonObject) => JsonObject,
): Promise<void> {
  const file = stateFile(gameDir);
  const save = async () => {
    // A missing or damaged state starts again. One written only for keys and settings has no mod list, so it never
    // counts as an install.
    const state: JsonObject = (await fileStep(file, () => readStateForChange(gameDir))) ?? {
      pack: PACK_NAME,
    };
    const defaults = isObject(state.defaults) ? state.defaults : {};
    const before = defaults[part];
    state.defaults = { ...defaults, [part]: change(isObject(before) ? before : {}) };
    await fileStep(file, () => writeFileAtomic(file, JSON.stringify(state, null, 2) + '\n'));
  };
  const done = (queues.get(file) ?? Promise.resolve()).then(save);
  const tail = done.catch(() => undefined);
  queues.set(file, tail);
  try {
    await done;
  } finally {
    if (queues.get(file) === tail) queues.delete(file);
  }
}

/** Replaces one part of the record with what the pack set now (values kept as the player's included). */
export async function writePackRecord(
  gameDir: string,
  part: RecordPart,
  entries: Iterable<readonly [string, string]>,
): Promise<void> {
  await changeRecord(gameDir, part, () => Object.fromEntries(entries));
}

/** Records one value the pack set, leaving the rest of the record as it is. */
export async function recordPackValue(
  gameDir: string,
  part: RecordPart,
  name: string,
  value: string,
): Promise<void> {
  await changeRecord(gameDir, part, (before) => {
    // The value keeps its place in the file; a name there in another case is the same name.
    const next: JsonObject = {};
    let placed = false;
    for (const [n, v] of Object.entries(before)) {
      if (recordName(n) !== recordName(name)) next[n] = v;
      else if (!placed) {
        next[name] = value;
        placed = true;
      }
    }
    if (!placed) next[name] = value;
    return next;
  });
}
