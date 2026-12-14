import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  KeyLayoutError,
  applyKeyLayout,
  findClashes,
  keyRows,
  keyValue,
  parseKeyValue,
  readClashes,
  readKeyRows,
  resetKey,
  resetKeys,
  setKey,
  type ClashRules,
  type KeyLayout,
  type LayoutKey,
} from '../src/core/keys/layout.ts';
import { readPackRecord, writePackRecord } from '../src/core/keys/record.ts';
import { readKeybinds } from '../src/core/pack/data.ts';

const PACK_KEYBINDS = fileURLToPath(new URL('../../pack/keybinds.json', import.meta.url));

/** The pack's real keybinds.json, read by the pack's data parser. */
async function packLayout(): Promise<KeyLayout> {
  return readKeybinds(await readFile(PACK_KEYBINDS, 'utf8'));
}

const NO_TEXT = { en: '', es: '' };

function key(name: string, code: string, modifier = '', label = name): LayoutKey {
  return {
    name,
    key: code,
    modifier,
    group: 'Test',
    groupName: { en: 'Test', es: 'Prueba' },
    label: { en: label, es: '' },
    about: NO_TEXT,
    note: NO_TEXT,
  };
}

const RULES: ClashRules = {
  notClashes:
    '^(key\\.)?(jei|sophisticatedcore|ponder|simplytooltips|ftbquests\\.gui)|xaero_quick_confirm|quark\\.keybind\\.back',
  sharedKeys: ['key.keyboard.c', 'key.keyboard.left.alt', 'key.keyboard.space'],
};

const LAYOUT: KeyLayout = {
  optionsVersion: 3955,
  ...RULES,
  keys: [
    key('key.push_to_talk', 'key.keyboard.z', '', 'Voice: push to talk'),
    key('key.whisper', 'key.keyboard.z', 'ALT', 'Voice: whisper'),
    key('key.saveToolbarActivator', 'key.keyboard.unknown', '', 'Save Hotbar'),
    key('key.ftbquests.open', 'key.keyboard.k', '', 'Quest book'),
  ],
};

async function options(dir: string): Promise<string> {
  return await readFile(join(dir, 'options.txt'), 'utf8');
}

async function state(dir: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(dir, 'cosmiocraft-installer.json'), 'utf8')) as Record<
    string,
    unknown
  >;
}

describe('key values', () => {
  it('read and write a modifier, and NONE as none', () => {
    expect(keyValue({ key: 'key.keyboard.z', modifier: 'ALT' })).toBe('key.keyboard.z:ALT');
    expect(keyValue({ key: 'key.keyboard.z', modifier: '' })).toBe('key.keyboard.z');
    expect(parseKeyValue('key.keyboard.z:ALT')).toEqual({ key: 'key.keyboard.z', modifier: 'ALT' });
    expect(parseKeyValue('key.keyboard.z:NONE')).toEqual({ key: 'key.keyboard.z', modifier: '' });
    expect(parseKeyValue('key.mouse.middle')).toEqual({ key: 'key.mouse.middle', modifier: '' });
  });
});

