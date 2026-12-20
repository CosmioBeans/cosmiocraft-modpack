import { describe, expect, it } from 'vitest';
import { parseSnbt, readQuestBook, readQuestBookJson, SnbtError } from '../src/core/pack/quests.ts';

// Files in the shape tools/build-quests.py writes them: tabs, entries on their own lines, typed numbers.
const GROUPS = `{
\tchapter_groups: [
\t\t{
\t\t\tid: "03BCDE58824A8DEC"
\t\t}
\t\t{
\t\t\tid: "4637C8721A869E69"
\t\t}
\t]
}
`;

const chapter = (id: string, group: string, order: number, filename: string, quests: number) => `{
\tid: "${id}"
\tgroup: "${group}"
\torder_index: ${String(order)}
\tfilename: "${filename}"
\tdefault_quest_shape: ""
\tdefault_hide_dependency_lines: false
\tquests: [
${Array.from(
  { length: quests },
  (_, i) => `\t\t{
\t\t\tid: "5204ECA27F29721${String(i)}"
\t\t\tx: ${String(i)}.0d
\t\t\ty: -5.25d
\t\t\tdependencies: ["5204ECA27F297210"]
\t\t\ttasks: [
\t\t\t\t{
\t\t\t\t\tid: "460829F035C8D54C"
\t\t\t\t\ttype: "item"
\t\t\t\t\tcount: 4L
\t\t\t\t}
\t\t\t]
\t\t}`,
).join('\n')}
\t]
}
`;

const LANG = `{
\t"file.0000000000000001.title": "CosmioCraft"
\t"chapter_group.03BCDE58824A8DEC.title": "Getting started"
\t"chapter_group.4637C8721A869E69.title": "&6Survival"
\t"chapter.7BD79E4A71B62C6E.title": "Welcome"
\t"chapter.7BD79E4A71B62C6E.chapter_subtitle": ["First steps on the server"]
\t"chapter.1111111111111111.title": "Food"
\t"chapter.2222222222222222.title": "Farming"
\t"chapter.3333333333333333.title": "Odds and ends"
\t"quest.5204ECA27F297210.title": "Say \\"hello\\""
\t"quest.AAAAAAAAAAAAAAA1.title": "Wood and stone"
\t"quest.AAAAAAAAAAAAAAA1.quest_subtitle": "&aThe basics"
\t"quest.AAAAAAAAAAAAAAA1.quest_desc": ["First line.", "", "{@pagebreak}", "Second line."]
\t"task.BBBBBBBBBBBBBBB5.title": "Read the rules"
\t"quest.AAAAAAAAAAAAAAA2.title": "Again"
}
`;

// A chapter in no group with every kind of task the guide words, and a quest that waits for two others.
const DETAILS = `{
\tid: "4444444444444444"
\tgroup: ""
\torder_index: 1
\tfilename: "details"
\tquests: [
\t\t{
\t\t\tid: "AAAAAAAAAAAAAAA1"
\t\t\ttasks: [
\t\t\t\t{ id: "BBBBBBBBBBBBBBB1", type: "item", item: { id: "minecraft:oak_log", count: 1 }, count: 16L }
\t\t\t\t{ id: "BBBBBBBBBBBBBBB2", type: "kill", entity: "minecraft:zombie", value: 5L }
\t\t\t\t{ id: "BBBBBBBBBBBBBBB3", type: "advancement", advancement: "minecraft:story/mine_stone" }
\t\t\t\t{ id: "BBBBBBBBBBBBBBB4", type: "structure", structure: "#minecraft:village" }
\t\t\t\t{ id: "BBBBBBBBBBBBBBB5", type: "checkmark" }
\t\t\t\t{ id: "BBBBBBBBBBBBBBB6", type: "kill", entity: "minecraft:zombie", entityTypeTag: "minecraft:raiders", value: 10L }
\t\t\t]
\t\t}
\t\t{
\t\t\tid: "AAAAAAAAAAAAAAA2"
\t\t\tdependencies: ["AAAAAAAAAAAAAAA1", "5204ECA27F297210"]
\t\t\toptional: true
\t\t\tcan_repeat: true
\t\t\ttasks: [ ]
\t\t}
\t]
}
`;

