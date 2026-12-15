import { useState, type PointerEvent } from 'react';
import styles from './Performance.module.css';
import { SaveReport } from './SaveReport.tsx';
import { saveCheckReport } from '../../api.ts';
import { Panel } from '../../design/Panel.tsx';
import { clock, decimal, gbNumber, percentText, wholeGb } from '../../format.ts';
import type { Texts } from '../../texts/en.ts';
import { useTexts } from '../../texts/index.tsx';
import {
  CHECK_INTERVAL_S,
  FIXED_TEST_S,
  type CheckReading,
  type CheckStat,
  type Freeze,
  type PerformanceCheck,
} from '../../../shared/types.ts';

const GB = 1024 ** 3;
const MB = 1024 ** 2;
/** Less than this read back from the disk each second is the system's everyday housekeeping. */
const WORTH_SHOWING_MB = 1;

interface Series {
  name: string;
  values: (number | null)[];
  stat: CheckStat | null;
  /** The chart's top: 100 for percentages, a whole number of GB for memory. */
  max: number;
  show: (value: number) => string;
  /** The scale's labels: zero, then the chart's top. */
  axis: [string, string];
  /** The part the check named: its line is drawn in amber. */
  limit: boolean;
  /** The figures beside the chart when nothing is pointed at; null: the average and peak. */
  summary: string | null;
  /** What a moment without a value says; null: nothing, and the figures stay. */
  gap?: (index: number) => string | null;
  /** What the row says when no moment has a value. */
  missing?: string;
}

