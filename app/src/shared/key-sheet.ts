// What the key sheet lists: the keys as they are now, by group, for the Controls page to lay out on paper.
import type { Binding, KeyRowView, PackText } from './types.ts';

/** The key Minecraft writes for an action that has none. */
const NOT_SET = 'key.keyboard.unknown';

export interface SheetKey {
  name: string;
  label: PackText;
  binding: Binding;
}

export interface SheetGroup {
  /** The group's English name, which is also its id. */
  id: string;
  name: PackText;
  keys: SheetKey[];
}

export interface KeySheet {
  /** The groups in the layout's order; a group whose actions all lack a key is left out. */
  groups: SheetGroup[];
  /** How many keys the sheet lists. */
  listed: number;
  /** How many actions have no key, and so no line. */
  leftOut: number;
}

/** The sheet of the Controls page's rows: an action's key is the player's, or the pack's while the game has none. */
export function keySheet(rows: readonly KeyRowView[]): KeySheet {
  const groups = new Map<string, SheetGroup>();
  let listed = 0;
  let leftOut = 0;
  for (const row of rows) {
    const binding = row.current ?? row.pack;
    if (binding.key.toLowerCase() === NOT_SET) {
      leftOut += 1;
      continue;
    }
    let group = groups.get(row.group);
    if (group === undefined) {
      group = { id: row.group, name: row.groupName, keys: [] };
      groups.set(row.group, group);
    }
    group.keys.push({ name: row.name, label: row.label, binding });
    listed += 1;
  }
  return { groups: [...groups.values()], listed, leftOut };
}
