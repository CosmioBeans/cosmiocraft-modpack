// The copy of the release data the pack's own mod reads in the game folder.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packTexts } from './pack-fixtures.ts';
import { RELEASE_COPY_FOLDER, saveReleaseCopy } from '../src/core/install/release-copy.ts';
import { packDataFromTexts } from '../src/core/pack/data.ts';

const pack = packDataFromTexts(packTexts(), '0.2.0');

function quietLog() {
  return { info: vi.fn(), warn: vi.fn() };
}

describe('the copy of the release data', () => {
  it("holds the release's release.json and mods.json as released", async () => {
    const game = await tempFolder();
    await saveReleaseCopy(game, pack, quietLog());
    const folder = join(game, 'cosmiocraft', 'release', 'pack');
    expect((await readdir(folder)).sort()).toEqual(['mods.json', 'release.json']);
    expect(await readFile(join(folder, 'release.json'), 'utf8')).toBe(pack.texts['release.json']);
    expect(await readFile(join(folder, 'mods.json'), 'utf8')).toBe(pack.texts['mods.json']);
  });

  it('replaces the copy of another version', async () => {
    const game = await tempFolder();
    const folder = join(game, RELEASE_COPY_FOLDER);
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'release.json'), '{"version":"0.9.0"}');
    await writeFile(join(folder, 'mods.json'), '{"mods":[]}');
    await saveReleaseCopy(game, pack, quietLog());
    expect(await readFile(join(folder, 'release.json'), 'utf8')).toBe(pack.texts['release.json']);
    expect(await readFile(join(folder, 'mods.json'), 'utf8')).toBe(pack.texts['mods.json']);
  });

  it("removes the old copy when the new one can't be written", async () => {
    const game = await tempFolder();
    const folder = join(game, RELEASE_COPY_FOLDER);
    await writeFile(join(await mkdirP(folder), 'release.json'), '{"version":"0.9.0"}');
    // A folder where mods.json goes: the file can't be written over it.
    await writeFile(join(await mkdirP(join(folder, 'mods.json')), 'in-the-way'), '');
    const log = quietLog();
    await saveReleaseCopy(game, pack, log);
    expect(log.warn).toHaveBeenCalledTimes(1);
    expect(await readdir(join(game, 'cosmiocraft', 'release'))).toEqual([]);
  });
});

async function mkdirP(folder: string): Promise<string> {
  await mkdir(folder, { recursive: true });
  return folder;
}
