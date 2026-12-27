import { useEffect, useState } from 'react';
import { LiveView } from './Live.tsx';
import styles from './Performance.module.css';
import { getSessions, saveSessionReport, showCheckReport } from '../../api.ts';
import { Button } from '../../design/Button.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { decimal, gbNumber } from '../../format.ts';
import { useTexts } from '../../texts/index.tsx';
import type { Texts } from '../../texts/en.ts';
import { placeText } from '../../texts/place.ts';
import { whenText } from '../../texts/time.ts';
import { useRequest } from '../../useRequest.ts';
import type {
  ActionProblem,
  GameSession,
  RunMedian,
  SavedReport,
  SessionWorld,
  VersionTimes,
} from '../../../shared/types.ts';

/** The sessions are read again this often: a running session's figures change, and a new one may start. */
const READ_EVERY_MS = 10_000;
const MB = 1024 ** 2;

/** The game sessions the pack's CosmioCraft mod recorded, newest first, with their figures side by side. */
export function SessionsView() {
  const t = useTexts();
  const request = useRequest(getSessions);
  const { reload } = request;
  const state = request.value;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
      reload();
    }, READ_EVERY_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reload]);

  if (state === undefined) {
    return (
      <div className={styles.stack}>
        {request.status === 'failed' ? (
          <>
            <Status tone="danger">{t.performance.sessions.failed}</Status>
            <div>
              <Button size="small" onClick={reload}>
                {t.performance.tryAgain}
              </Button>
            </div>
          </>
        ) : (
          <Status tone="idle">{t.performance.loading}</Status>
        )}
      </div>
    );
  }

  if (state.state === 'not-installed') {
    return (
      <div className={styles.stack}>
        <Status tone="idle">{t.performance.notInstalled}</Status>
      </div>
    );
  }

  return (
    <>
      <LiveView />
      <div className={styles.sessions}>
        <SessionList sessions={state.sessions} versions={state.versions} now={now} />
      </div>
    </>
  );
}

function SessionList({
  sessions,
  versions,
  now,
}: {
  sessions: GameSession[];
  versions: VersionTimes[];
  now: number;
}) {
  const t = useTexts();
  const p = t.performance;
  const s = p.sessions;
  // Each row saves its session's report. The panel's head names the file last saved, or what kept it from being
  // saved; `saving` is the session a report is being written for.
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const save = async (id: string) => {
    setSaving(id);
    setProblem(null);
    try {
      const outcome = await saveSessionReport(id);
      if (outcome.ok) setSaved(outcome.value);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setSaving(null);
    }
  };

  return (
    <Panel
      title={s.title}
      count={sessions.length === 0 ? undefined : sessions.length}
      tools={
        problem !== null ? (
          <div role="alert">
            <Status tone="danger">{t.problems[problem]}</Status>
          </div>
        ) : saved !== null ? (
          <div className={styles.save}>
            <span className={styles.saved} role="status">
              {p.saved[saved.folder]} <span className={styles.fileName}>{saved.fileName}</span>
            </span>
            <Button
              size="small"
              onClick={() => {
                void showCheckReport();
              }}
            >
              {p.showReport}
            </Button>
          </div>
        ) : undefined
      }
      size="grow"
      flush
    >
      {sessions.length === 0 ? (
        <p className="panel-empty">{s.empty}</p>
      ) : (
        <>
          <VersionTimesTable versions={versions} />
          <p className="panel-note">{s.note}</p>
          <table className={styles.sessionTable}>
            <thead>
              <tr>
                <th scope="col">{s.columns.session}</th>
                <th scope="col">{s.columns.fps}</th>
                <th scope="col">{s.columns.low}</th>
                <th scope="col">{s.columns.slowest}</th>
                <th scope="col">{s.columns.freezes}</th>
                <th scope="col">{s.columns.memory}</th>
                <th scope="col">{s.columns.join}</th>
                <th scope="col">{s.columns.tick}</th>
                <th scope="col">{s.columns.report}</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  now={now}
                  saving={saving}
                  onSave={(id) => {
                    void save(id);
                  }}
                />
              ))}
            </tbody>
          </table>
        </>
      )}
    </Panel>
  );
}

/**
 * What two pack versions are compared by: the medians of the kept sessions' starts and server joins, each with
 * how many sessions it is of, in columns.
 */
