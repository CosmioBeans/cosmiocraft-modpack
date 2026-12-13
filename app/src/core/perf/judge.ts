// What a performance check found: which part held the frame rate back, and the change that helps. The frame rate
// says how the game ran but not why, so the check looks at what the parts were doing: a part that is busy all the
// time is the one the game waits for. The frame rate comes from the pack's CosmioCraft mod when the game has it.
import type {
  CheckFix,
  CheckReading,
  CheckResult,
  CheckStat,
  GraphicsLevel,
} from '../../shared/types.ts';

/** A thread or a graphics card at this share or more is working flat out. */
export const AT_LIMIT = 90;

/** Fewer readings than this (half a minute) say too little to judge. */
export const MIN_READINGS = 15;

/** The share of the check a part must be at its limit to be named. */
const LIMIT_SHARE = 0.5;
/** Memory runs short for a shorter part of a check before it shows: the computer starts swapping. */
const MEMORY_SHARE = 0.2;

export interface JudgeInput {
  readings: readonly CheckReading[];
  computerMemoryBytes: number;
  graphicsLevel: GraphicsLevel | null;
  memory: { gameGb: number | null; suggestedGb: number; canSet: boolean };
}

/** null when there are too few readings to judge. */
export function judge(input: JudgeInput): CheckResult | null {
  const { readings, computerMemoryBytes } = input;
  if (readings.length < MIN_READINGS) return null;

  const thread = stat(readings.map((r) => r.thread));
  const graphics = stat(readings.map((r) => r.graphics));
  const gameMemory = stat(readings.map((r) => r.gameMemory));
  const computerMemory = stat(readings.map((r) => r.computerMemory)) ?? { average: 0, peak: 0 };

  const memoryShare = share(readings, (r) => memoryIsShort(r.computerMemory, computerMemoryBytes));
  const threadShare = share(readings, (r) => (r.thread === null ? null : r.thread >= AT_LIMIT));
  // The graphics card counts when it was read for most of the check.
  const graphicsRead = readings.filter((r) => r.graphics !== null).length >= readings.length / 2;
  const graphicsShare = graphicsRead
    ? share(readings, (r) => (r.graphics === null ? null : r.graphics >= AT_LIMIT))
    : 0;

  const fps = stat(readings.map((r) => r.fps ?? null));
  const frames = fps === null ? null : { average: fps.average, lowest: lowest(readings) };
  const stats = { thread, graphics, gameMemory, computerMemory, frames };
  if (memoryShare >= MEMORY_SHARE) {
    return { limit: 'computer-memory', share: memoryShare, ...stats, fix: memoryFix(input) };
  }
  // A graphics driver can keep the game's thread busy while it waits for the card, so a busy card comes first.
  if (graphicsShare >= LIMIT_SHARE) {
    return { limit: 'graphics', share: graphicsShare, ...stats, fix: graphicsFix(input) };
  }
  if (threadShare >= LIMIT_SHARE) {
    return {
      limit: graphicsRead ? 'processor' : 'processor-or-graphics',
      share: threadShare,
      ...stats,
      fix: graphicsFix(input),
    };
  }
  return { limit: 'none', share: 0, ...stats, fix: null };
}

/** Less than 0.7 GB, or 6% of the computer's memory, left over. */
export function memoryIsShort(usedBytes: number, totalBytes: number): boolean {
  const free = totalBytes - usedBytes;
  return free < Math.max(0.7 * 1024 ** 3, totalBytes * 0.06);
}

/** One level lower; a player's own mix of settings gets Medium. */
function graphicsFix({ graphicsLevel }: JudgeInput): CheckFix {
  switch (graphicsLevel) {
    case 'high':
      return { kind: 'graphics', level: 'medium' };
    case 'medium':
      return { kind: 'graphics', level: 'low' };
    case 'low':
      return null;
    case null:
      return { kind: 'graphics', level: 'medium' };
  }
}

/** The memory that suits the computer, when the game was given more than that and the app can set it. */
function memoryFix({ memory }: JudgeInput): CheckFix {
  if (!memory.canSet || memory.gameGb === null || memory.gameGb <= memory.suggestedGb) return null;
  return { kind: 'memory', gb: memory.suggestedGb };
}

/** The average and the highest of the values that were read; null when none was. */
export function stat(values: readonly (number | null)[]): CheckStat | null {
  const read = values.filter((v) => v !== null);
  if (read.length === 0) return null;
  return {
    average: read.reduce((sum, v) => sum + v, 0) / read.length,
    peak: Math.max(...read),
  };
}

/** The lowest frame rate a reading had. */
function lowest(readings: readonly CheckReading[]): number {
  return Math.min(
    ...readings.flatMap((r) => (r.fps === null || r.fps === undefined ? [] : [r.fps])),
  );
}

/** The share of readings for which `test` holds, among those it can say for (null: can't say). */
function share(
  readings: readonly CheckReading[],
  test: (reading: CheckReading) => boolean | null,
): number {
  let counted = 0;
  let yes = 0;
  for (const reading of readings) {
    const answer = test(reading);
    if (answer === null) continue;
    counted++;
    if (answer) yes++;
  }
  return counted === 0 ? 0 : yes / counted;
}
