// Every language's texts. index.tsx hands them to the screens; keys.ts, actions.ts and time.ts read them here, with
// no React. A language added to Language in shared/types.ts needs its file here, or this doesn't compile.
import { de } from './de.ts';
import { en, type SomeTexts, type Texts } from './en.ts';
import { es } from './es.ts';
import { fr } from './fr.ts';
import { it } from './it.ts';
import { ja } from './ja.ts';
import { ko } from './ko.ts';
import { pl } from './pl.ts';
import { ptBR } from './pt-BR.ts';
import { ru } from './ru.ts';
import { tr } from './tr.ts';
import { zhHans } from './zh-Hans.ts';
import type { Language } from '../../shared/types.ts';

/** A language's texts, with English in place of the ones it doesn't have yet. */
function withEnglish<T>(english: T, own: NoInfer<SomeTexts<T>> | undefined): T {
  if (own === undefined) return english;
  if (typeof english !== 'object' || english === null || Array.isArray(english)) return own as T;
  const base = english as unknown as Record<string, unknown>;
  const mine = own as unknown as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...base };
  for (const key of Object.keys(base)) {
    merged[key] = withEnglish(base[key], mine[key]);
  }
  return merged as unknown as T;
}

export const TEXTS: Record<Language, Texts> = {
  de: withEnglish(en, de),
  en,
  es,
  fr: withEnglish(en, fr),
  it: withEnglish(en, it),
  pl: withEnglish(en, pl),
  'pt-BR': withEnglish(en, ptBR),
  tr: withEnglish(en, tr),
  ru: withEnglish(en, ru),
  'zh-Hans': withEnglish(en, zhHans),
  ja: withEnglish(en, ja),
  ko: withEnglish(en, ko),
};
