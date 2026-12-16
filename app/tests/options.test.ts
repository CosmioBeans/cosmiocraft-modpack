import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  GameFileError,
  addVersionIfNew,
  backupStamp,
  getOption,
  readLinesFile,
  renderLines,
  readOptions,
  saveLinesFile,
  setOption,
} from '../src/core/game/options.ts';

describe('lines files', () => {
  it('keep CRLF and drop empty lines at the end', async () => {
    const path = join(await tempFolder(), 'options.txt');
    await writeFile(path, 'a:1\r\nb:2\r\n\r\n\r\n');
    const file = await readLinesFile(path);
    expect(file.lines).toEqual(['a:1', 'b:2']);
    expect(file.newLine).toBe('\r\n');
    expect(file.existed).toBe(true);
    file.lines.push('c:3');
    await saveLinesFile(file);
    expect(await readFile(path, 'utf8')).toBe('a:1\r\nb:2\r\nc:3\r\n');
  });

  it('give a new file LF, and make its folder', async () => {
    const path = join(await tempFolder(), 'config', 'new.toml');
    const file = await readLinesFile(path);
    expect(file.existed).toBe(false);
    expect(file.lines).toEqual([]);
    file.lines.push('[a]', 'x = 1');
    await saveLinesFile(file);
    expect(await readFile(path, 'utf8')).toBe('[a]\nx = 1\n');
  });

  it('see no change in an unchanged file', async () => {
    const path = join(await tempFolder(), 'x.txt');
    await writeFile(path, 'a\nb\n');
    const file = await readLinesFile(path);
    expect(renderLines(file)).toBe(file.original);
  });

  it('drop a byte order mark', async () => {
    const path = join(await tempFolder(), 'options.txt');
    await writeFile(path, '\uFEFFversion:3955\nfov:0.0\n');
    const file = await readLinesFile(path);
    expect(file.lines[0]).toBe('version:3955');
    setOption(file.lines, 'fov', '0.5');
    await saveLinesFile(file);
    expect(await readFile(path, 'utf8')).toBe('version:3955\nfov:0.5\n');
  });

  // Windows ignores folder permissions, and root may write anywhere.
  const canLockFolders = process.platform !== 'win32' && process.getuid?.() !== 0;
  it.runIf(canLockFolders)('say when a file is read-only', async () => {
    const dir = await tempFolder();
    const path = join(dir, 'options.txt');
    await writeFile(path, 'a:1\n');
    await chmod(dir, 0o555);
    try {
      const file = await readLinesFile(path);
      file.lines.push('b:2');
      const error = await saveLinesFile(file).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(GameFileError);
      expect((error as GameFileError).problem).toBe('read-only');
    } finally {
      await chmod(dir, 0o755);
    }
  });
});

describe('options.txt', () => {
  it('read a value after the first colon, from the last copy of a name', () => {
    const lines = [
      'version:3955',
      'key_key.jump:key.keyboard.space',
      'fov:0.0',
      'fov:0.5',
      'broken',
    ];
    expect(getOption(lines, 'fov')).toBe('0.5');
    expect(getOption(lines, 'key_key.jump')).toBe('key.keyboard.space');
    expect(getOption(lines, 'missing')).toBeNull();
    expect(getOption(lines, 'broken')).toBeNull();
    expect(getOption(['key_key.x:key.keyboard.z:ALT'], 'key_key.x')).toBe('key.keyboard.z:ALT');
  });

  it('set a value in its own line, keeping every other line and its order', () => {
    const lines = ['version:3955', 'renderDistance:12', '# odd line', 'fov:0.0'];
    expect(setOption(lines, 'renderDistance', '8')).toBe(true);
    expect(setOption(lines, 'renderDistance', '8')).toBe(false);
    expect(setOption(lines, 'particles', '1')).toBe(true);
    expect(lines).toEqual([
      'version:3955',
      'renderDistance:8',
      '# odd line',
      'fov:0.0',
      'particles:1',
    ]);
  });

  it('start a new options.txt with its version', async () => {
    const file = await readOptions(await tempFolder());
    addVersionIfNew(file, 3955);
    addVersionIfNew(file, 3955);
    expect(file.lines).toEqual(['version:3955']);
  });

  it('name backups by the local time', () => {
    expect(backupStamp(new Date(2026, 11, 5, 9, 3, 7))).toBe('2026-12-05_09-03-07');
  });

  it('read options.txt from a game folder', async () => {
    const dir = await tempFolder();
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, 'options.txt'), 'version:3955\nfov:0.0\n');
    expect((await readOptions(dir)).lines).toEqual(['version:3955', 'fov:0.0']);
  });
});
