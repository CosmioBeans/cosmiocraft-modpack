import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readZip } from '../src/core/archive/zip.ts';
import { isAllowedUrl } from '../src/core/http.ts';
import {
  comesWithExtra,
  comingWith,
  coreMods,
  extraMods,
  isSafeRelativePath,
  missingRequirements,
  PACK_FILES,
  packDataFromTexts,
  packDataFromZip,
  PackDataError,
  readKeybinds,
  readMods,
  readPackData,
  readRelease,
  readSettings,
  savePackData,
  typeFolder,
  wantedMods,
  type PackFileName,
} from '../src/core/pack/data.ts';
import { tempFolder } from './helpers.ts';
import { packTexts, releaseJson, releaseZip } from './pack-fixtures.ts';

const APP = '0.2.0';

const mod = (fields: Record<string, unknown>) =>
  JSON.stringify({
    name: 'CosmioCraft',
    minecraft: '1.21.1',
    mods: [
      {
        name: 'Plain',
        slug: 'plain',
        filename: 'plain.jar',
        url: 'https://cdn.modrinth.com/plain.jar',
        sha512: 'a'.repeat(128),
        size: 1,
        side: 'both',
        status: 'included',
        ...fields,
      },
    ],
  });

const problemOf = (run: () => unknown): string | null => {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof PackDataError) return error.problem;
    throw error;
  }
};

