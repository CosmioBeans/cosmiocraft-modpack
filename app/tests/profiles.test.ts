import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  LauncherFileError,
  LauncherProfiles,
  packProfileName,
  PROFILES_FILE,
  profileFileNames,
  STORE_PROFILES_FILE,
} from '../src/core/game/profiles.ts';
import { DEFAULT_JAVA_ARGS } from '../src/core/game/memory.ts';
import type { Platform } from '../src/shared/types.ts';

const here: Platform =
  process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'mac' : 'linux';

const EXISTING = `{
  "clientToken" : "keep-me",
  "profiles" : {
    "abc123" : { "name" : "Mine", "lastVersionId" : "1.21.1", "icon" : "Grass", "type" : "custom" },
    "CosmioCraft" : { "name" : "My pack", "icon" : "Furnace", "javaArgs" : "-Xmx4096M -XX:+UseZGC", "resolution" : { "width" : 1280, "height" : 720 } }
  },
  "settings" : { "crashAssistance" : true, "ratio" : 1.0, "big" : 12345678901234567890 },
  "version" : 3
}
`;

const PACK = {
  name: 'CosmioCraft',
  version: '1.3.0',
  versionId: 'neoforge-21.1.267',
  gameDir: 'C:\\Games\\pack',
  memoryGb: 6,
  now: new Date(Date.UTC(2026, 11, 5, 12, 0, 0)),
};

async function minecraft(files: Record<string, string> = {}): Promise<string> {
  const dir = await tempFolder();
  for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
  return dir;
}

async function readJson(file: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
}

