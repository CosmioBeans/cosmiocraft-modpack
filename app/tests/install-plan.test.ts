import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packFile, releaseJson } from './pack-fixtures.ts';
import {
  changesNothing,
  checkMods,
  currentExtras,
  downloadBytes,
  extraChoices,
  intactFiles,
  listModFiles,
  makeModPlan,
  makePackFolderPlan,
  modsNeedRepair,
  packExtras,
  withForeign,
} from '../src/core/install/plan.ts';
import { packDataFromTexts, type ModEntry, type PackData } from '../src/core/pack/data.ts';
import {
  parseInstallerState,
  STATE_FILE,
  type InstallerState,
} from '../src/core/pack/installed.ts';

function mod(slug: string, options: { extra?: boolean; requires?: string[] } = {}): ModEntry {
  return {
    name: slug.toUpperCase(),
    slug,
    type: 'mod',
    version: '1',
    fileName: `${slug}.jar`,
    url: `https://cdn.modrinth.com/${slug}.jar`,
    sha512: 'a'.repeat(128),
    size: 1000,
    side: 'both',
    status: options.extra === true ? 'optional' : 'included',
    requires: options.requires ?? [],
    notes: '',
    page: '',
    about: { en: '', es: '' },
    library: false,
    comesWith: [],
  };
}

const state = (json: Record<string, unknown>): InstallerState => parseInstallerState(json);

const A = mod('a');
const B = mod('b');
const C = mod('c');

describe('the plan for the mods folder', () => {
  it("moves everything else aside on a first install in the app's own folder", () => {
    const plan = makeModPlan({
      wanted: [A, B, C],
      present: ['a.jar', 'old.jar', 'b.jar', 'notes.txt', 'x.jar.disabled'],
      intact: new Set(['a.jar']),
      state: null,
      launcher: 'official',
    });
    expect(plan.keep).toEqual([A]);
    expect(plan.toGet).toEqual([B, C]);
    expect(plan.toMove).toEqual(['b.jar', 'old.jar']);
    expect(plan.theirs).toEqual([]);
    expect(plan.foreign).toEqual([]);
    expect(downloadBytes(plan)).toBe(2000);
  });

  it("leaves the player's own mods alone on an update", () => {
    const plan = makeModPlan({
      wanted: [A, B],
      present: ['A.JAR', 'old.jar', 'mine.jar'],
      intact: new Set(['A.JAR', 'old.jar', 'mine.jar']),
      state: state({ pack: 'CosmioCraft', installed: ['a.jar', 'old.jar'] }),
      launcher: 'official',
    });
    expect(plan.keep).toEqual([A]);
    expect(plan.toGet).toEqual([B]);
    expect(plan.toMove).toEqual(['old.jar']);
    expect(plan.theirs).toEqual(['mine.jar']);
  });

  it("asks about the files already in another launcher's folder on a first install", () => {
    const plan = makeModPlan({
      wanted: [A],
      present: ['a.jar', 'z.jar', 'y.jar'],
      intact: new Set(['a.jar']),
      state: null,
      launcher: 'other',
    });
    expect(plan.foreign).toEqual(['y.jar', 'z.jar']);
    expect(plan.toMove).toEqual([]);

    const moved = withForeign(plan, true);
    expect(moved.toMove).toEqual(['y.jar', 'z.jar']);
    expect(moved.foreign).toEqual([]);

    const kept = withForeign(plan, false);
    expect(kept.theirs).toEqual(['y.jar', 'z.jar']);
    expect(kept.toMove).toEqual([]);
  });

  it('counts a record without a mod list as a first install', () => {
    const plan = makeModPlan({
      wanted: [A],
      present: ['mine.jar'],
      intact: new Set(),
      state: state({ pack: 'CosmioCraft', defaults: { keys: {}, settings: {} } }),
      launcher: 'official',
    });
    expect(plan.toMove).toEqual(['mine.jar']);
  });

  it('changes nothing when everything is there', () => {
    const plan = makeModPlan({
      wanted: [A],
      present: ['a.jar'],
      intact: new Set(['a.jar']),
      state: state({ installed: ['a.jar'] }),
      launcher: 'official',
    });
    expect(changesNothing(plan)).toBe(true);
  });

  it('moves a second copy whose name differs only in case, as Linux can have', () => {
    const plan = makeModPlan({
      wanted: [A],
      present: ['A.jar', 'a.jar'],
      intact: new Set(['A.jar', 'a.jar']),
      state: state({ installed: ['a.jar'] }),
      launcher: 'official',
    });
    expect(plan.keep).toEqual([A]);
    expect(plan.toMove).toEqual(['A.jar']);
  });
});

