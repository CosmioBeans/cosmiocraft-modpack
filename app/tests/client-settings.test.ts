import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  applyClientSettings,
  settingId,
  lowSettingsMissing,
  type ClientSetting,
  type LowSetting,
  type OtherClientSetting,
} from '../src/core/game/client-settings.ts';
import { applyGraphicsLevel } from '../src/core/game/graphics.ts';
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

const JSON_SETTING: OtherClientSetting = {
  format: 'json',
  file: 'config/Veinminer/settings.json',
  path: ['metrics'],
  value: 'false',
  why: 'Vein Miner sends no usage figures.',
};

const LINES_SETTING: OtherClientSetting = {
  format: 'lines',
  file: 'config/badoptimizations.txt',
  key: 'enable_sky_color_caching',
  separator: ': ',
  value: 'false',
  why: 'ATMOSPHERICS sets the sky color itself.',
};

const INI_SETTING: OtherClientSetting = {
  format: 'ini',
  file: 'config/jei/client/default/jei-client.ini',
  section: 'search',
  key: 'tooltipSearchMode',
  value: 'DISABLED',
  why: 'The search reads names, not tooltips.',
};

const CSS_SETTING: OtherClientSetting = {
  format: 'css',
  file: 'config/emi.css',
  section: 'ui',
  key: 'recipe-book-action',
  value: 'default',
  why: "The recipe book button opens the game's recipe book.",
};

const ROPES: OtherClientSetting = {
  format: 'resource_pack',
  file: 'options.txt',
  pack: 'mod/culturaldelights:resourcepacks/supplementaries',
  value: 'on',
  why: "Cultural Delights' crops on Supplementaries' ropes.",
};

