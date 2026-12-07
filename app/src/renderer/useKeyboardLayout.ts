import { useEffect, useState } from 'react';
import type { KeyboardLayout } from './texts/keys.ts';

interface KeyboardApi {
  getLayoutMap(): Promise<KeyboardLayout>;
}

/**
 * The player's keyboard layout, so a key shows what their keyboard prints on it, as the game does. Undefined
 * until it is known, and where the computer doesn't say: then keys show their US names.
 */
export function useKeyboardLayout(): KeyboardLayout | undefined {
  const [layout, setLayout] = useState<KeyboardLayout>();
  useEffect(() => {
    const keyboard = (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard;
    if (keyboard === undefined) return;
    let current = true;
    keyboard.getLayoutMap().then(
      (map) => {
        if (current) setLayout(map);
      },
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, []);
  return layout;
}