describe('SNBT', () => {
  it('reads entries split by line breaks or commas, typed numbers and escapes', () => {
    expect(
      parseSnbt('{ a: 1, b: 2.5d\n c: 4L d: [1b, 2b] e: "x\\"y" f: true "g.h": \'z\' }'),
    ).toEqual({
      a: 1,
      b: 2.5,
      c: 4,
      d: [1, 2],
      e: 'x"y',
      f: true,
      'g.h': 'z',
    });
  });

  it('reads negative numbers and an empty compound', () => {
    expect(parseSnbt('{ y: -5.25d, z: { } }')).toEqual({ y: -5.25, z: {} });
  });

  it('refuses text that is not SNBT', () => {
    expect(() => parseSnbt('{ a: "open')).toThrow(SnbtError);
    expect(() => parseSnbt('{ a: 1')).toThrow(SnbtError);
  });
});

describe('the quest book', () => {
  const files = {
    groups: GROUPS,
    chapters: new Map([
      ['farming.snbt', chapter('2222222222222222', '4637C8721A869E69', 1, 'farming', 3)],
      ['food.snbt', chapter('1111111111111111', '4637C8721A869E69', 0, 'food', 2)],
      ['welcome.snbt', chapter('7BD79E4A71B62C6E', '03BCDE58824A8DEC', 0, 'welcome', 4)],
      ['odds.snbt', chapter('3333333333333333', '', 0, 'odds', 1)],
      ['details.snbt', DETAILS],
    ]),
    lang: LANG,
  };

  it('lists the chapters in no group first, then each group in the book order', () => {
    const book = readQuestBook(files);
    expect(book.groups.map((g) => g.title)).toEqual(['', 'Getting started', 'Survival']);
    expect(book.groups[2]?.chapters.map((c) => c.key)).toEqual(['food', 'farming']);
  });

  it('takes titles and subtitles from the language file, without formatting codes', () => {
    const book = readQuestBook(files);
    const welcome = book.groups[1]?.chapters[0];
    expect(welcome?.key).toBe('welcome');
    expect(welcome?.title).toBe('Welcome');
    expect(welcome?.subtitle).toBe('First steps on the server');
    expect(welcome?.quests).toHaveLength(4);
  });

  it('reads each quest: its texts, marks, tasks and the quests it waits for', () => {
    const book = readQuestBook(files);
    const details = book.groups[0]?.chapters.find((c) => c.key === 'details');
    expect(details?.quests).toEqual([
      {
        title: 'Wood and stone',
        subtitle: 'The basics',
        text: ['First line.', 'Second line.'],
        optional: false,
        repeatable: false,
        tasks: [
          { kind: 'item', what: 'minecraft:oak_log', count: 16 },
          { kind: 'kill', what: 'minecraft:zombie', count: 5 },
          { kind: 'advancement', what: 'minecraft:story/mine_stone', count: 1 },
          { kind: 'structure', what: '#minecraft:village', count: 1 },
          { kind: 'checkmark', what: 'Read the rules', count: 1 },
          { kind: 'kill', what: '#minecraft:raiders', count: 10 },
        ],
        after: [],
      },
      {
        title: 'Again',
        subtitle: '',
        text: [],
        optional: true,
        repeatable: true,
        tasks: [],
        // One of them is in another chapter: both are named by their titles.
        after: ['Wood and stone', 'Say "hello"'],
      },
    ]);
  });

  it('falls back on the chapter file, then the key, without a language file', () => {
    const book = readQuestBook({ ...files, lang: null });
    expect(book.groups[0]?.chapters[0]?.title).toBe('odds');
    expect(book.groups[1]?.title).toBe('');
  });

  it('keeps a chapter whose group the group list lacks', () => {
    const book = readQuestBook({ ...files, groups: null });
    expect(book.groups.flatMap((g) => g.chapters).length).toBe(5);
  });

  it('reads back what the app saved, and refuses anything else', () => {
    const book = readQuestBook(files);
    expect(readQuestBookJson(JSON.stringify(book))).toEqual(book);
    expect(readQuestBookJson('{"groups": [{"title": 1}]}')).toBeNull();
    // What an older app saved: the number of quests in each chapter.
    expect(
      readQuestBookJson(
        '{"groups": [{"title": "", "chapters": [{"key": "a", "title": "A", "subtitle": "", "quests": 3}]}]}',
      ),
    ).toBeNull();
    expect(readQuestBookJson('not json')).toBeNull();
  });
});
