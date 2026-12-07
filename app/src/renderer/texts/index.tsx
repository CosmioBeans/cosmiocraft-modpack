import { createContext, use, useEffect, type ReactNode } from 'react';
import { TEXTS } from './all.ts';
import { en, type Texts } from './en.ts';
import type { Language } from '../../shared/types.ts';

export { TEXTS };

const TextsContext = createContext<Texts>(en);

export function TextsProvider({ language, children }: { language: Language; children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return <TextsContext value={TEXTS[language]}>{children}</TextsContext>;
}

/** The texts in the player's language. */
export function useTexts(): Texts {
  return use(TextsContext);
}
