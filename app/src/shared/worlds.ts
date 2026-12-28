// The worlds the app can show, in the order a player usually reaches them, each with the mod that adds it and the
// quest chapter that leads there. The Pack Guide lists those the pack has: the game's own three, and each other one
// when the release has its mod. The names and the way in are in the app's texts, and the pictures beside the page.

export interface World {
  /** The name of the world's picture and of its texts. */
  key: string;
  /** The dimension's id in the game. */
  id: string;
  /** The slug of the mod that adds it, as in the pack's mods.json; null for a world of the game itself. */
  mod: string | null;
  /** The key of the quest chapter about it, as in pack/quests/chapters. */
  chapter: string;
}

export const WORLDS = [
  { key: 'overworld', id: 'minecraft:overworld', mod: null, chapter: 'welcome' },
  { key: 'nether', id: 'minecraft:the_nether', mod: null, chapter: 'nether' },
  { key: 'end', id: 'minecraft:the_end', mod: null, chapter: 'the_end' },
  { key: 'aether', id: 'aether:the_aether', mod: 'aether', chapter: 'aether' },
  {
    key: 'twilight_forest',
    id: 'twilightforest:twilight_forest',
    mod: 'twilight-forest',
    chapter: 'twilight_forest',
  },
  {
    key: 'undergarden',
    id: 'undergarden:undergarden',
    mod: 'the-undergarden',
    chapter: 'undergarden',
  },
  {
    key: 'bumblezone',
    id: 'the_bumblezone:the_bumblezone',
    mod: 'the-bumblezone',
    chapter: 'bumblezone',
  },
  { key: 'otherside', id: 'deeperdarker:otherside', mod: 'deeperdarker', chapter: 'otherside' },
  { key: 'moon', id: 'northstar:moon', mod: 'northstar-redux', chapter: 'space' },
  { key: 'mars', id: 'northstar:mars', mod: 'northstar-redux', chapter: 'space' },
  { key: 'venus', id: 'northstar:venus', mod: 'northstar-redux', chapter: 'space' },
  { key: 'mercury', id: 'northstar:mercury', mod: 'northstar-redux', chapter: 'space' },
] as const satisfies readonly World[];

export type WorldKey = (typeof WORLDS)[number]['key'];

/** The worlds of a pack with these mods (slugs, in any case). */
export function worldsOf(slugs: Iterable<string>): World[] {
  const has = new Set([...slugs].map((slug) => slug.toLowerCase()));
  return WORLDS.filter((world) => world.mod === null || has.has(world.mod));
}
