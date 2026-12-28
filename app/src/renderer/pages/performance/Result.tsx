import { useCallback, useState, type ReactNode } from 'react';
import styles from './Performance.module.css';
import { Readings } from './Readings.tsx';
import { SaveReport } from './SaveReport.tsx';
import { getCheck, saveCheckReport, setGraphics, setMemory } from '../../api.ts';
import { Button } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Marker } from '../../design/Marker.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { decimal, gbNumber, percentText, shareText, wholeGb } from '../../format.ts';
import { LinkedText } from '../../shell/LinkedText.tsx';
import type { Texts } from '../../texts/en.ts';
import { useTexts } from '../../texts/index.tsx';
import { whenText } from '../../texts/time.ts';
import { useRequest } from '../../useRequest.ts';
import {
  CHECK_INTERVAL_S,
  SAME_TEST_PLACE,
  type ActionProblem,
  type CheckSummary,
  type Freeze,
  type FreezeCause,
  type PerformanceCheck,
} from '../../../shared/types.ts';

/** A processor that falls under this share of its rated speed while the game works it is held back. */
const SLOW_CLOCK = 70;
/** A server's tick has 50 ms; a longer one slows the world. */
const FULL_TICK_MS = 50;

/** A finished check: what it found, the change that helps, what else it noticed, and every reading. */
export function ResultView({
  id,
  checks,
  onDone,
}: {
  id: string;
  /** The kept checks, newest first: an earlier fixed test to compare with may be among them. */
  checks: CheckSummary[];
  onDone: () => void;
}) {
  const t = useTexts();
  const load = useCallback(() => getCheck(id), [id]);
  const request = useRequest(load, id);
  const check = request.value;
  const [now] = useState(() => Date.now());
  const [part, setPart] = useState<'found' | 'readings'>('found');

  if (check === undefined || check === null) {
    return (
      <div className={styles.stack}>
        {request.status === 'loading' ? (
          <Status tone="idle">{t.performance.loading}</Status>
        ) : (
          <>
            <Status tone="danger">{t.performance.failed}</Status>
            <div>
              <Button size="small" onClick={onDone}>
                {t.performance.back}
              </Button>
            </div>
          </>
        )}
      </div>
    );
  }

  const { limit } = check.result;
  const found = findings(t, check);
  return (
    <>
      <div className={styles.verdict}>
        <Marker tone={runsWell(check) ? 'good' : 'warning'} />
        <h2 className={styles.verdictTitle}>{t.performance.limits[limit]}</h2>
      </div>
      <p className={styles.why}>{why(t, check, testBefore(check, checks), now)}</p>
      <Fix check={check} onDone={onDone} />
      {found.length > 0 && (
        <div className={styles.parts}>
          <Choice
            label={t.performance.view}
            options={[
              { value: 'found', label: t.performance.found.title },
              { value: 'readings', label: t.performance.readings },
            ]}
            value={part}
            onChange={setPart}
          />
        </div>
      )}
      <div className={styles.readings}>
        {found.length > 0 && part === 'found' ? (
          <Panel
            title={t.performance.found.title}
            count={found.length}
            tools={<SaveReport save={() => saveCheckReport(check.id)} />}
            size="grow"
            flush
          >
            <ul className="panel-rows">
              {found.map((text) => (
                <li key={text}>
                  <Status tone="warning">{text}</Status>
                </li>
              ))}
            </ul>
          </Panel>
        ) : (
          <Readings check={check} />
        )}
      </div>
    </>
  );
}

/**
 * Nothing to change: no part at its limit, the highest frame rate the settings allow, or a fixed test, which always
 * takes some part to its limit, with a smooth frame rate.
 */
function runsWell({ result, test }: PerformanceCheck): boolean {
  const { limit, fix } = result;
  if (limit === 'none' || limit === 'frame-limit') return true;
  return (test ?? null) !== null && fix === null && (limit === 'graphics' || limit === 'processor');
}

const whole = (value: number) => String(Math.round(value));

