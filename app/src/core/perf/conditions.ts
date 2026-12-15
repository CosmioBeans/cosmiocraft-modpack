// What a check ran with: the frame rate the game's own settings allow, and which graphics card it draws with.
import type { FrameCap, GameSession } from '../../shared/types.ts';

/** The video settings' highest frame rate limit stands for none. */
const NO_LIMIT = 260;

/** The lower of the frame rate limit and, with vertical sync, the display's rate; null without either. */
export function frameCap(settings: GameSession['settings'] | null): FrameCap | null {
  if (settings === null) return null;
  const { maxFps, vsync, refreshRate } = settings;
  const limit = maxFps !== null && maxFps > 0 && maxFps < NO_LIMIT ? maxFps : null;
  const display = vsync === true && refreshRate !== null && refreshRate > 0 ? refreshRate : null;
  if (display !== null && (limit === null || display <= limit))
    return { fps: display, by: 'vsync' };
  return limit === null ? null : { fps: limit, by: 'limit' };
}

/** Graphics in the processor, by how the drivers name them: Intel's, and AMD's without a model number. */
const BUILT_IN = [
  /\bintel\b.*\b(?:hd|uhd|iris|graphics)\b(?!.*\barc\b.*\b[ab]\d{3})/i,
  /\bamd radeon(?:\(tm\))? (?:vega \d+ |\d{3}m )?graphics\b/i,
];
/** Cards of their own, made for games. */
const OWN_CARD = [
  /\b(?:geforce|rtx|gtx|quadro)\b/i,
  /\bradeon(?:\(tm\))? (?:rx|pro)\b/i,
  /\barc(?:\(tm\))? [ab]\d{3}/i,
];

/** A card for games among the computer's cards while the game draws with the processor's own graphics; else null. */
export function strongerCard(used: string | null, cards: readonly string[]): string | null {
  if (used === null || isOwnCard(used) || !BUILT_IN.some((name) => name.test(used))) return null;
  return cards.find(isOwnCard) ?? null;
}

function isOwnCard(name: string): boolean {
  return OWN_CARD.some((card) => card.test(name));
}

/** "NVIDIA GeForce RTX 4070/PCIe/SSE2", as OpenGL names it, without the part about the connection. */
export function cardName(renderer: string | null): string | null {
  return renderer === null
    ? null
    : renderer.replace(/\/(?:PCIe?|AGP|SSE2?|integrated).*$/i, '').trim();
}

/**
 * The frame rate the slowest 1% of frames reach, from frames counted by how long they took: 1000 over the upper edge
 * of the bucket that 99% of them fit in, as the mod works it out for a session.
 */
export function lowFps(
  buckets: ReadonlyMap<number, number>,
  longestMs: number | null,
  slowest = 0.01,
): number | null {
  let frames = 0;
  for (const count of buckets.values()) frames += count;
  if (frames === 0) return null;
  const wanted = Math.max(1, Math.ceil((1 - slowest) * frames));
  let seen = 0;
  for (const edge of [...buckets.keys()].sort((a, b) => a - b)) {
    seen += buckets.get(edge) ?? 0;
    if (seen >= wanted) {
      const ms = Math.min(edge, longestMs ?? Number.POSITIVE_INFINITY);
      return Number.isFinite(ms) && ms > 0 ? 1000 / ms : null;
    }
  }
  return null;
}
