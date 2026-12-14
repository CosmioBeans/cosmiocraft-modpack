// The pack's crash rules (pack/crash-rules.toml, shipped as pack/crash-rules.json): known ways the game fails, in the
// owner's words in every app language, and the fix the Help page offers for each. The patterns are data from the
// release; a rule that can't be read is left out, never run.
import type { CrashFix, CrashRuleMatch } from '../../shared/types.ts';

/** The rules file's format this app reads; a file in another format gives no rules. */
export const CRASH_RULES_FORMAT = 1;
export const CRASH_RULES_FILE = 'crash-rules.json';
const FIXES: readonly CrashFix[] = [
  'move-added-jars',
  'restore-pinned',
  'raise-memory',
  'shaders-off',
];
/** Far more than any rule needs; a longer pattern is left out. */
const MAX_PATTERN = 1000;

export interface CrashRule {
  id: string;
  /** Patterns that must all be found in the crash text (ignoring case). */
  text: RegExp[];
  /** A pattern for a jar the app didn't install; the rule needs one. */
  addedJar: RegExp | null;
  /** The rule needs a jar the app didn't install that the crash text names. */
  namedAddedJar: boolean;
  /** The rule needs a jar the app installed that is gone from mods/. */
  missingPinnedJar: boolean;
  fix: CrashFix | null;
  title: Readonly<Record<string, string>>;
  advice: Readonly<Record<string, string>>;
}

/** What the rules are matched against. */
export interface CrashFacts {
  /** The crash report, Java crash file and game log, as read. */
  text: string;
  /** Jar file names in mods/ that the app didn't install. */
  addedJars: readonly string[];
  /** Jar file names the app installed that aren't in mods/ (gone, or turned off). */
  missingPinnedJars: readonly string[];
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function pattern(value: unknown): RegExp | null {
  if (typeof value !== 'string' || value === '' || value.length > MAX_PATTERN) return null;
  try {
    return new RegExp(value, 'i');
  } catch {
    return null;
  }
}

function words(value: unknown): Record<string, string> | null {
  if (!isObject(value)) return null;
  const out: Record<string, string> = {};
  for (const [lang, text] of Object.entries(value)) {
    if (typeof text === 'string' && text.trim() !== '') out[lang] = text;
  }
  // English is the fallback for a language a rule lacks, so it must be there.
  return out.en === undefined ? null : out;
}

function readRule(value: unknown): CrashRule | null {
  if (!isObject(value) || typeof value.id !== 'string' || value.id === '') return null;
  const texts = Array.isArray(value.text) ? value.text : [];
  const text = texts.map(pattern);
  const addedJar =
    value.added_jar === null || value.added_jar === undefined ? null : pattern(value.added_jar);
  const title = words(value.title);
  const advice = words(value.advice);
  if (text.some((p) => p === null) || title === null || advice === null) return null;
  if (value.added_jar !== null && value.added_jar !== undefined && addedJar === null) return null;
  const fix = FIXES.find((f) => f === value.fix) ?? null;
  // A fix this app doesn't know shows as advice only.
  const rule: CrashRule = {
    id: value.id,
    text: text.filter((p) => p !== null),
    addedJar,
    namedAddedJar: value.named_added_jar === true,
    missingPinnedJar: value.missing_pinned_jar === true,
    fix,
    title,
    advice,
  };
  const conditions =
    rule.text.length > 0 || rule.addedJar !== null || rule.namedAddedJar || rule.missingPinnedJar;
  return conditions ? rule : null;
}

/** The rules in a crash-rules.json; none when the file is in a format this app doesn't read. */
export function readCrashRules(json: string): CrashRule[] {
  let root: unknown;
  try {
    root = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    return [];
  }
  if (!isObject(root) || root.format !== CRASH_RULES_FORMAT || !Array.isArray(root.rules))
    return [];
  return root.rules.map(readRule).filter((rule) => rule !== null);
}

/** The rules as crash-rules.json holds them, for the app's cache. */
export function crashRulesJson(rules: readonly CrashRule[]): string {
  return JSON.stringify({
    format: CRASH_RULES_FORMAT,
    rules: rules.map((r) => ({
      id: r.id,
      text: r.text.map((p) => p.source),
      added_jar: r.addedJar?.source ?? null,
      named_added_jar: r.namedAddedJar,
      missing_pinned_jar: r.missingPinnedJar,
      fix: r.fix,
      title: r.title,
      advice: r.advice,
    })),
  });
}

/**
 * A line of a crash report's mod list, which names every jar the game loaded:
 * "\t\tname.jar   |Name   |id   |version   |Manifest: ...".
 */
const MOD_LIST_LINE = /^[ \t]*[^|\n]+?\.jar[ \t]*\|[^\n]*$/gm;

/** The first rule that matches the crash, with the jars it is about; null when none does. */
export function matchCrashRules(
  rules: readonly CrashRule[],
  facts: CrashFacts,
): CrashRuleMatch | null {
  // A jar the mod list names is only loaded; one named elsewhere (a stack frame, an error) took part in the crash.
  const text = facts.text.replace(MOD_LIST_LINE, '').toLowerCase();
  for (const rule of rules) {
    if (!rule.text.every((p) => p.test(facts.text))) continue;
    let jars: string[] = [];
    if (rule.addedJar !== null) {
      const re = rule.addedJar;
      jars = facts.addedJars.filter((jar) => re.test(jar));
      if (jars.length === 0) continue;
    }
    if (rule.namedAddedJar) {
      const named = facts.addedJars.filter((jar) => text.includes(jar.toLowerCase()));
      if (named.length === 0) continue;
      jars = [...new Set([...jars, ...named])];
    }
    if (rule.missingPinnedJar) {
      if (facts.missingPinnedJars.length === 0) continue;
      jars = [...facts.missingPinnedJars];
    }
    return {
      id: rule.id,
      title: rule.title,
      advice: rule.advice,
      fix: rule.fix,
      jars: jars.sort((a, b) => a.localeCompare(b, 'en')),
    };
  }
  return null;
}
