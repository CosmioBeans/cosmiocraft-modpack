import { useCallback, useEffect, useState, type ReactNode } from 'react';
import styles from './Performance.module.css';
import { Readings } from './Readings.tsx';
import { SessionsView } from './Sessions.tsx';
import {
  closeCheck,
  getCheck,
  getPerformance,
  onPerformance,
  setGraphics,
  setMemory,
  startCheck,
  stopCheck,
} from '../../api.ts';
import { Button, TextButton } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Marker } from '../../design/Marker.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Progress } from '../../design/Progress.tsx';
import { Status } from '../../design/Status.tsx';
import { clock, gbNumber, percentText, shareText, wholeGb } from '../../format.ts';
import { LinkedText } from '../../shell/LinkedText.tsx';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import type { Texts } from '../../texts/en.ts';
import { useRequest } from '../../useRequest.ts';
import {
  CHECK_LENGTHS,
  type ActionProblem,
  type CheckLength,
  type CheckProblem,
  type CheckRecording,
  type CheckSummary,
  type PerformanceCheck,
  type PerformanceState,
} from '../../../shared/types.ts';

/** While no check records, the page looks again this often: the game may start or close meanwhile. */
const LOOK_EVERY_MS = 4000;

/** The page's two views: the sessions the pack's CosmioCraft mod recorded, and the performance check. */
type View = 'sessions' | 'check';

export function Performance() {
  const t = useTexts();
  const [state, setState] = useState<PerformanceState | null>(null);
  const [failed, setFailed] = useState(false);
  // An earlier check the player opened from the list.
  const [opened, setOpened] = useState<string | null>(null);
  const [view, setView] = useState<View>('sessions');

  const look = useCallback(() => {
    getPerformance().then(
      (answer) => {
        setState(answer);
        setFailed(false);
      },
      () => {
        setFailed(true);
      },
    );
  }, []);

  useEffect(() => {
    look();
    return onPerformance(setState);
  }, [look]);

  const idle = state !== null && state.recording === null;
  useEffect(() => {
    if (!idle) return;
    const timer = setInterval(look, LOOK_EVERY_MS);
    return () => {
      clearInterval(timer);
    };
  }, [idle, look]);

  if (state === null) {
    return (
      <Page title={t.performance.title}>
        <div className={styles.stack}>
          {failed ? (
            <>
              <Status tone="danger">{t.performance.failed}</Status>
              <div>
                <TextButton onClick={look}>{t.performance.tryAgain}</TextButton>
              </div>
            </>
          ) : (
            <Status tone="idle">{t.performance.loading}</Status>
          )}
        </div>
      </Page>
    );
  }

  if (!state.installed) {
    return (
      <Page title={t.performance.title}>
        <NotInstalled />
      </Page>
    );
  }

  if (state.recording !== null) {
    return (
      <Page title={t.performance.title}>
        <RecordingView recording={state.recording} onStopped={setState} />
      </Page>
    );
  }

  const showing = opened ?? state.finished;
  if (showing !== null) {
    return (
      <Page title={t.performance.title} fit>
        <ResultView
          key={showing}
          id={showing}
          onDone={() => {
            setOpened(null);
            if (state.finished !== null) void closeCheck().then(setState);
          }}
        />
      </Page>
    );
  }

  return (
    <Page title={t.performance.title} fit={view === 'sessions'}>
      <div className={styles.views}>
        <Choice
          label={t.performance.view}
          options={[
            { value: 'sessions', label: t.performance.views.sessions },
            { value: 'check', label: t.performance.views.check },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      {view === 'sessions' ? <SessionsView /> : <ReadyView state={state} onOpen={setOpened} />}
    </Page>
  );
}

function NotInstalled() {
  const t = useTexts();
  const { open } = useNavigation();
  return (
    <div className={styles.stack}>
      <Status tone="idle">{t.performance.notInstalled}</Status>
      <div>
        <TextButton
          onClick={() => {
            open('home');
          }}
        >
          {t.nav.home}
        </TextButton>
      </div>
    </div>
  );
}

function ReadyView({ state, onOpen }: { state: PerformanceState; onOpen: (id: string) => void }) {
  const t = useTexts();
  const [length, setLength] = useState<CheckLength>(5);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CheckProblem | null>(null);
  const shownProblem = problem ?? state.problem;

  const start = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const answer = await startCheck(length);
      if (!answer.ok) setProblem(answer.problem);
    } catch {
      setProblem('cant-measure');
    } finally {
      setBusy(false);
    }
  };

  const game =
    state.game === 'running'
      ? { tone: 'good' as const, text: t.performance.gameRunning }
      : state.game === 'closed'
        ? { tone: 'idle' as const, text: t.performance.gameClosed }
        : { tone: 'idle' as const, text: t.performance.gameUnknown };

  return (
    <>
      <p className={styles.lead}>{t.performance.lead}</p>
      <div className={styles.length}>
        <span className={styles.label}>{t.performance.length}</span>
        <Choice
          label={t.performance.length}
          options={CHECK_LENGTHS.map((n) => ({
            value: String(n),
            label: t.performance.minutes(n),
          }))}
          value={String(length)}
          onChange={(value) => {
            setLength(Number(value) as CheckLength);
          }}
        />
      </div>
      <div className={styles.game}>
        <Status tone={game.tone}>{game.text}</Status>
      </div>
      <div className={styles.actions}>
        <Button
          tone="primary"
          size="large"
          disabled={busy || state.game === 'closed'}
          onClick={() => {
            void start();
          }}
        >
          {busy ? t.performance.starting : t.performance.start}
        </Button>
      </div>
      {shownProblem !== null && (
        <div role="alert" className={styles.problem}>
          <Status tone="danger">{t.performance.problems[shownProblem]}</Status>
        </div>
      )}
      {state.checks.length > 0 && <EarlierChecks checks={state.checks} onOpen={onOpen} />}
    </>
  );
}

