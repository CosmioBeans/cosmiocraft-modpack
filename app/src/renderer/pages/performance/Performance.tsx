// The Performance page. Two views: the sessions the pack's CosmioCraft mod recorded while the game was played
// (Sessions.tsx), and the performance check, which records the processor, the graphics card and the memory for some
// minutes and then names what limits the frame rate (Readings.tsx and Result.tsx show what it found).
import { useCallback, useEffect, useState } from 'react';
import styles from './Performance.module.css';
import { ResultView } from './Result.tsx';
import { SessionsView } from './Sessions.tsx';
import { closeCheck, getPerformance, onPerformance, startCheck, stopCheck } from '../../api.ts';
import { Button, PageLink } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Progress } from '../../design/Progress.tsx';
import { Status } from '../../design/Status.tsx';
import { clock, gbNumber, percentText, wholeGb } from '../../format.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import type { Texts } from '../../texts/en.ts';
import {
  CHECK_LENGTHS,
  FIXED_TEST_S,
  type CheckLength,
  type CheckProblem,
  type CheckRecording,
  type CheckSummary,
  type FixedTestResult,
  type PerformanceState,
} from '../../../shared/types.ts';

/** While no check records, the page looks again this often: the game may start or close meanwhile. */
const LOOK_EVERY_MS = 4000;

/** The page's two views: the sessions the pack's CosmioCraft mod recorded, and the performance check. */
type View = 'sessions' | 'check';

/**
 * The page shows one thing at a time, in this order: a check that is recording, a check's result (the one that just
 * finished, or an earlier one opened from the list), else the player's pick of the two views. The core reports every
 * change of a running check; while none runs the page asks again by itself.
 */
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
                <Button size="small" onClick={look}>
                  {t.performance.tryAgain}
                </Button>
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
          checks={state.checks}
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

/** Without an installed pack there is no game to record: a note, and a button to Home, which installs it. */
function NotInstalled() {
  const t = useTexts();
  const { open } = useNavigation();
  return (
    <div className={styles.stack}>
      <Status tone="idle">{t.performance.notInstalled}</Status>
      <div>
        <PageLink
          onClick={() => {
            open('home');
          }}
        >
          {t.nav.home}
        </PageLink>
      </div>
    </div>
  );
}

/**
 * No check is running: the choice between a check during normal play, of a chosen length, and the fixed test, with
 * whether the game is running now, the Start button and the earlier checks.
 */
function ReadyView({ state, onOpen }: { state: PerformanceState; onOpen: (id: string) => void }) {
  const t = useTexts();
  const [kind, setKind] = useState<'play' | 'fixed'>('play');
  const [length, setLength] = useState<CheckLength>(5);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CheckProblem | null>(null);
  const shownProblem = problem ?? state.problem;

  const start = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const answer = await startCheck(kind === 'fixed' ? 'fixed' : length);
      if (!answer.ok) setProblem(answer.problem);
    } catch {
      setProblem('cant-measure');
    } finally {
      setBusy(false);
    }
  };

  const game =
    state.game === 'running'
      ? {
          tone: 'good' as const,
          text: kind === 'fixed' ? t.performance.fixedRunning : t.performance.gameRunning,
        }
      : state.game === 'closed'
        ? { tone: 'idle' as const, text: t.performance.gameClosed }
        : { tone: 'idle' as const, text: t.performance.gameUnknown };

  return (
    <>
      <div className={styles.length}>
        <span className={styles.label}>{t.performance.kind}</span>
        <Choice
          label={t.performance.kind}
          options={[
            { value: 'play', label: t.performance.kinds.play },
            { value: 'fixed', label: t.performance.kinds.fixed },
          ]}
          value={kind}
          onChange={setKind}
        />
      </div>
      <p className={styles.lead}>
        {kind === 'fixed' ? t.performance.fixedLead : t.performance.lead}
      </p>
      {kind === 'play' && (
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
      )}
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

/** The checks kept on this computer, newest first; a row opens that check's result. */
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
                    check.length === 'fixed' ? p.kinds.fixed : p.minutes(check.length),
                    ...(check.test === null ? [] : [testFigures(t, check.test)]),
                    check.graphicsLevel === null
                      ? p.customLevel
                      : p.level(t.extras.levels[check.graphicsLevel]),
                    ...(check.gameMemoryGb === null ? [] : [p.gb(String(check.gameMemoryGb))]),
                  ].join(p.separator)}
                </span>
              </div>
              <Button
                size="small"
                onClick={() => {
                  onOpen(check.id);
                }}
              >
                {p.show}
              </Button>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

/** "87 FPS, 1% low 45 FPS", for a fixed test in the list. */
function testFigures(t: Texts, test: FixedTestResult): string {
  const p = t.performance;
  const average = p.fps(String(Math.round(test.fpsAverage)));
  return test.fpsLow1 === null
    ? average
    : `${average} (${p.sessions.columns.low} ${String(Math.round(test.fpsLow1))})`;
}

/**
 * A check under way: how far it is, the readings as they come in, and Stop. The fixed test waits for the game's
 * window first. Where the pack's CosmioCraft mod sends the game's figures, the rows are the frame rate, the render
 * thread and the Java heap; without it the computer gives the game's busiest thread and its memory, and no frame rate.
 */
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
  const fixed = recording.length === 'fixed';
  const total = recording.length === 'fixed' ? FIXED_TEST_S : recording.length * 60;
  const now = recording.now;
  const mod = recording.source === 'mod';

  return (
    <>
      <div className={styles.progress}>
        <Progress
          label={fixed ? p.kinds.fixed : p.recording}
          value={recording.elapsed / total}
          amount={p.elapsed(clock(recording.elapsed), clock(total))}
        />
      </div>
      {recording.test === 'waiting' ? (
        <div className={styles.game}>
          <Status tone="idle" live>
            {p.fixedWaiting}
          </Status>
        </div>
      ) : (
        <p className={styles.lead}>{fixed ? p.fixedNote : p.recordingNote}</p>
      )}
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
              name={now?.graphicsEstimated === true ? p.graphicsEstimated : p.graphics}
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

/** One reading of a running check, by name: its value, that it is still awaited, or why there is none. */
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
