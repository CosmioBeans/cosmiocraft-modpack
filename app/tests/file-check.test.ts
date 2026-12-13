// The game's files against the pack's pinned list: missing, changed, switched-off and added files, and NeoForge.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { packFile, releaseJson } from './pack-fixtures.ts';
import {
  checkModsFolder,
  checkNeoForge,
  matchesPack,
  neoForgeVersionOf,
  packFilesCheckOut,
} from '../src/core/install/file-check.ts';
import { neoForgeClientJar, neoForgeVersionJson } from '../src/core/install/neoforge.ts';
import { packDataFromTexts, type PackData } from '../src/core/pack/data.ts';
import type { Platform } from '../src/shared/types.ts';

const NEEDED = '21.1.267';
/** The computer the tests run on: folder paths are this computer's. */
const PLATFORM: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

function pack(
  mods: {
    slug: string;
    text: string;
    extra?: boolean;
    type?: 'shaderpack' | 'gunpack';
    requires?: string[];
  }[],
): PackData {
  const entries = mods.map((m) => {
    const bytes = Buffer.from(m.text);
    const fileName = `${m.slug}${m.type === undefined ? '.jar' : '.zip'}`;
    return {
      name: m.slug.toUpperCase(),
      slug: m.slug,
      ...(m.type === undefined ? {} : { type: m.type }),
      version: '1',
      filename: fileName,
      url: `https://cdn.modrinth.com/data/${m.slug}/${fileName}`,
      sha512: createHash('sha512').update(bytes).digest('hex'),
      size: bytes.length,
      side: 'both',
      status: m.extra === true ? 'optional' : 'included',
      requires: m.requires ?? [],
      notes: '',
    };
  });
  return packDataFromTexts(
    {
      'release.json': releaseJson('1.2.1'),
      'mods.json': JSON.stringify({ name: 'CosmioCraft', minecraft: '1.21.1', mods: entries }),
      'keybinds.json': packFile('keybinds.json'),
      'settings.json': packFile('settings.json'),
    },
    '99.0.0',
  );
}

const PACK = pack([
  { slug: 'alpha', text: 'alpha v1' },
  { slug: 'beta', text: 'beta v1' },
  { slug: 'gamma', text: 'gamma v1' },
  { slug: 'shaders', text: 'shaders v1', extra: true },
]);

