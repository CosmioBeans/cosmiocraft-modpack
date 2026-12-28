import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { paperSize } from '../src/core/keys/paper.ts';
import { controlsHandlers, KEY_SHEET_FILE, type PagePaper } from '../src/core/service/controls.ts';
import type { GameAccess } from '../src/core/service/game.ts';
import type { Tasks } from '../src/core/tasks.ts';
import { keySheet } from '../src/shared/key-sheet.ts';
import type { KeyRowView, PackText } from '../src/shared/types.ts';

const text = (en: string): PackText => ({ en, es: en });

function row(name: string, group: string, pack: string, current?: string): KeyRowView {
  return {
    name,
    group,
    groupName: text(group),
    label: text(name),
    about: text(''),
    note: text(''),
    pack: { key: pack, modifier: '' },
    current: current === undefined ? null : { key: current, modifier: 'ALT' },
    changed: current !== undefined,
    clashesWith: [],
  };
}

describe('the key sheet', () => {
  it("lists the keys as they are now, by group in the layout's order", () => {
    const sheet = keySheet([
      row('talk', 'Talk & Pings', 'key.keyboard.z'),
      row('map', 'Maps & Claims', 'key.keyboard.m', 'key.keyboard.n'),
      row('ping', 'Talk & Pings', 'key.mouse.middle'),
    ]);
    expect(sheet.groups.map((group) => [group.id, group.keys.map((key) => key.name)])).toEqual([
      ['Talk & Pings', ['talk', 'ping']],
      ['Maps & Claims', ['map']],
    ]);
    // The player's key, where the game has one; the pack's until then.
    expect(sheet.groups[1]?.keys[0]?.binding).toEqual({ key: 'key.keyboard.n', modifier: 'ALT' });
    expect(sheet.groups[0]?.keys[0]?.binding).toEqual({ key: 'key.keyboard.z', modifier: '' });
    expect([sheet.listed, sheet.leftOut]).toEqual([3, 0]);
  });

  it('leaves out an action without a key, and a group without any', () => {
    const sheet = keySheet([
      row('save', 'Vanilla', 'key.keyboard.unknown'),
      row('emote', 'Emotes', 'key.keyboard.b', 'key.keyboard.unknown'),
      row('wave', 'Emotes', 'key.keyboard.unknown', 'key.keyboard.h'),
    ]);
    expect(sheet.groups.map((group) => [group.id, group.keys.map((key) => key.name)])).toEqual([
      ['Emotes', ['wave']],
    ]);
    expect([sheet.listed, sheet.leftOut]).toEqual([1, 2]);
  });

  it('is laid out for the paper of the country', () => {
    expect(['US', 'ca', 'MX'].map(paperSize)).toEqual(['Letter', 'Letter', 'Letter']);
    expect(['AR', 'ES', 'DE', 'GB', ''].map(paperSize)).toEqual(['A4', 'A4', 'A4', 'A4', 'A4']);
  });
});

describe('the key sheet on paper', () => {
  const never = {} as GameAccess;
  const tasks = {} as Tasks;

  async function setUp(paper?: PagePaper) {
    const home = await tempFolder();
    const shown: string[] = [];
    const handlers = controlsHandlers({
      game: never,
      tasks,
      log: { info: () => undefined, warn: () => undefined },
      paper,
      reportFolders: { desktop: null, downloads: join(home, 'Downloads') },
      showItem: (path) => shown.push(path),
    });
    return { home, shown, handlers };
  }

  it('saves the page as one PDF where the reports go, and shows it', async () => {
    let pages = 0;
    const { home, shown, handlers } = await setUp({
      print: () => Promise.resolve(true),
      pdf: () => Promise.resolve(Buffer.from(`%PDF sheet ${String(++pages)}`)),
    });
    const file = join(home, 'Downloads', KEY_SHEET_FILE);
    expect(KEY_SHEET_FILE).toBe('CosmioCraft Keys.pdf');

    expect(await handlers['keys:save-sheet']()).toEqual({
      ok: true,
      value: { fileName: KEY_SHEET_FILE, folder: 'downloads' },
    });
    expect(await readFile(file, 'utf8')).toBe('%PDF sheet 1');
    // The next sheet replaces it: the keys changed, and one sheet is the current one.
    await handlers['keys:save-sheet']();
    expect(await readFile(file, 'utf8')).toBe('%PDF sheet 2');
    await handlers['keys:show-sheet']();
    expect(shown).toEqual([file]);
  });

  it('tells a closed print dialog from a failed print', async () => {
    const closed = await setUp({
      print: () => Promise.resolve(false),
      pdf: () => Promise.reject(new Error('no')),
    });
    expect(await closed.handlers['keys:print-sheet']()).toEqual({ ok: true, value: false });
    expect(await closed.handlers['keys:save-sheet']()).toEqual({ ok: false, problem: 'unknown' });

    const failed = await setUp({
      print: () => Promise.reject(new Error('Printing failed: no printer')),
      pdf: () => Promise.resolve(Buffer.from('')),
    });
    expect(await failed.handlers['keys:print-sheet']()).toEqual({ ok: false, problem: 'unknown' });
  });

  it('prints and saves nothing without a page, and shows nothing before a sheet is saved', async () => {
    const { shown, handlers } = await setUp();
    expect(await handlers['keys:print-sheet']()).toEqual({ ok: false, problem: 'unknown' });
    expect(await handlers['keys:save-sheet']()).toEqual({ ok: false, problem: 'unknown' });
    await handlers['keys:show-sheet']();
    expect(shown).toEqual([]);
  });
});
