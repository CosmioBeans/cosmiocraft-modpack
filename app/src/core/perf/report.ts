// A performance check as a plain text file for whoever runs the server: what the check found, what the game and the
// computer were, every freeze and reading, and the game's whole session as the mod wrote it. No names, addresses or
// folders.
import {
  CHECK_INTERVAL_S,
  type CheckConditions,
  type CheckStat,
  type Freeze,
  type PerformanceCheck,
} from '../../shared/types.ts';

const MB = 1024 ** 2;
const UNKNOWN = 'unknown';

/** Local time, as 2026-12-14 20:26:03. */
const at = (ms: number) => new Date(ms).toLocaleString('sv-SE');

const percent = (value: number) => `${String(Math.round(value))}%`;

const gb = (bytes: number) => `${(bytes / 1024 ** 3).toFixed(1)} GB`;

/** A whole number; empty when there is none. */
const whole = (value: number | null | undefined) =>
  value === null || value === undefined ? '' : value.toFixed(0);

const yesNo = (value: boolean | null) => (value === null ? UNKNOWN : value ? 'yes' : 'no');

export interface ReportParts {
  check: PerformanceCheck;
  /** "Windows_NT 10.0.26300" */
  system: string;
  /** The mod's session file without names, when the game still has it. */
  session: string | null;
}

export function reportText({ check, system, session }: ReportParts): string {
  const mod = check.source === 'mod';
  const fixed = check.length === 'fixed';
  const r = check.result;
  return [
    'CosmioCraft performance check',
    '',
    `Started: ${at(check.startedAt)} (the computer's own time)`,
    `Ended: ${at(check.endedAt)}${check.endedEarly ? ', before the chosen length' : ''}`,
    fixed
      ? `Kind: fixed test, one minute, one reading every ${String(CHECK_INTERVAL_S)} seconds`
      : `Chosen length: ${String(check.length)} minutes, one reading every ${String(CHECK_INTERVAL_S)} seconds`,
    `Pack: ${check.packVersion ?? UNKNOWN}`,
    `Graphics level: ${check.graphicsLevel ?? "the player's own settings"}`,
    `Iris shaders installed: ${yesNo(check.shaders)}`,
    `Game memory: ${check.gameMemoryGb === null ? 'set in the launcher' : `${String(check.gameMemoryGb)} GB`}`,
    `Computer: ${system}, ${gb(check.computerMemoryBytes)} memory, ${String(check.cpuCores)} processor threads`,
    ...(check.conditions === undefined ? [] : conditionLines(check.conditions)),
    mod
      ? "Game figures: the pack's CosmioCraft mod (frame rate, render thread, Java heap); computer memory from the computer"
      : 'Game figures: the computer (busiest game thread, game process memory); no frame rate',
    '',
    `Limit: ${r.limit}${r.share === 0 ? '' : ` (${percent(r.share * 100)} of the check)`}`,
    ...resultLines(check, mod),
    ...testLines(check),
    ...(check.otherLevels ?? []).map(
      ({ level, fps, checks }) =>
        `Earlier checks of this computer at the ${level} graphics level: average ${whole(fps)} FPS (${String(checks)})`,
    ),
    ...freezeLines(check.freezes),
    '',
    ...readingLines(check, mod),
    ...(session === null ? [] : ['', "The game's session, from the CosmioCraft mod:", session]),
    '',
  ].join('\n');
}

function conditionLines(c: CheckConditions): string[] {
  const cap =
    c.cap === null
      ? c.capKnown
        ? 'none'
        : UNKNOWN
      : `${whole(c.cap.fps)} FPS, ${c.cap.by === 'vsync' ? 'vertical sync' : "the game's frame rate limit"}`;
  return [
    `Graphics card: ${c.graphicsCard ?? UNKNOWN}${c.graphicsDriver === null ? '' : `, driver ${c.graphicsDriver}`}`,
    ...(c.strongerCard === null ? [] : [`Unused stronger graphics card: ${c.strongerCard}`]),
    ...(c.graphicsMissing === null
      ? []
      : [
          `Graphics card use: not given by the computer (${c.graphicsMissing === 'failed' ? 'reading it failed' : 'it has no figure for this card'})`,
        ]),
    `Render distance: ${distance(c.renderDistance)}, simulation distance: ${distance(c.simulationDistance)}`,
    `Highest frame rate the settings allow: ${cap}`,
    `Shaders on: ${yesNo(c.shaders)}, Distant Horizons: ${yesNo(c.distantHorizons)}`,
    `On battery: ${yesNo(c.onBattery)}`,
  ];
}

function distance(chunks: number | null): string {
  return chunks === null ? UNKNOWN : `${String(chunks)} chunks`;
}

