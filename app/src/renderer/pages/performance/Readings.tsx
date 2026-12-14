import { useState, type PointerEvent } from 'react';
import styles from './Performance.module.css';
import { saveCheckReport, showCheckReport } from '../../api.ts';
import { TextButton } from '../../design/Button.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { clock, gbNumber, percentText, wholeGb } from '../../format.ts';
import { useTexts } from '../../texts/index.tsx';
import {
  CHECK_INTERVAL_S,
  type ActionProblem,
  type CheckReading,
  type CheckStat,
  type PerformanceCheck,
  type SavedReport,
} from '../../../shared/types.ts';

const GB = 1024 ** 3;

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
          },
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
      name: p.graphics,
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
  ];

  const seconds = check.readings.length * CHECK_INTERVAL_S;
  const length = check.endedEarly
    ? p.lengthSeconds(Math.floor(seconds / 60), seconds % 60)
    : p.minutes(check.length);
  const date = new Intl.DateTimeFormat(t.locale, { dateStyle: 'long', timeStyle: 'short' });
  const time = new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' });
  const facts = [
    ...(check.packVersion === null ? [] : [p.pack(check.packVersion)]),
    check.graphicsLevel === null ? p.customLevel : p.level(t.extras.levels[check.graphicsLevel]),
    check.gameMemoryGb === null
      ? p.computerMemoryOnly(wholeGb(check.computerMemoryBytes))
      : p.memoryOf(check.gameMemoryGb, wholeGb(check.computerMemoryBytes)),
    p.threads(check.cpuCores),
    ...(check.endedEarly ? [p.endedEarly] : []),
  ].join(p.separator);

  return (
    <Panel
      title={p.readings}
      count={p.readingsCount(length, CHECK_INTERVAL_S)}
      tools={<SaveReport id={check.id} />}
      size="grow"
      flush
    >
      <div className="panel-rows">
        {series.map((s) => (
          <ReadingRow key={s.name} series={s} />
        ))}
      </div>
      <p className="panel-foot">
        {p.foot(p.span(date.format(check.startedAt), time.format(check.endedAt)), facts)}
      </p>
    </Panel>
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

  let figures: string;
  if (!read || series.stat === null) figures = p.notRead;
  else if (at !== null && pointed !== null && pointed !== undefined) {
    figures = p.at(clock((at + 1) * CHECK_INTERVAL_S), series.show(pointed));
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

function SaveReport({ id }: { id: string }) {
  const t = useTexts();
  const p = t.performance;
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await saveCheckReport(id);
      if (outcome.ok) setSaved(outcome.value);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.save}>
      {saved !== null && (
        <span className={styles.saved} role="status">
          {p.saved[saved.folder]} <span className={styles.fileName}>{saved.fileName}</span>
        </span>
      )}
      {problem !== null && (
        <div role="alert">
          <Status tone="danger">{t.problems[problem]}</Status>
        </div>
      )}
      {saved === null ? (
        <TextButton
          disabled={busy}
          onClick={() => {
            void save();
          }}
        >
          {busy ? p.saving : p.saveReport}
        </TextButton>
      ) : (
        <TextButton
          onClick={() => {
            void showCheckReport();
          }}
        >
          {p.showReport}
        </TextButton>
      )}
    </div>
  );
}
