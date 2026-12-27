import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, tempFolder } from './helpers.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';
import { RELEASE_LIST_URL } from '../src/core/pack/releases.ts';
import type { PackReleaseRef, PackSource } from '../src/core/pack/source.ts';
import type { QuestBookInfo } from '../src/core/pack/quests.ts';
import { guideHandlers } from '../src/core/service/guide.ts';
import { SettingsStore } from '../src/core/settings.ts';
import { packFile, releaseJson } from './pack-fixtures.ts';
import type { Language } from '../src/shared/types.ts';

interface Mods {
  mods: Record<string, unknown>[];
}

const book = (...keys: string[]): QuestBookInfo => ({
  groups: [
    {
      id: 'G',
      title: 'Getting started',
      chapters: keys.map((key) => ({ id: key, key, title: key, subtitle: '', quests: [] })),
    },
  ],
  // The release's Spanish: the group and one chapter.
  texts: { es: { 'chapter_group.G.title': 'Para empezar', 'chapter.space.title': 'El espacio' } },
});

/** The real pack data as `version`, without the mods in `without`, and with the entries in `more`. */
function data(
  version: string,
  without: string[],
  quests: QuestBookInfo | null,
  more: Record<string, unknown>[] = [],
): PackData {
  const mods = JSON.parse(packFile('mods.json')) as Mods;
  mods.mods = [...mods.mods.filter((m) => !without.includes(String(m.slug))), ...more];
  return {
    ...packDataFromTexts(
      {
        'release.json': releaseJson(version),
        'mods.json': JSON.stringify(mods),
        'keybinds.json': packFile('keybinds.json'),
        'settings.json': packFile('settings.json'),
      },
      '0.2.0',
    ),
    quests,
  };
}

const ref = (version: string) => ({ version }) as PackReleaseRef;

async function guide(
  releases: string[],
  previous: PackData | null,
  more: Record<string, unknown>[] = [],
) {
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  const latest = data('1.2.0', [], book('welcome', 'space'), more);
  const load = vi.fn(() =>
    previous === null ? Promise.reject(new Error('gone')) : Promise.resolve(previous),
  );
  const packSource = {
    loadLatest: () => Promise.resolve({ data: latest, release: null, problem: null, appMin: null }),
    findVersion: (version: string) => Promise.resolve(ref(version)),
    load,
  } as unknown as PackSource;
  const openLink = vi.fn(() => Promise.resolve());
  const http = fakeHttp({
    getText: (url) =>
      url === RELEASE_LIST_URL
        ? Promise.resolve(JSON.stringify(releases.map((v) => ({ tag_name: `v${v}` }))))
        : Promise.reject(new Error(url)),
  });
  const handlers = guideHandlers({
    settings,
    packData: { forVersion: () => Promise.resolve(null) },
    packSource,
    http,
    openLink,
    log: { info: vi.fn(), warn: vi.fn() },
  });
  return { handlers, load, openLink };
}

