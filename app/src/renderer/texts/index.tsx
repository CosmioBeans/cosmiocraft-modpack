import { createContext, use, useEffect, type ReactNode } from 'react';
import { en, type Texts } from './en.ts';
import { es } from './es.ts';
import type { Language } from '../../shared/types.ts';

export const TEXTS: Record<Language, Texts> = { en, es };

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
