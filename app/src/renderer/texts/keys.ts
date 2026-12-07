// The words for Minecraft's key codes ("key.keyboard.left.alt", "key.mouse.middle") in each language. A code names
// a key by its place on a US keyboard. When the screen knows the player's keyboard (navigator.keyboard's layout
// map), a letter, digit or punctuation key shows what that keyboard prints on it instead, as the game does: the
// US ";" key is "ñ" on a Latin American keyboard. The words themselves are in each language's keyNames.
import { TEXTS } from './all.ts';
import { en, type Texts } from './en.ts';
import type { Language } from '../../shared/types.ts';

type KeyNames = Texts['keyNames'];

/** A keyboard layout as navigator.keyboard.getLayoutMap() gives it: a DOM key code to what the key prints. */
export interface KeyboardLayout {
  get(code: string): string | undefined;
}

// Punctuation reads best as its own character. The DOM code finds the key in the player's layout.
const PUNCTUATION: Record<string, readonly [character: string, domCode: string]> = {
  apostrophe: ["'", 'Quote'],
  backslash: ['\\', 'Backslash'],
  comma: [',', 'Comma'],
  equal: ['=', 'Equal'],
  'grave.accent': ['`', 'Backquote'],
  'left.bracket': ['[', 'BracketLeft'],
  'right.bracket': [']', 'BracketRight'],
  minus: ['-', 'Minus'],
  period: ['.', 'Period'],
  semicolon: [';', 'Semicolon'],
  slash: ['/', 'Slash'],
};

/** The mouse buttons Minecraft names. */
const MOUSE_BUTTONS = Object.keys(en.keyNames.mouse);

const KEYBOARD_PREFIX = 'key.keyboard.';
const MOUSE_PREFIX = 'key.mouse.';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** A key that prints a character: the name of its key in the DOM and what a US keyboard prints. */
function printable(name: string): { domCode: string; character: string } | null {
  if (name.length === 1 && LETTERS.includes(name)) {
    return { domCode: `Key${name.toUpperCase()}`, character: name.toUpperCase() };
  }
  if (/^[0-9]$/.test(name)) return { domCode: `Digit${name}`, character: name };
  const punctuation = PUNCTUATION[name];
  return punctuation === undefined ? null : { domCode: punctuation[1], character: punctuation[0] };
}

/** A keyboard key's name in one language, or null for a code Minecraft doesn't have. */
function keyboardName(name: string, names: KeyNames): string | null {
  if (name === 'unknown') return names.notSet;
  if (Object.hasOwn(names.words, name)) return names.words[name as keyof KeyNames['words']];
  const key = printable(name);
  if (key !== null) return key.character;
  const f = /^f([1-9]|1[0-9]|2[0-5])$/.exec(name);
  if (f !== null) return `F${f[1] ?? ''}`;
  const keypad = /^keypad\.([0-9])$/.exec(name);
  if (keypad !== null) return names.keypad(keypad[1] ?? '');
  return null;
}

/** True for every code Minecraft 1.21.1 names, so a name is never a guess. */
export function isKnownKeyCode(code: string): boolean {
  const lower = code.toLowerCase();
  if (lower.startsWith(KEYBOARD_PREFIX))
    return keyboardName(lower.slice(KEYBOARD_PREFIX.length), en.keyNames) !== null;
  if (lower.startsWith(MOUSE_PREFIX))
    return MOUSE_BUTTONS.includes(lower.slice(MOUSE_PREFIX.length));
  return false;
}

/** "key.keyboard.left.alt" as "Left Alt", "key.mouse.middle" as "Middle click", "key.keyboard.unknown" as not set. */
export function keyName(code: string, language: Language, layout?: KeyboardLayout): string {
  const names = TEXTS[language].keyNames;
  const lower = code.toLowerCase();

  if (lower.startsWith(MOUSE_PREFIX)) {
    const button = lower.slice(MOUSE_PREFIX.length);
    return Object.hasOwn(names.mouse, button)
      ? names.mouse[button as keyof KeyNames['mouse']]
      : names.mouseButton(button);
  }
  if (!lower.startsWith(KEYBOARD_PREFIX)) return code;

  const name = lower.slice(KEYBOARD_PREFIX.length);
  const key = printable(name);
  const printed = key === null ? undefined : layout?.get(key.domCode);
  if (printed !== undefined && printed.trim() !== '') return printed.toUpperCase();
  const known = keyboardName(name, names);
  if (known !== null) return known;
  // Keys the game only knows by number, and anything newer than this table.
  if (/^[0-9]+$/.test(name)) return names.numbered(name);
  const words = name.replaceAll('.', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** NeoForge's modifier ("ALT", "CONTROL", "SHIFT") as the key is labelled in a language, or null for none. */
export function modifierName(modifier: string, language: Language): string | null {
  const names = TEXTS[language].keyNames.modifiers;
  switch (modifier.toUpperCase()) {
    case '':
    case 'NONE':
      return null;
    case 'ALT':
      return names.alt;
    case 'CONTROL':
      return names.control;
    case 'SHIFT':
      return names.shift;
    default:
      return modifier.charAt(0).toUpperCase() + modifier.slice(1).toLowerCase();
  }
}

/** A key with its modifier, as "Alt+Z"; a key not set reads as not set whatever its modifier. */
export function bindingName(
  code: string,
  modifier: string,
  language: Language,
  layout?: KeyboardLayout,
): string {
  const key = keyName(code, language, layout);
  const mod = modifierName(modifier, language);
  return mod === null || code.toLowerCase() === `${KEYBOARD_PREFIX}unknown` ? key : `${mod}+${key}`;
}
