// A pressed key or mouse button as Minecraft's key code. The DOM names a key by its place on a US keyboard
// (event.code), as Minecraft's codes do, so "KeyZ" is "key.keyboard.z" whatever the keyboard prints on that key.

const NAMED: Record<string, string> = {
  Space: 'space',
  Tab: 'tab',
  Enter: 'enter',
  Backspace: 'backspace',
  Insert: 'insert',
  Delete: 'delete',
  Home: 'home',
  End: 'end',
  PageUp: 'page.up',
  PageDown: 'page.down',
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  CapsLock: 'caps.lock',
  NumLock: 'num.lock',
  ScrollLock: 'scroll.lock',
  PrintScreen: 'print.screen',
  Pause: 'pause',
  ContextMenu: 'menu',
  ShiftLeft: 'left.shift',
  ShiftRight: 'right.shift',
  ControlLeft: 'left.control',
  ControlRight: 'right.control',
  AltLeft: 'left.alt',
  AltRight: 'right.alt',
  MetaLeft: 'left.win',
  MetaRight: 'right.win',
  Quote: 'apostrophe',
  Backslash: 'backslash',
  Comma: 'comma',
  Equal: 'equal',
  Backquote: 'grave.accent',
  BracketLeft: 'left.bracket',
  BracketRight: 'right.bracket',
  Minus: 'minus',
  Period: 'period',
  Semicolon: 'semicolon',
  Slash: 'slash',
  // The extra key beside Left Shift on most keyboards outside the US.
  IntlBackslash: 'world.2',
  NumpadAdd: 'keypad.add',
  NumpadSubtract: 'keypad.subtract',
  NumpadMultiply: 'keypad.multiply',
  NumpadDivide: 'keypad.divide',
  NumpadDecimal: 'keypad.decimal',
  NumpadEnter: 'keypad.enter',
  NumpadEqual: 'keypad.equal',
};

/** The DOM codes of the keys NeoForge can use as a modifier, and the modifier each is. */
const MODIFIER_KEYS: Record<string, string> = {
  ShiftLeft: 'SHIFT',
  ShiftRight: 'SHIFT',
  ControlLeft: 'CONTROL',
  ControlRight: 'CONTROL',
  AltLeft: 'ALT',
  AltRight: 'ALT',
};

/** Minecraft's code for a key, or null for a key the game has no code for. */
export function keyCode(domCode: string): string | null {
  const named = NAMED[domCode];
  if (named !== undefined) return `key.keyboard.${named}`;
  const letter = /^Key([A-Z])$/.exec(domCode);
  if (letter?.[1] !== undefined) return `key.keyboard.${letter[1].toLowerCase()}`;
  const digit = /^Digit([0-9])$/.exec(domCode);
  if (digit?.[1] !== undefined) return `key.keyboard.${digit[1]}`;
  const keypad = /^Numpad([0-9])$/.exec(domCode);
  if (keypad?.[1] !== undefined) return `key.keyboard.keypad.${keypad[1]}`;
  const f = /^F([1-9]|1[0-9]|2[0-5])$/.exec(domCode);
  if (f?.[1] !== undefined) return `key.keyboard.f${f[1]}`;
  return null;
}

/** The modifier a key is, or null for any other key. */
export function modifierOfKey(domCode: string): string | null {
  return MODIFIER_KEYS[domCode] ?? null;
}

/** The one modifier held with another key: NeoForge allows one, so Ctrl comes first, then Shift, then Alt. */
export function heldModifier(event: {
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}): string {
  if (event.ctrlKey) return 'CONTROL';
  if (event.shiftKey) return 'SHIFT';
  if (event.altKey) return 'ALT';
  return '';
}

/** Minecraft's code for a mouse button: the DOM counts from 0 (left, middle, right, back, forward). */
export function mouseCode(button: number): string | null {
  switch (button) {
    case 0:
      return 'key.mouse.left';
    case 1:
      return 'key.mouse.middle';
    case 2:
      return 'key.mouse.right';
    case 3:
      return 'key.mouse.4';
    case 4:
      return 'key.mouse.5';
    default:
      return null;
  }
}
