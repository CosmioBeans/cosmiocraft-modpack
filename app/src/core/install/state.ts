// Writes the record of an install into cosmiocraft-installer.json (read with pack/installed.ts). The fields keep the
// order and format the PowerShell menu and the earlier Windows app wrote, and every field the app doesn't know is
// kept. The keys and settings the pack set ("defaults") are kept on an update; a first install starts them again,
// so a record left from keys alone doesn't decide which keys the player changed.
import { writeFileAtomic, type JsonObject } from '../files.ts';
import { fileStep } from '../game/options.ts';
import type { Log } from '../log.ts';
import { readStateForChange, stateFile } from '../pack/installed.ts';
import type { LauncherId } from '../../shared/types.ts';

/** What an install records. */
export interface InstallRecord {
  pack: string;
  version: string;
  launcher: LauncherId;
  /** Every mod file the pack put in the mods folder. */
  installed: readonly string[];
  /** The other files the pack put in the game folder, by folder ("shaderpacks", "tacz"). */
  installedPacks?: Readonly<Record<string, readonly string[]>>;
  /** The extras chosen, by slug. */
  extras: readonly string[];
  /** Every extra the player has been asked about, by slug. */
  extrasOffered: readonly string[];
  /** The version an update replaced; left out, the one the file has stays. */
  previous?: string;
  now: Date;
}

const KNOWN_FIELDS = new Set([
  'pack',
  'version',
  'launcher',
  'updated',
  'installed',
  'installed_packs',
  'extras',
  'extras_offered',
  'defaults',
  'previous',
]);

/** "2026-12-05T13:04:05" in the computer's own time, as the earlier apps wrote it. */
export function localTimestamp(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const day = `${String(now.getFullYear())}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${day}T${two(now.getHours())}:${two(now.getMinutes())}:${two(now.getSeconds())}`;
}

/** The file's new contents after an install, from what it held before (null for none). */
export function recordInstall(before: JsonObject | null, record: InstallRecord): JsonObject {
  const next: JsonObject = {
    pack: record.pack,
    version: record.version,
    launcher: record.launcher,
    updated: localTimestamp(record.now),
    installed: [...record.installed],
    extras: [...record.extras],
    extras_offered: [...record.extrasOffered],
  };
  // Only a game with such files has the field, so a record without them reads as it always has.
  const packs = Object.entries(record.installedPacks ?? {}).filter(([, names]) => names.length > 0);
  if (packs.length > 0) {
    next.installed_packs = Object.fromEntries(packs.map(([folder, names]) => [folder, [...names]]));
  }
  // A list of one written as a plain string still counts as a mod list.
  const wasInstall =
    before !== null && (Array.isArray(before.installed) || typeof before.installed === 'string');
  if (wasInstall && before.defaults !== undefined) next.defaults = before.defaults;
  const previous = record.previous ?? (wasInstall ? before.previous : undefined);
  if (typeof previous === 'string' && previous !== record.version) next.previous = previous;
  for (const [key, value] of Object.entries(before ?? {})) {
    if (!KNOWN_FIELDS.has(key)) next[key] = value;
  }
  return next;
}

/** Records an install in a game folder. Throws GameFileError when the file can't be read or written. */
export async function saveInstallRecord(
  gameDir: string,
  record: InstallRecord,
  log?: Log,
): Promise<void> {
  const file = stateFile(gameDir);
  const before = await fileStep(file, () => readStateForChange(gameDir, log));
  const next = recordInstall(before, record);
  await fileStep(file, () => writeFileAtomic(file, JSON.stringify(next, null, 2) + '\n'));
}
