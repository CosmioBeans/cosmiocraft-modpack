// Where the window was, how large, and how far its page was zoomed, so it opens the same way next time. A screen
// may be gone or smaller since, so a saved place is only used where the window can still be seen and moved.
import {
  readJsonObject,
  removeUnfinishedWrites,
  writeFileAtomic,
  writeFileAtomicSync,
} from './files.ts';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  /** The window's place when it was last not maximized; null for the first start. */
  bounds: Rect | null;
  maximized: boolean;
  /** Chromium's zoom level: 0 is 100 %, each step of 0.5 about 10 % more or less. */
  zoom: number;
}

export const DEFAULT_WINDOW_STATE: WindowState = { bounds: null, maximized: false, zoom: 0 };

export const ZOOM_STEP = 0.5;
export const ZOOM_MIN = -2;
export const ZOOM_MAX = 3;

/** How much of the window's top edge must be on a screen for the player to grab it and move it. */
const GRAB_WIDTH = 120;
const GRAB_HEIGHT = 32;

/** A zoom level the app allows, on its steps. */
export function clampZoom(level: number): number {
  if (!Number.isFinite(level)) return 0;
  const stepped = Math.round(level / ZOOM_STEP) * ZOOM_STEP;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, stepped));
}

/** The next zoom level for Ctrl and plus (1), minus (-1) or zero (0). */
export function nextZoom(level: number, direction: -1 | 0 | 1): number {
  return direction === 0 ? 0 : clampZoom(level + direction * ZOOM_STEP);
}

function isRect(value: unknown): value is Rect {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  return ['x', 'y', 'width', 'height'].every(
    (key) => typeof r[key] === 'number' && Number.isFinite(r[key]),
  );
}

/** The saved state, with anything missing or odd replaced by the default. */
export function parseWindowState(value: unknown): WindowState {
  if (typeof value !== 'object' || value === null) return DEFAULT_WINDOW_STATE;
  const v = value as Record<string, unknown>;
  const bounds = isRect(v.bounds) && v.bounds.width > 0 && v.bounds.height > 0 ? v.bounds : null;
  return {
    bounds:
      bounds === null
        ? null
        : {
            x: Math.round(bounds.x),
            y: Math.round(bounds.y),
            width: Math.round(bounds.width),
            height: Math.round(bounds.height),
          },
    maximized: v.maximized === true,
    zoom: typeof v.zoom === 'number' ? clampZoom(v.zoom) : 0,
  };
}

function overlap(a: Rect, b: Rect): { width: number; height: number } {
  return {
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)),
  };
}

/**
 * Where to open the window: the saved place, made to fit the screen its top edge is on, or null (the default size,
 * centered) when no screen shows enough of its top edge to grab it.
 */
export function placeWindow(
  bounds: Rect | null,
  workAreas: readonly Rect[],
  minimum: { width: number; height: number },
): Rect | null {
  if (bounds === null) return null;
  const top: Rect = { x: bounds.x, y: bounds.y, width: bounds.width, height: GRAB_HEIGHT };
  let best: { area: Rect; width: number } | null = null;
  for (const area of workAreas) {
    const seen = overlap(top, area);
    if (seen.height < GRAB_HEIGHT / 2 || seen.width < GRAB_WIDTH) continue;
    if (best === null || seen.width > best.width) best = { area, width: seen.width };
  }
  if (best === null) return null;
  const { area } = best;
  const width = Math.min(Math.max(bounds.width, minimum.width), area.width);
  const height = Math.min(Math.max(bounds.height, minimum.height), area.height);
  const x = Math.min(Math.max(bounds.x, area.x), area.x + area.width - width);
  const y = Math.min(Math.max(bounds.y, area.y), area.y + area.height - height);
  return { x, y, width, height };
}

export async function readWindowState(file: string): Promise<WindowState> {
  await removeUnfinishedWrites(file);
  return parseWindowState(await readJsonObject(file).catch(() => null));
}

function asText(state: WindowState): string {
  return `${JSON.stringify(state, null, 2)}\n`;
}

export async function saveWindowState(file: string, state: WindowState): Promise<void> {
  await writeFileAtomic(file, asText(state));
}

/** Saves before it returns, for a closing window: the app can exit before a write in the background is done. */
export function saveWindowStateSync(file: string, state: WindowState): void {
  writeFileAtomicSync(file, asText(state));
}
