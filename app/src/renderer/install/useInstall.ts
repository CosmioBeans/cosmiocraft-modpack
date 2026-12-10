// An install, update, repair or change of extras as a page follows it: prepare, maybe ask, run, finish. The state
// lives above the pages (jobs/Jobs.tsx), so a page the player leaves and opens again finds its install as it is.
import { useEffect, useRef, useState } from 'react';
import { useJobs } from '../jobs/context.ts';
import type { PageId } from '../pages/index.ts';
import type {
  ActionProblem,
  InstallAnswers,
  InstallChoice,
  InstallPreview,
  InstallSummary,
  TaskProgress,
} from '../../shared/types.ts';

export type InstallPhase =
  | { name: 'idle' }
  | { name: 'preparing' }
  | { name: 'preview'; preview: InstallPreview }
  | { name: 'running'; preview: InstallPreview }
  | { name: 'done'; summary: InstallSummary; extrasOnly: boolean }
  | { name: 'failed'; problem: ActionProblem };

export interface Install {
  phase: InstallPhase;
  /** The last progress the core sent, while preparing or running. */
  progress: TaskProgress | null;
  /** What this page's install was asked to do, while it has one. */
  choice: InstallChoice | null;
  /** Prepares; with autoRun, goes straight on when there is nothing to ask. */
  begin: (choice: InstallChoice, autoRun: boolean) => void;
  run: (answers: InstallAnswers) => void;
  reset: () => void;
}

const IDLE: InstallPhase = { name: 'idle' };
const BUSY: InstallPhase = { name: 'failed', problem: 'busy' };

/** The install of the page `owner`; onFinished runs when it is done while the page is open. */
export function useInstall(owner: PageId, onFinished?: (summary: InstallSummary) => void): Install {
  const store = useJobs().install;
  const finish = useRef(onFinished);
  // Another page's install is preparing or running: this page's begin waits for it.
  const [refused, setRefused] = useState(false);
  const { listen } = store;

  useEffect(() => {
    finish.current = onFinished;
  });
  useEffect(
    () =>
      listen(owner, (summary) => {
        finish.current?.(summary);
      }),
    [listen, owner],
  );

  const mine = store.owner === owner;
  const othersBusy = !mine && (store.phase.name === 'preparing' || store.phase.name === 'running');
  return {
    phase: mine ? store.phase : refused ? BUSY : IDLE,
    progress: mine ? store.progress : null,
    choice: mine ? store.choice : null,
    begin: (choice, autoRun) => {
      if (othersBusy) {
        setRefused(true);
        return;
      }
      setRefused(false);
      store.begin(owner, choice, autoRun);
    },
    run: (answers) => {
      if (mine) store.run(answers);
    },
    reset: () => {
      setRefused(false);
      if (mine) store.reset();
    },
  };
}