async function write(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

describe("the mods folder against the pack's list", () => {
  it("checks the shader packs and gun packs in their folders, and leaves the player's own out", async () => {
    const withPacks = pack([
      { slug: 'alpha', text: 'alpha v1' },
      { slug: 'iris', text: 'iris v1', extra: true },
      { slug: 'looks', text: 'looks v1', type: 'shaderpack', requires: ['iris'] },
      { slug: 'guns', text: 'guns v1', type: 'gunpack' },
      { slug: 'more-guns', text: 'more v1', type: 'gunpack' },
    ]);
    const game = await tempFolder();
    await write(join(game, 'mods', 'alpha.jar'), 'alpha v1');
    await write(join(game, 'mods', 'iris.jar'), 'iris v1');
    await write(join(game, 'tacz', 'guns.zip'), 'damaged');
    await write(join(game, 'tacz', 'mine.zip'), 'my guns');
    await write(join(game, 'shaderpacks', 'mine.zip'), 'my shaders');
    expect(await checkModsFolder(game, withPacks, { extras: ['iris'] })).toEqual({
      version: '1.2.1',
      intact: 2,
      missing: ['shaderpacks/looks.zip', 'tacz/more-guns.zip'],
      changed: ['tacz/guns.zip'],
      disabled: [],
      extra: [],
    });
    // Without Iris, its shader pack isn't missing.
    await write(join(game, 'tacz', 'guns.zip'), 'guns v1');
    await write(join(game, 'tacz', 'more-guns.zip'), 'more v1');
    const without = await checkModsFolder(game, withPacks, { extras: [] });
    expect(without).toMatchObject({ intact: 3, missing: [], changed: [], extra: ['iris.jar'] });
  });

  it('matches when every file is there and intact', async () => {
    const game = await tempFolder();
    for (const slug of ['alpha', 'beta', 'gamma'])
      await write(join(game, 'mods', `${slug}.jar`), `${slug} v1`);
    const check = await checkModsFolder(game, PACK, { extras: [] });
    expect(check).toEqual({
      version: '1.2.1',
      intact: 3,
      missing: [],
      changed: [],
      disabled: [],
      extra: [],
    });
    expect(packFilesCheckOut(check)).toBe(true);
    expect(matchesPack({ ...check, neoForge: null })).toBe(true);
  });

  it('names missing, changed, switched-off and added files', async () => {
    const game = await tempFolder();
    // alpha is missing, beta is another build, gamma is switched off, the chosen extra is there.
    await write(join(game, 'mods', 'beta.jar'), 'beta v2 from elsewhere');
    await write(join(game, 'mods', 'gamma.jar.disabled'), 'gamma v1');
    await write(join(game, 'mods', 'shaders.jar'), 'shaders v1');
    await write(join(game, 'mods', 'OptiFine_1.21.1.jar'), 'not the pack');
    await write(join(game, 'mods', 'notes.txt'), 'not a mod');
    const check = await checkModsFolder(game, PACK, { extras: ['shaders'] });
    expect(check).toEqual({
      version: '1.2.1',
      intact: 1,
      missing: ['alpha.jar'],
      changed: ['beta.jar'],
      disabled: ['gamma.jar'],
      extra: ['OptiFine_1.21.1.jar'],
    });
    expect(packFilesCheckOut(check)).toBe(false);
  });

  it('counts added files as no reason to keep old backups', () => {
    const check = {
      version: '1.2.1',
      intact: 3,
      missing: [],
      changed: [],
      disabled: [],
      extra: ['mine.jar'],
    };
    expect(packFilesCheckOut(check)).toBe(true);
    expect(matchesPack({ ...check, neoForge: null })).toBe(false);
  });

  it('checks an extra the record says the player chose', async () => {
    const game = await tempFolder();
    for (const slug of ['alpha', 'beta', 'gamma'])
      await write(join(game, 'mods', `${slug}.jar`), `${slug} v1`);
    await write(
      join(game, 'cosmiocraft-installer.json'),
      JSON.stringify({
        version: '1.2.1',
        installed: ['alpha.jar', 'beta.jar', 'gamma.jar', 'shaders.jar'],
        extras: ['shaders'],
      }),
    );
    expect((await checkModsFolder(game, PACK)).missing).toEqual(['shaders.jar']);
  });
});

describe('the NeoForge the game starts with', () => {
  async function launcherWith(versionId: string | null, installed: string[] = []) {
    const root = await tempFolder();
    const minecraftDir = join(root, '.minecraft');
    const gameDir = join(minecraftDir, 'instances', 'CosmioCraft');
    const profile = versionId === null ? {} : { lastVersionId: versionId };
    await write(
      join(minecraftDir, 'launcher_profiles.json'),
      JSON.stringify({ profiles: { cosmiocraft: { name: 'CosmioCraft', ...profile } } }),
    );
    for (const version of installed) {
      await write(neoForgeVersionJson(minecraftDir, version), '{}');
      await write(neoForgeClientJar(minecraftDir, version), 'jar');
    }
    return { platform: PLATFORM, minecraftDir, gameDir, needed: NEEDED };
  }

  it("is right when the launcher's installation starts the pack's version", async () => {
    const lookup = await launcherWith(`neoforge-${NEEDED}`, [NEEDED]);
    expect(await checkNeoForge({ ...lookup, launcher: 'official' })).toBeNull();
  });

  it('names another version, or one that is not installed', async () => {
    const other = await launcherWith('neoforge-21.1.200', ['21.1.200']);
    expect(await checkNeoForge({ ...other, launcher: 'sklauncher' })).toEqual({
      needed: NEEDED,
      found: '21.1.200',
    });
    const gone = await launcherWith(`neoforge-${NEEDED}`);
    expect(await checkNeoForge({ ...gone, launcher: 'official' })).toEqual({
      needed: NEEDED,
      found: null,
    });
  });

  it("reads Prism Launcher's instance, and the last game's log when nothing else says", async () => {
    const root = await tempFolder();
    const instance = join(root, 'instances', 'CosmioCraft');
    const gameDir = join(instance, 'minecraft');
    await write(
      join(instance, 'mmc-pack.json'),
      JSON.stringify({ components: [{ uid: 'net.neoforged', version: '21.1.190' }] }),
    );
    const base = { platform: PLATFORM, minecraftDir: root, needed: NEEDED };
    expect(await checkNeoForge({ ...base, gameDir, launcher: 'other' })).toEqual({
      needed: NEEDED,
      found: '21.1.190',
    });

    const loose = join(root, 'loose');
    expect(await checkNeoForge({ ...base, gameDir: loose, launcher: 'other' })).toBeNull();
    await write(
      join(loose, 'logs', 'latest.log'),
      '[12:00:00] [main/INFO]: ModLauncher running: args [--fml.neoForgeVersion, 21.1.250, --fml.mcVersion, 1.21.1]\n',
    );
    expect(await checkNeoForge({ ...base, gameDir: loose, launcher: 'other' })).toEqual({
      needed: NEEDED,
      found: '21.1.250',
    });
  });

  it("finds the version in the log's loading line or its launch line", () => {
    expect(
      neoForgeVersionOf(
        '[09Dec2026 21:06:30.100] [main/INFO] [net.neoforged.fml.loading.FMLLoader/CORE]: NeoForge mod loading, version 21.1.267, for MC 1.21.1 with MCP 20240808.144430\n',
      ),
    ).toBe('21.1.267');
    expect(neoForgeVersionOf('--fml.neoForgeVersion, 21.1.300]')).toBe('21.1.300');
    expect(neoForgeVersionOf('Nothing about it')).toBeUndefined();
  });
});
