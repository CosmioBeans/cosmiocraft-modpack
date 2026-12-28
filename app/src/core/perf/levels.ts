// What this computer's earlier checks say about the other graphics levels: the frame rate they averaged there, for
// the result to set beside this check's. A check is compared only with checks made the same way: the same kind of
// check on the same computer, with shaders, Distant Horizons and the battery as now. A fixed test is compared with
// the fixed tests from the same place.
import {
  GRAPHICS_LEVELS,
  SAME_TEST_PLACE,
  type LevelFrames,
  type PerformanceCheck,
} from '../../shared/types.ts';

/** The newest checks of a level that count: an older one says less about the game as it is now. */
const NEWEST = 5;
/** A check this close to the game's own frame limit, as a share of it, was held by the limit. */
const AT_CAP = 0.95;

/** The average frame rate of a check: the fixed test's own figure, else the readings'. null when the mod sent none. */
export function frameAverage(check: PerformanceCheck): number | null {
  return check.test?.fpsAverage ?? check.result.frames?.average ?? null;
}

/**
 * The other graphics levels this computer was checked at before, lowest first, each with the frame rate of its
 * newest comparable checks. Empty when the check has no frame rate, no level of the app's, or ran at the game's own
 * frame limit, which hides what another level would change.
 */
export function otherLevels(
  check: PerformanceCheck,
  earlier: readonly PerformanceCheck[],
): LevelFrames[] {
  const now = frameAverage(check);
  if (now === null || check.graphicsLevel === null || heldByCap(check, now)) return [];
  const cap = check.conditions?.cap?.fps ?? null;
  const found: LevelFrames[] = [];
  for (const level of GRAPHICS_LEVELS) {
    if (level === check.graphicsLevel) continue;
    const frames = earlier
      .filter((other) => other.graphicsLevel === level && comparable(check, other))
      .sort((a, b) => b.startedAt - a.startedAt)
      .slice(0, NEWEST)
      .map(frameAverage)
      .filter((fps) => fps !== null);
    if (frames.length === 0) continue;
    // The game's frame limit of now holds the other level too.
    const fps = cap === null ? median(frames) : Math.min(median(frames), cap);
    found.push({ level, fps, more: Math.round(fps) - Math.round(now), checks: frames.length });
  }
  return found;
}

function comparable(check: PerformanceCheck, other: PerformanceCheck): boolean {
  const average = frameAverage(other);
  if (other.id === check.id || other.startedAt >= check.startedAt || average === null) return false;
  if (heldByCap(other, average)) return false;
  if ((other.length === 'fixed') !== (check.length === 'fixed')) return false;
  const a = check.conditions;
  const b = other.conditions;
  return (
    other.cpuCores === check.cpuCores &&
    other.computerMemoryBytes === check.computerMemoryBytes &&
    (a?.graphicsCard ?? null) === (b?.graphicsCard ?? null) &&
    (a?.shaders ?? null) === (b?.shaders ?? null) &&
    (a?.distantHorizons ?? null) === (b?.distantHorizons ?? null) &&
    (a?.onBattery ?? false) === (b?.onBattery ?? false) &&
    (check.length !== 'fixed' || samePlace(check, other))
  );
}

/** The game's frame limit or vertical sync set the frame rate, not the graphics level. */
function heldByCap(check: PerformanceCheck, average: number): boolean {
  const cap = check.conditions?.cap?.fps ?? null;
  return check.result.limit === 'frame-limit' || (cap !== null && average >= cap * AT_CAP);
}

/** Two fixed tests show the same scene: the same dimension, the players a few blocks apart. */
function samePlace(check: PerformanceCheck, other: PerformanceCheck): boolean {
  const here = check.test?.place ?? null;
  const there = other.test?.place ?? null;
  return (
    here !== null &&
    there !== null &&
    check.test?.dimension === other.test?.dimension &&
    here.every((v, i) => Math.abs(v - (there[i] ?? 0)) <= SAME_TEST_PLACE)
  );
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}