/** Why the check named what it named, with the figures that show it. */
function why(t: Texts, check: PerformanceCheck, before: CheckSummary | null, now: number): string {
  const w = t.performance.why;
  const r = check.result;
  const share = shareText(t.locale, r.share);
  // With the pack's CosmioCraft mod, the thread is the render thread and the frame rate is known.
  const mod = check.source === 'mod';
  const { test } = check;
  const sentences: string[] = [];
  if (test !== null && test !== undefined) {
    sentences.push(w.fixedTest(whole(test.fpsAverage), whole(test.fpsLow1 ?? test.fpsAverage)));
    if (before !== null && before.test !== null) {
      sentences.push(
        w.fixedBefore(whole(before.test.fpsAverage), whenText(before.startedAt, now, t)),
      );
    }
  } else if (r.frames !== null && r.frames !== undefined) {
    sentences.push(w.frameRate(whole(r.frames.average), whole(r.frames.lowest)));
    const { low1 = null, slowestMs = null } = r.frames;
    if (low1 !== null && slowestMs !== null) {
      sentences.push(w.slowest(whole(low1), whole(slowestMs)));
    }
  }
  const cap = check.conditions?.cap ?? null;
  switch (r.limit) {
    case 'processor':
      sentences.push(mod ? w.renderProcessor(share) : w.processor(share));
      if (r.graphics !== null)
        sentences.push(w.graphicsAverage(percentText(t.locale, r.graphics.average)));
      break;
    case 'graphics':
      sentences.push(w.graphics(share));
      if (r.thread !== null) {
        const average = percentText(t.locale, r.thread.average);
        sentences.push(mod ? w.renderThreadAverage(average) : w.threadAverage(average));
      }
      break;
    case 'processor-or-graphics':
      sentences.push(mod ? w.renderProcessorOrGraphics(share) : w.processorOrGraphics(share));
      break;
    case 'computer-memory':
      // A check can name memory for one freeze while it lasted, with no reading to count.
      if (r.share > 0) sentences.push(w.memory(share));
      else sentences.push(t.performance.freezeWhy.memory);
      break;
    case 'freezes':
      sentences.push(...freezeSentences(t, check.freezes ?? []));
      break;
    case 'frame-limit':
      if (cap !== null) {
        sentences.push((cap.by === 'vsync' ? w.vsync : w.frameLimit)(share, whole(cap.fps)));
      }
      break;
    case 'none':
      sentences.push(check.conditions?.capKnown === true ? w.noneMeasured : w.none);
      break;
  }
  return t.performance.sentences(sentences);
}

function freezeSentences(t: Texts, freezes: readonly Freeze[]): string[] {
  const p = t.performance;
  const { total, longest, cause, mod } = freezeFacts(freezes);
  return [
    p.why.freezes(freezes.length, decimal(t.locale, total), decimal(t.locale, longest)),
    p.freezeWhy[cause],
    ...(mod === null ? [] : [p.freezeMod(mod)]),
  ];
}

/** All freezes together, in seconds, with the cause behind most of that time and the mod it names, if any. */
function freezeFacts(freezes: readonly Freeze[]): {
  total: number;
  longest: number;
  cause: FreezeCause;
  mod: string | null;
} {
  const times = new Map<FreezeCause, number>();
  for (const { cause, ms } of freezes) times.set(cause, (times.get(cause) ?? 0) + ms);
  const cause = [...times].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'game';
  const named = freezes
    .filter((freeze) => freeze.cause === cause && freeze.mod !== null)
    .sort((a, b) => b.ms - a.ms)[0];
  return {
    total: freezes.reduce((sum, freeze) => sum + freeze.ms, 0) / 1000,
    longest: Math.max(0, ...freezes.map((freeze) => freeze.ms)) / 1000,
    cause,
    mod: named?.mod ?? null,
  };
}

/** The fixed test before this one, from the same place. */
function testBefore(check: PerformanceCheck, checks: readonly CheckSummary[]): CheckSummary | null {
  const here = check.test;
  const place = here?.place ?? null;
  if (place === null) return null;
  return (
    checks.find(
      ({ startedAt, test }) =>
        startedAt < check.startedAt &&
        test?.place?.every((v, i) => Math.abs(v - (place[i] ?? 0)) <= SAME_TEST_PLACE) === true &&
        test.dimension === here?.dimension,
    ) ?? null
  );
}

