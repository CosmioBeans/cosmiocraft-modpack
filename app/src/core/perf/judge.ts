// What a performance check found: which part held the frame rate back, what happened in the slow moments, and the
// change that helps. The frame rate says how the game ran but not why, so the check looks at what the parts were
// doing: a part that is busy all the time is the one the game waits for. A check with no such part may still have
// moments where the picture stood still; those are judged on their own. The frame rate, the freezes and the game's
// settings come from the pack's CosmioCraft mod when the game has it.
import type {
  CheckFix,
  CheckReading,
  CheckResult,
  CheckStat,
  FrameCap,
  Freeze,
  GraphicsLevel,
  SlowMoments,
  SlowPart,
} from '../../shared/types.ts';

/** A thread or a graphics card at this share or more is working flat out. */
export const AT_LIMIT = 90;

/** Fewer readings than this (half a minute) say too little to judge. */
export const MIN_READINGS = 15;

/** The share of the check a part must be at its limit to be named. */
const LIMIT_SHARE = 0.5;
/** Memory runs short for a shorter part of a check before it shows: the computer starts swapping. */
const MEMORY_SHARE = 0.2;
/** With the computer short of memory, this much read back from the disk each second means it is swapping. */
const PAGING_BYTES = 2 * 1024 ** 2;
/** Swapping for this share of the check is felt. */
const PAGING_SHARE = 0.1;
/** Freezes this long, one or all together, are the check's result when no part was at its limit. */
const LONG_FREEZE_MS = 1000;
/** The frame rate reaches its cap from this share of it on: limiters and displays stay a little under. */
const CAP_REACHED = 0.93;
/** A reading under this share of the check's usual frame rate is a slow moment. */
const SLOW_SHARE = 0.6;
/** So is one with a frame this long: a hitch everyone sees. */
const SLOW_FRAME_MS = 100;
/** Garbage collection of this much in a 2 s reading can be the hitch. */
const SLOW_GC_MS = 100;
/** A fixed test at this rate or more runs well, whatever held it there. */
const SMOOTH_FPS = 60;
/** The Java heap this full leaves too little to work with: Java then cleans up all the time. */
const HEAP_FULL = 0.92;

export interface JudgeInput {
  readings: readonly CheckReading[];
  computerMemoryBytes: number;
  graphicsLevel: GraphicsLevel | null;
  memory: { gameGb: number | null; suggestedGb: number; canSet: boolean };
  /** The highest frame rate the game's settings allow, when the game told them. */
  cap?: FrameCap | null;
  freezes?: readonly Freeze[];
  /** The frame rate of the slowest 1% of frames. */
  low1?: number | null;
  /** The fixed test: without a frame rate limit, some part always runs at its limit. */
  fixedTest?: boolean;
}

/** null when there are too few readings to judge. */
export function judge(input: JudgeInput): CheckResult | null {
  const { readings, computerMemoryBytes } = input;
  if (readings.length < MIN_READINGS) return null;
  const freezes = input.freezes ?? [];

  const thread = stat(readings.map((r) => r.thread));
  const graphics = stat(readings.map((r) => r.graphics));
  const gameMemory = stat(readings.map((r) => r.gameMemory));
  const computerMemory = stat(readings.map((r) => r.computerMemory)) ?? { average: 0, peak: 0 };

  const short = (r: CheckReading) => memoryIsShort(r.computerMemory, computerMemoryBytes);
  const memoryShare = share(readings, short);
  // On Windows only every second reading says how much was swapped in; the others don't count.
  const pagingShare = share(readings, (r) =>
    r.paging === null || r.paging === undefined ? null : short(r) && r.paging >= PAGING_BYTES,
  );
  const threadShare = share(readings, (r) => (r.thread === null ? null : r.thread >= AT_LIMIT));
  // The graphics card counts when it was read for most of the check.
  const graphicsRead = readings.filter((r) => r.graphics !== null).length >= readings.length / 2;
  const graphicsShare = graphicsRead
    ? share(readings, (r) => (r.graphics === null ? null : r.graphics >= AT_LIMIT))
    : 0;

  const fps = stat(readings.map((r) => r.fps ?? null));
  const frames =
    fps === null
      ? null
      : {
          average: fps.average,
          lowest: lowest(readings),
          low1: input.low1 ?? null,
          slowestMs: stat(readings.map((r) => r.slowestMs ?? null))?.peak ?? null,
        };
  const facts = {
    thread,
    graphics,
    gameMemory,
    computerMemory,
    frames,
    slow: fps === null ? null : slowMoments(readings, short),
    memoryLeft: Math.max(0, computerMemoryBytes - computerMemory.peak),
    memoryLow: readings.some(short),
    pagingPeak: stat(readings.map((r) => r.paging ?? null))?.peak ?? null,
    clockLow: clockLow(readings),
    videoMemoryPeak: stat(readings.map((r) => r.videoMemory ?? null))?.peak ?? null,
    serverTickPeak: stat(readings.map((r) => r.serverTickMs ?? null))?.peak ?? null,
  };
  const memoryFroze = freezes.some((freeze) => freeze.cause === 'memory');
  if (memoryShare >= MEMORY_SHARE || pagingShare >= PAGING_SHARE || memoryFroze) {
    return { limit: 'computer-memory', share: memoryShare, ...facts, fix: memoryFix(input) };
  }
  // A graphics driver can keep the game's thread busy while it waits for the card, so a busy card comes first.
  if (graphicsShare >= LIMIT_SHARE) {
    return { limit: 'graphics', share: graphicsShare, ...facts, fix: graphicsFix(input) };
  }
  if (threadShare >= LIMIT_SHARE) {
    return {
      limit: graphicsRead ? 'processor' : 'processor-or-graphics',
      share: threadShare,
      ...facts,
      fix: graphicsFix(input),
    };
  }
  const frozenMs = freezes.reduce((sum, freeze) => sum + freeze.ms, 0);
  if (frozenMs >= LONG_FREEZE_MS) {
    return { limit: 'freezes', share: 0, ...facts, fix: moreMemoryFix(input, gameMemory, freezes) };
  }
  const cap = input.cap ?? null;
  if (cap !== null) {
    const reached = share(readings, (r) =>
      r.fps === null || r.fps === undefined ? null : r.fps >= cap.fps * CAP_REACHED,
    );
    if (reached >= LIMIT_SHARE)
      return { limit: 'frame-limit', share: reached, ...facts, fix: null };
  }
  return { limit: 'none', share: 0, ...facts, fix: null };
}

