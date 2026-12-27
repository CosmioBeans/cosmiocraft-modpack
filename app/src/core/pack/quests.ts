// The quest book's chapters and quests, for the pack guide. A release carries the built book for servers, in FTB
// Quests' own files (SNBT, Minecraft's text form of NBT): chapter_groups.snbt gives the groups' order,
// chapters/*.snbt one chapter each with its quests and their tasks, and lang/en_us.snbt the titles and texts.
// lang/<locale>.snbt has the texts a language is translated into, under the same names: the guide shows the app's
// language where the release has it, and the English otherwise. Positions, icons and rewards are not read.
import { isObject } from '../files.ts';
import type { GuideQuest, GuideQuestTask, Language } from '../../shared/types.ts';

/** `titleId` is the task's id in the book where `what` is the task's own title, which a language may translate. */
export type QuestTaskInfo = GuideQuestTask & { titleId?: string };
/** `id` is the book's own, by which a language file names the quest's texts; a book an older app cached has none. */
export type QuestInfo = Omit<GuideQuest, 'tasks'> & {
  tasks: QuestTaskInfo[];
  id?: string;
  /** The ids of the quests it waits for, behind `after`. */
  afterIds?: string[];
};

/** A language's texts of the book, by the book's names for them ("quest.<id>.title"): only what is translated. */
export type QuestTexts = Record<string, string | string[]>;

/** The book's file of each of the app's other languages, in lang/: Minecraft's name for the language. */
export const QUEST_LOCALES: Readonly<Record<Exclude<Language, 'en'>, string>> = {
  de: 'de_de',
  es: 'es_es',
  fr: 'fr_fr',
  it: 'it_it',
  ja: 'ja_jp',
  ko: 'ko_kr',
  pl: 'pl_pl',
  'pt-BR': 'pt_br',
  ru: 'ru_ru',
  tr: 'tr_tr',
  'zh-Hans': 'zh_cn',
};

export interface QuestChapterInfo {
  /** The chapter's id in the book. */
  id?: string;
  /** The chapter's file name without ".snbt", which is its key in pack/quests/. */
  key: string;
  title: string;
  subtitle: string;
  /** In the book's order. */
  quests: QuestInfo[];
}

export interface QuestGroupInfo {
  /** The group's id in the book; none for the chapters in no group. */
  id?: string;
  /** "" for chapters in no group. */
  title: string;
  chapters: QuestChapterInfo[];
}