describe('the pack data', () => {
  it('reads the real pack files', () => {
    const data = packDataFromTexts(packTexts(), APP);
    expect(data.release.version).toBe('1.0.2');
    expect(data.release.format).toBe(1);
    expect(data.release.clientJava).toBe('21');
    expect(data.mods.name).toBe('CosmioCraft');
    expect(data.mods.minecraft).toBe(data.release.minecraft);
    expect(coreMods(data).length).toBeGreaterThan(50);
    expect(extraMods(data).length).toBeGreaterThan(0);
    expect(data.keybinds.keys.length).toBeGreaterThan(0);
    expect(data.keybinds.optionsVersion).toBeGreaterThan(0);
    expect(data.keybinds.sharedKeys).toContain('key.keyboard.space');
    expect(new RegExp(data.keybinds.notClashes ?? '', 'i').test('key.jei.showRecipe')).toBe(true);
    expect(data.settings.client.length).toBeGreaterThan(0);
  });

  it('names every key of the layout and its group, and says what it does, in English and in Spanish', () => {
    const { keys } = packDataFromTexts(packTexts(), APP).keybinds;
    for (const k of keys) {
      expect(k.about.en !== '' && k.about.es !== '', k.name).toBe(true);
      expect(k.label.en !== '' && k.label.es !== '', k.name).toBe(true);
      expect(k.groupName.en, k.name).toBe(k.group);
      expect(k.groupName.es, k.name).not.toBe('');
      // A note has its Spanish, and a key without a note has none.
      expect(k.note.es !== '', k.name).toBe(k.note.en !== '');
    }
    const older = readKeybinds(
      JSON.stringify({
        options_version: 3955,
        keys: [{ name: 'key.jump', key: 'key.keyboard.space' }],
      }),
    );
    expect(older.keys[0]?.about).toEqual({ en: '', es: '' });
  });

  it('reads the Spanish names and notes, and leaves them empty where a release has none', () => {
    const read = (key: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
      readKeybinds(
        JSON.stringify({
          options_version: 3955,
          keys: [{ name: 'key.jump', key: 'key.keyboard.space', group: 'Vanilla', ...key }],
          ...extra,
        }),
      ).keys[0];
    expect(
      read(
        { label: 'Jump', label_es: ' Saltar ', note: 'why', note_es: 'por qué' },
        { groups_es: { Vanilla: 'Básicas' } },
      ),
    ).toMatchObject({
      group: 'Vanilla',
      groupName: { en: 'Vanilla', es: 'Básicas' },
      label: { en: 'Jump', es: 'Saltar' },
      note: { en: 'why', es: 'por qué' },
    });
    // Releases up to 1.4.0 have them in English only.
    expect(read({ label: 'Jump', note: 'why' })).toMatchObject({
      groupName: { en: 'Vanilla', es: '' },
      label: { en: 'Jump', es: '' },
      note: { en: 'why', es: '' },
    });
    // A groups_es that isn't an object of names, or has no name for the group, gives it no Spanish name.
    expect(read({}, { groups_es: 'Básicas' })?.groupName).toEqual({ en: 'Vanilla', es: '' });
    expect(read({ group: 'toString' }, { groups_es: {} })?.groupName).toEqual({
      en: 'toString',
      es: '',
    });
    expect(read({}, { groups_es: { Vanilla: 7 } })?.groupName).toEqual({ en: 'Vanilla', es: '' });
  });

  it("reads the other languages' names, lines and notes by the app's language codes", () => {
    const key = readKeybinds(
      JSON.stringify({
        options_version: 3955,
        keys: [
          {
            name: 'key.jump',
            key: 'key.keyboard.space',
            group: 'Vanilla',
            label: 'Jump',
            label_de: ' Springen ',
            'label_pt-BR': 'Pular',
            label_xx: 'nope',
            about: 'Jumps.',
            about_ja: 'ジャンプする。',
            note: 'why',
            note_de: '',
          },
        ],
        groups_de: { Vanilla: 'Grundlegend' },
        groups_fr: 'Base',
      }),
    ).keys[0];
    // Only the app's languages, trimmed; an empty text is no text, and Spanish stays "" when missing.
    expect(key?.label).toEqual({ en: 'Jump', es: '', de: 'Springen', 'pt-BR': 'Pular' });
    expect(key?.about).toEqual({ en: 'Jumps.', es: '', ja: 'ジャンプする。' });
    expect(key?.note).toEqual({ en: 'why', es: '' });
    expect(key?.groupName).toEqual({ en: 'Vanilla', es: '', de: 'Grundlegend' });
  });

  it('has every player mod from a site the app may use', () => {
    const data = packDataFromTexts(packTexts(), APP);
    for (const m of [...coreMods(data), ...extraMods(data)]) {
      expect(isAllowedUrl(m.url), `${m.name} ${m.url}`).toBe(true);
      expect(m.size, m.name).toBeGreaterThan(0);
    }
  });

  it('gives a game the core mods and the chosen extras, with what they need', () => {
    const data = packDataFromTexts(packTexts(), APP);
    const slugs = new Set(data.mods.mods.map((m) => m.slug));
    for (const extra of extraMods(data)) {
      for (const needed of extra.requires) expect(slugs, extra.slug).toContain(needed);
    }
    const extra = extraMods(data)[0];
    expect(extra).toBeDefined();
    const without = wantedMods(data, []);
    const withExtra = wantedMods(data, [extra?.slug.toUpperCase() ?? '']);
    expect(without).toEqual(coreMods(data));
    expect(withExtra.length).toBe(without.length + 1);
    expect(missingRequirements(withExtra)).toEqual([]);

    const first = without[0];
    if (first === undefined) throw new Error('No core mods');
    const lonely = { ...first, slug: 'lonely', requires: ['nowhere'] };
    expect(missingRequirements([lonely])).toEqual([{ mod: lonely, needs: 'nowhere' }]);
  });

  it('asks for a newer app when the release says so', () => {
    for (const [extra, appMin] of [
      [{ format: 4 }, null],
      [{ format: 2, app_min: '99.0.0' }, '99.0.0'],
    ] as const) {
      try {
        packDataFromTexts(packTexts(releaseJson('2.0.0', extra)), APP);
        expect.unreachable();
      } catch (error) {
        expect(error).toMatchObject({ problem: 'needs-newer-app', packVersion: '2.0.0', appMin });
      }
    }
    // A newer format is noticed even when the rest of release.json reads differently.
    const strange = JSON.stringify({ version: '3.0.0', format: 9 });
    expect(problemOf(() => packDataFromTexts(packTexts(strange), APP))).toBe('needs-newer-app');
  });

  it('reads format 3 when the app is new enough', () => {
    const data = packDataFromTexts(
      packTexts(releaseJson('1.3.0', { format: 3, app_min: '0.0.1' })),
      APP,
    );
    expect(data.release).toMatchObject({ format: 3, appMin: '0.0.1' });
  });

  it('reads format 2 when the app is new enough', () => {
    const data = packDataFromTexts(
      packTexts(releaseJson('1.1.0', { format: 2, app_min: '0.0.1' })),
      APP,
    );
    expect(data.release).toMatchObject({ format: 2, appMin: '0.0.1' });
  });

  it('needs all four files', () => {
    const texts: Partial<Record<PackFileName, string>> = packTexts();
    delete texts['keybinds.json'];
    expect(problemOf(() => packDataFromTexts(texts, APP))).toBe('missing');
  });

  it('refuses a release.json without what the app needs', () => {
    expect(problemOf(() => readRelease('not json'))).toBe('bad-data');
    expect(problemOf(() => readRelease('[]'))).toBe('bad-data');
    expect(problemOf(() => readRelease(releaseJson('1.0.0', { neoforge: null })))).toBe('bad-data');
    expect(problemOf(() => readRelease(releaseJson('1.0.0', { format: 1.5 })))).toBe('bad-data');
    expect(problemOf(() => readRelease(releaseJson('1.0.0', { repository: 'x' })))).toBe(
      'bad-data',
    );
    expect(readRelease(String.fromCharCode(0xfeff) + releaseJson()).version).toBe('1.0.2');
  });

  it('refuses mod file names the app would not write', () => {
    for (const fileName of [
      '../evil.jar',
      'sub\\evil.jar',
      'sub/evil.jar',
      'CON.jar',
      'readme.txt',
      'trailing.jar.',
      'a:b.jar',
    ]) {
      expect(
        problemOf(() => readMods(mod({ filename: fileName }))),
        fileName,
      ).toBe('bad-data');
    }
    expect(readMods(mod({})).mods[0]?.fileName).toBe('plain.jar');
  });

  it("reads each mod's line for the Pack Guide, and whether it is a library", () => {
    const plain = readMods(
      mod({ about: ' Machines. ', about_es: 'Máquinas.', page: 'https://modrinth.com/mod/x' }),
    );
    expect(plain.mods[0]).toMatchObject({
      about: { en: 'Machines.', es: 'Máquinas.' },
      library: false,
      page: 'https://modrinth.com/mod/x',
    });
    expect(readMods(mod({ library: true })).mods[0]?.library).toBe(true);
    // Releases from before "library" say so in the notes.
    expect(readMods(mod({ notes: 'Library for Chipped.' })).mods[0]?.library).toBe(true);
    const odd = readMods(mod({ about: 42, page: 'http://example.com' })).mods[0];
    expect(odd?.about.en).toBe('');
    expect(odd?.page).toBe('');
    // Only the mod sites: the app opens nothing else.
    expect(readMods(mod({ page: 'https://example.com/mod' })).mods[0]?.page).toBe('');
    expect(readMods(mod({ page: 'https://github.com/a/b' })).mods[0]?.page).toBe(
      'https://github.com/a/b',
    );
  });

  it("reads a mod's wiki from any site, as a plain https address only", () => {
    const wikiOf = (wiki: unknown) => readMods(mod({ wiki })).mods[0]?.wiki;
    expect(wikiOf('https://wiki.example.org/Home?page=1#top')).toBe(
      'https://wiki.example.org/Home?page=1#top',
    );
    // A release from before the field, and every address a browser shouldn't be sent to.
    for (const none of [
      undefined,
      42,
      '',
      'http://wiki.example.org/',
      'wiki.example.org',
      'https://user:secret@wiki.example.org/',
      'https://wiki.example.org:8443/',
      'https://localhost/',
      'https://wiki.example.org/a b',
      'javascript:alert(1)',
      'file:///C:/Windows',
    ]) {
      expect(wikiOf(none)).toBe('');
    }
  });

  it("has a line or a library mark for every mod in the pack's own list", () => {
    const players = readMods(packTexts()['mods.json']).mods.filter(
      (m) =>
        (m.side === 'client' || m.side === 'both') &&
        (m.status === 'included' || m.status === 'optional'),
    );
    expect(players.length).toBeGreaterThan(50);
    for (const m of players) {
      expect(m.library || (m.about.en !== '' && m.about.es !== ''), m.slug).toBe(true);
    }
  });

  it('refuses mods that are not https, have no checksum or size, or share a file name', () => {
    expect(problemOf(() => readMods(mod({ url: 'http://cdn.modrinth.com/plain.jar' })))).toBe(
      'bad-data',
    );
    expect(problemOf(() => readMods(mod({ sha512: 'abc' })))).toBe('bad-data');
    expect(problemOf(() => readMods(mod({ size: -1 })))).toBe('bad-data');
    expect(problemOf(() => readMods(mod({ size: '1' })))).toBe('bad-data');
    const twice = JSON.parse(mod({})) as { mods: Record<string, unknown>[] };
    twice.mods.push({ ...twice.mods[0], slug: 'other', filename: 'PLAIN.jar' });
    expect(problemOf(() => readMods(JSON.stringify(twice)))).toBe('bad-data');
    // A server-only mod may share a name with a player mod: they never meet in one folder.
    twice.mods[1] = { ...twice.mods[1], side: 'server' };
    expect(readMods(JSON.stringify(twice)).mods).toHaveLength(2);
  });

  it('reads what kind of file each entry is, a mod when it says nothing', () => {
    expect(readMods(mod({})).mods[0]?.type).toBe('mod');
    const shaders = readMods(mod({ type: 'shaderpack', filename: 'look.zip' })).mods[0];
    expect(shaders).toMatchObject({ type: 'shaderpack', fileName: 'look.zip' });
    if (shaders === undefined) throw new Error('No entry');
    expect(typeFolder(shaders)).toBe('shaderpacks');
    const guns = readMods(mod({ type: 'gunpack', filename: 'guns.zip' })).mods[0];
    if (guns === undefined) throw new Error('No entry');
    expect(typeFolder(guns)).toBe('tacz');
    // Each kind has its own file ending.
    expect(problemOf(() => readMods(mod({ type: 'shaderpack' })))).toBe('bad-data');
    expect(problemOf(() => readMods(mod({ filename: 'plain.zip' })))).toBe('bad-data');
    expect(problemOf(() => readMods(mod({ type: 'gunpack', filename: '../guns.zip' })))).toBe(
      'bad-data',
    );
    // A kind this app doesn't know is read, and never goes in a game.
    const later = readMods(mod({ type: 'datapack', filename: 'later.zip' })).mods[0];
    expect(later?.type).toBe('unknown');
    const data = packDataFromTexts(
      { ...packTexts(), 'mods.json': mod({ type: 'datapack', filename: 'later.zip' }) },
      APP,
    );
    expect(wantedMods(data, [])).toEqual([]);
  });

  it('puts what comes with an extra in a game exactly when the extra is chosen', () => {
    const entry = (fields: Record<string, unknown>) => ({
      url: 'https://cdn.modrinth.com/x',
      sha512: 'a'.repeat(128),
      size: 1,
      side: 'client',
      status: 'included',
      ...fields,
    });
    const mods = JSON.stringify({
      name: 'CosmioCraft',
      minecraft: '1.21.1',
      mods: [
        entry({ name: 'Sodium', slug: 'sodium', filename: 'sodium.jar' }),
        entry({ name: 'Iris', slug: 'iris', filename: 'iris.jar', status: 'optional' }),
        entry({ name: 'Colorwheel', slug: 'colorwheel', filename: 'cw.jar', requires: ['iris'] }),
        entry({
          name: 'Looks',
          slug: 'looks',
          type: 'shaderpack',
          filename: 'looks.zip',
          requires: ['Iris'],
        }),
        entry({
          name: 'Later',
          slug: 'later',
          type: 'shaderpack',
          filename: 'l.zip',
          status: 'proposed',
          requires: ['iris'],
        }),
        entry({ name: 'Guns', slug: 'guns', type: 'gunpack', filename: 'guns.zip', side: 'both' }),
        // The same name in another folder is another file.
        entry({ name: 'Same', slug: 'same', type: 'gunpack', filename: 'looks.zip', side: 'both' }),
      ],
    });
    const data = packDataFromTexts({ ...packTexts(), 'mods.json': mods }, APP);
    const slugs = (list: readonly { slug: string }[]) => list.map((m) => m.slug);
    expect(slugs(coreMods(data))).toEqual(['sodium', 'guns', 'same']);
    expect(slugs(extraMods(data))).toEqual(['iris']);
    expect(slugs(data.mods.mods.filter(comesWithExtra))).toEqual(['colorwheel', 'looks']);
    expect(data.mods.mods.find((m) => m.slug === 'looks')?.comesWith).toEqual(['Iris']);
    expect(slugs(comingWith(data, 'IRIS'))).toEqual(['colorwheel', 'looks']);
    expect(slugs(wantedMods(data, []))).toEqual(['sodium', 'guns', 'same']);
    expect(slugs(wantedMods(data, ['iris']))).toEqual([
      'sodium',
      'iris',
      'colorwheel',
      'looks',
      'guns',
      'same',
    ]);
    // Two files of one folder still can't share a name.
    const clash = (JSON.parse(mods) as { mods: Record<string, unknown>[] }).mods;
    clash.push(
      entry({
        name: 'Copy',
        slug: 'copy',
        type: 'shaderpack',
        filename: 'LOOKS.zip',
        requires: ['iris'],
      }),
    );
    expect(
      problemOf(() =>
        readMods(JSON.stringify({ name: 'CosmioCraft', minecraft: '1.21.1', mods: clash })),
      ),
    ).toBe('bad-data');
  });

  it('reads sides and statuses it does not know as unknown', () => {
    const read = readMods(mod({ side: 'Everywhere', status: 'Maybe', requires: ['a', '', 3] }));
    expect(read.mods[0]).toMatchObject({ side: 'unknown', status: 'unknown', requires: ['a'] });
  });

  it('refuses setting files outside the game folder', () => {
    for (const file of [
      '../options.toml',
      'C:/Windows/x.toml',
      '/etc/x.toml',
      'config/x.txt',
      'config//x.toml',
    ]) {
      const settings = JSON.stringify({
        client: [{ file, section: 'a', key: 'b', value: 'true' }],
      });
      expect(
        problemOf(() => readSettings(settings)),
        file,
      ).toBe('bad-data');
    }
    const lineBreak = JSON.stringify({
      server: [{ file: 'config/x.toml', section: '', key: 'b', value: 'true\nevil = 1' }],
    });
    expect(problemOf(() => readSettings(lineBreak))).toBe('bad-data');
    expect(readSettings('{}')).toEqual({
      client: [],
      server: [],
      clientOther: [],
      serverOther: [],
      clientLow: [],
    });
  });

  it("reads the Low graphics level's settings, each with its normal value", () => {
    const toml = { file: 'config/a.toml', section: '', key: 'b', value: 'false', normal: 'true' };
    const json = { format: 'json', file: 'config/a.json', path: ['c'], value: '4', normal: '15' };
    const read = (...client_low: object[]) => readSettings(JSON.stringify({ client_low }));
    expect(read(toml, json, { ...json, format: 'yaml' }).clientLow).toEqual([
      { ...toml, why: '' },
      { ...json, why: '' },
    ]);
    for (const wrong of [
      { ...toml, normal: undefined },
      { ...toml, normal: 'true\nevil = 1' },
      { ...json, normal: 'yes' },
      { ...json, file: '../a.json' },
    ]) {
      expect(
        problemOf(() => read(wrong)),
        JSON.stringify(wrong),
      ).toBe('bad-data');
    }
  });

  it('reads JSON and plain-file settings, and leaves out formats it does not know', () => {
    const read = readSettings(
      JSON.stringify({
        client_other: [
          {
            format: 'json',
            file: 'config/Veinminer/settings.json',
            path: ['client', 'allow'],
            value: 'false',
            why: 'w',
          },
          {
            format: 'lines',
            file: 'config/badoptimizations.txt',
            key: 'enable_sky_color_caching',
            separator: ': ',
            value: 'false',
          },
          { format: 'resource_pack', file: 'options.txt', pack: 'mod/a:b', value: 'on', why: 'w' },
          {
            format: 'ini',
            file: 'config/jei/client/default/jei-client.ini',
            section: 'search',
            key: 'tooltipSearchMode',
            value: 'DISABLED',
            why: 'w',
          },
          {
            format: 'css',
            file: 'config/emi.css',
            section: 'ui',
            key: 'recipe-book-action',
            value: 'default',
            why: 'w',
          },
          { format: 'yaml', file: 'config/x.yml', key: 'a', value: 'b' },
        ],
        server_other: [
          { format: 'json', file: 'config/a.json', path: ['metrics'], value: 'false' },
        ],
      }),
    );
    expect(read.clientOther).toEqual([
      {
        format: 'json',
        file: 'config/Veinminer/settings.json',
        path: ['client', 'allow'],
        value: 'false',
        why: 'w',
      },
      {
        format: 'lines',
        file: 'config/badoptimizations.txt',
        key: 'enable_sky_color_caching',
        separator: ': ',
        value: 'false',
        why: '',
      },
      { format: 'resource_pack', file: 'options.txt', pack: 'mod/a:b', value: 'on', why: 'w' },
      {
        format: 'ini',
        file: 'config/jei/client/default/jei-client.ini',
        section: 'search',
        key: 'tooltipSearchMode',
        value: 'DISABLED',
        why: 'w',
      },
      {
        format: 'css',
        file: 'config/emi.css',
        section: 'ui',
        key: 'recipe-book-action',
        value: 'default',
        why: 'w',
      },
    ]);
    expect(read.serverOther).toHaveLength(1);
  });

  it('refuses JSON and plain-file settings it could not write safely', () => {
    const bad = [
      { format: 'json', file: 'config/a.json5', path: ['a'], value: 'true' },
      { format: 'json', file: '../a.json', path: ['a'], value: 'true' },
      { format: 'json', file: 'config/a.json', path: [], value: 'true' },
      { format: 'json', file: 'config/a.json', path: ['a', ''], value: 'true' },
      { format: 'json', file: 'config/a.json', path: ['a'], value: 'yes' },
      { format: 'json', file: 'config/a.json', path: ['a'], value: '[1,\n2]' },
      { format: 'lines', file: 'config/a.toml', key: 'a', separator: '=', value: 'b' },
      { format: 'lines', file: 'config/a.txt', key: 'two words', separator: '=', value: 'b' },
      { format: 'lines', file: 'config/a.txt', key: 'a', separator: ' - ', value: 'b' },
      { format: 'lines', file: 'config/a.txt', key: 'a', separator: '=', value: 'b\nc=d' },
      { format: 'ini', file: 'config/a.txt', section: 's', key: 'a', value: 'b' },
      { format: 'ini', file: '../a.ini', section: 's', key: 'a', value: 'b' },
      { format: 'ini', file: 'config/a.ini', section: '', key: 'a', value: 'b' },
      { format: 'ini', file: 'config/a.ini', section: 's]\n[t', key: 'a', value: 'b' },
      { format: 'ini', file: 'config/a.ini', section: 's', key: 'two words', value: 'b' },
      { format: 'ini', file: 'config/a.ini', section: 's', key: 'a', value: 'b # c' },
      { format: 'ini', file: 'config/a.ini', section: 's', key: 'a', value: 'b\nc = d' },
      { format: 'ini', file: 'config/a.ini', section: 's', key: 'a', value: ' b' },
      { format: 'ini', file: 'config/a.ini', section: 's', key: 'a', value: '' },
      { format: 'css', file: 'config/a.txt', section: 's', key: 'a', value: 'b' },
      { format: 'css', file: '../a.css', section: 's', key: 'a', value: 'b' },
      { format: 'css', file: 'config/a.css', section: '', key: 'a', value: 'b' },
      { format: 'css', file: 'config/a.css', section: 's {\n}\n#t', key: 'a', value: 'b' },
      { format: 'css', file: 'config/a.css', section: 's', key: 'two words', value: 'b' },
      { format: 'css', file: 'config/a.css', section: 's', key: 'a', value: 'b; c: d' },
      { format: 'css', file: 'config/a.css', section: 's', key: 'a', value: 'b\n}' },
      { format: 'css', file: 'config/a.css', section: 's', key: 'a', value: ' b' },
      { format: 'css', file: 'config/a.css', section: 's', key: 'a', value: '' },
      { format: 'resource_pack', file: 'config/options.txt', pack: 'mod/a:b', value: 'on' },
      { format: 'resource_pack', file: 'options.txt', pack: 'file/Music.zip', value: 'on' },
      { format: 'resource_pack', file: 'options.txt', pack: 'two words', value: 'on' },
      { format: 'resource_pack', file: 'options.txt', pack: 'mod/a:b', value: 'true' },
    ];
    for (const entry of bad) {
      expect(
        problemOf(() => readSettings(JSON.stringify({ client_other: [entry] }))),
        JSON.stringify(entry),
      ).toBe('bad-data');
    }
  });

  it('tells safe relative paths', () => {
    expect(isSafeRelativePath('config/x.toml')).toBe(true);
    expect(isSafeRelativePath('config/sub/x.toml')).toBe(true);
    expect(isSafeRelativePath('x.toml')).toBe(true);
    expect(isSafeRelativePath('config/../x.toml')).toBe(false);
    expect(isSafeRelativePath('config/./x.toml')).toBe(false);
  });

  it('refuses bad keys', () => {
    const keys = (key: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
      JSON.stringify({
        options_version: 1,
        keys: [{ name: 'key.jump', key: 'key.keyboard.space', modifier: '', ...key }],
        ...extra,
      });
    expect(problemOf(() => readKeybinds(keys({ modifier: 'META' })))).toBe('bad-data');
    expect(problemOf(() => readKeybinds(keys({ name: 'key.jump:x' })))).toBe('bad-data');
    expect(problemOf(() => readKeybinds(keys({ key: 'space' })))).toBe('bad-data');
    expect(problemOf(() => readKeybinds(keys({}, { not_clashes: '(' })))).toBe('bad-data');
    expect(problemOf(() => readKeybinds(keys({}, { shared_keys: [1] })))).toBe('bad-data');
  });

  it('gives older releases, which lack the clash rules, the rules their layout had', () => {
    const today = readKeybinds(packTexts()['keybinds.json']);
    const older = readKeybinds(
      JSON.stringify({
        options_version: 3955,
        keys: [{ name: 'key.jump', key: 'key.keyboard.space' }],
      }),
    );
    // The key Sort Inventory came later.
    expect(older.notClashes).toBe(
      today.notClashes?.replace(String.raw`cosmiocraft\.sort_inventory|`, ''),
    );
    // C was the weapon abilities' shared key then; today it is G, and C is Ok Zoomer's.
    expect(older.sharedKeys).toEqual(
      [
        ...today.sharedKeys.filter((k) => k !== 'key.keyboard.g'),
        'key.keyboard.c',
        'key.keyboard.c:ALT',
      ].sort(),
    );
  });
});

describe('pack data in files', () => {
  it('is read from a release zip and kept in a folder', async () => {
    const dir = await tempFolder();
    const data = packDataFromZip(readZip(releaseZip(packTexts())), APP);
    expect(data.release.version).toBe('1.0.2');

    await savePackData(data, join(dir, 'cache'));
    const again = await readPackData(join(dir, 'cache'), APP);
    expect(again.mods.mods.length).toBe(data.mods.mods.length);
    expect(again.texts['mods.json']).toBe(data.texts['mods.json']);
    for (const name of PACK_FILES) {
      expect(await readFile(join(dir, 'cache', name), 'utf8')).toBe(packTexts()[name]);
    }
  });

  it('is missing from a zip with another pack name', () => {
    const zip = readZip(releaseZip(packTexts(), 'SomethingElse'));
    expect(problemOf(() => packDataFromZip(zip, APP))).toBe('missing');
  });

  it('is missing from a folder without the files', async () => {
    const dir = await tempFolder();
    await expect(readPackData(dir, APP)).rejects.toMatchObject({ problem: 'missing' });
    await mkdir(join(dir, 'x'));
    for (const [name, content] of Object.entries(packTexts())) {
      await writeFile(join(dir, 'x', name), content);
    }
    await rm(join(dir, 'x', 'settings.json'));
    await expect(readPackData(join(dir, 'x'), APP)).rejects.toMatchObject({
      problem: 'missing',
      file: 'settings.json',
    });
  });
});