function VersionTimesTable({ versions }: { versions: VersionTimes[] }) {
  const t = useTexts();
  const s = t.performance.sessions;
  if (versions.length === 0) return null;
  const format = new Intl.NumberFormat(t.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  const cells = (time: RunMedian | null, count: (n: number) => string) =>
    time === null ? (
      <td className={styles.sessionNone} colSpan={2}>
        -
      </td>
    ) : (
      <>
        <td className={styles.sessionFigure}>{s.seconds(format.format(time.seconds))}</td>
        <td className={styles.timesCount}>{count(time.count)}</td>
      </>
    );
  return (
    <table className={styles.versionTimes}>
      <thead>
        <tr>
          <th scope="col">{s.times.version}</th>
          <th scope="col" colSpan={2}>
            {s.times.start}
          </th>
          <th scope="col" colSpan={2}>
            {s.times.join}
          </th>
        </tr>
      </thead>
      <tbody>
        {versions.map((times) => (
          <tr key={times.version}>
            <th scope="row">{times.version}</th>
            {cells(times.starts, s.times.starts)}
            {cells(times.joins, s.times.joins)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SessionRow({
  session,
  now,
  saving,
  onSave,
}: {
  session: GameSession;
  now: number;
  /** The session a report is being saved for, from any row: one at a time. */
  saving: string | null;
  onSave: (id: string) => void;
}) {
  const t = useTexts();
  const s = t.performance.sessions;
  // The mod writes the file every 60 s while the game runs.
  const end = session.updated ?? session.started;
  const minutes = Math.max(0, Math.floor((end - session.started) / 60_000));
  const facts = [
    s.length(Math.floor(minutes / 60), minutes % 60),
    ...(session.packVersion === null ? [] : [t.performance.pack(session.packVersion)]),
  ].join(t.performance.separator);
  const counted = session.frames !== null && session.frames.counted > 0 ? session.frames : null;
  const world = joinedWorld(session.worlds);
  const tick = tickWorld(session.worlds)?.serverTick ?? null;
  const memory = session.memory;

  return (
    <tr>
      <th scope="row" className={styles.sessionName}>
        <span className={styles.sessionWhen}>{whenText(session.started, now, t)}</span>
        <span className={styles.sessionFacts}>{facts}</span>
        {session.end === 'running' && <Status tone="good">{s.running}</Status>}
        {session.end === 'stopped' && <Status tone="warning">{stoppedText(t, session)}</Status>}
      </th>
      <Figure
        name={s.columns.fps}
        value={counted?.fpsAverage ?? null}
        show={(v) => String(Math.round(v))}
      />
      <Figure
        name={s.columns.low}
        value={counted?.fpsLow1 ?? null}
        show={(v) => String(Math.round(v))}
      />
      <Figure
        name={s.columns.slowest}
        value={counted?.msLongest ?? null}
        show={(v) =>
          v < 1000 ? s.ms(String(Math.round(v))) : s.seconds(decimal(t.locale, v / 1000))
        }
      />
      <Figure
        name={s.columns.freezes}
        value={session.freezes}
        show={(freezes) => s.freezes(freezes.count, decimal(t.locale, freezes.seconds))}
      />
      <Figure
        name={s.columns.memory}
        value={memory?.heapUsedMbMax ?? null}
        show={(v) => {
          const max = memory?.heapMaxMb ?? null;
          const used = gbNumber(t.locale, v * MB);
          return max === null ? t.performance.gb(used) : s.gbOf(used, gbNumber(t.locale, max * MB));
        }}
      />
      <Figure
        name={s.columns.join}
        value={world?.joinMs ?? null}
        show={(v) => s.seconds(decimal(t.locale, v / 1000))}
      />
      <Figure
        name={s.columns.tick}
        value={tick !== null && tick.reports > 0 ? tick.msAverage : null}
        show={(v) => s.ms(decimal(t.locale, v))}
      />
      <td className={styles.sessionSave} data-name={s.columns.report}>
        <Button
          size="small"
          disabled={saving !== null}
          onClick={() => {
            onSave(session.id);
          }}
        >
          {saving === session.id ? t.performance.saving : s.save}
        </Button>
      </td>
    </tr>
  );
}

/**
 * A figure in its column, or "-" when the session has none. `name` is the column's, which a narrow list shows
 * beside the figure instead of the head row.
 */
function Figure<T>({
  name,
  value,
  show,
}: {
  name: string;
  value: T | null;
  show: (value: T) => string;
}) {
  return value === null ? (
    <td className={styles.sessionNone} data-name={name}>
      -
    </td>
  ) : (
    <td className={styles.sessionFigure} data-name={name}>
      {show(value)}
    </td>
  );
}

/** The world whose join time the list shows: the app's server first, else the first world joined. */
function joinedWorld(worlds: readonly SessionWorld[]): SessionWorld | null {
  const joined = worlds.filter((world) => world.joinMs !== null);
  return joined.find((world) => world.appServer) ?? joined[0] ?? null;
}

/** The server whose tick the list shows: the one that reported the most. */
function tickWorld(worlds: readonly SessionWorld[]): SessionWorld | null {
  let best: SessionWorld | null = null;
  for (const world of worlds) {
    const reports = world.serverTick?.reports ?? 0;
    if (reports > 0 && reports > (best?.serverTick?.reports ?? 0)) best = world;
  }
  return best;
}

function stoppedText(t: Texts, session: GameSession): string {
  const place = session.stoppedAt;
  return place === null
    ? t.performance.sessions.stoppedUnknown
    : t.performance.sessions.stopped(placeText(place, t));
}