export interface QuestBookInfo {
  /** In English. */
  groups: QuestGroupInfo[];
  /**
   * The book's texts in the app's other languages, as the release has them. Absent in a book an older app cached,
   * which has no ids either: the release is then read again.
   */
  texts?: Partial<Record<Language, QuestTexts>>;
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

/** A description's paragraphs: a list of lines, or one text. Empty lines and page breaks only space the book out. */
function paragraphs(value: Snbt | undefined): string[] {
  const lines = typeof value === 'string' ? [value] : Array.isArray(value) ? value : [];
  return lines
    .filter((line): line is string => typeof line === 'string')
    .map(plain)
    .filter((line) => line !== '' && line !== '{@pagebreak}');
}

type SnbtObject = Record<string, Snbt>;

function field(object: SnbtObject, name: string): string {
  const value = object[name];
  return typeof value === 'string' ? value : '';
}

function amount(value: Snbt | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 1 ? Math.floor(value) : 1;
}

/** What one task asks for. An item is an ID or, as newer books write it, an object with one. */
function readTask(task: SnbtObject, titles: SnbtObject): QuestTaskInfo {
  const kind = field(task, 'type');
  const id = field(task, 'id');
  switch (kind) {
    case 'item': {
      const item = task.item;
      const what = typeof item === 'string' ? item : isObject(item) ? field(item, 'id') : '';
      return { kind, what, count: amount(task.count) };
    }
    case 'kill': {
      // A task can count every mob in a tag instead of one mob; the entity is then only a placeholder.
      const tag = field(task, 'entityTypeTag').replace(/^#/, '');
      return {
        kind,
        what: tag !== '' ? `#${tag}` : field(task, 'entity'),
        count: amount(task.value),
      };
    }
    case 'advancement':
      return { kind, what: field(task, 'advancement'), count: 1 };
    case 'structure':
    case 'biome':
    case 'dimension':
      return { kind, what: field(task, kind), count: 1 };
    case 'stat':
      return { kind, what: field(task, 'stat'), count: amount(task.value) };
    default:
      // A checkmark, and every kind the guide has no words for: the task's own title says what to do.
      return {
        kind,
        what: plain(langText(titles[`task.${id}.title`]) || field(task, 'title')),
        count: 1,
        ...(id === '' ? {} : { titleId: id }),
      };
  }
}

interface QuestRead {
  info: QuestInfo;
  /** The IDs of the quests it waits for, made into titles once every chapter is read. */
  dependencies: string[];
}

function readQuest(quest: SnbtObject, titles: SnbtObject): QuestRead {
  const id = field(quest, 'id');
  const tasks = Array.isArray(quest.tasks) ? quest.tasks : [];
  const dependencies = Array.isArray(quest.dependencies) ? quest.dependencies : [];
  return {
    info: {
      title: plain(langText(titles[`quest.${id}.title`]) || field(quest, 'title')),
      subtitle: plain(langText(titles[`quest.${id}.quest_subtitle`]) || field(quest, 'subtitle')),
      text: paragraphs(titles[`quest.${id}.quest_desc`] ?? quest.description),
      optional: quest.optional === true,
      repeatable: quest.can_repeat === true,
      tasks: tasks.filter(isObject).map((task) => readTask(task as SnbtObject, titles)),
      after: [],
      ...(id === '' ? {} : { id }),
    },
    dependencies: dependencies.filter((d): d is string => typeof d === 'string'),
  };
}

export interface QuestBookFiles {
  /** chapter_groups.snbt, or null when the release has none. */
  groups: string | null;
  /** chapters/*.snbt, by file name. */
  chapters: ReadonlyMap<string, string>;
  /** lang/en_us.snbt, or null: titles are then read from the chapter files, as older books keep them. */
  lang: string | null;
  /** lang/<locale>.snbt of the app's other languages, for those the release has. */
  own?: ReadonlyMap<Language, string>;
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
  const questTitles = new Map<string, string>();
  const waiting: QuestRead[] = [];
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
    const quests: QuestInfo[] = [];
    for (const quest of Array.isArray(chapter.quests) ? chapter.quests : []) {
      if (!isObject(quest)) continue;
      const read = readQuest(quest, titles);
      const questId = field(quest, 'id');
      if (questId !== '') questTitles.set(questId, read.info.title);
      if (read.dependencies.length > 0) waiting.push(read);
      quests.push(read.info);
    }
    chapters.push({
      group: typeof chapter.group === 'string' ? chapter.group : '',
      order: typeof chapter.order_index === 'number' ? chapter.order_index : 0,
      info: {
        ...(id === '' ? {} : { id }),
        key,
        title: plain(title),
        subtitle: plain(subtitle),
        quests,
      },
    });
  }
  // A quest may wait for one in another chapter, so the titles are filled in once every chapter is read.
  for (const read of waiting) {
    read.info.afterIds = read.dependencies;
    read.info.after = read.dependencies
      .map((id) => questTitles.get(id))
      .filter((title): title is string => title !== undefined && title !== '');
  }

  // A language file that can't be read leaves that language in English, not the guide without its book.
  const texts: Partial<Record<Language, QuestTexts>> = {};
  for (const [language, text] of files.own ?? []) {
    try {
      const read = readQuestTexts(parseSnbt(text));
      if (Object.keys(read).length > 0) texts[language] = read;
    } catch (error) {
      if (!(error instanceof SnbtError)) throw error;
    }
  }

  // Chapters in no group come first, as in the book; then each group in its order.
  const order = ['', ...groupIds];
  for (const { group } of chapters) if (!order.includes(group)) order.push(group);
  return {
    groups: order
      .map((group) => ({
        ...(group === '' ? {} : { id: group }),
        title: group === '' ? '' : plain(langText(titles[`chapter_group.${group}.title`])),
        chapters: chapters
          .filter((c) => c.group === group)
          .sort((a, b) => a.order - b.order || a.info.key.localeCompare(b.info.key))
          .map((c) => c.info),
      }))
      .filter((group) => group.chapters.length > 0),
    texts,
  };
}

/** A language file's texts, or a cached copy's: a text is one line or a list of lines. */
function readQuestTexts(value: unknown): QuestTexts {
  const texts: QuestTexts = {};
  if (!isObject(value)) return texts;
  for (const [name, text] of Object.entries(value)) {
    if (typeof text === 'string') texts[name] = text;
    else if (isStrings(text)) texts[name] = text;
  }
  return texts;
}

/**
 * The book as a language shows it: each text the language has, and the English one where it has none. A quest's
 * "after" names the quests it waits for by the titles shown.
 */
export function questBookIn(book: QuestBookInfo, language: Language): QuestBookInfo {
  const texts = book.texts?.[language];
  if (texts === undefined) return book;
  const own = (name: string): string => plain(langText(texts[name]));
  const shown = new Map<string, string>();
  const groups = book.groups.map((group) => ({
    ...group,
    title: (group.id === undefined ? '' : own(`chapter_group.${group.id}.title`)) || group.title,
    chapters: group.chapters.map((chapter) => ({
      ...chapter,
      title: (chapter.id === undefined ? '' : own(`chapter.${chapter.id}.title`)) || chapter.title,
      subtitle:
        (chapter.id === undefined ? '' : own(`chapter.${chapter.id}.chapter_subtitle`)) ||
        chapter.subtitle,
      quests: chapter.quests.map((quest): QuestInfo => {
        if (quest.id === undefined) return quest;
        const text = paragraphs(texts[`quest.${quest.id}.quest_desc`]);
        const title = own(`quest.${quest.id}.title`) || quest.title;
        shown.set(quest.id, title);
        return {
          ...quest,
          title,
          subtitle: own(`quest.${quest.id}.quest_subtitle`) || quest.subtitle,
          text: text.length > 0 ? text : quest.text,
          tasks: quest.tasks.map((task) =>
            task.titleId === undefined
              ? task
              : { ...task, what: own(`task.${task.titleId}.title`) || task.what },
          ),
        };
      }),
    })),
  }));
  for (const group of groups) {
    for (const chapter of group.chapters) {
      for (const quest of chapter.quests) {
        if (quest.afterIds === undefined) continue;
        quest.after = quest.afterIds
          .map((id) => shown.get(id))
          .filter((title): title is string => title !== undefined && title !== '');
      }
    }
  }
  return { ...book, groups };
}

const isString = (value: unknown): value is string => typeof value === 'string';
const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isString);