/** What else the check noticed, apart from its result. */
function findings(t: Texts, check: PerformanceCheck): string[] {
  const p = t.performance;
  const f = p.found;
  const r = check.result;
  const c = check.conditions;
  const freezes = check.freezes ?? [];
  const found: string[] = [];
  if (freezes.length > 0 && r.limit !== 'freezes') {
    const { total, cause } = freezeFacts(freezes);
    found.push(f.freezes(freezes.length, decimal(t.locale, total), p.freezeCauses[cause]));
  }
  if (r.slow !== null && r.slow !== undefined) {
    const seconds = r.slow.count * CHECK_INTERVAL_S;
    found.push(
      r.slow.part === null ? f.slow(seconds) : f.slowPart(seconds, f.slowParts[r.slow.part]),
    );
  }
  if (r.memoryLow === true && r.memoryLeft !== undefined) {
    found.push(f.memoryLeft(gbNumber(t.locale, r.memoryLeft)));
  }
  const { graphicsCard = null, strongerCard = null } = c ?? {};
  if (graphicsCard !== null && strongerCard !== null) {
    found.push(f.strongerCard(graphicsCard, strongerCard));
  }
  if (c?.onBattery === true) found.push(f.battery);
  const { clockLow = null, serverTickPeak = null } = r;
  if (clockLow !== null && clockLow < SLOW_CLOCK) {
    found.push(f.clock(percentText(t.locale, clockLow)));
  }
  if (serverTickPeak !== null && serverTickPeak > FULL_TICK_MS) {
    found.push(f.serverTick(whole(serverTickPeak)));
  }
  return found;
}

/** The change that helps, with its button, and the way back to a new check. */
function Fix({ check, onDone }: { check: PerformanceCheck; onDone: () => void }) {
  const t = useTexts();
  const p = t.performance;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const { fix, limit } = check.result;
  const graphicsLimit = limit === 'graphics' || limit === 'processor-or-graphics';

  const act = async (change: () => Promise<{ ok: boolean; problem?: ActionProblem }>) => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await change();
      if (outcome.ok) setDone(true);
      else setProblem(outcome.problem ?? 'unknown');
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  const notes: ReactNode[] = [];
  let button: ReactNode = null;
  if (fix?.kind === 'graphics') {
    notes.push(p.sentences([p.fixLevel[fix.level], p.fixClose]));
    button = (
      <Button
        tone="primary"
        disabled={busy}
        onClick={() => {
          void act(() => setGraphics(fix.level));
        }}
      >
        {p.apply(t.extras.levels[fix.level])}
      </Button>
    );
  } else if (fix?.kind === 'memory') {
    notes.push(
      p.sentences(
        limit === 'freezes'
          ? [p.memoryFull(check.gameMemoryGb ?? fix.gb), p.memoryMore(fix.gb)]
          : [
              p.memoryHas(check.gameMemoryGb ?? fix.gb, wholeGb(check.computerMemoryBytes)),
              p.memoryLeaves(fix.gb),
            ],
      ),
    );
    button = (
      <Button
        tone="primary"
        disabled={busy}
        onClick={() => {
          void act(() => setMemory(fix.gb));
        }}
      >
        {p.giveMemory(fix.gb)}
      </Button>
    );
  } else if (limit === 'computer-memory') {
    notes.push(p.closePrograms);
  } else if ((graphicsLimit || limit === 'processor') && check.graphicsLevel === 'low') {
    notes.push(p.alreadyLow);
  }
  // What the other levels gave on this computer before; the level the result suggests comes first.
  const suggested = fix?.kind === 'graphics' ? fix.level : null;
  const others = [...(check.otherLevels ?? [])].sort(
    (a, b) => Number(b.level === suggested) - Number(a.level === suggested),
  );
  for (const other of others) {
    notes.push(
      p.otherLevel(t.extras.levels[other.level], whole(other.fps), other.checks, other.more),
    );
  }
  if (graphicsLimit && check.shaders) notes.push(<LinkedText key="shaders" parts={p.shaders} />);

  return (
    <div className={styles.fix}>
      {notes.map((note, i) => (
        <p key={i} className={styles.fixNote}>
          {note}
        </p>
      ))}
      <div className={styles.actions}>
        {!done && button}
        <Button onClick={onDone}>{p.newCheck}</Button>
      </div>
      {done && (
        <Status tone="good" live>
          {p.applied}
        </Status>
      )}
      {problem !== null && (
        <div role="alert">
          <Status tone="danger">{t.problems[problem]}</Status>
        </div>
      )}
    </div>
  );
}
