import { describe, expect, it } from 'vitest';
import {
  heldModifier,
  keyCode,
  modifierOfKey,
  mouseCode,
} from '../src/renderer/pages/controls/capture.ts';
import { isKnownKeyCode } from '../src/renderer/texts/keys.ts';

// Every DOM key code a standard keyboard sends, as the Controls page may receive them.
const DOM_CODES = [
  ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => `Key${c}`),
  ...'0123456789'.split('').map((d) => `Digit${d}`),
  ...'0123456789'.split('').map((d) => `Numpad${d}`),
  ...Array.from({ length: 25 }, (_, i) => `F${String(i + 1)}`),
  'Space',
  'Tab',
  'Enter',
  'Backspace',
  'Insert',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'PrintScreen',
  'Pause',
  'ContextMenu',
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'Quote',
  'Backslash',
  'Comma',
  'Equal',
  'Backquote',
  'BracketLeft',
  'BracketRight',
  'Minus',
  'Period',
  'Semicolon',
  'Slash',
  'IntlBackslash',
  'NumpadAdd',
  'NumpadSubtract',
  'NumpadMultiply',
  'NumpadDivide',
  'NumpadDecimal',
  'NumpadEnter',
  'NumpadEqual',
];

describe('a pressed key as the game names it', () => {
  it('names a key by its place on the keyboard', () => {
    expect(keyCode('KeyZ')).toBe('key.keyboard.z');
    expect(keyCode('Digit4')).toBe('key.keyboard.4');
    expect(keyCode('Numpad4')).toBe('key.keyboard.keypad.4');
    expect(keyCode('F12')).toBe('key.keyboard.f12');
    expect(keyCode('AltLeft')).toBe('key.keyboard.left.alt');
    expect(keyCode('Quote')).toBe('key.keyboard.apostrophe');
    expect(keyCode('PageUp')).toBe('key.keyboard.page.up');
  });

  it('gives every key a code the app can name, and none for a key the game lacks', () => {
    for (const code of DOM_CODES) {
      const minecraft = keyCode(code);
      expect(minecraft, code).not.toBeNull();
      expect(isKnownKeyCode(minecraft ?? ''), `${code} as ${String(minecraft)}`).toBe(true);
    }
    expect(keyCode('Fn')).toBeNull();
    expect(keyCode('F26')).toBeNull();
    expect(keyCode('AudioVolumeUp')).toBeNull();
  });

  it('takes one modifier, as NeoForge allows: Ctrl, then Shift, then Alt', () => {
    expect(heldModifier({ ctrlKey: true, shiftKey: true, altKey: true })).toBe('CONTROL');
    expect(heldModifier({ ctrlKey: false, shiftKey: true, altKey: true })).toBe('SHIFT');
    expect(heldModifier({ ctrlKey: false, shiftKey: false, altKey: true })).toBe('ALT');
    expect(heldModifier({ ctrlKey: false, shiftKey: false, altKey: false })).toBe('');
    expect(modifierOfKey('ShiftRight')).toBe('SHIFT');
    expect(modifierOfKey('MetaLeft')).toBeNull();
  });

  it('names the mouse buttons as the game counts them', () => {
    expect([0, 1, 2, 3, 4, 5].map(mouseCode)).toEqual([
      'key.mouse.left',
      'key.mouse.middle',
      'key.mouse.right',
      'key.mouse.4',
      'key.mouse.5',
      null,
    ]);
    for (const button of [0, 1, 2, 3, 4])
      expect(isKnownKeyCode(mouseCode(button) ?? '')).toBe(true);
  });
});
