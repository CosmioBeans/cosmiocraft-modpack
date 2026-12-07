import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bindingName, isKnownKeyCode, keyName, modifierName } from '../src/renderer/texts/keys.ts';
import { LANGUAGES } from '../src/shared/types.ts';

const PACK_KEYBINDS = fileURLToPath(new URL('../../pack/keybinds.json', import.meta.url));

/** Every key code Minecraft 1.21.1 registers (InputConstants). */
const MINECRAFT_CODES = [
  'key.keyboard.unknown',
  ...'abcdefghijklmnopqrstuvwxyz0123456789'.split('').map((c) => `key.keyboard.${c}`),
  ...Array.from({ length: 25 }, (_, i) => `key.keyboard.f${String(i + 1)}`),
  ...Array.from({ length: 10 }, (_, i) => `key.keyboard.keypad.${String(i)}`),
  ...[
    'num.lock',
    'keypad.add',
    'keypad.decimal',
    'keypad.enter',
    'keypad.equal',
    'keypad.multiply',
    'keypad.divide',
    'keypad.subtract',
    'down',
    'left',
    'right',
    'up',
    'apostrophe',
    'backslash',
    'comma',
    'equal',
    'grave.accent',
    'left.bracket',
    'minus',
    'period',
    'right.bracket',
    'semicolon',
    'slash',
    'space',
    'tab',
    'left.alt',
    'left.control',
    'left.shift',
    'left.win',
    'right.alt',
    'right.control',
    'right.shift',
    'right.win',
    'enter',
    'escape',
    'backspace',
    'delete',
    'end',
    'home',
    'insert',
    'page.down',
    'page.up',
    'caps.lock',
    'pause',
    'scroll.lock',
    'menu',
    'print.screen',
    'world.1',
    'world.2',
  ].map((k) => `key.keyboard.${k}`),
  ...['left', 'right', 'middle', '4', '5', '6', '7', '8'].map((k) => `key.mouse.${k}`),
];

describe('key names', () => {
  it('cover every key code in the pack, in every language', async () => {
    const layout = JSON.parse(await readFile(PACK_KEYBINDS, 'utf8')) as {
      keys: { key: string }[];
    };
    for (const { key } of layout.keys) {
      expect(isKnownKeyCode(key), key).toBe(true);
      for (const language of LANGUAGES) {
        expect(keyName(key, language).trim(), key).not.toBe('');
      }
    }
  });

  it('cover every key code Minecraft has', () => {
    for (const code of MINECRAFT_CODES) expect(isKnownKeyCode(code), code).toBe(true);
    expect(isKnownKeyCode('key.keyboard.nothing')).toBe(false);
    expect(isKnownKeyCode('jump')).toBe(false);
  });

  it('follow the writing rules', () => {
    // En and em dashes and the ellipsis, by code so the test itself holds none.
    const dashes = new RegExp(`[${String.fromCodePoint(0x2013, 0x2014, 0x2026)}]`);
    const words = MINECRAFT_CODES.flatMap((code) => LANGUAGES.map((l) => keyName(code, l)));
    for (const word of words) {
      expect(word).not.toMatch(dashes);
      expect(word).not.toMatch(/undefined|null|NaN|^key\./);
    }
  });

  it('read as a player knows the keys', () => {
    expect(keyName('key.keyboard.r', 'en')).toBe('R');
    expect(keyName('key.keyboard.7', 'es')).toBe('7');
    expect(keyName('key.keyboard.f12', 'en')).toBe('F12');
    expect(keyName('key.keyboard.left.alt', 'en')).toBe('Left Alt');
    expect(keyName('key.keyboard.left.shift', 'es')).toBe('Shift izquierdo');
    expect(keyName('key.keyboard.keypad.add', 'en')).toBe('Keypad +');
    expect(keyName('key.keyboard.keypad.3', 'es')).toBe('Num 3');
    expect(keyName('key.keyboard.semicolon', 'en')).toBe(';');
    expect(keyName('key.keyboard.grave.accent', 'es')).toBe('`');
    expect(keyName('key.keyboard.page.up', 'es')).toBe('Re Pág');
    expect(keyName('key.mouse.middle', 'en')).toBe('Middle click');
    expect(keyName('key.mouse.left', 'es')).toBe('Clic izquierdo');
    expect(keyName('key.keyboard.unknown', 'en')).toBe('Not set');
    expect(keyName('key.keyboard.unknown', 'es')).toBe('Sin asignar');
  });

  it("show what the player's keyboard prints on a key, when it is known", () => {
    const latinAmerican = new Map([
      ['Semicolon', 'ñ'],
      ['BracketRight', '+'],
      ['KeyZ', 'z'],
    ]);
    expect(keyName('key.keyboard.semicolon', 'es', latinAmerican)).toBe('Ñ');
    expect(keyName('key.keyboard.right.bracket', 'es', latinAmerican)).toBe('+');
    expect(keyName('key.keyboard.z', 'es', latinAmerican)).toBe('Z');
    // Keys the layout doesn't know, and keys named by a word, stay as they are.
    expect(keyName('key.keyboard.slash', 'es', latinAmerican)).toBe('/');
    expect(keyName('key.keyboard.space', 'es', latinAmerican)).toBe('Espacio');
  });

  it('name keys newer than the table', () => {
    expect(keyName('key.keyboard.163', 'en')).toBe('Key 163');
    expect(keyName('key.keyboard.163', 'es')).toBe('Tecla 163');
    expect(keyName('key.mouse.12', 'en')).toBe('Mouse 12');
  });

  it('put a modifier before its key', () => {
    expect(modifierName('ALT', 'en')).toBe('Alt');
    expect(modifierName('NONE', 'en')).toBeNull();
    expect(modifierName('', 'de')).toBeNull();
    expect(bindingName('key.keyboard.z', 'ALT', 'en')).toBe('Alt+Z');
    expect(bindingName('key.keyboard.z', 'CONTROL', 'es')).toBe('Ctrl+Z');
    expect(bindingName('key.keyboard.z', 'CONTROL', 'de')).toBe('Strg+Z');
    expect(bindingName('key.keyboard.z', 'SHIFT', 'fr')).toBe('Maj+Z');
    expect(bindingName('key.mouse.middle', '', 'en')).toBe('Middle click');
    expect(bindingName('key.keyboard.unknown', 'ALT', 'es')).toBe('Sin asignar');
  });
});