function resultLines(check: PerformanceCheck, mod: boolean): string[] {
  const r = check.result;
  const estimated = check.readings.some((reading) => reading.graphicsEstimated === true);
  const line = (name: string, s: CheckStat | null, show: (v: number) => string) =>
    `${name}: ${s === null ? 'not read on this computer' : `average ${show(s.average)}, peak ${show(s.peak)}`}`;
  const lines: string[] = [];
  if (r.frames !== null && r.frames !== undefined) {
    const { average, lowest, low1, slowestMs } = r.frames;
    lines.push(
      `Frame rate: average ${whole(average)} FPS, lowest 2-second reading ${whole(lowest)} FPS`,
      `Slowest 1% of frames: ${isNumber(low1) ? `${whole(low1)} FPS` : UNKNOWN}`,
      `Slowest frame: ${isNumber(slowestMs) ? `${whole(slowestMs)} ms` : UNKNOWN}`,
    );
  }
  if (r.slow !== null && r.slow !== undefined) {
    lines.push(
      `Slow moments: ${String(r.slow.count)} readings, mostly at its limit: ${r.slow.part ?? 'nothing'}`,
    );
  }
  lines.push(
    line(mod ? 'Render thread' : 'Busiest game thread', r.thread, percent),
    line(
      estimated ? "Graphics card, worked out from the game's frames" : 'Graphics card',
      r.graphics,
      percent,
    ),
    line(mod ? 'Java heap in use' : 'Game memory in use', r.gameMemory, gb),
    line('Computer memory in use', r.computerMemory, gb),
  );
  if (r.memoryLeft !== undefined) lines.push(`Least free computer memory: ${gb(r.memoryLeft)}`);
  if (isNumber(r.pagingPeak)) {
    lines.push(`Most memory read back from the disk: ${(r.pagingPeak / MB).toFixed(1)} MB/s`);
  }
  if (isNumber(r.clockLow)) {
    lines.push(`Lowest processor speed under load: ${percent(r.clockLow)} of its rated speed`);
  }
  if (isNumber(r.videoMemoryPeak)) {
    lines.push(`Most graphics card memory in use: ${gb(r.videoMemoryPeak)}`);
  }
  if (isNumber(r.serverTickPeak)) {
    lines.push(`Slowest average server tick: ${r.serverTickPeak.toFixed(1)} ms`);
  }
  return lines;
}

function testLines({ test, conditions }: PerformanceCheck): string[] {
  if (test === null || test === undefined) return [];
  const size =
    test.window === null
      ? ''
      : `, window ${whole(test.window.width)} x ${whole(test.window.height)}`;
  return [
    `Fixed test: average ${whole(test.fpsAverage)} FPS, slowest 1% ${whole(test.fpsLow1) || UNKNOWN} FPS, slowest frame ${whole(test.msLongest) || UNKNOWN} ms`,
    `Fixed test at: ${test.place === null ? UNKNOWN : test.place.join(', ')} in ${test.dimension ?? UNKNOWN}, render distance ${distance(test.renderDistance)}${size}, shaders ${yesNo(test.shaders ?? conditions?.shaders ?? null)}`,
  ];
}

function freezeLines(freezes: readonly Freeze[] | undefined): string[] {
  if (freezes === undefined) return [];
  if (freezes.length === 0) return ['Freezes: none'];
  return [
    `Freezes: ${String(freezes.length)}`,
    ...freezes.map(
      (f) =>
        `  ${at(f.at)}  ${(f.ms / 1000).toFixed(1)} s  ${f.cause}${f.mod === null ? '' : `, ${f.mod}`}${f.dimension === null ? '' : `, ${f.dimension}`}`,
    ),
  ];
}

function readingLines(check: PerformanceCheck, mod: boolean): string[] {
  const columns = [
    'second',
    mod ? 'render_thread_percent' : 'busiest_thread_percent',
    'graphics_percent',
    mod ? 'java_heap_mb' : 'game_memory_mb',
    'computer_memory_mb',
    'read_from_disk_kb_s',
    'processor_speed_percent',
    ...(mod
      ? [
          'fps',
          'slowest_frame_ms',
          'garbage_collection_ms',
          'processor_percent',
          'graphics_memory_mb',
          'server_tick_ms',
          'not_counted',
        ]
      : []),
  ];
  const mb = (v: number | null | undefined) => (isNumber(v) ? (v / MB).toFixed(0) : '');
  return [
    columns.join(','),
    ...check.readings.map((reading, i) =>
      [
        String((i + 1) * CHECK_INTERVAL_S),
        whole(reading.thread),
        whole(reading.graphics),
        mb(reading.gameMemory),
        mb(reading.computerMemory),
        isNumber(reading.paging) ? (reading.paging / 1024).toFixed(0) : '',
        whole(reading.clock),
        ...(mod
          ? [
              whole(reading.fps),
              whole(reading.slowestMs),
              whole(reading.gcMs),
              whole(reading.processor),
              mb(reading.videoMemory),
              whole(reading.serverTickMs),
              reading.notCounted ?? '',
            ]
          : []),
      ].join(','),
    ),
  ];
}

function isNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined;
}