describe('the key layout', () => {
  it('give a new game folder every key, and change nothing the second time', async () => {
    const dir = await tempFolder();
    const report = await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    expect(report).toMatchObject({ changed: 4, same: 0, kept: [], backup: null, missingAfter: 0 });
    expect(await options(dir)).toBe(
      'version:3955\n' +
        'key_key.push_to_talk:key.keyboard.z\n' +
        'key_key.whisper:key.keyboard.z:ALT\n' +
        'key_key.saveToolbarActivator:key.keyboard.unknown\n' +
        'key_key.ftbquests.open:key.keyboard.k\n',
    );
    // A state written only for keys has no mod list, so it doesn't count as an install.
    const saved = await state(dir);
    expect(saved.pack).toBe('CosmioCraft');
    expect(saved.installed).toBeUndefined();
    expect((await readPackRecord(dir)).keys.get('key.whisper')).toBe('key.keyboard.z:ALT');

    const again = await applyKeyLayout(dir, LAYOUT, { stamp: 's2' });
    expect(again).toMatchObject({ changed: 0, same: 4, backup: null });
  });

  it("keep the player's own key until every key is reset", async () => {
    const dir = await tempFolder();
    await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    const text = await options(dir);
    await writeFile(
      join(dir, 'options.txt'),
      text.replace(
        'key_key.push_to_talk:key.keyboard.z\n',
        'key_key.push_to_talk:key.keyboard.f7\n',
      ),
    );

    const kept = await applyKeyLayout(dir, LAYOUT, { stamp: 's2' });
    expect(kept.kept).toEqual(['key.push_to_talk']);
    expect(kept.changed).toBe(0);
    expect(await options(dir)).toContain('key_key.push_to_talk:key.keyboard.f7\n');

    const reset = await resetKeys(dir, LAYOUT, 's3');
    expect(reset.changed).toBe(1);
    expect(await options(dir)).toContain('key_key.push_to_talk:key.keyboard.z\n');
    expect(reset.backup).toBe(join(dir, 'backups', 'options-s3.txt'));
    expect(await readFile(join(dir, 'backups', 'options-s3.txt'), 'utf8')).toContain(
      'key_key.push_to_talk:key.keyboard.f7',
    );
  });

  it("move a key the player never touched to the pack's new key", async () => {
    const dir = await tempFolder();
    await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    // The last layout had push to talk on F8, and options.txt still has it.
    const saved = await state(dir);
    (saved.defaults as { keys: Record<string, string> }).keys['key.push_to_talk'] =
      'key.keyboard.f8';
    await writeFile(join(dir, 'cosmiocraft-installer.json'), JSON.stringify(saved));
    const text = await options(dir);
    await writeFile(
      join(dir, 'options.txt'),
      text.replace(
        'key_key.push_to_talk:key.keyboard.z\n',
        'key_key.push_to_talk:key.keyboard.f8:NONE\n',
      ),
    );

    const report = await applyKeyLayout(dir, LAYOUT, { stamp: 's2' });
    expect(report).toMatchObject({ changed: 1, kept: [] });
    expect(report.backup).toBe(join(dir, 'backups', 'options-s2.txt'));
  });

  it("set a key the pack never set, even if it isn't the game's default", async () => {
    const dir = await tempFolder();
    await writeFile(
      join(dir, 'options.txt'),
      'version:3955\r\nfov:0.0\r\nkey_key.push_to_talk:key.keyboard.v\r\n',
    );
    const report = await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    expect(report.changed).toBe(4);
    // The other lines keep their place, and the file keeps its line endings.
    expect(await options(dir)).toBe(
      'version:3955\r\nfov:0.0\r\nkey_key.push_to_talk:key.keyboard.z\r\n' +
        'key_key.whisper:key.keyboard.z:ALT\r\n' +
        'key_key.saveToolbarActivator:key.keyboard.unknown\r\n' +
        'key_key.ftbquests.open:key.keyboard.k\r\n',
    );
  });

  it('keep the rest of the state file', async () => {
    const dir = await tempFolder();
    await writeFile(
      join(dir, 'cosmiocraft-installer.json'),
      JSON.stringify({
        pack: 'CosmioCraft',
        version: '1.0.2',
        installed: ['a.jar'],
        defaults: { settings: { 'config/a.toml|s|k': 'true' } },
        future: 1,
      }),
    );
    await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    expect(await state(dir)).toMatchObject({
      version: '1.0.2',
      installed: ['a.jar'],
      future: 1,
      defaults: { settings: { 'config/a.toml|s|k': 'true' } },
    });
  });

  it('set one key back, and only that one', async () => {
    const dir = await tempFolder();
    await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });
    const text = await options(dir);
    await writeFile(
      join(dir, 'options.txt'),
      text
        .replace('key_key.push_to_talk:key.keyboard.z\n', 'key_key.push_to_talk:key.keyboard.b\n')
        .replace('key_key.whisper:key.keyboard.z:ALT\n', 'key_key.whisper:key.keyboard.x\n'),
    );

    expect(await resetKey(dir, LAYOUT, 'KEY.PUSH_TO_TALK')).toBe(true);
    expect(await resetKey(dir, LAYOUT, 'key.push_to_talk')).toBe(false);
    const after = await options(dir);
    expect(after).toContain('key_key.push_to_talk:key.keyboard.z\n');
    expect(after).toContain('key_key.whisper:key.keyboard.x\n');
    expect((await readPackRecord(dir)).keys.get('key.push_to_talk')).toBe('key.keyboard.z');

    const error = await resetKey(dir, LAYOUT, 'key.nothing').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(KeyLayoutError);
    expect((error as KeyLayoutError).problem).toBe('unknown-key');
  });

  it("set one key to the player's choice, which an update then keeps", async () => {
    const dir = await tempFolder();
    await applyKeyLayout(dir, LAYOUT, { stamp: 's1' });

    expect(
      await setKey(dir, LAYOUT, 'KEY.PUSH_TO_TALK', { key: 'key.mouse.4', modifier: 'SHIFT' }),
    ).toBe(true);
    expect(
      await setKey(dir, LAYOUT, 'key.push_to_talk', { key: 'key.mouse.4', modifier: 'SHIFT' }),
    ).toBe(false);
    expect(await options(dir)).toContain('key_key.push_to_talk:key.mouse.4:SHIFT\n');
    // The record keeps what the pack set, so the key reads as the player's own.
    expect((await readPackRecord(dir)).keys.get('key.push_to_talk')).toBe('key.keyboard.z');

    await applyKeyLayout(
      dir,
      { ...LAYOUT, keys: LAYOUT.keys.map((k) => ({ ...k, key: 'key.keyboard.y' })) },
      { stamp: 's2' },
    );
    const after = await options(dir);
    expect(after).toContain('key_key.push_to_talk:key.mouse.4:SHIFT\n');
    expect(after).toContain('key_key.ftbquests.open:key.keyboard.y\n');
  });

  it('refuse to set a key the layout lacks, or a binding the game cannot read', async () => {
    const dir = await tempFolder();
    for (const [name, binding] of [
      ['key.nothing', { key: 'key.keyboard.b', modifier: '' }],
      ['key.push_to_talk', { key: 'key.keyboard.B', modifier: '' }],
      ['key.push_to_talk', { key: 'keyboard.b', modifier: '' }],
      ['key.push_to_talk', { key: 'key.keyboard.b', modifier: 'META' }],
    ] as const) {
      const error = await setKey(dir, LAYOUT, name, binding).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(KeyLayoutError);
    }
  });

  it('save keys and settings to the record at the same time without losing either', async () => {
    const dir = await tempFolder();
    await Promise.all([
      applyKeyLayout(dir, LAYOUT, { stamp: 's1' }),
      writePackRecord(dir, 'settings', [['config/a.toml|s|k', 'true']]),
    ]);
    const record = await readPackRecord(dir);
    expect(record.keys.size).toBe(4);
    expect(record.settings.get('config/a.toml|s|k')).toBe('true');
  });
});