describe('launcher profiles', () => {
  it("update the pack's installation and keep everything else exactly", async () => {
    const mc = await minecraft({ [PROFILES_FILE]: EXISTING });
    const profiles = new LauncherProfiles(here, mc);
    expect(await profiles.readMemoryGb()).toBe(4);

    await profiles.setPackProfile(PACK);
    const text = await readFile(join(mc, PROFILES_FILE), 'utf8');
    // Numbers are written as they were, so nothing the launcher wrote changes.
    expect(text).toContain('"ratio": 1.0');
    expect(text).toContain('"big": 12345678901234567890');
    const root = JSON.parse(text) as {
      clientToken: string;
      settings: { crashAssistance: boolean };
      profiles: Record<string, Record<string, unknown>>;
    };
    expect(root.clientToken).toBe('keep-me');
    expect(root.settings.crashAssistance).toBe(true);
    expect(Object.keys(root.profiles)).toEqual(['abc123', 'CosmioCraft']);
    expect(root.profiles.abc123).toEqual({
      name: 'Mine',
      lastVersionId: '1.21.1',
      icon: 'Grass',
      type: 'custom',
    });
    expect(root.profiles.CosmioCraft).toEqual({
      name: 'My pack',
      icon: 'Furnace',
      javaArgs: '-Xmx6G -XX:+UseZGC',
      resolution: { width: 1280, height: 720 },
      type: 'custom',
      lastVersionId: 'neoforge-21.1.267',
      gameDir: 'C:\\Games\\pack',
      lastUsed: '2026-12-05T12:00:00.000Z',
    });
  });

  it('create the installation in a new profiles file', async () => {
    const mc = await minecraft();
    const profiles = new LauncherProfiles(here, mc);
    expect(await profiles.anyExists()).toBe(false);
    const missing = await profiles.setPackProfile(PACK).catch((error: unknown) => error);
    expect(missing).toBeInstanceOf(LauncherFileError);
    expect((missing as LauncherFileError).problem).toBe('missing');

    await profiles.ensureExists();
    expect(await readJson(join(mc, PROFILES_FILE))).toEqual({
      profiles: {},
      settings: {},
      version: 3,
    });
    await profiles.setPackProfile({
      ...PACK,
      memoryGb: 5,
      now: new Date(Date.UTC(2026, 0, 2, 3, 4, 5)),
    });
    const made = ((await readJson(join(mc, PROFILES_FILE))).profiles as Record<string, unknown>)
      .cosmiocraft as Record<string, string>;
    expect(made.name).toBe('CosmioCraft 1.3.0');
    expect(made.icon).toBe('Crafting_Table');
    expect(made.created).toBe('2026-01-02T03:04:05.000Z');
    expect(made.javaArgs).toBe(`-Xmx5G ${DEFAULT_JAVA_ARGS}`);
    expect(await profiles.hasPackProfile()).toBe(true);
  });

  it("name the installation with the pack's version, and keep a name of the player's own", async () => {
    expect(packProfileName(undefined, 'CosmioCraft', '1.3.0')).toBe('CosmioCraft 1.3.0');
    expect(packProfileName('', 'CosmioCraft', '1.3.0')).toBe('CosmioCraft 1.3.0');
    expect(packProfileName('CosmioCraft', 'CosmioCraft', '1.3.0')).toBe('CosmioCraft 1.3.0');
    expect(packProfileName('CosmioCraft 1.2.1', 'CosmioCraft', '1.3.0')).toBe('CosmioCraft 1.3.0');
    expect(packProfileName('CosmioCraft 1.3.0-rc.1', 'CosmioCraft', '1.3.0')).toBe(
      'CosmioCraft 1.3.0',
    );
    expect(packProfileName('My pack', 'CosmioCraft', '1.3.0')).toBe('My pack');
    expect(packProfileName('CosmioCraft with Ana', 'CosmioCraft', '1.3.0')).toBe(
      'CosmioCraft with Ana',
    );

    // An installation an earlier app made and named is renamed in place: still one installation, same key.
    const mc = await minecraft({
      [PROFILES_FILE]:
        '{"profiles":{"cosmiocraft":{"name":"CosmioCraft","icon":"Furnace","type":"custom"}}}',
    });
    await new LauncherProfiles(here, mc).setPackProfile(PACK);
    const profiles = (await readJson(join(mc, PROFILES_FILE))).profiles as Record<
      string,
      Record<string, string>
    >;
    expect(Object.keys(profiles)).toEqual(['cosmiocraft']);
    expect(profiles.cosmiocraft?.name).toBe('CosmioCraft 1.3.0');
    expect(profiles.cosmiocraft?.icon).toBe('Furnace');
  });

  it('bring an earlier version in the name up to date, also under a key of a launcher', async () => {
    const folder = PACK.gameDir.replaceAll('\\', '\\\\');
    const mc = await minecraft({
      [PROFILES_FILE]: `{"profiles":{
        "cosmiocraft":{"name":"CosmioCraft 1.2.0","icon":"Furnace"},
        "0a1b":{"name":"CosmioCraft 1.1.0","gameDir":"${folder}"},
        "2c3d":{"name":"Mine","gameDir":"${folder}"},
        "4e5f":{"name":"CosmioCraft 1.1.0","gameDir":"C:\\\\Games\\\\copy"}}}`,
    });
    const profiles = new LauncherProfiles('windows', mc);
    expect(await profiles.packNameIsOld(PACK)).toBe(true);
    expect(await profiles.updatePackName(PACK)).toBe(true);
    const after = (await readJson(join(mc, PROFILES_FILE))).profiles as Record<
      string,
      Record<string, string>
    >;
    expect(Object.values(after).map((profile) => profile.name)).toEqual([
      'CosmioCraft 1.3.0',
      'CosmioCraft 1.3.0',
      'Mine',
      'CosmioCraft 1.1.0',
    ]);
    expect(after.cosmiocraft?.icon).toBe('Furnace');
    expect(await profiles.packNameIsOld(PACK)).toBe(false);
    expect(await profiles.updatePackName(PACK)).toBe(false);
  });

  it('update the Microsoft Store launcher file too, on Windows only', async () => {
    expect(profileFileNames('windows')).toEqual([PROFILES_FILE, STORE_PROFILES_FILE]);
    expect(profileFileNames('mac')).toEqual([PROFILES_FILE]);

    const files = { [PROFILES_FILE]: '{"profiles":{}}', [STORE_PROFILES_FILE]: '{"profiles":{}}' };
    const windows = await minecraft(files);
    await new LauncherProfiles('windows', windows).setPackProfile(PACK);
    for (const name of [PROFILES_FILE, STORE_PROFILES_FILE]) {
      expect(await readFile(join(windows, name), 'utf8')).toContain('"cosmiocraft"');
    }

    const linux = await minecraft(files);
    await new LauncherProfiles('linux', linux).setPackProfile(PACK);
    expect(await readFile(join(linux, PROFILES_FILE), 'utf8')).toContain('"cosmiocraft"');
    expect(await readFile(join(linux, STORE_PROFILES_FILE), 'utf8')).toBe('{"profiles":{}}');
  });

  it('undo what the NeoForge installer did to other installations', async () => {
    const mc = await minecraft({ [PROFILES_FILE]: EXISTING });
    const profiles = new LauncherProfiles(here, mc);
    const before = await profiles.snapshot();

    // What the installer does: it points one installation elsewhere and adds its own.
    const root = await readJson(join(mc, PROFILES_FILE));
    const all = root.profiles as Record<string, Record<string, unknown>>;
    all.abc123 = { ...all.abc123, lastVersionId: 'neoforge-21.1.267' };
    all.NeoForge = { name: 'NeoForge', lastVersionId: 'neoforge-21.1.267' };
    all.Other = { name: 'Other', lastVersionId: 'fabric-1' };
    await writeFile(join(mc, PROFILES_FILE), JSON.stringify(root));

    await profiles.revertOthers(before, 'neoforge-21.1.267');
    const after = (await readJson(join(mc, PROFILES_FILE))).profiles as Record<
      string,
      Record<string, unknown>
    >;
    expect(after.abc123?.lastVersionId).toBe('1.21.1');
    expect(after.NeoForge).toBeUndefined();
    expect(after.Other).toBeDefined();
    expect(after.CosmioCraft).toBeDefined();
  });

  it('keep the first original in the backups', async () => {
    const mc = await minecraft({ [PROFILES_FILE]: '{"profiles":{},"n":1}' });
    const game = join(await tempFolder(), 'game');
    const profiles = new LauncherProfiles(here, mc);
    const backups = await profiles.backup(game);
    await writeFile(join(mc, PROFILES_FILE), '{"profiles":{},"n":2}');
    await profiles.backup(game);
    expect(await readFile(join(backups, 'launcher_profiles-original.json'), 'utf8')).toContain(
      '"n":1',
    );
    expect(await readFile(join(backups, 'launcher_profiles-previous.json'), 'utf8')).toContain(
      '"n":2',
    );
  });

  it('leave a damaged file alone', async () => {
    const mc = await minecraft({ [PROFILES_FILE]: '{"profiles":{,}' });
    const profiles = new LauncherProfiles(here, mc);
    const error = await profiles.setPackProfile(PACK).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LauncherFileError);
    expect((error as LauncherFileError).problem).toBe('damaged');
    expect(await readFile(join(mc, PROFILES_FILE), 'utf8')).toBe('{"profiles":{,}');
    // Looking for folders skips it instead of failing.
    expect(await profiles.gameDirs()).toEqual([]);
    expect(await profiles.packGameDir()).toBeNull();
  });

  it("remove the pack's installation and change its memory", async () => {
    const mc = await minecraft({ [PROFILES_FILE]: EXISTING });
    const profiles = new LauncherProfiles(here, mc);
    expect(await profiles.setPackMemory(8)).toBe(true);
    expect(await profiles.readMemoryGb()).toBe(8);
    expect(await profiles.removePackProfile()).toBe(true);
    expect(await profiles.removePackProfile()).toBe(false);
    expect(await profiles.setPackMemory(8)).toBe(false);
    expect(await profiles.readMemoryGb()).toBeNull();
    expect(await readFile(join(mc, PROFILES_FILE), 'utf8')).toContain('abc123');
  });

  it('keep Windows line endings and read a byte order mark', async () => {
    const mc = await minecraft({ [PROFILES_FILE]: '\uFEFF' + EXISTING.replaceAll('\n', '\r\n') });
    await new LauncherProfiles(here, mc).setPackProfile(PACK);
    const text = await readFile(join(mc, PROFILES_FILE), 'utf8');
    expect(text).toContain('\r\n');
    expect(text).not.toContain('\r\r');
    expect(text.split('\n').length).toBe(text.split('\r\n').length);
  });

  it('find and remove other installations on a version', async () => {
    const mc = await minecraft({
      [PROFILES_FILE]: JSON.stringify({
        profiles: {
          NeoForge: { name: 'NeoForge', lastVersionId: 'neoforge-21.1.267', gameDir: '/a' },
          cosmiocraft: { lastVersionId: 'neoforge-21.1.267', gameDir: '/pack' },
          vanilla: { lastVersionId: '1.21.1' },
        },
      }),
    });
    const profiles = new LauncherProfiles(here, mc);
    const file = join(mc, PROFILES_FILE);
    expect(await profiles.profilesOnVersion('neoforge-21.1.267')).toEqual([
      { file, key: 'NeoForge', name: 'NeoForge', gameDir: '/a' },
    ]);
    expect(await profiles.packGameDir()).toBe('/pack');
    expect(await profiles.gameDirs()).toEqual(['/a', '/pack']);
    expect(await LauncherProfiles.removeProfile(file, 'NeoForge')).toBe(true);
    expect(await LauncherProfiles.removeProfile(file, 'NeoForge')).toBe(false);
    expect(Object.keys((await readJson(file)).profiles as object)).toEqual([
      'cosmiocraft',
      'vanilla',
    ]);
  });
});
