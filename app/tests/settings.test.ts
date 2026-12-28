import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { earlierAppSettingsFile, readEarlierAppSettings } from '../src/core/earlier-app.ts';
import { SettingsStore } from '../src/core/settings.ts';

describe('settings', () => {
  it('start empty, and save what changes', async () => {
    const file = join(await tempFolder(), 'CosmioCraft', 'settings.json');
    const store = await SettingsStore.open(file);
    expect(store.current).toEqual({
      language: null,
      serverAddress: null,
      launcher: null,
      gameDir: null,
      minecraftDir: null,
      serverNotices: false,
    });
    await store.update({ language: 'es', serverAddress: 'play.example.com' });
    const again = await SettingsStore.open(file);
    expect(again.current).toMatchObject({ language: 'es', serverAddress: 'play.example.com' });
  });

  it('keep both of two changes made at the same moment', async () => {
    const file = join(await tempFolder(), 'settings.json');
    const store = await SettingsStore.open(file);
    await Promise.all([
      store.update({ gameDir: '/games/CosmioCraft', launcher: 'official' }),
      store.update({ language: 'es' }),
    ]);
    const saved: unknown = JSON.parse(await readFile(file, 'utf8'));
    expect(saved).toEqual({ gameDir: '/games/CosmioCraft', launcher: 'official', language: 'es' });
  });

  it('forget a setting set to null, and keep fields this version does not know', async () => {
    const file = join(await tempFolder(), 'settings.json');
    await writeFile(file, JSON.stringify({ serverAddress: 'a.example.com', future: { x: 1 } }));
    const store = await SettingsStore.open(file);
    await store.update({ serverAddress: null });
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ future: { x: 1 } });
  });

  it('set a file that cannot be read aside, and start anew', async () => {
    const dir = await tempFolder();
    const file = join(dir, 'settings.json');
    // Cut short, as a full disk or a power cut leaves it.
    const cut = '{"language": "es", "gameDir": "/games/Cosm';
    await writeFile(file, cut);
    const store = await SettingsStore.open(file);
    expect(store.setAside).toBe('settings.json.damaged');
    expect(store.current.language).toBeNull();
    expect(await readFile(join(dir, 'settings.json.damaged'), 'utf8')).toBe(cut);
    // The next save does not touch what was kept, and the start after it is an ordinary one.
    await store.update({ language: 'en' });
    expect(await readFile(join(dir, 'settings.json.damaged'), 'utf8')).toBe(cut);
    const again = await SettingsStore.open(file);
    expect(again.setAside).toBeNull();
    expect(again.current.language).toBe('en');

    // JSON that is not an object is as unreadable; no file at all is a first start, with nothing set aside.
    await writeFile(file, '[]');
    expect((await SettingsStore.open(file)).setAside).toBe('settings.json.damaged');
    expect(await readFile(join(dir, 'settings.json.damaged'), 'utf8')).toBe('[]');
    expect((await SettingsStore.open(join(dir, 'none', 'settings.json'))).setAside).toBeNull();
  });

  it('ignore values that are not valid', async () => {
    const file = join(await tempFolder(), 'settings.json');
    await writeFile(
      file,
      JSON.stringify({ language: 'nl', launcher: 'curseforge', gameDir: '  ' }),
    );
    const store = await SettingsStore.open(file);
    expect(store.current).toMatchObject({ language: null, launcher: null, gameDir: null });
  });

  it('start from the earlier Windows app on the first run only', async () => {
    const localAppData = await tempFolder();
    const oldFile = earlierAppSettingsFile(localAppData);
    await mkdir(join(localAppData, 'CosmioCraft'));
    await writeFile(
      oldFile,
      '\uFEFF' +
        JSON.stringify({
          launcher: 'sklauncher',
          gameDir: 'C:\\Games\\CosmioCraft',
          language: 'es',
        }),
    );
    const file = join(await tempFolder(), 'settings.json');
    const store = await SettingsStore.open(file, () => readEarlierAppSettings(oldFile));
    expect(store.current).toMatchObject({
      launcher: 'sklauncher',
      gameDir: 'C:\\Games\\CosmioCraft',
      language: 'es',
    });

    await store.update({ launcher: 'official' });
    const later = await SettingsStore.open(file, () => readEarlierAppSettings(oldFile));
    expect(later.current.launcher).toBe('official');
    // The earlier app's file is only read.
    expect(JSON.parse((await readFile(oldFile, 'utf8')).slice(1))).toMatchObject({
      launcher: 'sklauncher',
    });
  });

  it('start empty when the earlier app left nothing', async () => {
    const file = join(await tempFolder(), 'settings.json');
    const missing = earlierAppSettingsFile(await tempFolder());
    const store = await SettingsStore.open(file, () => readEarlierAppSettings(missing));
    expect(store.current.launcher).toBeNull();
  });
});
