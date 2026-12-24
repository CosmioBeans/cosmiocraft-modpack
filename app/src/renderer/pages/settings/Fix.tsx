// The repair rows at the foot of Settings: cleaning up what earlier installs left, the clean reinstall, the
// uninstall and, on macOS and Linux, the removal of the app's own data. Each row shows what it is about to do and
// waits for the player's yes; the work itself is the core's, asked for through the requests in api.ts.
import { useEffect, useState } from 'react';
import styles from './Settings.module.css';
import {
  getReinstallInfo,
  getSettings,
  getUninstallInfo,
  onTaskProgress,
  reinstallPack,
  removeAppData,
  removeLeftovers,
  removeOldGameFolder,
  scanLeftovers,
  showOldGameFolder,
  stopTask,
  uninstallPack,
} from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Confirm } from '../../design/Confirm.tsx';
import { Row } from '../../design/Page.tsx';
import { Status } from '../../design/Status.tsx';
import { Switch } from '../../design/Switch.tsx';
import { Working } from '../../install/InstallView.tsx';
import { useJobs } from '../../jobs/context.ts';
import { Panel } from '../../design/Panel.tsx';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import type {
  ActionProblem,
  CleanupResult,
  LeftoverView,
  Platform,
  ReinstallSummary,
  TaskProgress,
  UninstallSummary,
} from '../../../shared/types.ts';

/** Runs an action that answers with an Outcome, keeping its problem for the screen. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const run = async <T,>(
    action: () => Promise<{ ok: true; value: T } | { ok: false; problem: ActionProblem }>,
  ): Promise<T | null> => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await action();
      if (outcome.ok) return outcome.value;
      setProblem(outcome.problem);
      return null;
    } catch {
      setProblem('unknown');
      return null;
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, run };
}

/** The problem of a row's last action, or nothing. */
function ProblemLine({ problem }: { problem: ActionProblem | null }) {
  if (problem === null) return null;
  return <ProblemNote problem={problem} />;
}

/**
 * Clean up old files. A search lists what earlier installs left, each with its size and its place, ticked where
 * the core judges it safe to remove; the ticked ones are then moved to the Recycle Bin or the Trash. Another game
 * folder may hold worlds, so ticking one shows a warning first.
 */
