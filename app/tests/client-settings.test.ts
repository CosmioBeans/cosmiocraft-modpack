import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  applyClientSettings,
  settingId,
  type ClientSetting,
} from '../src/core/game/client-settings.ts';
import { GameFileError } from '../src/core/game/options.ts';
import { getTomlValue, setTomlValue } from '../src/core/game/toml.ts';
import { readPackRecord } from '../src/core/keys/record.ts';

const PACK_SETTINGS = fileURLToPath(new URL('../../pack/settings.json', import.meta.url));

const SETTING: ClientSetting = {
  file: 'config/advancementplaques.toml',
  section: 'client.visual_options',
  key: 'hide_waila',
  value: 'true',
  why: "Hides Jade's tooltip while an advancement plaque is on screen.",
};

async function lines(dir: string, setting: ClientSetting): Promise<string[]> {
  const text = await readFile(join(dir, ...setting.file.split('/')), 'utf8');
  return text.split('\n');
}

describe('client settings', () => {
  it('go into a new game folder, and change nothing the second time', async () => {
    const dir = await tempFolder();
    const report = await applyClientSettings(dir, [SETTING], 's1');
    expect(report).toEqual({ applied: [SETTING], kept: [], backup: null });
    expect(getTomlValue(await lines(dir, SETTING), SETTING.section, SETTING.key)).toBe('true');
    expect((await readPackRecord(dir)).settings.get(settingId(SETTING).toLowerCase())).toBe('true');

    const again = await applyClientSettings(dir, [SETTING], 's2');
    expect(again).toEqual({ applied: [], kept: [], backup: null });
  });

  it('keep a value the player changed', async () => {
    const dir = await tempFolder();
    await applyClientSettings(dir, [SETTING], 's1');
    const path = join(dir, 'config', 'advancementplaques.toml');
    const changed = await lines(dir, SETTING);
    setTomlValue(changed, SETTING.section, SETTING.key, 'false');
    await writeFile(path, changed.join('\n'));

    const report = await applyClientSettings(dir, [SETTING], 's2');
    expect(report).toEqual({ applied: [], kept: [SETTING], backup: null });
    expect(getTomlValue(await lines(dir, SETTING), SETTING.section, SETTING.key)).toBe('false');
  });

  it('set a value the pack never set before, and copy the file first', async () => {
    const dir = await tempFolder();
    await mkdir(join(dir, 'config'));
    await writeFile(
      join(dir, 'config', 'advancementplaques.toml'),
      "[client]\n\t[client.visual_options]\n\t\thide_waila = false # the mod's default\n",
    );
    const report = await applyClientSettings(dir, [SETTING], 's1');
    expect(report.applied).toEqual([SETTING]);
    expect(report.backup).toBe(join(dir, 'backups', 'settings-s1'));
    expect(
      await readFile(
        join(dir, 'backups', 'settings-s1', 'config', 'advancementplaques.toml'),
        'utf8',
      ),
    ).toContain('hide_waila = false');
    expect(await readFile(join(dir, 'config', 'advancementplaques.toml'), 'utf8')).toBe(
      "[client]\n\t[client.visual_options]\n\t\thide_waila = true # the mod's default\n",
    );
  });

  it('follow a new value when the old one is still what the pack set', async () => {
    const dir = await tempFolder();
    await applyClientSettings(dir, [{ ...SETTING, value: 'false' }], 's1');
    const report = await applyClientSettings(dir, [SETTING], 's2');
    expect(report.applied).toEqual([SETTING]);
  });

  it('never write outside the game folder', async () => {
    const dir = await tempFolder();
    for (const file of [
      '../evil.toml',
      'config/../../evil.toml',
      '/etc/evil.toml',
      'C:/evil.toml',
      'a\\b.toml',
    ]) {
      const error = await applyClientSettings(dir, [{ ...SETTING, file }], 's1').catch(
        (e: unknown) => e,
      );
      expect(error, file).toBeInstanceOf(GameFileError);
      expect((error as GameFileError).problem, file).toBe('bad-path');
    }
  });

  it("put the pack's own settings in place", async () => {
    const data = JSON.parse(await readFile(PACK_SETTINGS, 'utf8')) as { client: ClientSetting[] };
    const dir = await tempFolder();
    const report = await applyClientSettings(dir, data.client, 's1');
    expect(report.applied).toHaveLength(data.client.length);
    for (const setting of data.client) {
      expect(getTomlValue(await lines(dir, setting), setting.section, setting.key)).toBe(
        setting.value,
      );
    }
  });
});
