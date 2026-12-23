// The sample releases in tools/release-samples/: what tools/build-release.py makes of a small made-up pack, and
// that release with one thing wrong at a time. The tools' tests keep the valid one current and the server
// updater's tests read the same samples, so a change to a release's files is tried on every reader at once.
// samples.json says what each reader makes of each sample.
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAllowedUrl } from '../src/core/http.ts';
import {
  coreMods,
  extraMods,
  isForPlayers,
  PackDataError,
  readPackData,
} from '../src/core/pack/data.ts';
import { tempFolder } from './helpers.ts';

const SAMPLES = join(import.meta.dirname, '..', '..', 'tools', 'release-samples');

type Change =
  | { file: string; find: string; put: string }
  | { file: string; text: string }
  | { file: string; remove: true };

interface Sample {
  name: string;
  changes: Change[];
  app:
    | { reads: { mods: number; core: number; extras: number; blocked: number } }
    | { refuses: string; file: string };
}

const listed = JSON.parse(readFileSync(join(SAMPLES, 'samples.json'), 'utf8')) as {
  app_version: string;
  samples: Sample[];
};

/** The valid sample's pack folder in a folder of its own, with the sample's changes made. */
async function made(sample: Sample): Promise<string> {
  const folder = join(await tempFolder(), 'pack');
  await cp(join(SAMPLES, 'valid', 'pack'), folder, { recursive: true });
  for (const change of sample.changes) {
    const file = join(folder, change.file);
    if ('remove' in change) {
      await rm(file);
    } else if ('text' in change) {
      await writeFile(file, change.text);
    } else {
      const text = (await readFile(file, 'utf8')).replaceAll('\r\n', '\n');
      expect(
        text.split(change.find).length,
        `${change.file} has what the change looks for once`,
      ).toBe(2);
      await writeFile(
        file,
        text.replace(change.find, () => change.put),
      );
    }
  }
  return folder;
}

describe('the sample releases', () => {
  it('include one the app reads and one it refuses', () => {
    expect(listed.samples.some((sample) => 'reads' in sample.app)).toBe(true);
    expect(listed.samples.some((sample) => 'refuses' in sample.app)).toBe(true);
  });

  it.each(listed.samples)('$name', async (sample) => {
    const folder = await made(sample);
    let result: object;
    try {
      const data = await readPackData(folder, listed.app_version);
      result = {
        reads: {
          mods: data.mods.mods.length,
          core: coreMods(data).length,
          extras: extraMods(data).length,
          // The app reads an address it doesn't check here: it refuses the download itself (http.ts).
          blocked: data.mods.mods.filter((mod) => isForPlayers(mod) && !isAllowedUrl(mod.url))
            .length,
        },
      };
    } catch (error) {
      if (!(error instanceof PackDataError)) throw error;
      result = { refuses: error.problem, file: error.file };
    }
    expect(result).toEqual(sample.app);
  });
});
