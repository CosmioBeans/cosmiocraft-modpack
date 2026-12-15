// The long jobs as the screens follow them, kept above the pages: an install, update, repair or change of extras
// carries on, and can be followed, while the player opens other pages, and the sidebar shows whatever job runs.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { JobsContext, type InstallStore, type Jobs } from './context.ts';
import { ASK_EVERY_MS, ASK_OFFLINE_MS, keepAsking } from './keep-asking.ts';
import {
  getRunningTask,
  getSettings,
  onTaskProgress,
  onTaskState,
  prepareInstall,
  runInstall,
} from '../api.ts';
import { useAppData } from '../AppData.ts';
import type { InstallPhase } from '../install/useInstall.ts';
import type { PageId } from '../pages/index.ts';
import type {
  InstallAnswers,
  InstallChoice,
  InstallPreview,
  InstallSummary,
  RunningTask,
  TaskProgress,
} from '../../shared/types.ts';

/** Nothing for the player to decide: no problems, no folder to clear, no new extras. */
function nothingToAsk(preview: InstallPreview): boolean {
  return (
    preview.problems.length === 0 &&
    preview.foreign === 0 &&
    !preview.extraChoices.some((extra) => extra.ask)
  );
}

interface InstallState {
  owner: PageId | null;
  choice: InstallChoice | null;
  phase: InstallPhase;
}

const IDLE: InstallState = { owner: null, choice: null, phase: { name: 'idle' } };

export function JobsProvider({ children }: { children: ReactNode }) {
  const { pack, updateSettings } = useAppData();
  const [running, setRunning] = useState<RunningTask | null>(null);
  const [state, setState] = useState<InstallState>(IDLE);
  const [progress, setProgress] = useState<TaskProgress | null>(null);
  // What each page does when its install is done; a page that isn't open has none.
  const finishers = useRef(new Map<PageId, (summary: InstallSummary) => void>());

  useEffect(() => {
    let live = true;
    void getRunningTask().then((task) => {
      if (live) setRunning(task);
    });
    const stopState = onTaskState(setRunning);
    const stopProgress = onTaskProgress(setProgress);
    return () => {
      live = false;
      stopState();
      stopProgress();
    };
  }, []);

  // A release that comes out while the window is open shows without a restart. Not during a job or while Home asks
  // about an install: what Home says about that install stays as it is until it ends, and then it is asked anyway.
  const { reload } = pack;
  const offline = pack.value?.latestProblem === 'offline';
  const { name: phase } = state.phase;
  const homeInstalls =
    state.owner === 'home' && (phase === 'preparing' || phase === 'preview' || phase === 'running');
  const asks = running === null && !homeInstalls;
  useEffect(
    () => (asks ? keepAsking(reload, offline ? ASK_OFFLINE_MS : ASK_EVERY_MS, window) : undefined),
    [asks, reload, offline],
  );

  const finished = useCallback(
    (owner: PageId, summary: InstallSummary) => {
      const finish = finishers.current.get(owner);
      if (finish !== undefined) {
        finish(summary);
        return;
      }
      // The page that started it is closed: what every page shows is brought up to date here.
      pack.reload();
      void getSettings().then(updateSettings);
    },
    [pack, updateSettings],
  );

  const runPrepared = useCallback(
    (owner: PageId, choice: InstallChoice, preview: InstallPreview, answers: InstallAnswers) => {
      const extrasOnly = choice.kind === 'extras';
      setState({ owner, choice, phase: { name: 'running', preview } });
      setProgress(null);
      runInstall(answers).then(
        (outcome) => {
          if (outcome.ok) {
            setState({
              owner,
              choice,
              phase: { name: 'done', summary: outcome.value, extrasOnly },
            });
            finished(owner, outcome.value);
          } else {
            setState({ owner, choice, phase: { name: 'failed', problem: outcome.problem } });
          }
        },
        () => {
          setState({ owner, choice, phase: { name: 'failed', problem: 'unknown' } });
        },
      );
    },
    [finished],
  );

  const begin = useCallback(
    (owner: PageId, choice: InstallChoice, autoRun: boolean) => {
      setState({ owner, choice, phase: { name: 'preparing' } });
      setProgress(null);
      prepareInstall(choice).then(
        (outcome) => {
          if (!outcome.ok) {
            setState({ owner, choice, phase: { name: 'failed', problem: outcome.problem } });
          } else if (autoRun && nothingToAsk(outcome.value)) {
            runPrepared(owner, choice, outcome.value, {});
          } else {
            setState({ owner, choice, phase: { name: 'preview', preview: outcome.value } });
          }
        },
        () => {
          setState({ owner, choice, phase: { name: 'failed', problem: 'unknown' } });
        },
      );
    },
    [runPrepared],
  );

  const listen = useCallback((owner: PageId, finish: (summary: InstallSummary) => void) => {
    finishers.current.set(owner, finish);
    return () => {
      if (finishers.current.get(owner) === finish) finishers.current.delete(owner);
    };
  }, []);

  const install = useMemo<InstallStore>(
    () => ({
      ...state,
      progress,
      begin,
      run: (answers) => {
        if (state.phase.name === 'preview' && state.owner !== null && state.choice !== null) {
          runPrepared(state.owner, state.choice, state.phase.preview, answers);
        }
      },
      reset: () => {
        setState(IDLE);
      },
      listen,
    }),
    [state, progress, begin, runPrepared, listen],
  );

  const jobs = useMemo<Jobs>(() => ({ running, install }), [running, install]);
  return <JobsContext value={jobs}>{children}</JobsContext>;
}