describe('clashes', () => {
  it('ignore menu keys, keys not set and shared keys', () => {
    const clashes = findClashes(
      [
        'key_key.a:key.keyboard.g',
        'key_key.b:key.keyboard.g:NONE',
        'key_key.jei.showRecipe:key.keyboard.r',
        'key_key.c:key.keyboard.r',
        'key_key.d:key.keyboard.unknown',
        'key_key.e:key.keyboard.unknown',
        'key_key.f:key.keyboard.space',
        'key_key.g:key.keyboard.space',
        'key_key.h:key.keyboard.z:ALT',
        'key_key.i:key.keyboard.z:ALT',
        'key_key.j:key.keyboard.z',
        'soundCategory_master:1.0',
      ],
      RULES,
    );
    expect(clashes).toEqual([
      { key: 'key.keyboard.g', modifier: '', names: ['key.a', 'key.b'] },
      { key: 'key.keyboard.z', modifier: 'ALT', names: ['key.h', 'key.i'] },
    ]);
  });

  it('count menu keys too when the layout has no not_clashes', () => {
    const lines = ['key_key.jei.showRecipe:key.keyboard.r', 'key_key.c:key.keyboard.r'];
    expect(findClashes(lines, { notClashes: null, sharedKeys: [] })).toEqual([
      { key: 'key.keyboard.r', modifier: '', names: ['key.jei.showRecipe', 'key.c'] },
    ]);
  });

  it('count a name that is in options.txt twice once', () => {
    expect(findClashes(['key_key.a:key.keyboard.g', 'key_key.a:key.keyboard.g'], RULES)).toEqual(
      [],
    );
  });

  it('refuse a pattern that is not one', () => {
    const error = (() => {
      try {
        findClashes([], { notClashes: '(', sharedKeys: [] });
        return null;
      } catch (e) {
        return e;
      }
    })();
    expect(error).toBeInstanceOf(KeyLayoutError);
    expect((error as KeyLayoutError).problem).toBe('bad-pattern');
  });

  it('find none in a game folder without options.txt', async () => {
    expect(await readClashes(await tempFolder(), RULES)).toEqual([]);
  });
});

