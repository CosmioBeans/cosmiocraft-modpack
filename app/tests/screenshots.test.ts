import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { tempFolder } from './helpers.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import { isPictureName, readShots, screenshotHandlers } from '../src/core/service/screenshots.ts';
import { SettingsStore } from '../src/core/settings.ts';

/** A game folder with the pack installed, and a screenshots folder with the given files, oldest first. */
async function gameFolder(files: string[], installed = true) {
  const gameDir = await tempFolder();
  if (installed) {
    await writeFile(
      join(gameDir, STATE_FILE),
      JSON.stringify({ pack: 'CosmioCraft', version: '1.1.1', installed: ['a.jar'] }),
    );
  }
  const shots = join(gameDir, 'screenshots');
  await mkdir(shots, { recursive: true });
  let at = 1_700_000_000;
  for (const name of files) {
    await writeFile(join(shots, name), 'picture');
    await utimes(join(shots, name), at, at);
    at += 60;
  }
  return { gameDir, shots };
}

async function handlers(gameDir: string | null) {
  const settings = await SettingsStore.open(join(await tempFolder(), 'settings.json'));
  if (gameDir !== null) await settings.update({ gameDir });
  const parts = {
    settings,
    pictures: {
      thumbnail: vi.fn(() => Promise.resolve('data:image/jpeg;base64,AAAA')),
      copy: vi.fn(() => Promise.resolve(true)),
    },
    trash: vi.fn(() => Promise.resolve()),
    openPath: vi.fn(() => Promise.resolve()),
    showItem: vi.fn(),
    log: { info: vi.fn(), warn: vi.fn() },
  };
  return { parts, handlers: screenshotHandlers(parts) };
}

describe('the screenshots folder', () => {
  it('lists pictures newest first, and nothing else', async () => {
    const { shots } = await gameFolder([
      '2026-12-01_10.00.00.png',
      'notes.txt',
      '2026-12-02_10.00.00.PNG',
    ]);
    await mkdir(join(shots, 'folder.png'));
    const list = await readShots(shots);
    expect(list.map((s) => s.name)).toEqual(['2026-12-02_10.00.00.PNG', '2026-12-01_10.00.00.png']);
    expect(list[0]?.size).toBe(7);
  });

  it('has nothing to list before the first screenshot', async () => {
    expect(await readShots(join(await tempFolder(), 'screenshots'))).toEqual([]);
  });

  it('knows picture names', () => {
    expect(isPictureName('a.png')).toBe(true);
    expect(isPictureName('a.JPEG')).toBe(true);
    expect(isPictureName('a.png.exe')).toBe(false);
  });
});

describe('the screenshots service', () => {
  it('lists nothing until the pack is installed', async () => {
    const { gameDir } = await gameFolder(['a.png'], false);
    expect(await (await handlers(gameDir)).handlers['shots:list']()).toEqual({
      state: 'not-installed',
    });
    expect(await (await handlers(null)).handlers['shots:list']()).toEqual({
      state: 'not-installed',
    });
  });

  it('refuses names that are not a picture in the folder', async () => {
    const { gameDir } = await gameFolder(['a.png']);
    const { handlers: h, parts } = await handlers(gameDir);
    await expect(h['shots:show']('../options.txt')).rejects.toThrow();
    await expect(h['shots:show']('..\\a.png')).rejects.toThrow();
    await expect(h['shots:show']('options.txt')).rejects.toThrow();
    await expect(h['shots:thumbnail'](42 as unknown as string)).rejects.toThrow();
    expect(parts.showItem).not.toHaveBeenCalled();
    expect(await h['shots:open']('missing.png')).toMatchObject({ ok: false, problem: 'disk' });
  });

  it('makes a thumbnail once, sends the picture, and copies, opens and shows it', async () => {
    const { gameDir, shots } = await gameFolder(['a.png']);
    const { handlers: h, parts } = await handlers(gameDir);
    expect(await h['shots:thumbnail']('a.png')).toBe('data:image/jpeg;base64,AAAA');
    await h['shots:thumbnail']('a.png');
    expect(parts.pictures.thumbnail).toHaveBeenCalledTimes(1);
    expect(await h['shots:picture']('a.png')).toBe(
      `data:image/png;base64,${Buffer.from('picture').toString('base64')}`,
    );
    expect(await h['shots:copy']('a.png')).toEqual({ ok: true, value: null });
    expect(await h['shots:open']('a.png')).toEqual({ ok: true, value: null });
    await h['shots:show']('a.png');
    expect(parts.openPath).toHaveBeenCalledWith(join(shots, 'a.png'));
    expect(parts.showItem).toHaveBeenCalledWith(join(shots, 'a.png'));
  });

  it('says when a file cannot be copied as a picture', async () => {
    const { gameDir } = await gameFolder(['a.png']);
    const { handlers: h, parts } = await handlers(gameDir);
    parts.pictures.copy.mockResolvedValueOnce(false);
    expect(await h['shots:copy']('a.png')).toMatchObject({ ok: false, problem: 'disk' });
  });

  it('moves a picture to the Trash and answers with what is left', async () => {
    const { gameDir, shots } = await gameFolder(['a.png', 'b.png']);
    const { handlers: h, parts } = await handlers(gameDir);
    const after = await h['shots:trash']('a.png');
    expect(parts.trash).toHaveBeenCalledWith(join(shots, 'a.png'));
    expect(after.ok).toBe(true);
  });

  it('opens the game folder until the game has made its screenshots folder', async () => {
    const gameDir = await tempFolder();
    await writeFile(
      join(gameDir, STATE_FILE),
      JSON.stringify({ pack: 'CosmioCraft', version: '1.1.1', installed: ['a.jar'] }),
    );
    const { handlers: h, parts } = await handlers(gameDir);
    expect(await h['shots:open-folder']()).toEqual({ ok: true, value: null });
    expect(parts.openPath).toHaveBeenCalledWith(join(gameDir, 'screenshots', '..'));
  });
});