export function CleanupRow() {
  const t = useTexts();
  const c = t.settings.cleanup;
  const { info } = useAppData();
  const { busy, problem, run } = useAction();
  const [found, setFound] = useState<LeftoverView[] | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<CleanupResult | null>(null);

  const look = async () => {
    setResult(null);
    const items = await run(scanLeftovers);
    if (items === null) return;
    setFound(items);
    setTicked(new Set(items.filter((item) => item.ticked).map((item) => item.id)));
  };

  const remove = async () => {
    const done = await run(() => removeLeftovers([...ticked]));
    if (done === null) return;
    setResult(done);
    setFound(null);
  };

  const folderTicked = found?.some(
    (item) => item.kind === 'other-game-folder' && ticked.has(item.id),
  );

  return (
    <Row
      label={c.name}
      detail={c.about}
      action={
        found === null ? (
          <Button
            size="small"
            disabled={busy}
            onClick={() => {
              void look();
            }}
          >
            {busy ? c.looking : c.look}
          </Button>
        ) : undefined
      }
    >
      {found !== null && found.length === 0 && (
        <Status tone="good" live>
          {c.nothing}
        </Status>
      )}
      {found !== null && found.length > 0 && (
        <div className={styles.found}>
          <Status tone="idle" live>
            {c.found(found.length)}
          </Status>
          <Panel title={c.listTitle} count={found.length} size="short" flush>
            <ul className="panel-rows">
              {found.map((item) => (
                <li key={item.id}>
                  <label className={styles.tick}>
                    <input
                      type="checkbox"
                      checked={ticked.has(item.id)}
                      disabled={busy}
                      onChange={(event) => {
                        const next = new Set(ticked);
                        if (event.target.checked) next.add(item.id);
                        else next.delete(item.id);
                        setTicked(next);
                      }}
                    />
                    <span className={styles.leftoverText}>
                      <span>
                        {c.kinds[item.kind]}: {item.name}
                        {item.size !== null && (
                          <span className={styles.size}> {sizeText(item.size)}</span>
                        )}
                        {item.worlds !== null && (
                          <span className={styles.size}>, {c.worlds(item.worlds)}</span>
                        )}
                      </span>
                      <span className={styles.path}>{item.path}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Panel>
          {folderTicked === true && <Status tone="warning">{c.folderWarning}</Status>}
          <div className={styles.actions}>
            <Button
              disabled={busy || ticked.size === 0}
              onClick={() => {
                void remove();
              }}
            >
              {busy ? c.moving : c.move[info.platform]}
            </Button>
            <Button
              disabled={busy}
              onClick={() => {
                setFound(null);
              }}
            >
              {t.settings.uninstall.cancel}
            </Button>
          </div>
        </div>
      )}
      {result !== null && (
        <>
          <Status tone="good" live>
            {c.removed(result.removed)}
          </Status>
          {result.failed.length > 0 && <Status tone="warning">{c.failed(result.failed)}</Status>}
        </>
      )}
      <ProblemLine problem={problem} />
    </Row>
  );
}

/**
 * Clean reinstall. The core sets the game folder aside, installs the pack fresh and puts worlds, screenshots,
 * settings and keys back; the row asks first, then follows the work step by step, and lists the folders that
 * earlier reinstalls set aside. A game folder that also holds Minecraft's own files can't be set aside.
 */
export function ReinstallRow() {
  const t = useTexts();
  const r = t.settings.reinstall;
  const { info: app, updateSettings, pack } = useAppData();
  const info = useRequest(getReinstallInfo);
  const { busy, problem, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [summary, setSummary] = useState<ReinstallSummary | null>(null);
  const [progress, setProgress] = useState<TaskProgress | null>(null);
  // A reinstall started before the player left this page and came back: the core still runs it.
  const { running } = useJobs();
  const elsewhere = !busy && running?.task === 'reinstall';
  const [followed, setFollowed] = useState(false);
  if (elsewhere !== followed) {
    setFollowed(elsewhere);
    // It ended while the page followed it from the core: show the game as it is now.
    if (!elsewhere) {
      info.reload();
      pack.reload();
      void getSettings().then(updateSettings);
    }
  }
  // The step to show: what this page was told, else what the core says of a reinstall it already runs.
  const shown: TaskProgress | null =
    progress ??
    (running?.task === 'reinstall' && running.step !== null
      ? { ...running, step: running.step }
      : null);

  useEffect(() => onTaskProgress(setProgress), []);

  const go = async () => {
    setProgress(null);
    setSummary(null);
    const done = await run(reinstallPack);
    setAsking(false);
    info.reload();
    if (done === null) return;
    setSummary(done);
    updateSettings(await getSettings());
    pack.reload();
  };

  const state = info.value?.ok === true ? info.value.value : null;
  const oldFolders = state?.oldFolders ?? [];
  const detail =
    state === null || state.state === 'ready'
      ? r.about
      : state.state === 'shared-folder'
        ? r.sharedFolder
        : r.notInstalled;
  const canStart = state?.state === 'ready' && !asking && !busy && !elsewhere;

  return (
    <Row
      label={r.name}
      detail={detail}
      action={
        canStart ? (
          <Button
            size="small"
            onClick={() => {
              setSummary(null);
              setAsking(true);
            }}
          >
            {r.start}
          </Button>
        ) : undefined
      }
    >
      {asking && !busy && (
        <Confirm
          question={r.question}
          confirm={r.confirm}
          cancel={r.cancel}
          busy={busy}
          onConfirm={() => {
            void go();
          }}
          onCancel={() => {
            setAsking(false);
          }}
        />
      )}
      {(busy || elsewhere) && (
        <div className={styles.found} aria-busy="true">
          <Working t={t} progress={shown} fallback={t.install.steps.moving} />
          {shown?.stoppable !== false && (
            <div>
              <Button
                size="small"
                onClick={() => {
                  void stopTask();
                }}
              >
                {r.stop}
              </Button>
            </div>
          )}
        </div>
      )}
      {summary !== null && (
        <>
          <Status tone="good" size="large" live>
            {r.done(summary.version)}
          </Status>
          <p>{r.checkFirst}</p>
        </>
      )}
      <ProblemLine problem={problem} />
      {oldFolders.length > 0 && !busy && (
        <OldFolders folders={oldFolders} platform={app.platform} onRemoved={info.reload} />
      )}
    </Row>
  );
}

/** The game folders earlier clean reinstalls set aside, each with a button that shows it and one that removes it. */
function OldFolders({
  folders,
  platform,
  onRemoved,
}: {
  folders: string[];
  platform: Platform;
  onRemoved: () => void;
}) {
  const t = useTexts();
  const r = t.settings.reinstall;
  const { busy, problem, run } = useAction();
  const [removing, setRemoving] = useState<string | null>(null);

  const remove = async (folder: string) => {
    setRemoving(folder);
    const done = await run(() => removeOldGameFolder(folder));
    setRemoving(null);
    if (done !== null) onRemoved();
  };

  return (
    <div className={styles.found}>
      <p>{r.oldFolders(folders.length)}</p>
      <ul className={styles.leftovers}>
        {folders.map((folder) => (
          <li key={folder} className={styles.oldFolder}>
            <span className={styles.path}>{folder}</span>
            <span className={styles.actions}>
              <Button
                size="small"
                onClick={() => {
                  void showOldGameFolder(folder);
                }}
              >
                {r.show}
              </Button>
              <Button
                size="small"
                disabled={busy}
                onClick={() => {
                  void remove(folder);
                }}
              >
                {removing === folder ? r.removing : r.remove[platform]}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      <ProblemLine problem={problem} />
    </div>
  );
}

/**
 * Uninstall. Removes the pack's mods and its launcher installation, and the game folder too when the player
 * switches that on (only a folder the pack has to itself). Afterwards the row says what stayed and where.
 */
export function UninstallRow() {
  const t = useTexts();
  const u = t.settings.uninstall;
  const { info: app, updateSettings, pack } = useAppData();
  const info = useRequest(getUninstallInfo);
  const { busy, problem, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [folderToo, setFolderToo] = useState(false);
  const [summary, setSummary] = useState<UninstallSummary | null>(null);

  const go = async () => {
    const done = await run(() => uninstallPack(folderToo));
    if (done === null) return;
    setSummary(done);
    setAsking(false);
    // The app has forgotten the game folder: the other screens show it.
    updateSettings(await getSettings());
    pack.reload();
  };

  if (summary !== null) {
    return (
      <Row label={u.name}>
        <Status tone="good" size="large" live>
          {u.done}
        </Status>
        {summary.keptIn !== null && <p>{u.keptIn(summary.keptIn)}</p>}
        {summary.keptIn === null && !summary.gameFolderRemoved && <p>{u.worldsStay}</p>}
        {summary.gameFolderLeft !== null && (
          <Status tone="warning">{u.folderLeft(summary.gameFolderLeft)}</Status>
        )}
        {summary.modsLeftIn !== null && (
          <Status tone="warning">{u.modsLeft(summary.modsLeftIn)}</Status>
        )}
        {summary.setAsideLeft.length > 0 && (
          <Status tone="warning">{u.setAsideLeft(summary.setAsideLeft)}</Status>
        )}
      </Row>
    );
  }

  if (info.value?.installed !== true) {
    return <Row label={u.name} detail={info.value === undefined ? u.about : u.notInstalled} />;
  }

  return (
    <Row
      label={u.name}
      detail={u.about}
      action={
        asking ? undefined : (
          <Button
            size="small"
            onClick={() => {
              setAsking(true);
            }}
          >
            {u.start}
          </Button>
        )
      }
    >
      {asking && (
        <>
          {info.value.ownFolder && (
            <label className={styles.switchLine}>
              <Switch
                label={u.folderToo[app.platform]}
                on={folderToo}
                onChange={setFolderToo}
                disabled={busy}
              />
              <span>{u.folderToo[app.platform]}</span>
            </label>
          )}
          {info.value.setAside > 0 && <p>{u.setAside[app.platform](info.value.setAside)}</p>}
          <Confirm
            question={u.question}
            confirm={busy ? u.working : u.confirm}
            cancel={u.cancel}
            tone="danger"
            busy={busy}
            onConfirm={() => {
              void go();
            }}
            onCancel={() => {
              setAsking(false);
            }}
          />
        </>
      )}
      <ProblemLine problem={problem} />
    </Row>
  );
}

/** macOS and Linux: the app's own data, which deleting the app leaves. The app closes to remove it. */
export function AppDataRow() {
  const t = useTexts().settings.appData;
  const { busy, problem, run } = useAction();
  const [asking, setAsking] = useState(false);
  const [closing, setClosing] = useState(false);

  return (
    <Row
      label={t.name}
      detail={t.about}
      action={
        asking ? undefined : (
          <Button
            size="small"
            onClick={() => {
              setAsking(true);
            }}
          >
            {t.start}
          </Button>
        )
      }
    >
      {asking && (
        <Confirm
          question={t.question}
          confirm={busy || closing ? t.working : t.confirm}
          cancel={t.cancel}
          tone="danger"
          busy={busy || closing}
          onConfirm={() => {
            void run(removeAppData).then((done) => {
              setClosing(done === true);
            });
          }}
          onCancel={() => {
            setAsking(false);
          }}
        />
      )}
      <ProblemLine problem={problem} />
    </Row>
  );
}

/** A size in the unit that reads best: KB, MB, or GB with one decimal. */
function sizeText(bytes: number): string {
  if (bytes < 1024 * 1024) return `${String(Math.max(1, Math.round(bytes / 1024)))} KB`;
  if (bytes < 1024 ** 3) return `${String(Math.round(bytes / 1024 / 1024))} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}
