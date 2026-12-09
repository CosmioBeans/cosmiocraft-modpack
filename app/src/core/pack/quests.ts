// The quest book's chapters, for the pack guide. A release carries the built book for servers, in FTB Quests' own
// files (SNBT, Minecraft's text form of NBT): chapter_groups.snbt gives the groups' order, chapters/*.snbt one
// chapter each with its quests, and lang/en_us.snbt the titles. Only titles and counts are read.
import { isObject } from '../files.ts';

export interface QuestChapterInfo {
  /** The chapter's file name without ".snbt", which is its key in pack/quests/. */
  key: string;
  title: string;
  subtitle: string;
  quests: number;
}

export interface QuestGroupInfo {
  /** "" for chapters in no group. */
  title: string;
  chapters: QuestChapterInfo[];
}

export interface QuestBookInfo {
  groups: QuestGroupInfo[];
}

/** Where a release keeps the built quest book, under "<packName>/". */
export const QUEST_BOOK_FOLDER = 'pack/server-files/config/ftbquests/quests';

export type Snbt = string | number | boolean | Snbt[] | { [key: string]: Snbt };

export class SnbtError extends Error {
  override name = 'SnbtError';
}

/** Reads SNBT as FTB Quests writes it: entries end with a line break or a comma, and numbers may carry a type. */
export function parseSnbt(text: string): Snbt {
  let at = 0;

  const fail = (what: string): never => {
    throw new SnbtError(`${what} at character ${String(at)}`);
  };
  const skip = () => {
    while (at < text.length && /[\s,]/.test(text[at] ?? '')) at++;
  };

  const quoted = (): string => {
    const quote = text[at];
    at++;
    let out = '';
    while (at < text.length) {
      const c = text[at] ?? '';
      at++;
      if (c === quote) return out;
      if (c === '\\') {
        const next = text[at] ?? '';
        at++;
        out += next === 'n' ? '\n' : next === 't' ? '\t' : next;
      } else {
        out += c;
      }
    }
    return fail('A text without its closing quote');
  };

  const word = (): string => {
    const start = at;
    while (at < text.length && /[A-Za-z0-9_.+-]/.test(text[at] ?? '')) at++;
    if (at === start) fail('Something unexpected');
    return text.slice(start, at);
  };

  const scalar = (raw: string): Snbt => {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    const number = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)[bBsSlLfFdD]?$/i.exec(raw);
    return number?.[1] === undefined ? raw : Number(number[1]);
  };

  const value = (depth: number): Snbt => {
    if (depth > 64) fail('Too deep');
    skip();
    const c = text[at];
    if (c === '{') {
      at++;
      const object: Record<string, Snbt> = {};
      for (;;) {
        skip();
        if (text[at] === '}') {
          at++;
          return object;
        }
        const key = text[at] === '"' || text[at] === "'" ? quoted() : word();
        skip();
        if (text[at] !== ':') fail('A key without a colon');
        at++;
        object[key] = value(depth + 1);
      }
    }
    if (c === '[') {
      at++;
      // A typed array, such as [I; 1, 2], reads as a plain list.
      if (/^[BIL];/.test(text.slice(at, at + 2))) at += 2;
      const list: Snbt[] = [];
      for (;;) {
        skip();
        if (text[at] === ']') {
          at++;
          return list;
        }
        if (at >= text.length) fail('A list without its end');
        list.push(value(depth + 1));
      }
    }
    if (c === '"' || c === "'") return quoted();
    if (c === undefined) return fail('The end of the text');
    return scalar(word());
  };

  const result = value(0);
  skip();
  if (at < text.length) fail('More after the end');
  return result;
}

/** A text from the lang file, which may be a list of lines. */
function langText(value: Snbt | undefined): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string').join(' ');
  return '';
}

/** FTB Quests' formatting codes (&a, &l) and the like, which the guide doesn't show. */
function plain(text: string): string {
  return text.replace(/&[0-9a-fk-or]/gi, '').trim();
}

export interface QuestBookFiles {
  /** chapter_groups.snbt, or null when the release has none. */
  groups: string | null;
  /** chapters/*.snbt, by file name. */
  chapters: ReadonlyMap<string, string>;
  /** lang/en_us.snbt, or null: titles are then read from the chapter files, as older books keep them. */
  lang: string | null;
}

/** The book's groups and chapters in the book's order. Throws SnbtError for a file that can't be read. */
export function readQuestBook(files: QuestBookFiles): QuestBookInfo {
  const lang = files.lang === null ? {} : parseSnbt(files.lang);
  const titles = isObject(lang) ? (lang as Record<string, Snbt>) : {};

  const groupIds: string[] = [];
  if (files.groups !== null) {
    const root = parseSnbt(files.groups);
    const list = isObject(root) ? (root as Record<string, Snbt>).chapter_groups : undefined;
    if (Array.isArray(list)) {
      for (const group of list) {
        const id = isObject(group) ? (group as Record<string, Snbt>).id : undefined;
        if (typeof id === 'string') groupIds.push(id);
      }
    }
  }

  const chapters: { group: string; order: number; info: QuestChapterInfo }[] = [];
  for (const [fileName, text] of files.chapters) {
    const root = parseSnbt(text);
    if (!isObject(root)) continue;
    const chapter = root as Record<string, Snbt>;
    const id = typeof chapter.id === 'string' ? chapter.id : '';
    const key =
      typeof chapter.filename === 'string' ? chapter.filename : fileName.replace(/\.snbt$/i, '');
    const title =
      langText(titles[`chapter.${id}.title`]) || langText(chapter.title) || key.replace(/_/g, ' ');
    const subtitle =
      langText(titles[`chapter.${id}.chapter_subtitle`]) || langText(chapter.subtitle);
    chapters.push({
      group: typeof chapter.group === 'string' ? chapter.group : '',
      order: typeof chapter.order_index === 'number' ? chapter.order_index : 0,
      info: {
        key,
        title: plain(title),
        subtitle: plain(subtitle),
        quests: Array.isArray(chapter.quests) ? chapter.quests.length : 0,
      },
    });
  }

  // Chapters in no group come first, as in the book; then each group in its order.
  const order = ['', ...groupIds];
  for (const { group } of chapters) if (!order.includes(group)) order.push(group);
  return {
    groups: order
      .map((group) => ({
        title: group === '' ? '' : plain(langText(titles[`chapter_group.${group}.title`])),
        chapters: chapters
          .filter((c) => c.group === group)
          .sort((a, b) => a.order - b.order || a.info.key.localeCompare(b.info.key))
          .map((c) => c.info),
      }))
      .filter((group) => group.chapters.length > 0),
  };
}

/** Checks a quests.json the app wrote earlier; null when it isn't one. */
export function readQuestBookJson(text: string): QuestBookInfo | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObject(value) || !Array.isArray(value.groups)) return null;
  const groups: QuestGroupInfo[] = [];
  for (const group of value.groups as unknown[]) {
    if (!isObject(group) || typeof group.title !== 'string' || !Array.isArray(group.chapters)) {
      return null;
    }
    const chapters: QuestChapterInfo[] = [];
    for (const c of group.chapters as unknown[]) {
      if (
        !isObject(c) ||
        typeof c.key !== 'string' ||
        typeof c.title !== 'string' ||
        typeof c.subtitle !== 'string' ||
        typeof c.quests !== 'number'
      ) {
        return null;
      }
      chapters.push({ key: c.key, title: c.title, subtitle: c.subtitle, quests: c.quests });
    }
    groups.push({ title: group.title, chapters });
  }
  return { groups };
}
