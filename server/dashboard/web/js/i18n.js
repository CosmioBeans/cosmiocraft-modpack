// The page's language: the one chosen in the sidebar, else the browser's first preferred language the dashboard
// has, else English. The same twelve languages as the CosmioCraft app.

export const LANGUAGES = ['de', 'en', 'es', 'fr', 'it', 'pl', 'pt-BR', 'tr', 'ru', 'zh-Hans', 'ja', 'ko'];

/** Each language by its own name, for the language list. */
export const NAMES = {
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  fr: 'Français',
  it: 'Italiano',
  pl: 'Polski',
  'pt-BR': 'Português (Brasil)',
  tr: 'Türkçe',
  ru: 'Русский',
  'zh-Hans': '简体中文',
  ja: '日本語',
  ko: '한국어',
};

const CHOSEN = 'dashboard.language';

/** The texts in use. Set by loadTexts() before the first page is drawn. */
export let t = null;
export let language = 'en';

/** The first preferred language the dashboard has: any Portuguese gets Brazil's, any Chinese Simplified. */
export function matchLanguage(preferred) {
  for (const tag of preferred) {
    const base = String(tag).toLowerCase().split(/[-_]/)[0];
    if (base === 'pt') return 'pt-BR';
    if (base === 'zh') return 'zh-Hans';
    if (LANGUAGES.includes(base)) return base;
  }
  return 'en';
}

export async function loadTexts() {
  const chosen = localStorage.getItem(CHOSEN);
  language = LANGUAGES.includes(chosen) ? chosen : matchLanguage(navigator.languages ?? [navigator.language]);
  const english = (await import('./texts/en.js')).default;
  t = english;
  if (language !== 'en') {
    try {
      // File names are lowercase: the dashboard serves only lowercase paths.
      t = withEnglish((await import(`./texts/${language.toLowerCase()}.js`)).default, english);
    } catch {
      language = 'en';
    }
  }
  document.documentElement.lang = language;
}

/**
 * A language's texts with English in the places it has none yet: texts are added to en.js first, and to the other
 * languages later (tools/build-dashboard.py --texts lists those still in English). Groups are merged key by key.
 */
export function withEnglish(texts, english) {
  const out = { ...english };
  for (const [key, value] of Object.entries(texts)) {
    const base = english[key];
    out[key] = isGroup(value) && isGroup(base) ? withEnglish(value, base) : value;
  }
  return out;
}

const isGroup = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function chooseLanguage(lang) {
  localStorage.setItem(CHOSEN, lang);
  location.reload();
}

/** An error from the dashboard in the page's language: by its code, or its English text for an unknown code. */
export function problemText(p) {
  if (!p) return '';
  const text = p.code ? t.problems[p.code] : undefined;
  if (typeof text === 'function') return text(p.args ?? {});
  if (typeof text === 'string') return text;
  return p.error ?? p.message ?? String(p);
}
