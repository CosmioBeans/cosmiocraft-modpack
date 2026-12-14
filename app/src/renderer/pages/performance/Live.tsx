import { useEffect, useState } from 'react';
import styles from './Performance.module.css';
import { Chart } from './Readings.tsx';
import { readLive, stopLive } from '../../api.ts';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { clock, decimal, gbNumber, percentText } from '../../format.ts';
import { useTexts } from '../../texts/index.tsx';
import { placeText } from '../../texts/place.ts';
import { LIVE_WINDOW_S, type LiveLine, type LiveState } from '../../../shared/types.ts';

/** The mod adds a line every 2 s; the page reads at the same pace. */
const LINE_S = 2;
const SLOTS = LIVE_WINDOW_S / LINE_S;
const MB = 1024 ** 2;

/**
 * The running game's figures as they come: the frame rate of the last two minutes, memory, processor and server
 * tick. Nothing shows while the game is closed. The game sends figures only while this is on screen.
 */
export function LiveView() {
  const [state, setState] = useState<LiveState | null>(null);

  useEffect(() => {
    let current = true;
    const read = () => {
      readLive().then(
        (answer) => {
          if (current) setState(answer);
        },
        () => {
          // The next look tries again; the last figures stay meanwhile.
        },
      );
    };
    read();
    const timer = setInterval(read, LINE_S * 1000);
    return () => {
      current = false;
      clearInterval(timer);
      void stopLive();
    };
  }, []);

  if (state?.state !== 'running') return null;
  return (
    <div className={styles.live}>
      <LivePanel lines={state.lines} withoutMod={state.withoutMod} />
    </div>
  );
}

function LivePanel({ lines, withoutMod }: { lines: LiveLine[]; withoutMod: boolean }) {
  const t = useTexts();
  const l = t.performance.live;
  const [at, setAt] = useState<number | null>(null);
  const last = lines.at(-1);

  if (last === undefined) {
    return (
      <Panel title={t.performance.now}>
        <Status tone="idle">{withoutMod ? l.withoutMod : l.waiting}</Status>
      </Panel>
    );
  }

  // One slot per line over the last two minutes, the newest at the right edge; a line without frames is a gap.
  const values: (number | null)[] = Array.from({ length: SLOTS + 1 }, () => null);
  for (const line of lines) {
    const slot = SLOTS - Math.round((last.at - line.at) / (LINE_S * 1000));
    if (slot >= 0 && slot <= SLOTS) values[slot] = line.notCounted === null ? line.fps : null;
  }
  const top = Math.max(60, Math.ceil(Math.max(0, ...values.map((v) => v ?? 0)) / 30) * 30);
  const whole = (v: number) => String(Math.round(v));
  const pointed = at === null ? null : values[at];

  let frames: string;
  if (at !== null && pointed !== null && pointed !== undefined) {
    frames = l.ago(clock((SLOTS - at) * LINE_S), t.performance.fps(whole(pointed)));
  } else if (last.notCounted === null && last.fps !== null) {
    frames =
      last.msLongest === null
        ? t.performance.fps(whole(last.fps))
        : l.slowest(whole(last.fps), whole(last.msLongest));
  } else frames = l.noFrames;

  const figures: { name: string; value: string }[] = [];
  if (last.heapUsedMb !== null) {
    const used = gbNumber(t.locale, last.heapUsedMb * MB);
    figures.push({
      name: l.gameMemory,
      value:
        last.heapMaxMb === null
          ? t.performance.gb(used)
          : t.performance.sessions.gbOf(used, gbNumber(t.locale, last.heapMaxMb * MB)),
    });
  }
  if (last.cpuRenderThread !== null) {
    figures.push({
      name: l.renderThread,
      value: l.ofCore(percentText(t.locale, last.cpuRenderThread)),
    });
  }
  if (last.cpuProcess !== null) {
    figures.push({ name: l.processor, value: l.ofAll(percentText(t.locale, last.cpuProcess)) });
  }
  if (last.serverTickMs !== null) {
    figures.push({
      name: l.serverTick,
      value: t.performance.sessions.ms(decimal(t.locale, last.serverTickMs)),
    });
  }

  return (
    <Panel
      title={t.performance.now}
      count={
        last.phase === null ? undefined : placeText({ phase: last.phase, where: last.where }, t)
      }
      flush
    >
      <div className="panel-rows">
        <div className={styles.reading}>
          <div className={styles.readingText}>
            <span>{t.performance.frameRate}</span>
            <span className={styles.figures}>{frames}</span>
          </div>
          <div className={styles.plot}>
            <Chart values={values} max={top} limit={false} at={at} onPoint={setAt} />
            <div className={styles.axis} aria-hidden="true">
              <span>{t.performance.fps(String(top))}</span>
              <span>{t.performance.fps('0')}</span>
            </div>
          </div>
        </div>
        {figures.length > 0 && (
          <dl className={styles.liveFigures}>
            {figures.map((figure) => (
              <div key={figure.name}>
                <dt>{figure.name}</dt>
                <dd>{figure.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {last.notCounted !== null && <p className="panel-foot">{l.notCounted[last.notCounted]}</p>}
    </Panel>
  );
}
