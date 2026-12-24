import { createContext, use } from 'react';
import type { InstallPhase } from '../install/useInstall.ts';
import type { PageId } from '../pages/index.ts';
import type {
  InstallAnswers,
  InstallChoice,
  InstallSummary,
  RunningTask,
  TaskProgress,
} from '../../shared/types.ts';

/** The one install the screens follow, whichever page started it. */
export interface InstallStore {
  /** The page that started it, or null when there is none. */
  owner: PageId | null;
  choice: InstallChoice | null;
  phase: InstallPhase;
  /** The last progress the core sent, while preparing or running. */
  progress: TaskProgress | null;
  begin: (owner: PageId, choice: InstallChoice, autoRun: boolean) => void;
  run: (answers: InstallAnswers) => void;
  reset: () => void;
  /** What a page does when its install is done, while the page is open. Returns the way to stop listening. */
  listen: (owner: PageId, finish: (summary: InstallSummary) => void) => () => void;
}

export interface Jobs {
  /** The job the core runs now, whoever started it, or null. */
  running: RunningTask | null;
  install: InstallStore;
}

export const JobsContext = createContext<Jobs | null>(null);

/** The jobs as the screens follow them, for anything inside JobsProvider. */
export function useJobs(): Jobs {
  const jobs = use(JobsContext);
  if (jobs === null) throw new Error('useJobs outside JobsProvider');
  return jobs;
}
