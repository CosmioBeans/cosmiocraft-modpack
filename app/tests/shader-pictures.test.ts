import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APP = join(import.meta.dirname, '..');

describe("the shader packs' pictures on Extras & Graphics", () => {
  it('there is one for every shader pack of the pack and one without a shader pack, and none is left over', () => {
    const pack = JSON.parse(readFileSync(join(APP, '../pack/mods.json'), 'utf8')) as {
      mods: { slug: string; status: string; type?: string }[];
    };
    const packs = pack.mods
      .filter((mod) => mod.type === 'shaderpack' && mod.status === 'included')
      .map((mod) => mod.slug);
    expect(packs.length).toBeGreaterThan(0);
    const pictures = readdirSync(join(APP, 'src/renderer/pages/extras/shaders'))
      .filter((name) => name.endsWith('.webp'))
      .map((name) => name.slice(0, -'.webp'.length));
    expect(pictures.toSorted()).toEqual([...packs, 'off'].toSorted());
  });
});