describe('the plan for a folder of shader packs or gun packs', () => {
  const pack = (slug: string): ModEntry => ({
    ...mod(slug),
    type: 'gunpack',
    fileName: `${slug}.zip`,
  });
  const G = pack('guns');
  const H = pack('more');

  it("leaves the player's own files alone, on a first install too", () => {
    const plan = makePackFolderPlan(
      {
        folder: 'tacz',
        present: ['guns.zip', 'mine.zip', 'MORE.zip'],
        intact: new Set(['guns.zip']),
      },
      [A, G, H],
      null,
    );
    expect(plan.wanted).toEqual([G, H]);
    expect(plan.keep).toEqual([G]);
    expect(plan.toGet).toEqual([H]);
    // A damaged copy of a wanted file moves aside; the player's own file stays.
    expect(plan.toMove).toEqual(['MORE.zip']);
  });

  it('moves aside only the files the record says the pack put there', () => {
    const plan = makePackFolderPlan(
      {
        folder: 'tacz',
        present: ['old.zip', 'mine.zip', 'guns.zip'],
        intact: new Set(['guns.zip']),
      },
      [G],
      state({ installed: [], installed_packs: { tacz: ['guns.zip', 'old.zip'] } }),
    );
    expect(plan.toMove).toEqual(['old.zip']);
    expect(plan.toGet).toEqual([]);
  });

  it('is empty for a folder the pack has nothing in', () => {
    const plan = makePackFolderPlan(
      { folder: 'shaderpacks', present: ['mine.zip'], intact: new Set() },
      [A, G],
      null,
    );
    expect(plan).toEqual({ folder: 'shaderpacks', wanted: [], keep: [], toGet: [], toMove: [] });
  });
});

describe('the extras question', () => {
  const dh = mod('distanthorizons', { extra: true });
  const iris = mod('iris', { extra: true, requires: ['sodium'] });
  const brandNew = mod('brandnew', { extra: true });

  it('asks about every extra on a first install, with no as the answer to start from', () => {
    const choices = extraChoices([dh, iris], null, false);
    expect(choices.map((c) => c.ask)).toEqual([true, true]);
    expect(choices.map((c) => c.chosenBefore)).toEqual([false, false]);
  });

  it('asks only about new extras on an update, unless the player chooses again', () => {
    const s = state({
      installed: [],
      extras: ['iris'],
      extras_offered: ['distanthorizons', 'iris'],
    });
    const choices = extraChoices([dh, iris, brandNew], s, false);
    expect(choices.map((c) => c.ask)).toEqual([false, false, true]);
    expect(choices.map((c) => c.chosenBefore)).toEqual([false, true, false]);

    const again = extraChoices([dh, iris, brandNew], s, true);
    expect(again.every((c) => c.ask)).toBe(true);
    expect(again[1]?.chosenBefore).toBe(true);
  });

  it('reads an old record from the files it installed', () => {
    const s = state({ installed: ['core.jar', 'iris.jar'] });
    const choices = extraChoices([dh, iris], s, false);
    expect(choices.map((c) => c.ask)).toEqual([false, false]);
    expect(choices.map((c) => c.chosenBefore)).toEqual([false, true]);
  });
});

