import { join } from 'node:path';
import { readdir, writeFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  clampZoom,
  DEFAULT_WINDOW_STATE,
  nextZoom,
  parseWindowState,
  placeWindow,
  readWindowState,
  saveWindowState,
  saveWindowStateSync,
} from '../src/core/window-state.ts';

const MIN = { width: 860, height: 600 };
const LAPTOP = { x: 0, y: 0, width: 1920, height: 1040 };
const LEFT_SCREEN = { x: -1280, y: 0, width: 1280, height: 984 };

describe('the window state', () => {
  it('keeps what it can use and drops the rest', () => {
    expect(parseWindowState(null)).toEqual(DEFAULT_WINDOW_STATE);
    expect(parseWindowState('odd')).toEqual(DEFAULT_WINDOW_STATE);
    expect(
      parseWindowState({
        bounds: { x: 10.4, y: 20, width: 1000, height: 700 },
        maximized: true,
        zoom: 0.7,
      }),
    ).toEqual({ bounds: { x: 10, y: 20, width: 1000, height: 700 }, maximized: true, zoom: 0.5 });
    expect(
      parseWindowState({ bounds: { x: 0, y: 0, width: -5, height: 700 }, zoom: 'big' }),
    ).toEqual(DEFAULT_WINDOW_STATE);
    expect(
      parseWindowState({ bounds: { x: 0, y: Number.NaN, width: 900, height: 700 } }).bounds,
    ).toBe(null);
  });

  it('zooms in steps, within limits, and back to 100 %', () => {
    expect(nextZoom(0, 1)).toBe(0.5);
    expect(nextZoom(0.5, -1)).toBe(0);
    expect(nextZoom(3, 1)).toBe(3);
    expect(nextZoom(-2, -1)).toBe(-2);
    expect(nextZoom(2.5, 0)).toBe(0);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(0);
    expect(clampZoom(9)).toBe(3);
  });
});

describe('placing the window', () => {
  it('opens where it was when that screen is still there', () => {
    const bounds = { x: 100, y: 80, width: 1240, height: 820 };
    expect(placeWindow(bounds, [LAPTOP], MIN)).toEqual(bounds);
    const left = { x: -1200, y: 40, width: 1000, height: 700 };
    expect(placeWindow(left, [LAPTOP, LEFT_SCREEN], MIN)).toEqual(left);
  });

  it('opens at the default place when its screen is gone', () => {
    expect(placeWindow({ x: -1200, y: 40, width: 1000, height: 700 }, [LAPTOP], MIN)).toBeNull();
    expect(placeWindow(null, [LAPTOP], MIN)).toBeNull();
    // Only a sliver of the top edge is on the screen: too little to grab.
    expect(placeWindow({ x: 1860, y: 100, width: 1000, height: 700 }, [LAPTOP], MIN)).toBeNull();
  });

  it('fits a window that hangs off its screen or is larger than it', () => {
    expect(placeWindow({ x: 1500, y: 600, width: 1240, height: 820 }, [LAPTOP], MIN)).toEqual({
      x: 680,
      y: 220,
      width: 1240,
      height: 820,
    });
    expect(placeWindow({ x: 0, y: 0, width: 3000, height: 2000 }, [LAPTOP], MIN)).toEqual(LAPTOP);
    expect(placeWindow({ x: 10, y: 10, width: 300, height: 200 }, [LAPTOP], MIN)).toEqual({
      x: 10,
      y: 10,
      width: 860,
      height: 600,
    });
  });
});

describe('the window state file', () => {
  it('is read back as saved, and a damaged one counts as none', async () => {
    const file = join(await tempFolder(), 'window.json');
    expect(await readWindowState(file)).toEqual(DEFAULT_WINDOW_STATE);
    const state = { bounds: { x: 5, y: 6, width: 900, height: 700 }, maximized: false, zoom: -0.5 };
    await saveWindowState(file, state);
    expect(await readWindowState(file)).toEqual(state);
    await writeFile(file, '{ not json');
    expect(await readWindowState(file)).toEqual(DEFAULT_WINDOW_STATE);
  });

  it('is complete as soon as a closing window has saved it', async () => {
    const folder = await tempFolder();
    const file = join(folder, 'window.json');
    const state = { bounds: { x: 5, y: 6, width: 900, height: 700 }, maximized: true, zoom: 1 };
    saveWindowStateSync(file, DEFAULT_WINDOW_STATE);
    saveWindowStateSync(file, state);
    expect(await readdir(folder)).toEqual(['window.json']);
    expect(await readWindowState(file)).toEqual(state);
  });

  it('is read without what an unfinished write left, and nothing else is removed', async () => {
    const folder = await tempFolder();
    const file = join(folder, 'window.json');
    const others = ['settings.json', 'settings.json.0c573b5e.tmp', 'window.json.backup.tmp'];
    for (const name of [...others, 'window.json.0c573b5e.tmp', 'window.json.bbf0c015.tmp'])
      await writeFile(join(folder, name), '');
    expect(await readWindowState(file)).toEqual(DEFAULT_WINDOW_STATE);
    expect((await readdir(folder)).sort()).toEqual(others.sort());
  });
});