const PROGRAMMER_ART: OtherClientSetting = {
  format: 'resource_pack',
  file: 'options.txt',
  pack: 'programmer_art',
  value: 'off',
  why: 'The pack is drawn with the current textures.',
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

  it('set JSON and plain-file values, keeping the rest of the file', async () => {
    const dir = await tempFolder();
    await mkdir(join(dir, 'config', 'Veinminer'), { recursive: true });
    const veinminer = '{\n    "hungerPerBlock": 0.0,\n    "metrics": true\n}\n';
    await writeFile(join(dir, 'config', 'Veinminer', 'settings.json'), veinminer);
    await writeFile(
      join(dir, 'config', 'badoptimizations.txt'),
      '# BadOptimizations\nenable_sky_color_caching: true\n',
    );
    const report = await applyClientSettings(dir, [], 's1', [JSON_SETTING, LINES_SETTING]);
    expect(report.applied).toEqual([JSON_SETTING, LINES_SETTING]);
    expect(report.backup).toBe(join(dir, 'backups', 'settings-s1'));
    expect(await readFile(join(dir, 'config', 'Veinminer', 'settings.json'), 'utf8')).toBe(
      veinminer.replace('"metrics": true', '"metrics": false'),
    );
    expect(await readFile(join(dir, 'config', 'badoptimizations.txt'), 'utf8')).toBe(
      '# BadOptimizations\nenable_sky_color_caching: false\n',
    );
    const record = (await readPackRecord(dir)).settings;
    expect(record.get(settingId(JSON_SETTING).toLowerCase())).toBe('false');
    expect(settingId(JSON_SETTING)).toBe('config/Veinminer/settings.json|metrics');
    expect(settingId(LINES_SETTING)).toBe('config/badoptimizations.txt|enable_sky_color_caching');

    const again = await applyClientSettings(dir, [], 's2', [JSON_SETTING, LINES_SETTING]);
    expect(again).toEqual({ applied: [], kept: [], backup: null });
  });

  it('write new JSON and plain files, and keep values the player changed in them', async () => {
    const dir = await tempFolder();
    await applyClientSettings(dir, [], 's1', [JSON_SETTING, LINES_SETTING]);
    expect(
      JSON.parse(await readFile(join(dir, 'config', 'Veinminer', 'settings.json'), 'utf8')),
    ).toEqual({
      metrics: false,
    });
    await writeFile(
      join(dir, 'config', 'Veinminer', 'settings.json'),
      '{"metrics": true, "cooldown": 20}',
    );
    await writeFile(
      join(dir, 'config', 'badoptimizations.txt'),
      'enable_sky_color_caching: TRUE\n',
    );
    const report = await applyClientSettings(dir, [], 's2', [JSON_SETTING, LINES_SETTING]);
    expect(report).toEqual({ applied: [], kept: [JSON_SETTING, LINES_SETTING], backup: null });
  });

  it('set a key in its block of a style-sheet file, and keep the value the player chose later', async () => {
    const dir = await tempFolder();
    const file = join(dir, 'config', 'emi.css');
    const first = await applyClientSettings(dir, [], 's1', [CSS_SETTING]);
    expect(first.applied).toEqual([CSS_SETTING]);
    expect(await readFile(file, 'utf8')).toBe('#ui {\n\trecipe-book-action: default;\n}\n');
    expect(settingId(CSS_SETTING)).toBe('config/emi.css|ui|recipe-book-action');

    // As EMI writes it, with its own default, which the pack has not set before: it becomes the pack's value.
    const written =
      '/** EMI Config */\n\n#general {\n\tenabled: true;\n}\n\n#ui {\n\t/**\n\t * Which action should be ' +
      'performed when clicking the recipe book.\n\t */\n\trecipe-book-action: toggle-craftables;\n}\n';
    const other = await tempFolder();
    const otherFile = join(other, 'config', 'emi.css');
    await mkdir(join(other, 'config'), { recursive: true });
    await writeFile(otherFile, written);
    const second = await applyClientSettings(other, [], 's1', [CSS_SETTING]);
    expect(second.applied).toEqual([CSS_SETTING]);
    expect(second.backup).not.toBeNull();
    expect(await readFile(otherFile, 'utf8')).toBe(written.replace('toggle-craftables', 'default'));

    // The player turns it back in EMI's settings: the next update leaves it.
    await writeFile(otherFile, written);
    const third = await applyClientSettings(other, [], 's2', [CSS_SETTING]);
    expect(third).toEqual({ applied: [], kept: [CSS_SETTING], backup: null });
    expect(await readFile(otherFile, 'utf8')).toBe(written);
  });

  it('set a key in its section of an INI file, and write the section into a new file', async () => {
    const dir = await tempFolder();
    const file = join(dir, 'config', 'jei', 'client', 'default', 'jei-client.ini');
    const first = await applyClientSettings(dir, [], 's1', [INI_SETTING]);
    expect(first.applied).toEqual([INI_SETTING]);
    expect(await readFile(file, 'utf8')).toBe('[search]\ntooltipSearchMode = DISABLED\n');
    expect(settingId(INI_SETTING)).toBe(
      'config/jei/client/default/jei-client.ini|search|tooltipSearchMode',
    );

    // As the mod writes it: tabs, comments, and a key of the same name in another section.
    const written =
      '[search]\n\t# Valid Values: [ENABLED, REQUIRE_PREFIX, DISABLED]\n\ttooltipSearchMode = ENABLED\n\n' +
      '[lists]\n\ttooltipSearchMode = ENABLED\n';
    const other = await tempFolder();
    const otherFile = join(other, 'config', 'jei', 'client', 'default', 'jei-client.ini');
    await mkdir(join(other, 'config', 'jei', 'client', 'default'), { recursive: true });
    await writeFile(otherFile, written);
    expect((await applyClientSettings(other, [], 's1', [INI_SETTING])).applied).toEqual([
      INI_SETTING,
    ]);
    expect(await readFile(otherFile, 'utf8')).toBe(
      written.replace('\ttooltipSearchMode = ENABLED\n\n', '\ttooltipSearchMode = DISABLED\n\n'),
    );
    expect(await applyClientSettings(other, [], 's2', [INI_SETTING])).toEqual({
      applied: [],
      kept: [],
      backup: null,
    });

    // The player's own choice stays.
    await writeFile(otherFile, written.replaceAll('ENABLED\n', 'REQUIRE_PREFIX\n'));
    expect((await applyClientSettings(other, [], 's3', [INI_SETTING])).kept).toEqual([INI_SETTING]);
  });

  it('leave a JSON file that is not valid JSON alone', async () => {
    const dir = await tempFolder();
    await mkdir(join(dir, 'config', 'Veinminer'), { recursive: true });
    await writeFile(join(dir, 'config', 'Veinminer', 'settings.json'), '{"metrics": true,');
    const report = await applyClientSettings(dir, [], 's1', [JSON_SETTING]);
    expect(report).toEqual({ applied: [], kept: [JSON_SETTING], backup: null });
    expect(await readFile(join(dir, 'config', 'Veinminer', 'settings.json'), 'utf8')).toBe(
      '{"metrics": true,',
    );
  });

  it("turn resource packs on and off, below and apart from the player's own", async () => {
    const dir = await tempFolder();
    await writeFile(
      join(dir, 'options.txt'),
      'version:3955\nresourcePacks:["vanilla","mod_resources","programmer_art","file/Music Discs.zip"]\nfov:0.0\n',
    );
    const report = await applyClientSettings(dir, [], 's1', [ROPES, PROGRAMMER_ART]);
    expect(report.applied).toEqual([ROPES, PROGRAMMER_ART]);
    expect(await readFile(join(dir, 'options.txt'), 'utf8')).toBe(
      'version:3955\nresourcePacks:["vanilla","mod_resources","mod/culturaldelights:resourcepacks/supplementaries",' +
        '"file/Music Discs.zip"]\nfov:0.0\n',
    );
    expect(settingId(ROPES)).toBe(
      'options.txt|resourcePacks|mod/culturaldelights:resourcepacks/supplementaries',
    );
    expect(await applyClientSettings(dir, [], 's2', [ROPES, PROGRAMMER_ART])).toEqual({
      applied: [],
      kept: [],
      backup: null,
    });

    // The player turns the ropes pack off and programmer art back on: both stay their choice.
    await writeFile(
      join(dir, 'options.txt'),
      'resourcePacks:["vanilla","programmer_art","mod_resources","file/Music Discs.zip"]\n',
    );
    const later = await applyClientSettings(dir, [], 's3', [ROPES, PROGRAMMER_ART]);
    expect(later).toEqual({ applied: [], kept: [ROPES, PROGRAMMER_ART], backup: null });
  });

  it('add the resource packs to an options.txt without the list, and leave a broken list alone', async () => {
    const dir = await tempFolder();
    await writeFile(join(dir, 'options.txt'), 'version:3955\n');
    await applyClientSettings(dir, [], 's1', [ROPES]);
    expect(await readFile(join(dir, 'options.txt'), 'utf8')).toBe(
      'version:3955\nresourcePacks:["mod/culturaldelights:resourcepacks/supplementaries"]\n',
    );
    await writeFile(join(dir, 'options.txt'), 'resourcePacks:["vanilla"\n');
    const report = await applyClientSettings(dir, [], 's2', [ROPES]);
    expect(report).toEqual({ applied: [], kept: [ROPES], backup: null });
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

describe('the settings of the Low graphics level', () => {
  const HAZE: LowSetting = {
    format: 'json',
    file: 'config/fog.json',
    path: ['airHazeEnabled'],
    value: 'false',
    normal: 'true',
    why: 'No haze.',
  };
  const LIGHT: LowSetting = {
    file: 'config/lights.toml',
    section: 'lights',
    key: 'mode',
    value: '"FAST"',
    normal: '"REALTIME"',
    why: 'Light in short steps.',
  };
  const LOW = [HAZE, LIGHT];

  async function game(haze: string, mode: string): Promise<string> {
    const dir = await tempFolder();
    await mkdir(join(dir, 'config'));
    await write(dir, haze, mode);
    return dir;
  }
  async function write(dir: string, haze: string, mode: string): Promise<void> {
    await writeFile(join(dir, 'config', 'fog.json'), `{\n  "airHazeEnabled": ${haze}\n}\n`);
    await writeFile(join(dir, 'config', 'lights.toml'), `[lights]\n\tmode = "${mode}"\n`);
  }
  async function read(dir: string): Promise<string> {
    const haze = await readFile(join(dir, 'config', 'fog.json'), 'utf8');
    const mode = await readFile(join(dir, 'config', 'lights.toml'), 'utf8');
    return `${/: (\w+)/.exec(haze)?.[1] ?? '-'} ${/"(\w+)"/.exec(mode)?.[1] ?? '-'}`;
  }
  const apply = (dir: string) => applyClientSettings(dir, [], 's', [], LOW);

  it('are set at Low, and go back to normal at another level', async () => {
    const dir = await game('true', 'REALTIME');
    await applyGraphicsLevel(dir, 'low', 3955);
    expect(await lowSettingsMissing(dir, LOW)).toBe(true);
    expect((await apply(dir)).applied).toEqual(LOW);
    expect(await read(dir)).toBe('false FAST');
    expect(await lowSettingsMissing(dir, LOW)).toBe(false);
    expect((await apply(dir)).applied).toEqual([]);

    await applyGraphicsLevel(dir, 'high', 3955);
    expect((await apply(dir)).applied).toEqual(LOW);
    expect(await read(dir)).toBe('true REALTIME');
  });

  it('make the TOML and plain files of a new game folder at Low only', async () => {
    const medium = await tempFolder();
    await applyGraphicsLevel(medium, 'medium', 3955);
    expect(await apply(medium)).toEqual({ applied: [], kept: [], backup: null });
    const low = await tempFolder();
    await applyGraphicsLevel(low, 'low', 3955);
    expect((await apply(low)).applied).toEqual([LIGHT]);
    expect(await readdir(join(low, 'config'))).toEqual(['lights.toml']);
    expect(await lowSettingsMissing(low, LOW)).toBe(false);

    // The mod made its file at the first start: now its value can be set, and it isn't taken for the player's.
    await write(low, 'true', 'FAST');
    expect(await lowSettingsMissing(low, LOW)).toBe(true);
    expect(await apply(low)).toMatchObject({ applied: [HAZE], kept: [] });
    expect(await read(low)).toBe('false FAST');
  });

  it('leave a value the player chose, at every level and the first time too', async () => {
    const dir = await game('true', 'SLOW');
    await applyGraphicsLevel(dir, 'low', 3955);
    expect(await apply(dir)).toMatchObject({ applied: [HAZE], kept: [LIGHT] });
    expect(await lowSettingsMissing(dir, LOW)).toBe(false);
    await write(dir, 'true', 'SLOW');
    expect((await apply(dir)).kept).toEqual(LOW);

    await applyGraphicsLevel(dir, 'medium', 3955);
    await apply(dir);
    expect(await read(dir)).toBe('true SLOW');
    // Nothing of the pack's is left in the folder, so another level has nothing to say about them.
    await write(dir, 'false', 'OFF');
    expect(await apply(dir)).toEqual({ applied: [], kept: [], backup: null });
  });

  it("stay with the player's own mix of video settings, and go back after it", async () => {
    const dir = await game('true', 'REALTIME');
    await applyGraphicsLevel(dir, 'low', 3955);
    await apply(dir);
    const options = join(dir, 'options.txt');
    await writeFile(
      options,
      (await readFile(options, 'utf8')).replace('renderDistance:6', 'renderDistance:7'),
    );
    expect((await apply(dir)).applied).toEqual([]);
    expect(await read(dir)).toBe('false FAST');
    await applyGraphicsLevel(dir, 'medium', 3955);
    await apply(dir);
    expect(await read(dir)).toBe('true REALTIME');
  });

  it('follow the pack when it moves one from Low alone to every level', async () => {
    // As ModernFix's models setting, which pack 1.4.5 gave Low and a later one gave every level.
    const EVERYWHERE: OtherClientSetting = {
      format: 'lines',
      file: 'config/models.properties',
      key: 'load_when_needed',
      separator: '=',
      value: 'true',
      why: 'Models load when they are first needed.',
    };
    const AT_LOW: LowSetting = { ...EVERYWHERE, normal: 'false' };
    const before = (dir: string) => applyClientSettings(dir, [], 's', [], [AT_LOW]);
    const after = (dir: string) => applyClientSettings(dir, [], 's', [EVERYWHERE], []);
    const file = (dir: string) => readFile(join(dir, 'config', 'models.properties'), 'utf8');

    // At Low the value is there already.
    const low = await tempFolder();
    await applyGraphicsLevel(low, 'low', 3955);
    await before(low);
    expect(await after(low)).toMatchObject({ applied: [], kept: [] });
    expect(await file(low)).toBe('load_when_needed=true\n');

    // A game that went from Low to Medium holds the mod's own value, which the app put back: it changes.
    const medium = await tempFolder();
    await applyGraphicsLevel(medium, 'low', 3955);
    await before(medium);
    await applyGraphicsLevel(medium, 'medium', 3955);
    await before(medium);
    expect(await file(medium)).toBe('load_when_needed=false\n');
    expect((await after(medium)).applied).toEqual([EVERYWHERE]);
    expect(await file(medium)).toBe('load_when_needed=true\n');

    // A game that was never at Low has no such line, and gets it.
    const high = await tempFolder();
    await applyGraphicsLevel(high, 'high', 3955);
    await before(high);
    expect((await after(high)).applied).toEqual([EVERYWHERE]);
    expect(await file(high)).toBe('load_when_needed=true\n');

    // A player at Low who turned it off after the pack had set it keeps it off.
    const own = await tempFolder();
    await applyGraphicsLevel(own, 'low', 3955);
    await before(own);
    await writeFile(join(own, 'config', 'models.properties'), 'load_when_needed=false\n');
    expect(await after(own)).toMatchObject({ applied: [], kept: [EVERYWHERE] });
    expect(await file(own)).toBe('load_when_needed=false\n');
  });
});
