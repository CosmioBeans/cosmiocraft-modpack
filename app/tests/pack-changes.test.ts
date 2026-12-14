// What an update changes, by name: mods, quest chapters and keys.
import { describe, expect, it } from 'vitest';
import { packFile, releaseJson } from './pack-fixtures.ts';
import { packChanges } from '../src/core/pack/changes.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';

interface Mod {
  slug: string;
  name: string;
  version: string;
  status?: string;
  type?: 'shaderpack' | 'gunpack';
  requires?: string[];
}

function pack(
  version: string,
  mods: Mod[],
  chapters: [string, string][] | null,
  keys: (keybinds: { keys: Record<string, unknown>[] }) => void = () => undefined,
): PackData {
  const keybinds = JSON.parse(packFile('keybinds.json')) as { keys: Record<string, unknown>[] };
  keys(keybinds);
  const data = packDataFromTexts(
    {
      'release.json': releaseJson(version),
      'mods.json': JSON.stringify({
        name: 'CosmioCraft',
        minecraft: '1.21.1',
        mods: mods.map((m) => ({
          name: m.name,
          slug: m.slug,
          ...(m.type === undefined ? {} : { type: m.type }),
          version: m.version,
          filename: `${m.slug}-${m.version}${m.type === undefined ? '.jar' : '.zip'}`,
          url: `https://cdn.modrinth.com/data/${m.slug}/${m.slug}-${m.version}.jar`,
          sha512: 'a'.repeat(128),
          size: 10,
          side: 'both',
          status: m.status ?? 'included',
          requires: m.requires ?? [],
          notes: '',
        })),
      }),
      'keybinds.json': JSON.stringify(keybinds),
      'settings.json': packFile('settings.json'),
    },
    '99.0.0',
  );
  return {
    ...data,
    quests:
      chapters === null
        ? null
        : {
            groups: [
              {
                title: '',
                chapters: chapters.map(([key, title]) => ({
                  key,
                  title,
                  subtitle: '',
                  quests: [],
                })),
              },
            ],
          },
  };
}

describe('the changes between two versions', () => {
  it('names mods added, removed and updated, chapters and keys', () => {
    const before = pack(
      '1.1.0',
      [
        { slug: 'create', name: 'Create', version: '6.0.0' },
        { slug: 'quark', name: 'Quark', version: '4.0' },
        { slug: 'old-thing', name: 'Old Thing', version: '1' },
        { slug: 'server-only', name: 'Server Only', version: '1', status: 'server' },
      ],
      [
        ['farming', 'Farming'],
        ['gone', 'Gone'],
      ],
      (k) => {
        k.keys = k.keys.slice(1);
      },
    );
    const after = pack(
      '1.2.0',
      [
        { slug: 'create', name: 'Create', version: '6.0.1' },
        { slug: 'quark', name: 'Quark', version: '4.0' },
        { slug: 'northstar', name: 'Create: Northstar', version: '0.6.6' },
        { slug: 'aether', name: 'Aether', version: '1.5', status: 'optional' },
      ],
      [
        ['farming', 'Farming'],
        ['space', 'Space'],
      ],
    );
    const firstKey = after.keybinds.keys[0];
    expect(packChanges(before, after)).toEqual({
      from: '1.1.0',
      to: '1.2.0',
      added: ['Aether', 'Create: Northstar'],
      removed: ['Old Thing'],
      updated: [{ name: 'Create', from: '6.0.0', to: '6.0.1' }],
      chaptersAdded: ['Space'],
      chaptersRemoved: ['Gone'],
      keysAdded:
        firstKey === undefined
          ? []
          : [{ en: firstKey.label.en || firstKey.name, es: firstKey.label.es }],
    });
  });

  it('names shader packs, gun packs and what comes with an extra with the mods', () => {
    const iris = { slug: 'iris', name: 'Iris', version: '1', status: 'optional' };
    const before = pack('1.1.0', [iris], null);
    const after = pack(
      '1.2.0',
      [
        iris,
        { slug: 'wheel', name: 'Colorwheel', version: '1', requires: ['iris'] },
        { slug: 'looks', name: 'Looks', version: '1', type: 'shaderpack', requires: ['iris'] },
        { slug: 'guns', name: 'Guns', version: '1', type: 'gunpack' },
      ],
      null,
    );
    expect(packChanges(before, after).added).toEqual(['Colorwheel', 'Guns', 'Looks']);
  });

  it('names nothing for the same pack, and no chapters when either book is unknown', () => {
    const mods = [{ slug: 'create', name: 'Create', version: '6.0.0' }];
    const same = packChanges(pack('1.0.0', mods, [['a', 'A']]), pack('1.0.1', mods, null));
    expect(same).toMatchObject({
      added: [],
      removed: [],
      updated: [],
      chaptersAdded: [],
      chaptersRemoved: [],
      keysAdded: [],
    });
  });
});