describe('the Controls page rows', () => {
  it('show the pack key, the current key, changes and clashes', () => {
    const rows = keyRows(LAYOUT, [
      'version:3955',
      'key_key.push_to_talk:key.keyboard.b',
      'key_key.whisper:key.keyboard.z:ALT',
      'key_key.saveToolbarActivator:key.keyboard.unknown',
      'key_key.inventory:key.keyboard.b',
    ]);
    expect(rows.map((r) => r.name)).toEqual(LAYOUT.keys.map((k) => k.name));
    expect(rows[0]).toEqual({
      name: 'key.push_to_talk',
      group: 'Test',
      groupName: { en: 'Test', es: 'Prueba' },
      label: { en: 'Voice: push to talk', es: '' },
      about: { en: '', es: '' },
      note: { en: '', es: '' },
      pack: { key: 'key.keyboard.z', modifier: '' },
      current: { key: 'key.keyboard.b', modifier: '' },
      changed: true,
      clashesWith: [{ name: 'key.inventory', label: null }],
    });
    expect(rows[1]).toMatchObject({ changed: false, clashesWith: [] });
    expect(rows[1]?.current).toEqual({ key: 'key.keyboard.z', modifier: 'ALT' });
    expect(rows[3]).toMatchObject({ current: null, changed: false });
  });

  it("show the pack's keys in a folder the game hasn't started in", async () => {
    const rows = await readKeyRows(await tempFolder(), LAYOUT);
    expect(rows.every((r) => r.current === null && !r.changed)).toBe(true);
  });
});

describe("the pack's own layout", () => {
  it('has no clashes and gives every key a row', async () => {
    const layout = await packLayout();
    expect(layout.keys.length).toBeGreaterThan(50);
    const lines = layout.keys.map((k) => `key_${k.name}:${keyValue(k)}`);
    expect(findClashes(lines, layout)).toEqual([]);

    const rows = keyRows(layout, lines);
    expect(rows).toHaveLength(layout.keys.length);
    for (const row of rows) {
      expect(row.changed, row.name).toBe(false);
      expect(row.clashesWith, row.name).toEqual([]);
      expect(row.label.en, row.name).not.toBe('');
      expect(row.label.es, row.name).not.toBe('');
      expect(row.group.trim(), row.name).not.toBe('');
      expect(row.groupName.en, row.name).toBe(row.group);
      expect(row.groupName.es, row.name).not.toBe('');
    }
  });

  it('shows a clash on both of its keys, with their labels', async () => {
    const layout = await packLayout();
    const [first, second] = layout.keys.filter(
      (k) =>
        !k.key.startsWith('key.keyboard.unknown') &&
        !new RegExp(layout.notClashes ?? '(?!)', 'i').test(k.name),
    );
    if (first === undefined || second === undefined) throw new Error('The layout has too few keys');
    const lines = layout.keys.map((k) =>
      k === second ? `key_${k.name}:${keyValue(first)}` : `key_${k.name}:${keyValue(k)}`,
    );
    const rows = keyRows(layout, lines);
    expect(rows.find((r) => r.name === first.name)?.clashesWith).toEqual([
      { name: second.name, label: second.label },
    ]);
    expect(rows.find((r) => r.name === second.name)).toMatchObject({
      changed: true,
      clashesWith: [{ name: first.name, label: first.label }],
    });
  });

  it('goes into a new game folder whole', async () => {
    const layout = await packLayout();
    const dir = join(await tempFolder(), 'instance');
    await mkdir(dir);
    const report = await applyKeyLayout(dir, layout, { stamp: 's1' });
    expect(report).toMatchObject({ changed: layout.keys.length, missingAfter: 0, clashes: [] });
    expect(await options(dir)).toMatch(new RegExp(`^version:${String(layout.optionsVersion)}\\n`));
  });
});
