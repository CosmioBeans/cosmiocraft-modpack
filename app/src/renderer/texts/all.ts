// Every language's texts. index.tsx hands them to the screens; keys.ts, actions.ts and time.ts read them here, with
// no React. A language added to Language in shared/types.ts needs its file here, or this doesn't compile.
import { de } from './de.ts';
import { en, type Texts } from './en.ts';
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

export const TEXTS: Record<Language, Texts> = {
  de,
  en,
  es,
  fr,
  it,
  pl,
  'pt-BR': ptBR,
  tr,
  ru,
  'zh-Hans': zhHans,
  ja,
  ko,
};