/** Less than 0.7 GB, or 6% of the computer's memory, left over. */
export function memoryIsShort(usedBytes: number, totalBytes: number): boolean {
  const free = totalBytes - usedBytes;
  return free < Math.max(0.7 * 1024 ** 3, totalBytes * 0.06);
}

/** The readings that ran well under the usual frame rate or had a long frame, and the part busy in most of them. */
function slowMoments(
  readings: readonly CheckReading[],
  short: (reading: CheckReading) => boolean,
): SlowMoments | null {
  const rates = readings.flatMap((r) => (r.fps === null || r.fps === undefined ? [] : [r.fps]));
  const usual = median(rates);
  const slow = readings.filter(
    (r) =>
      r.fps !== null &&
      r.fps !== undefined &&
      (r.fps < usual * SLOW_SHARE || (r.slowestMs ?? 0) >= SLOW_FRAME_MS),
  );
  if (slow.length === 0) return null;
  const counts = new Map<SlowPart, number>();
  for (const reading of slow) {
    const part = busyPart(reading, short(reading));
    if (part !== null) counts.set(part, (counts.get(part) ?? 0) + 1);
  }
  const most = [...counts].sort((a, b) => b[1] - a[1])[0];
  return {
    count: slow.length,
    part: most !== undefined && most[1] * 2 >= slow.length ? most[0] : null,
  };
}

/** What was at its limit in one reading, the likeliest reason for a hitch first. */
function busyPart(r: CheckReading, short: boolean): SlowPart | null {
  if (short && (r.paging ?? 0) >= PAGING_BYTES) return 'computer-memory';
  if ((r.gcMs ?? 0) >= SLOW_GC_MS && (r.gcMs ?? 0) >= (r.slowestMs ?? 0) * 0.5)
    return 'garbage-collection';
  if (r.graphics !== null && r.graphics >= AT_LIMIT) return 'graphics';
  if (r.thread !== null && r.thread >= AT_LIMIT) return 'processor';
  return null;
}

/** The slowest the processor ran in the readings where the game kept a core mostly busy: idle ones clock down. */
function clockLow(readings: readonly CheckReading[]): number | null {
  const busy = readings.flatMap((r) =>
    r.clock === null || r.clock === undefined || (r.thread ?? 0) < 50 ? [] : [r.clock],
  );
  return busy.length === 0 ? null : Math.min(...busy);
}

/** One level lower; a player's own mix of settings gets Medium. A fixed test at a smooth frame rate needs none. */
function graphicsFix({ graphicsLevel, fixedTest, readings }: JudgeInput): CheckFix {
  const average = stat(readings.map((r) => r.fps ?? null))?.average ?? 0;
  if (fixedTest === true && average >= SMOOTH_FPS) return null;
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

/** More memory for a game that froze to clean up a full heap, where the computer has it to give. */
function moreMemoryFix(
  { memory }: JudgeInput,
  gameMemory: CheckStat | null,
  freezes: readonly Freeze[],
): CheckFix {
  if (!memory.canSet || memory.gameGb === null || memory.gameGb >= memory.suggestedGb) return null;
  const full = (gameMemory?.peak ?? 0) >= memory.gameGb * 1024 ** 3 * HEAP_FULL;
  return full && freezes.some((freeze) => freeze.cause === 'garbage-collection')
    ? { kind: 'memory', gb: memory.suggestedGb }
    : null;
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

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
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
