// The words for Minecraft's key codes ("key.keyboard.left.alt", "key.mouse.middle") in each language. A code names
// a key by its place on a US keyboard. When the screen knows the player's keyboard (navigator.keyboard's layout
// map), a letter, digit or punctuation key shows what that keyboard prints on it instead, as the game does: the
// US ";" key is "ñ" on a Latin American keyboard.
import type { Language } from '../../shared/types.ts';

type Names = readonly [en: string, es: string];

/** A keyboard layout as navigator.keyboard.getLayoutMap() gives it: a DOM key code to what the key prints. */
export interface KeyboardLayout {
  get(code: string): string | undefined;
}

const NOT_SET: Names = ['Not set', 'Sin asignar'];

// Keys a player knows by a word. Names printed on the keys keep their capitals, as the keys show them.
const WORDS: Record<string, Names> = {
  space: ['Space', 'Espacio'],
  tab: ['Tab', 'Tab'],
  enter: ['Enter', 'Enter'],
  escape: ['Esc', 'Esc'],
  backspace: ['Backspace', 'Retroceso'],
  insert: ['Insert', 'Insert'],
  delete: ['Delete', 'Supr'],
  home: ['Home', 'Inicio'],
  end: ['End', 'Fin'],
  'page.up': ['Page Up', 'Re Pág'],
  'page.down': ['Page Down', 'Av Pág'],
  up: ['Up arrow', 'Flecha arriba'],
  down: ['Down arrow', 'Flecha abajo'],
  left: ['Left arrow', 'Flecha izquierda'],
  right: ['Right arrow', 'Flecha derecha'],
  'caps.lock': ['Caps Lock', 'Bloq Mayús'],
  'num.lock': ['Num Lock', 'Bloq Num'],
  'scroll.lock': ['Scroll Lock', 'Bloq Despl'],
  'print.screen': ['Print Screen', 'Impr Pant'],
  pause: ['Pause', 'Pausa'],
  menu: ['Menu', 'Menú'],
  'left.shift': ['Left Shift', 'Shift izquierdo'],
  'right.shift': ['Right Shift', 'Shift derecho'],
  'left.control': ['Left Ctrl', 'Ctrl izquierdo'],
  'right.control': ['Right Ctrl', 'Ctrl derecho'],
  'left.alt': ['Left Alt', 'Alt izquierdo'],
  'right.alt': ['Right Alt', 'Alt derecho'],
  // The Windows key, which is Command on a Mac and Super on Linux.
  'left.win': ['Left Win/Cmd', 'Win/Cmd izquierdo'],
  'right.win': ['Right Win/Cmd', 'Win/Cmd derecho'],
  // Keys some keyboards have beyond a US one; the game calls them this too.
  'world.1': ['World 1', 'Mundo 1'],
  'world.2': ['World 2', 'Mundo 2'],
  'keypad.add': ['Keypad +', 'Num +'],
  'keypad.subtract': ['Keypad -', 'Num -'],
  'keypad.multiply': ['Keypad *', 'Num *'],
  'keypad.divide': ['Keypad /', 'Num /'],
  'keypad.decimal': ['Keypad .', 'Num .'],
  'keypad.enter': ['Keypad Enter', 'Num Enter'],
  'keypad.equal': ['Keypad =', 'Num ='],
};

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

const MOUSE: Record<string, Names> = {
  left: ['Left click', 'Clic izquierdo'],
  right: ['Right click', 'Clic derecho'],
  middle: ['Middle click', 'Clic de la rueda'],
  '4': ['Mouse 4 (back)', 'Mouse 4 (atrás)'],
  '5': ['Mouse 5 (forward)', 'Mouse 5 (adelante)'],
  '6': ['Mouse 6', 'Mouse 6'],
  '7': ['Mouse 7', 'Mouse 7'],
  '8': ['Mouse 8', 'Mouse 8'],
};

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

function keyboardNames(name: string): Names | null {
  if (name === 'unknown') return NOT_SET;
  const words = WORDS[name];
  if (words !== undefined) return words;
  const key = printable(name);
  if (key !== null) return [key.character, key.character];
  const f = /^f([1-9]|1[0-9]|2[0-5])$/.exec(name);
  if (f !== null) return [`F${f[1] ?? ''}`, `F${f[1] ?? ''}`];
  const keypad = /^keypad\.([0-9])$/.exec(name);
  if (keypad !== null) return [`Keypad ${keypad[1] ?? ''}`, `Num ${keypad[1] ?? ''}`];
  return null;
}

/** True for every code Minecraft 1.21.1 names, so a name is never a guess. */
export function isKnownKeyCode(code: string): boolean {
  const lower = code.toLowerCase();
  if (lower.startsWith(KEYBOARD_PREFIX))
    return keyboardNames(lower.slice(KEYBOARD_PREFIX.length)) !== null;
  if (lower.startsWith(MOUSE_PREFIX)) return MOUSE[lower.slice(MOUSE_PREFIX.length)] !== undefined;
  return false;
}

/** "key.keyboard.left.alt" as "Left Alt", "key.mouse.middle" as "Middle click", "key.keyboard.unknown" as not set. */
export function keyName(code: string, language: Language, layout?: KeyboardLayout): string {
  const which = language === 'es' ? 1 : 0;
  const lower = code.toLowerCase();

  if (lower.startsWith(MOUSE_PREFIX)) {
    const button = lower.slice(MOUSE_PREFIX.length);
    return MOUSE[button]?.[which] ?? `Mouse ${button}`;
  }
  if (!lower.startsWith(KEYBOARD_PREFIX)) return code;

  const name = lower.slice(KEYBOARD_PREFIX.length);
  const key = printable(name);
  const printed = key === null ? undefined : layout?.get(key.domCode);
  if (printed !== undefined && printed.trim() !== '') return printed.toUpperCase();
  const names = keyboardNames(name);
  if (names !== null) return names[which];
  // Keys the game only knows by number, and anything newer than this table.
  if (/^[0-9]+$/.test(name)) return `${language === 'es' ? 'Tecla' : 'Key'} ${name}`;
  const words = name.replaceAll('.', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** NeoForge's modifier ("ALT", "CONTROL", "SHIFT") as the key is labelled, or null for none. */
export function modifierName(modifier: string): string | null {
  switch (modifier.toUpperCase()) {
    case '':
    case 'NONE':
      return null;
    case 'ALT':
      return 'Alt';
    case 'CONTROL':
      return 'Ctrl';
    case 'SHIFT':
      return 'Shift';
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
  const mod = modifierName(modifier);
  return mod === null || code.toLowerCase() === `${KEYBOARD_PREFIX}unknown` ? key : `${mod}+${key}`;
}