/** Every reading of a check as a small chart each, the named part's in amber, with the report to save. */
export function Readings({ check }: { check: PerformanceCheck }) {
  const t = useTexts();
  const p = t.performance;
  const pick = (get: (r: CheckReading) => number | null) => check.readings.map(get);
  const { limit } = check.result;
  const percent = (v: number) => percentText(t.locale, v);
  const gb = (v: number) => p.gb(gbNumber(t.locale, v));
  const percentAxis: [string, string] = [percent(0), percent(100)];
  const gameTop = Math.max(
    Math.ceil((check.result.gameMemory?.peak ?? 0) / GB),
    check.gameMemoryGb ?? 0,
    1,
  );
  const computerTop = Math.max(1, wholeGb(check.computerMemoryBytes));
  // With the pack's CosmioCraft mod, the check has the frame rate, the render thread and the Java heap.
  const mod = check.source === 'mod';
  const fps = pick((r) => r.fps ?? null);
  const fpsTop = Math.max(60, Math.ceil(Math.max(0, ...fps.map((v) => v ?? 0)) / 30) * 30);
  const showFps = (v: number) => p.fps(String(Math.round(v)));
  const frames = check.result.frames ?? null;

  const pagingTop = Math.ceil(Math.max(0, ...check.readings.map((r) => r.paging ?? 0)) / MB);
  const showMb = (v: number) => p.mbPerSecond(decimal(t.locale, v));
  // The speed comes with every fourth reading: each one stands until the next.
  const clocks = held(pick((r) => r.clock ?? null));
  const clockTop = Math.max(100, Math.ceil(Math.max(0, ...clocks.map((v) => v ?? 0)) / 20) * 20);

  const series: Series[] = [
    ...(mod
      ? [
          {
            name: p.frameRate,
            values: fps,
            stat: frames === null ? null : { average: frames.average, peak: frames.lowest },
            max: fpsTop,
            show: showFps,
            axis: [showFps(0), showFps(fpsTop)] satisfies [string, string],
            limit: false,
            summary:
              frames === null ? null : p.fpsRange(showFps(frames.average), showFps(frames.lowest)),
            gap: (i) => {
              const reading = check.readings[i];
              // Checks from before the mod gave its reasons have none to show.
              if (reading?.notCounted === undefined) return null;
              return reading.notCounted === null ? p.noFigures : p.gaps[reading.notCounted];
            },
          } satisfies Series,
        ]
      : []),
    {
      name: mod ? p.renderThread : p.thread,
      values: pick((r) => r.thread),
      stat: check.result.thread,
      max: 100,
      show: percent,
      axis: percentAxis,
      limit: limit === 'processor' || limit === 'processor-or-graphics',
      summary: null,
    },
    {
      name: check.readings.some((r) => r.graphicsEstimated === true)
        ? p.graphicsEstimated
        : p.graphics,
      missing: check.conditions?.graphicsMissing === 'failed' ? p.readFailed : p.notRead,
      values: pick((r) => r.graphics),
      stat: check.result.graphics,
      max: 100,
      show: percent,
      axis: percentAxis,
      limit: limit === 'graphics',
      summary: null,
    },
    {
      name: mod ? p.javaHeap : p.gameMemory,
      values: pick((r) => (r.gameMemory === null ? null : r.gameMemory / GB)),
      stat: scaled(check.result.gameMemory),
      max: gameTop,
      show: (v) => gb(v * GB),
      axis: [p.gb('0'), p.gb(String(gameTop))],
      limit: false,
      summary: null,
    },
    {
      name: p.computerMemory,
      values: pick((r) => r.computerMemory / GB),
      stat: scaled(check.result.computerMemory),
      max: computerTop,
      show: (v) => gb(v * GB),
      axis: [p.gb('0'), p.gb(String(computerTop))],
      limit: limit === 'computer-memory',
      summary: null,
    },
    ...(pagingTop < WORTH_SHOWING_MB
      ? []
      : [
          {
            name: p.diskReads,
            values: pick((r) => (isNumber(r.paging) ? r.paging / MB : null)),
            stat: statOf(pick((r) => (isNumber(r.paging) ? r.paging / MB : null))),
            max: pagingTop,
            show: showMb,
            axis: [showMb(0), showMb(pagingTop)] satisfies [string, string],
            limit: limit === 'computer-memory',
            summary: null,
          },
        ]),
    ...(clocks.every((v) => v === null)
      ? []
      : [
          {
            name: p.clock,
            values: clocks,
            stat: statOf(clocks),
            max: clockTop,
            show: percent,
            axis: [percent(0), percent(clockTop)] satisfies [string, string],
            limit: false,
            summary: null,
          },
        ]),
  ];

  const seconds = check.readings.length * CHECK_INTERVAL_S;
  const length = check.endedEarly
    ? p.lengthSeconds(Math.floor(seconds / 60), seconds % 60)
    : p.minutes(check.length === 'fixed' ? FIXED_TEST_S / 60 : check.length);
  const date = new Intl.DateTimeFormat(t.locale, { dateStyle: 'long', timeStyle: 'short' });
  const time = new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' });
  const facts = [
    ...(check.packVersion === null ? [] : [p.pack(check.packVersion)]),
    check.graphicsLevel === null ? p.customLevel : p.level(t.extras.levels[check.graphicsLevel]),
    check.gameMemoryGb === null
      ? p.computerMemoryOnly(wholeGb(check.computerMemoryBytes))
      : p.memoryOf(check.gameMemoryGb, wholeGb(check.computerMemoryBytes)),
    p.threads(check.cpuCores),
    ...conditionFacts(t, check),
    ...(check.endedEarly ? [p.endedEarly] : []),
  ].join(p.separator);

  return (
    <Panel
      title={p.readings}
      count={p.readingsCount(length, CHECK_INTERVAL_S)}
      tools={<SaveReport save={() => saveCheckReport(check.id)} />}
      size="grow"
      flush
    >
      <div className="panel-rows">
        {check.freezes !== undefined && <FreezeRow freezes={check.freezes} />}
        {series.map((s) => (
          <ReadingRow key={s.name} series={s} />
        ))}
      </div>
      <p className="panel-foot">
        {/* "8:26 p. m." brings its own period. */}
        {p.foot(
          p.span(date.format(check.startedAt), time.format(check.endedAt)).replace(/\.$/, ''),
          facts,
        )}
      </p>
    </Panel>
  );
}

function isNumber(value: number | null | undefined): value is number {
  return value !== null && value !== undefined;
}

/** The game's settings and the computer's parts that change the frame rate. */
function conditionFacts(t: Texts, { conditions: c }: PerformanceCheck): string[] {
  if (c === undefined) return [];
  const p = t.performance;
  return [
    ...(c.graphicsCard === null ? [] : [c.graphicsCard]),
    ...(c.renderDistance === null ? [] : [p.renderDistance(c.renderDistance)]),
    ...(c.cap !== null
      ? [p.cap[c.cap.by](String(Math.round(c.cap.fps)))]
      : c.capKnown
        ? [p.noCap]
        : []),
    ...(c.shaders === true ? [p.shadersOn] : []),
  ];
}

/** Each value stands until the next one; the moments before the first have none. */
function held(values: (number | null)[]): (number | null)[] {
  let last: number | null = null;
  return values.map((value) => (last = value ?? last));
}

function statOf(values: (number | null)[]): CheckStat | null {
  const read = values.filter((v) => v !== null);
  if (read.length === 0) return null;
  return { average: read.reduce((sum, v) => sum + v, 0) / read.length, peak: Math.max(...read) };
}