function EarlierChecks({
  checks,
  onOpen,
}: {
  checks: CheckSummary[];
  onOpen: (id: string) => void;
}) {
  const t = useTexts();
  const p = t.performance;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <div className={styles.earlier}>
      <Panel title={p.earlier} count={checks.length} size="medium" flush>
        <ul className="panel-rows">
          {checks.map((check) => (
            <li key={check.id} className={styles.checkRow}>
              <div className={styles.checkText}>
                <span className={styles.checkLimit}>{p.limits[check.limit]}</span>
                <span className={styles.checkFacts}>
                  {[
                    when.format(check.startedAt),
                    p.minutes(check.length),
                    check.graphicsLevel === null
                      ? p.customLevel
                      : p.level(t.extras.levels[check.graphicsLevel]),
                    ...(check.gameMemoryGb === null ? [] : [p.gb(String(check.gameMemoryGb))]),
                  ].join(p.separator)}
                </span>
              </div>
              <TextButton
                onClick={() => {
                  onOpen(check.id);
                }}
              >
                {p.show}
              </TextButton>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function RecordingView({
  recording,
  onStopped,
}: {
  recording: CheckRecording;
  onStopped: (state: PerformanceState) => void;
}) {
  const t = useTexts();
  const p = t.performance;
  const [stopping, setStopping] = useState(false);
  const total = recording.length * 60;
  const now = recording.now;
  const mod = recording.source === 'mod';

  return (
    <>
      <div className={styles.progress}>
        <Progress
          label={p.recording}
          value={recording.elapsed / total}
          amount={p.elapsed(clock(recording.elapsed), clock(total))}
        />
      </div>
      <p className={styles.lead}>{p.recordingNote}</p>
      <div className={styles.now}>
        <Panel title={p.now} flush>
          <dl className="panel-rows">
            {mod && (
              <NowRow
                name={p.frameRate}
                value={now?.fps ?? null}
                show={(v) => p.fps(String(Math.round(v)))}
                waiting={now === null}
                missing={p.live.noFrames}
              />
            )}
            <NowRow
              name={mod ? p.renderThread : p.thread}
              value={now?.thread ?? null}
              show={(v) => percentText(t.locale, v)}
              waiting={now === null}
            />
            <NowRow
              name={p.graphics}
              value={now?.graphics ?? null}
              show={(v) => percentText(t.locale, v)}
              waiting={now === null}
            />
            <NowRow
              name={mod ? p.javaHeap : p.gameMemory}
              value={now?.gameMemory ?? null}
              show={(v) => p.gb(gbNumber(t.locale, v))}
              waiting={now === null}
            />
            <NowRow
              name={p.computerMemory}
              value={now?.computerMemory ?? null}
              show={(v) =>
                p.gbOf(gbNumber(t.locale, v), String(wholeGb(recording.computerMemoryBytes)))
              }
              waiting={now === null}
            />
          </dl>
        </Panel>
      </div>
      <div className={styles.actions}>
        <Button
          disabled={stopping}
          onClick={() => {
            setStopping(true);
            void stopCheck()
              .then(onStopped)
              .finally(() => {
                setStopping(false);
              });
          }}
        >
          {stopping ? p.stopping : p.stop}
        </Button>
      </div>
    </>
  );
}

function NowRow({
  name,
  value,
  show,
  waiting,
  missing,
}: {
  name: string;
  value: number | null;
  show: (value: number) => string;
  waiting: boolean;
  /** What a reading without a value says; without one, that the computer doesn't report it. */
  missing?: string;
}) {
  const t = useTexts();
  return (
    <div className={styles.nowRow}>
      <dt>{name}</dt>
      <dd className={value === null ? styles.nowMissing : styles.nowValue}>
        {value !== null
          ? show(value)
          : waiting
            ? t.performance.waiting
            : (missing ?? t.performance.notRead)}
      </dd>
    </div>
  );
}

function ResultView({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useTexts();
  const load = useCallback(() => getCheck(id), [id]);
  const request = useRequest(load, id);
  const check = request.value;

  if (check === undefined || check === null) {
    return (
      <div className={styles.stack}>
        {request.status === 'loading' ? (
          <Status tone="idle">{t.performance.loading}</Status>
        ) : (
          <>
            <Status tone="danger">{t.performance.failed}</Status>
            <div>
              <TextButton onClick={onDone}>{t.performance.back}</TextButton>
            </div>
          </>
        )}
      </div>
    );
  }

  const r = check.result;
  return (
    <>
      <div className={styles.verdict}>
        <Marker tone={r.limit === 'none' ? 'good' : 'warning'} />
        <h2 className={styles.verdictTitle}>{t.performance.limits[r.limit]}</h2>
      </div>
      <p className={styles.why}>{why(t, check)}</p>
      <Fix check={check} onDone={onDone} />
      <div className={styles.readings}>
        <Readings check={check} />
      </div>
    </>
  );
}

/** Why the check named what it named, with the figures that show it. */
function why(t: Texts, check: PerformanceCheck): string {
  const w = t.performance.why;
  const r = check.result;
  const share = shareText(t.locale, r.share);
  // With the pack's CosmioCraft mod, the thread is the render thread and the frame rate is known.
  const mod = check.source === 'mod';
  const sentences: string[] = [];
  if (r.frames !== null && r.frames !== undefined) {
    sentences.push(
      w.frameRate(String(Math.round(r.frames.average)), String(Math.round(r.frames.lowest))),
    );
  }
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
      sentences.push(w.memory(share));
      break;
    case 'none':
      sentences.push(w.none);
      break;
  }
  return t.performance.sentences(sentences);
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
      p.sentences([
        p.memoryHas(check.gameMemoryGb ?? fix.gb, wholeGb(check.computerMemoryBytes)),
        p.memoryLeaves(fix.gb),
      ]),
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
  } else if (limit !== 'none') {
    notes.push(p.alreadyLow);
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
        <TextButton onClick={onDone}>{p.newCheck}</TextButton>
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