function readTaskJson(value: unknown): QuestTaskInfo | null {
  if (!isObject(value) || !isString(value.kind) || !isString(value.what)) return null;
  if (typeof value.count !== 'number') return null;
  return {
    kind: value.kind,
    what: value.what,
    count: value.count,
    ...(isString(value.titleId) ? { titleId: value.titleId } : {}),
  };
}

function readQuestJson(value: unknown): QuestInfo | null {
  if (!isObject(value) || !isString(value.title) || !isString(value.subtitle)) return null;
  if (!isStrings(value.text) || !isStrings(value.after) || !Array.isArray(value.tasks)) return null;
  if (typeof value.optional !== 'boolean' || typeof value.repeatable !== 'boolean') return null;
  const tasks: QuestTaskInfo[] = [];
  for (const task of value.tasks as unknown[]) {
    const read = readTaskJson(task);
    if (read === null) return null;
    tasks.push(read);
  }
  return {
    title: value.title,
    subtitle: value.subtitle,
    text: value.text,
    optional: value.optional,
    repeatable: value.repeatable,
    tasks,
    after: value.after,
    ...(isString(value.id) ? { id: value.id } : {}),
    ...(isStrings(value.afterIds) ? { afterIds: value.afterIds } : {}),
  };
}

/**
 * Checks a quests.json the app wrote earlier; null when it isn't one, or when an older app wrote it with only each
 * chapter's number of quests: the release is then read again.
 */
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
        !isString(c.key) ||
        !isString(c.title) ||
        !isString(c.subtitle) ||
        !Array.isArray(c.quests)
      ) {
        return null;
      }
      const quests: QuestInfo[] = [];
      for (const quest of c.quests as unknown[]) {
        const read = readQuestJson(quest);
        if (read === null) return null;
        quests.push(read);
      }
      chapters.push({
        ...(isString(c.id) ? { id: c.id } : {}),
        key: c.key,
        title: c.title,
        subtitle: c.subtitle,
        quests,
      });
    }
    groups.push({ ...(isString(group.id) ? { id: group.id } : {}), title: group.title, chapters });
  }
  if (!isObject(value.texts)) return { groups };
  const texts: Partial<Record<Language, QuestTexts>> = {};
  for (const language of Object.keys(QUEST_LOCALES) as Exclude<Language, 'en'>[]) {
    const read = readQuestTexts(value.texts[language]);
    if (Object.keys(read).length > 0) texts[language] = read;
  }
  return { groups, texts };
}