/** A pack with three small mods whose files the test can write. */
function smallPack(): { pack: PackData; contents: Record<string, string> } {
  const contents: Record<string, string> = {
    alpha: 'alpha v1',
    beta: 'beta v1',
    gamma: 'gamma v1',
  };
  const mods = Object.entries(contents).map(([slug, text]) => ({
    name: slug.toUpperCase(),
    slug,
    version: '1',
    filename: `${slug}.jar`,
    url: `https://cdn.modrinth.com/data/${slug}.jar`,
    sha512: createHash('sha512').update(text).digest('hex'),
    size: Buffer.byteLength(text),
    side: 'both',
    status: slug === 'gamma' ? 'optional' : 'included',
    requires: [],
  }));
  const pack = packDataFromTexts(
    {
      'release.json': releaseJson('1.0.0'),
      'mods.json': JSON.stringify({ name: 'CosmioCraft', minecraft: '1.21.1', mods }),
      'keybinds.json': packFile('keybinds.json'),
      'settings.json': packFile('settings.json'),
    },
    '99.0.0',
  );
  return { pack, contents };
}

describe('the extras a game has', () => {
  it('come from the record, or none without one', () => {
    const { pack } = smallPack();
    expect(currentExtras(null, pack)).toEqual([]);
    expect(currentExtras(state({ installed: [], extras: ['GAMMA'] }), pack)).toEqual(['gamma']);
    expect(currentExtras(state({ installed: ['gamma.jar'] }), pack)).toEqual(['gamma']);
    expect(packExtras(pack, ['Gamma', 'alpha', 'nothing'])).toEqual(['gamma']);
  });
});

describe('checking the mods', () => {
  async function game(files: Record<string, string>, record: unknown): Promise<string> {
    const dir = await tempFolder();
    await mkdir(join(dir, 'mods'));
    for (const [name, text] of Object.entries(files))
      await writeFile(join(dir, 'mods', name), text);
    await writeFile(join(dir, STATE_FILE), JSON.stringify(record));
    return dir;
  }

  it('finds missing, damaged and old files', async () => {
    const { pack } = smallPack();
    const gameDir = await game(
      { 'alpha.jar': 'alpha v1', 'beta.jar': 'beta v2', 'old.jar': 'x', 'mine.jar': 'y' },
      { version: '1.0.0', installed: ['alpha.jar', 'beta.jar', 'old.jar'], extras: ['gamma'] },
    );
    const steps: (number | null | undefined)[] = [];
    const check = await checkMods({ pack, gameDir, extras: null, hashes: true }, (_s, done) => {
      steps.push(done);
    });
    expect(check).toEqual({
      missing: ['gamma.jar'],
      damaged: ['beta.jar'],
      old: ['old.jar'],
      intact: 1,
    });
    expect(modsNeedRepair(check)).toBe(true);
    expect(steps).toEqual([0, 1, 2]);

    // Sizes alone don't see a change of the same size.
    const quick = await checkMods({ pack, gameDir, extras: [], hashes: false });
    expect(quick).toEqual({ missing: [], damaged: [], old: ['old.jar'], intact: 2 });
  });

  it('says nothing is wrong when everything is there', async () => {
    const { pack } = smallPack();
    const gameDir = await game(
      { 'alpha.jar': 'alpha v1', 'beta.jar': 'beta v1' },
      { version: '1.0.0', installed: ['alpha.jar', 'beta.jar'] },
    );
    expect(modsNeedRepair(await checkMods({ pack, gameDir, extras: null, hashes: true }))).toBe(
      false,
    );
  });

  it("lists only .jar files, and checks only the pack's own", async () => {
    const { pack } = smallPack();
    const gameDir = await game(
      { 'alpha.jar': 'alpha v1', 'notes.txt': '', 'x.jar.disabled': '' },
      {},
    );
    const present = await listModFiles(gameDir);
    expect(present).toEqual(['alpha.jar']);
    expect(await intactFiles(gameDir, present, pack.mods.mods, { hashes: true })).toEqual(
      new Set(['alpha.jar']),
    );
    expect(await listModFiles(join(gameDir, 'nowhere'))).toEqual([]);
  });

  it('stops when asked', async () => {
    const { pack } = smallPack();
    const gameDir = await game({ 'alpha.jar': 'alpha v1' }, {});
    const stop = new AbortController();
    stop.abort();
    await expect(
      intactFiles(gameDir, ['alpha.jar'], pack.mods.mods, { hashes: true, signal: stop.signal }),
    ).rejects.toThrow();
  });
});
