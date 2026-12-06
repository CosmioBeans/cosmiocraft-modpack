import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  GRAPHICS_LEVELS,
  applyGraphicsLevel,
  graphicsValues,
  matchGraphicsLevel,
  readGraphicsLevel,
  setGraphicsLevel,
  suggestGraphicsLevel,
} from '../src/core/game/graphics.ts';
import { getOption } from '../src/core/game/options.ts';

const GB = 1024 ** 3;

describe('graphics levels', () => {
  it.each(GRAPHICS_LEVELS)('%s goes into a new game folder and is found again', async (level) => {
    const dir = await tempFolder();
    expect(await readGraphicsLevel(dir)).toBeNull();
    expect(await applyGraphicsLevel(dir, level, 3955)).toBe(10);
    expect(await readGraphicsLevel(dir)).toBe(level);
    const text = await readFile(join(dir, 'options.txt'), 'utf8');
    expect(text.startsWith('version:3955\n')).toBe(true);
    expect(await applyGraphicsLevel(dir, level, 3955)).toBe(0);
  });

  it('change only their own options, in their own lines', async () => {
    const dir = await tempFolder();
    await writeFile(
      join(dir, 'options.txt'),
      'version:3955\r\nfov:0.25\r\nrenderDistance:12\r\ngamma:1.0\r\nkey_key.jump:key.keyboard.space\r\n',
    );
    await applyGraphicsLevel(dir, 'low', 3955);
    const lines = (await readFile(join(dir, 'options.txt'), 'utf8')).split('\r\n');
    expect(lines.slice(0, 5)).toEqual([
      'version:3955',
      'fov:0.25',
      'renderDistance:6',
      'gamma:1.0',
      'key_key.jump:key.keyboard.space',
    ]);
    expect(getOption(lines, 'renderClouds')).toBe('"false"');
  });

  it('are none when the player changed a single setting', () => {
    const lines = ['version:3955'];
    setGraphicsLevel(lines, 'medium');
    expect(matchGraphicsLevel(lines)).toBe('medium');
    lines[lines.indexOf('renderDistance:10')] = 'renderDistance:11';
    expect(matchGraphicsLevel(lines)).toBeNull();
  });

  it("are none for the game's own settings", () => {
    expect(matchGraphicsLevel([])).toBeNull();
  });

  it('read values the way Minecraft does', () => {
    const lines: string[] = [];
    setGraphicsLevel(lines, 'medium');
    const loose = lines.map((line) =>
      line
        .replace('entityDistanceScaling:1.0', 'entityDistanceScaling:1')
        .replace('renderClouds:"fast"', 'renderClouds:fast'),
    );
    expect(matchGraphicsLevel(loose)).toBe('medium');
  });

  it('stay within the ranges Minecraft accepts', () => {
    for (const level of GRAPHICS_LEVELS) {
      const v = graphicsValues(level);
      const within = (value: string, low: number, high: number) =>
        Number(value) >= low && Number(value) <= high;
      expect(within(v.renderDistance, 2, 32)).toBe(true);
      expect(within(v.simulationDistance, 5, 32)).toBe(true);
      expect(['0', '1', '2']).toContain(v.graphicsMode);
      expect(['0', '1', '2']).toContain(v.particles);
      expect(within(v.biomeBlendRadius, 0, 7)).toBe(true);
      expect(within(v.mipmapLevels, 0, 4)).toBe(true);
      expect(within(v.entityDistanceScaling, 0.5, 5)).toBe(true);
      expect(Number(v.entityDistanceScaling) * 4).toBe(
        Math.round(Number(v.entityDistanceScaling) * 4),
      );
      expect(['"true"', '"fast"', '"false"']).toContain(v.renderClouds);
      expect(['true', 'false']).toContain(v.entityShadows);
      expect(['true', 'false']).toContain(v.ao);
    }
  });

  it('go up in view from low to high', () => {
    const distances = GRAPHICS_LEVELS.map((l) => Number(graphicsValues(l).renderDistance));
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it.each([
    [7.8, 8, 'low'],
    [5.9, 4, 'low'],
    [31.9, 4, 'low'],
    [11.8, 8, 'medium'],
    [15.8, 8, 'medium'],
    [15.8, 12, 'high'],
    [31.9, 24, 'high'],
  ] as const)('suggest for %d GB and %d threads: %s', (gb, cpuCores, level) => {
    expect(suggestGraphicsLevel({ totalMemoryBytes: gb * GB, cpuCores })).toBe(level);
  });
});
