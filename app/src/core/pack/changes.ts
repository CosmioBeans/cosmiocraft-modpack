// What changes from one pack version to another, for Home to show before an update (or the way back): the mods
// players have, added, removed and updated by name; the quest book's chapters; and the new keys. Both versions'
// data come from the app's cache when it has them.
import { comesWithExtra, isCoreMod, isExtraMod, type ModEntry, type PackData } from './data.ts';
import type { PackChanges } from '../../shared/types.ts';

const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base' });

/**
 * The files a player's game may have: core mods, extras and what comes with them (shader packs too), by lowercase
 * slug.
 */
function playerMods(data: PackData): Map<string, ModEntry> {
  return new Map(
    data.mods.mods
      .filter((mod) => isCoreMod(mod) || isExtraMod(mod) || comesWithExtra(mod))
      .map((mod) => [mod.slug.toLowerCase(), mod]),
  );
}

/** Chapter titles by key; null when the data has no quest chapters read. */
function chapters(data: PackData): Map<string, string> | null {
  if (data.quests === null) return null;
  return new Map(
    data.quests.groups.flatMap((group) => group.chapters.map((c) => [c.key, c.title] as const)),
  );
}

export function packChanges(before: PackData, after: PackData): PackChanges {
  const oldMods = playerMods(before);
  const newMods = playerMods(after);
  const added: string[] = [];
  const updated: PackChanges['updated'] = [];
  for (const [slug, mod] of newMods) {
    const old = oldMods.get(slug);
    if (old === undefined) added.push(mod.name);
    else if (old.version !== mod.version || old.fileName !== mod.fileName) {
      updated.push({ name: mod.name, from: old.version, to: mod.version });
    }
  }
  const removed = [...oldMods].filter(([slug]) => !newMods.has(slug)).map(([, mod]) => mod.name);

  const oldChapters = chapters(before);
  const newChapters = chapters(after);
  const known = oldChapters !== null && newChapters !== null;
  const chaptersAdded = known
    ? [...newChapters].filter(([key]) => !oldChapters.has(key)).map(([, title]) => title)
    : [];
  const chaptersRemoved = known
    ? [...oldChapters].filter(([key]) => !newChapters.has(key)).map(([, title]) => title)
    : [];

  const oldKeys = new Set(before.keybinds.keys.map((key) => key.name));
  const keysAdded = after.keybinds.keys
    .filter((key) => !oldKeys.has(key.name))
    .map((key) => ({ en: key.label.en === '' ? key.name : key.label.en, es: key.label.es }));

  return {
    from: before.release.version,
    to: after.release.version,
    added: added.sort(byName),
    removed: removed.sort(byName),
    updated: updated.sort((a, b) => byName(a.name, b.name)),
    chaptersAdded,
    chaptersRemoved,
    keysAdded,
  };
}
