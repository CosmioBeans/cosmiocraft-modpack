// Minecraft's own controls by the names its Controls screen uses, in each language (each language's gameActions),
// for when a pack key shares its key with one of them. Mods' controls are named by the pack's key list instead.
import { TEXTS } from './all.ts';
import type { Language } from '../../shared/types.ts';

/** A control by its name in the game, or null for one that isn't Minecraft's own. */
export function actionName(name: string, language: Language): string | null {
  const actions = TEXTS[language].gameActions;
  const hotbar = /^key\.hotbar\.([1-9])$/.exec(name);
  if (hotbar !== null) return actions.hotbar(hotbar[1] ?? '');
  return Object.hasOwn(actions.names, name)
    ? actions.names[name as keyof typeof actions.names]
    : null;
}
