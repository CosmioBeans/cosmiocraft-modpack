import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { en } from '../src/renderer/texts/en.ts';
import { es } from '../src/renderer/texts/es.ts';
import { WORLDS, worldsOf } from '../src/shared/worlds.ts';

const APP = join(import.meta.dirname, '..');
const names = (folder: string, ending: string) =>
  readdirSync(folder)
    .filter((name) => name.endsWith(ending))
    .map((name) => name.slice(0, -ending.length))
    .toSorted();

describe("the Pack Guide's worlds", () => {
  const keys = WORLDS.map((world) => world.key).toSorted();

  it('each has a picture, and no picture is left over', () => {
    expect(names(join(APP, 'src/renderer/pages/guide/worlds'), '.webp')).toEqual(keys);
  });

  it("each names a quest chapter the pack's book has", () => {
    const chapters = new Set(names(join(APP, '../pack/quests/chapters'), '.toml'));
    expect(WORLDS.filter((world) => !chapters.has(world.chapter))).toEqual([]);
  });

  it('each comes from the game or from a mod the pack includes, and is listed with that mod', () => {
    const pack = JSON.parse(readFileSync(join(APP, '../pack/mods.json'), 'utf8')) as {
      mods: { slug: string; status: string }[];
    };
    const included = new Set(pack.mods.filter((m) => m.status === 'included').map((m) => m.slug));
    expect(WORLDS.filter((world) => world.mod !== null && !included.has(world.mod))).toEqual([]);
    expect(worldsOf(included)).toEqual(WORLDS);
    expect(worldsOf(['Aether']).map((world) => world.key)).toEqual([
      'overworld',
      'nether',
      'end',
      'aether',
    ]);
  });

  it('each has its name and its way in, in English and Spanish', () => {
    expect(Object.keys(en.guide.worlds.list).toSorted()).toEqual(keys);
    expect(Object.keys(es.guide.worlds.list).toSorted()).toEqual(keys);
    for (const text of [
      ...Object.values(en.guide.worlds.list),
      ...Object.values(es.guide.worlds.list),
    ]) {
      expect(text.name).not.toBe('');
      expect(text.way).toMatch(/\.$/);
    }
  });

  it("each is a world Home's milestones can name, and no two share a key or an id", () => {
    expect(WORLDS.filter((world) => en.server.firstIn[world.id] === undefined)).toEqual([]);
    expect(WORLDS.filter((world) => es.server.firstIn[world.id] === undefined)).toEqual([]);
    expect(new Set(keys).size).toBe(WORLDS.length);
    expect(new Set(WORLDS.map((world) => world.id)).size).toBe(WORLDS.length);
  });
});