/** The moments the picture stood still: when, how long, what held it and the mod the game was busy with. */
function FreezeRow({ freezes }: { freezes: Freeze[] }) {
  const t = useTexts();
  const p = t.performance;
  const time = new Intl.DateTimeFormat(t.locale, { timeStyle: 'medium' });
  const seconds = freezes.reduce((sum, freeze) => sum + freeze.ms, 0) / 1000;
  return (
    <div className={styles.reading}>
      <div className={styles.readingText}>
        <span>{p.freezes}</span>
        <span className={styles.figures}>
          {freezes.length === 0
            ? p.noFreezes
            : p.freezesTotal(freezes.length, decimal(t.locale, seconds))}
        </span>
      </div>
      {freezes.length > 0 && (
        <ul className={styles.freezes}>
          {freezes.map((freeze, i) => (
            <li key={i}>
              <span className={styles.freezeTime}>{time.format(freeze.at)}</span>
              <span className={styles.freezeTime}>
                {p.freezeLength(decimal(t.locale, freeze.ms / 1000))}
              </span>
              <span>
                {[p.freezeCauses[freeze.cause], ...(freeze.mod === null ? [] : [freeze.mod])].join(
                  p.separator,
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function scaled(stat: CheckStat | null): CheckStat | null {
  return stat === null ? null : { average: stat.average / GB, peak: stat.peak / GB };
}

/** One reading: its name and figures, then its chart. Pointing at the chart reads the value at that moment. */
function ReadingRow({ series }: { series: Series }) {
  const t = useTexts();
  const p = t.performance;
  const [at, setAt] = useState<number | null>(null);
  const pointed = at === null ? null : series.values[at];
  const read = series.values.some((v) => v !== null);

  const moment =
    at === null
      ? null
      : pointed !== null && pointed !== undefined
        ? series.show(pointed)
        : (series.gap?.(at) ?? null);

  let figures: string;
  if (!read || series.stat === null) figures = series.missing ?? p.notRead;
  else if (at !== null && moment !== null) {
    figures = p.at(clock((at + 1) * CHECK_INTERVAL_S), moment);
  } else {
    figures =
      series.summary ?? p.average(series.show(series.stat.average), series.show(series.stat.peak));
  }

  return (
    <div className={styles.reading}>
      <div className={styles.readingText}>
        <span>{series.name}</span>
        <span className={styles.figures}>{figures}</span>
      </div>
      {read && (
        <div className={styles.plot}>
          <Chart
            values={series.values}
            max={series.max}
            limit={series.limit}
            at={at}
            onPoint={setAt}
          />
          <div className={styles.axis} aria-hidden="true">
            <span>{series.axis[1]}</span>
            <span>{series.axis[0]}</span>
          </div>
        </div>
      )}
    </div>
  );
}

const WIDTH = 600;
const HEIGHT = 64;
const TOP = 4;
const BOTTOM = 60;

/** A line of readings over time, with a hairline at the moment pointed at. Gaps stay gaps. */
export function Chart({
  values,
  max,
  limit,
  at,
  onPoint,
}: {
  values: (number | null)[];
  max: number;
  limit: boolean;
  at: number | null;
  onPoint: (index: number | null) => void;
}) {
  const last = Math.max(1, values.length - 1);
  const x = (i: number) => (i / last) * WIDTH;
  const y = (v: number) => BOTTOM - (Math.min(max, Math.max(0, v)) / max) * (BOTTOM - TOP);
  const lines: string[] = [];
  let current: string[] = [];
  values.forEach((v, i) => {
    if (v === null) {
      if (current.length > 0) lines.push(current.join(' '));
      current = [];
    } else {
      current.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    }
  });
  if (current.length > 0) lines.push(current.join(' '));

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (event.clientX - box.left) / Math.max(1, box.width);
    onPoint(Math.min(values.length - 1, Math.max(0, Math.round(share * last))));
  };

  return (
    <svg
      className={styles.chart}
      viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      onPointerMove={point}
      onPointerLeave={() => {
        onPoint(null);
      }}
    >
      <line className={styles.frameLine} x1="0" y1={TOP} x2={WIDTH} y2={TOP} />
      <line className={styles.frameLine} x1="0" y1={BOTTOM} x2={WIDTH} y2={BOTTOM} />
      {lines.map((points, i) =>
        points.includes(' ') ? (
          <polyline key={i} className={limit ? styles.lineLimit : styles.line} points={points} />
        ) : (
          <circle
            key={i}
            className={limit ? styles.dotLimit : styles.dot}
            cx={points.split(',')[0]}
            cy={points.split(',')[1]}
            r="2"
          />
        ),
      )}
      {at !== null && <line className={styles.hair} x1={x(at)} y1={TOP} x2={x(at)} y2={BOTTOM} />}
    </svg>
  );
}
