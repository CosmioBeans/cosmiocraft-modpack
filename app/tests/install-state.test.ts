import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { whenNotBusy } from '../src/core/files.ts';
import { localTimestamp, recordInstall, saveInstallRecord } from '../src/core/install/state.ts';
import { readPackRecord, writePackRecord } from '../src/core/keys/record.ts';
import {
  hasModList,
  parseInstallerState,
  readInstalledPack,
  readInstallerState,
  STATE_FILE,
} from '../src/core/pack/installed.ts';

const BOM = String.fromCharCode(0xfeff);
const WHEN = new Date(2026, 11, 5, 13, 4, 5);

async function gameFolder(text: string): Promise<string> {
  const dir = await tempFolder();
  await writeFile(join(dir, STATE_FILE), text);
  return dir;
}

function collectingLog() {
  const warnings: string[] = [];
  return {
    warnings,
    log: {
      info: () => undefined,
      warn: (message: string) => {
        warnings.push(message);
      },
    },
  };
}

describe('reading the record', () => {
  it('reads every field', async () => {
    const dir = await gameFolder(
      JSON.stringify({
        pack: 'CosmioCraft',
        version: '1.0.2',
        launcher: 'Official',
        updated: '2026-12-05T13:04:05',
        installed: ['a.jar', 'b.jar'],
        extras: ['iris'],
        extras_offered: ['iris', 'distanthorizons'],
        previous: '1.0.1',
        installed_packs: { shaderpacks: ['look.zip'], tacz: ['guns.zip'] },
      }),
    );
    expect(await readInstallerState(dir)).toEqual({
      pack: 'CosmioCraft',
      version: '1.0.2',
      launcher: 'official',
      updated: '2026-12-05T13:04:05',
      installed: ['a.jar', 'b.jar'],
      installedPacks: { shaderpacks: ['look.zip'], tacz: ['guns.zip'] },
      extras: ['iris'],
      extrasOffered: ['iris', 'distanthorizons'],
      previous: '1.0.1',
    });
  });

  it('keeps only the folders the app knows and plain file names among the other files', () => {
    const state = parseInstallerState({
      installed: [],
      installed_packs: {
        shaderpacks: ['look.zip', '../escape.zip', 'a/b.zip', 7],
        tacz: 'guns.zip',
        config: ['options.txt'],
      },
    });
    expect(state.installedPacks).toEqual({ shaderpacks: ['look.zip'], tacz: ['guns.zip'] });
    expect(parseInstallerState({ installed_packs: ['x.zip'] }).installedPacks).toEqual({});
  });

  it('reads a list of one that Windows PowerShell wrote as text, after a byte order mark', async () => {
    const dir = await gameFolder(`${BOM}{"installed":"a.jar","extras":"iris"}`);
    const state = await readInstallerState(dir);
    expect(state).toMatchObject({ installed: ['a.jar'], extras: ['iris'], extrasOffered: null });
    expect(hasModList(state)).toBe(true);
  });

  it('says a record written only for keys has no mod list', () => {
    const state = parseInstallerState({ pack: 'CosmioCraft', defaults: { keys: {} } });
    expect(state.installed).toBeNull();
    expect(hasModList(state)).toBe(false);
    expect(hasModList(null)).toBe(false);
  });

  it('treats a damaged file as missing, and says so in the log', async () => {
    const { log, warnings } = collectingLog();
    expect(await readInstallerState(await gameFolder('{ not json'), log)).toBeNull();
    expect(await readInstallerState(await gameFolder('[1, 2]'), log)).toBeNull();
    expect(await readInstallerState(await tempFolder(), log)).toBeNull();
    expect(warnings).toHaveLength(2);
  });

  it('knows only the launchers the app knows', () => {
    expect(parseInstallerState({ launcher: 'prism' }).launcher).toBeNull();
    expect(parseInstallerState({ launcher: 'SKlauncher' }).launcher).toBe('sklauncher');
  });
});