describe('the pack guide', () => {
  it("marks what the release before didn't have", async () => {
    const before = data('1.1.0', ['create', 'chipped'], book('welcome'));
    const { handlers } = await guide(['1.2.0', '1.1.0', '1.0.0'], before);
    const state = await handlers['guide:get']('en');
    if (state.state !== 'ready') throw new Error(state.state);
    expect(state).toMatchObject({ version: '1.2.0', installed: false, marksNew: true });
    expect(
      state.mods
        .filter((m) => m.isNew)
        .map((m) => m.slug)
        .sort(),
    ).toEqual(['chipped', 'create']);
    expect(state.groups[0]?.chapters.map((c) => [c.key, c.isNew])).toEqual([
      ['welcome', false],
      ['space', true],
    ]);
    const create = state.mods.find((m) => m.slug === 'create');
    expect(create?.about.en).not.toBe('');
    expect(state.mods.find((m) => m.slug === 'zeta')?.library).toBe(true);
    // A library names the mods that need it.
    expect(state.mods.find((m) => m.slug === 'zeta')?.neededBy).toEqual(['Quark']);
    expect(state.mods.find((m) => m.slug === 'quark')?.neededBy).toEqual([]);
    expect(state.mods.find((m) => m.slug === 'iris')?.optional).toBe(true);
  });

  it('lists what comes with an extra, and says what kind of file each is', async () => {
    const entry = (slug: string, fileName: string, fields: Record<string, unknown> = {}) => ({
      name: slug.toUpperCase(),
      slug,
      filename: fileName,
      url: `https://cdn.modrinth.com/data/${slug}/${fileName}`,
      sha512: 'a'.repeat(128),
      size: 1,
      side: 'client',
      status: 'included',
      about: 'Adds it.',
      about_es: 'Lo agrega.',
      ...fields,
    });
    const more = [
      entry('wheel', 'wheel.jar', { requires: ['iris'] }),
      entry('looks', 'looks.zip', { type: 'shaderpack', requires: ['iris'] }),
      entry('guns', 'guns.zip', { type: 'gunpack', side: 'both' }),
      entry('later', 'later.zip', { type: 'datapack' }),
    ];
    const { handlers } = await guide(['1.2.0'], null, more);
    const state = await handlers['guide:get']('en');
    if (state.state !== 'ready') throw new Error(state.state);
    const shown = (slug: string) => state.mods.find((m) => m.slug === slug);
    expect(shown('wheel')).toMatchObject({
      type: 'mod',
      optional: false,
      comesWith: ['Iris Shaders'],
    });
    expect(shown('looks')).toMatchObject({ type: 'shaderpack', comesWith: ['Iris Shaders'] });
    expect(shown('guns')).toMatchObject({ type: 'gunpack', comesWith: [] });
    expect(shown('iris')).toMatchObject({ optional: true, comesWith: [] });
    // A kind this app doesn't know isn't listed: it never goes in a game.
    expect(shown('later')).toBeUndefined();
  });

  it('shows the quest book in the asked language where the release has it, and refuses what is none', async () => {
    const { handlers } = await guide(['1.2.0'], null);
    const titles = async (language: Language) => {
      const state = await handlers['guide:get'](language);
      if (state.state !== 'ready') throw new Error(state.state);
      return state.groups.flatMap((g) => [g.title, ...g.chapters.map((c) => c.title)]);
    };
    expect(await titles('en')).toEqual(['Getting started', 'welcome', 'space']);
    expect(await titles('es')).toEqual(['Para empezar', 'welcome', 'El espacio']);
    expect(await titles('de')).toEqual(['Getting started', 'welcome', 'space']);
    await expect(handlers['guide:get']('nl' as Language)).rejects.toThrow();
  });

  it('marks no chapter new when the release before had no quest book in the app', async () => {
    const { handlers } = await guide(['1.2.0', '1.1.0'], data('1.1.0', [], null));
    const state = await handlers['guide:get']('en');
    if (state.state !== 'ready') throw new Error(state.state);
    expect(state.groups[0]?.chapters.some((c) => c.isNew)).toBe(false);
  });

  it('marks nothing new for the first release, or when the one before cannot be had', async () => {
    const first = await (await guide(['1.2.0'], null)).handlers['guide:get']('en');
    expect(first).toMatchObject({ marksNew: false });
    const { handlers, load } = await guide(['1.2.0', '1.1.0'], null);
    expect(await handlers['guide:get']('en')).toMatchObject({ marksNew: false });
    await handlers['guide:get']('en');
    // Asked again: GitHub may answer next time.
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("opens a shown mod's page, and nothing else", async () => {
    const { handlers, openLink } = await guide(['1.2.0'], null);
    await expect(handlers['guide:open-page']('create')).rejects.toThrow();
    await handlers['guide:get']('en');
    await handlers['guide:open-page']('create');
    expect(openLink).toHaveBeenCalledWith('https://modrinth.com/mod/create');
    await expect(handlers['guide:open-page']('not-a-mod')).rejects.toThrow();
    await expect(handlers['guide:open-page'](42 as unknown as string)).rejects.toThrow();
  });

  it("opens a shown mod's wiki, and refuses a mod without one", async () => {
    const { handlers, openLink } = await guide(['1.2.0'], null);
    await expect(handlers['guide:open-wiki']('create')).rejects.toThrow();
    const state = await handlers['guide:get']('en');
    if (state.state !== 'ready') throw new Error(state.state);
    expect(state.mods.find((m) => m.slug === 'create')).toMatchObject({
      hasPage: true,
      hasWiki: true,
    });
    await handlers['guide:open-wiki']('create');
    expect(openLink).toHaveBeenCalledTimes(1);
    expect(openLink).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/[a-z0-9.-]+\.[a-z]+/));
    const without = state.mods.find((m) => !m.hasWiki);
    if (without === undefined) throw new Error('every mod has a wiki');
    await expect(handlers['guide:open-wiki'](without.slug)).rejects.toThrow();
    await expect(handlers['guide:open-wiki']('not-a-mod')).rejects.toThrow();
    await expect(handlers['guide:open-wiki'](42 as unknown as string)).rejects.toThrow();
    expect(openLink).toHaveBeenCalledTimes(1);
  });
});
