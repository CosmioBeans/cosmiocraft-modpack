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

interface Mods {
  mods: Record<string, unknown>[];
}

const book = (...keys: string[]): QuestBookInfo => ({
  groups: [
    {
      title: 'Getting started',
      chapters: keys.map((key) => ({ key, title: key, subtitle: '', quests: [] })),
    },
  ],
});

/** The real pack data as `version`, without the mods in `without`. */
function data(version: string, without: string[], quests: QuestBookInfo | null): PackData {
  const mods = JSON.parse(packFile('mods.json')) as Mods;
  mods.mods = mods.mods.filter((m) => !without.includes(String(m.slug)));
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

async function guide(releases: string[], previous: PackData | null) {
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  const latest = data('1.2.0', [], book('welcome', 'space'));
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
    const state = await handlers['guide:get']();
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

  it('marks no chapter new when the release before had no quest book in the app', async () => {
    const { handlers } = await guide(['1.2.0', '1.1.0'], data('1.1.0', [], null));
    const state = await handlers['guide:get']();
    if (state.state !== 'ready') throw new Error(state.state);
    expect(state.groups[0]?.chapters.some((c) => c.isNew)).toBe(false);
  });

  it('marks nothing new for the first release, or when the one before cannot be had', async () => {
    const first = await (await guide(['1.2.0'], null)).handlers['guide:get']();
    expect(first).toMatchObject({ marksNew: false });
    const { handlers, load } = await guide(['1.2.0', '1.1.0'], null);
    expect(await handlers['guide:get']()).toMatchObject({ marksNew: false });
    await handlers['guide:get']();
    // Asked again: GitHub may answer next time.
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("opens a shown mod's page, and nothing else", async () => {
    const { handlers, openLink } = await guide(['1.2.0'], null);
    await expect(handlers['guide:open-page']('create')).rejects.toThrow();
    await handlers['guide:get']();
    await handlers['guide:open-page']('create');
    expect(openLink).toHaveBeenCalledWith('https://modrinth.com/mod/create');
    await expect(handlers['guide:open-page']('not-a-mod')).rejects.toThrow();
    await expect(handlers['guide:open-page'](42 as unknown as string)).rejects.toThrow();
  });
});