describe('a record that is there and cannot be read', () => {
  it('is never replaced, since it says what is installed', async () => {
    const dir = await tempFolder();
    // A folder in the file's place can't be read, like a file another program keeps locked.
    await mkdir(join(dir, STATE_FILE));
    expect(await readInstallerState(dir)).toBeNull();
    await expect(readPackRecord(dir)).rejects.toThrow(STATE_FILE);
    await expect(writePackRecord(dir, 'keys', [['a', 'b']])).rejects.toThrow(STATE_FILE);
  });

  it('is read once the other program lets go of it', async () => {
    let tries = 0;
    const text = await whenNotBusy(() =>
      ++tries < 3
        ? Promise.reject(Object.assign(new Error('locked'), { code: 'EBUSY' }))
        : Promise.resolve('read'),
    );
    expect(text).toBe('read');
    await expect(
      whenNotBusy(() => Promise.reject(Object.assign(new Error('gone'), { code: 'ENOENT' }))),
    ).rejects.toThrow('gone');
  });
});

describe('recording an install', () => {
  const record = {
    pack: 'CosmioCraft',
    version: '1.0.3',
    launcher: 'sklauncher' as const,
    installed: ['a.jar'],
    extras: ['iris'],
    extrasOffered: ['iris'],
    now: WHEN,
  };

  it("writes the time in the computer's own time", () => {
    expect(localTimestamp(WHEN)).toBe('2026-12-05T13:04:05');
  });

  it("keeps the key and setting record and unknown fields on an update, in the earlier apps' order", () => {
    const before = {
      pack: 'CosmioCraft',
      installed: [],
      future: 7,
      defaults: { keys: { 'key.jump': 'key.keyboard.space' }, settings: {} },
    };
    expect(JSON.stringify(recordInstall(before, record))).toBe(
      '{"pack":"CosmioCraft","version":"1.0.3","launcher":"sklauncher","updated":"2026-12-05T13:04:05",' +
        '"installed":["a.jar"],"extras":["iris"],"extras_offered":["iris"],' +
        '"defaults":{"keys":{"key.jump":"key.keyboard.space"},"settings":{}},"future":7}',
    );
  });

  it('writes the other files only when the game has some, after extras_offered', () => {
    const packs = { shaderpacks: ['look.zip'], tacz: [] };
    expect(JSON.stringify(recordInstall(null, { ...record, installedPacks: packs }))).toBe(
      '{"pack":"CosmioCraft","version":"1.0.3","launcher":"sklauncher","updated":"2026-12-05T13:04:05",' +
        '"installed":["a.jar"],"extras":["iris"],"extras_offered":["iris"],' +
        '"installed_packs":{"shaderpacks":["look.zip"]}}',
    );
    // A game without them anymore loses the field.
    const before = { pack: 'CosmioCraft', installed: [], installed_packs: { tacz: ['guns.zip'] } };
    const after = recordInstall(before, { ...record, installedPacks: { tacz: [] } });
    expect(after).not.toHaveProperty('installed_packs');
  });

  it('starts the key record again on a first install', () => {
    const keysOnly = {
      pack: 'CosmioCraft',
      defaults: { keys: { 'key.jump': 'key.keyboard.space' }, settings: {} },
    };
    expect(recordInstall(keysOnly, record)).not.toHaveProperty('defaults');
    expect(recordInstall(null, record)).toMatchObject({ pack: 'CosmioCraft', version: '1.0.3' });
  });

  it('saves a file the rest of the app reads, and keys saved later keep the install', async () => {
    const dir = await tempFolder();
    await saveInstallRecord(dir, record);
    expect(await readInstalledPack(dir)).toEqual({
      version: '1.0.3',
      gameDir: dir,
      launcher: 'sklauncher',
      previous: null,
    });
    await writePackRecord(dir, 'keys', [['key.jump', 'key.keyboard.space']]);
    expect(await readInstallerState(dir)).toMatchObject({ installed: ['a.jar'], extras: ['iris'] });
    expect((await readPackRecord(dir)).keys.get('key.jump')).toBe('key.keyboard.space');

    // The next update keeps the keys the pack set.
    await saveInstallRecord(dir, { ...record, version: '1.0.4' });
    expect((await readPackRecord(dir)).keys.get('key.jump')).toBe('key.keyboard.space');
    const text = await readFile(join(dir, STATE_FILE), 'utf8');
    expect(text.endsWith('}\n')).toBe(true);
    expect(text).toContain('"version": "1.0.4"');
  });
});
