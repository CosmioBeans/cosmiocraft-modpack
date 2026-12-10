// The app's long jobs (installs, updates, repairs) run here, one at a time: two jobs changing the same game folder
// at once could leave it half one and half the other. While a job runs, its progress goes to the screens, which can
// show it on any page (task:state) and ask before the window closes.
import type { Emit } from '../shared/ipc.ts';
import type { RunningTask, TaskKind, TaskProgress, TaskStep } from '../shared/types.ts';

/** What a running job uses to say how far it is. */
export type Report = (step: TaskStep, done?: number | null, total?: number | null) => void;

export class BusyError extends Error {
  override name = 'BusyError';
  readonly running: TaskKind;

  constructor(running: TaskKind) {
    super(`Another job is running: ${running}`);
    this.running = running;
  }
}

export interface Tasks {
  /** The job running now, or null. */
  readonly current: TaskKind | null;
  /** The job running now as the screens show it, or null. */
  readonly state: RunningTask | null;
  /** Runs a job, unless another one is running. */
  run<T>(kind: TaskKind, job: (report: Report, signal: AbortSignal) => Promise<T>): Promise<T>;
  /** Asks the running job to stop at its next safe point. A job past its point of no return runs to the end. */
  stop(): void;
  /** Resolves once no job runs. */
  idle(): Promise<void>;
}

/** The jobs that can stop part way; the others are quick changes that run to the end. */
const STOPPABLE: ReadonlySet<TaskKind> = new Set([
  'install',
  'update',
  'repair',
  'reinstall',
  'extras',
]);

/** Progress is sent at most this often per step, so a fast download doesn't flood the screens. */
const PROGRESS_INTERVAL_MS = 100;

/** The running jobs' ways to say they can no longer stop, by their stop signal. */
const commits = new WeakMap<AbortSignal, () => void>();

/**
 * A job calls this at its point of no return, with the signal it was given: from here on it runs to the end, so the
 * screens no longer offer to stop it.
 */
export function markCommitted(signal: AbortSignal | undefined): void {
  if (signal !== undefined) commits.get(signal)?.();
}

interface Running {
  kind: TaskKind;
  stop: AbortController;
  state: RunningTask;
}

export function createTasks(emit: Emit, now: () => number = Date.now): Tasks {
  let current: Running | null = null;
  let waiting: (() => void)[] = [];

  function show(state: RunningTask | null): void {
    emit('task:state', state);
  }

  return {
    get current() {
      return current?.kind ?? null;
    },

    get state() {
      return current?.state ?? null;
    },

    async run(kind, job) {
      if (current !== null) throw new BusyError(current.kind);
      const stop = new AbortController();
      const running: Running = {
        kind,
        stop,
        state: { task: kind, step: null, done: null, total: null, stoppable: STOPPABLE.has(kind) },
      };
      current = running;
      commits.set(stop.signal, () => {
        if (!running.state.stoppable) return;
        running.state = { ...running.state, stoppable: false };
        show(running.state);
      });
      show(running.state);
      let last: { step: TaskStep; at: number } | null = null;
      const report: Report = (step, done = null, total = null) => {
        const at = now();
        const finished = done !== null && total !== null && done >= total;
        // A new step, or the end of one, is always sent; the counting in between is thinned out.
        if (last?.step === step && !finished && at - last.at < PROGRESS_INTERVAL_MS) return;
        last = { step, at };
        running.state = { ...running.state, step, done, total };
        const progress: TaskProgress = {
          task: kind,
          step,
          done,
          total,
          stoppable: running.state.stoppable,
        };
        emit('task:progress', progress);
        show(running.state);
      };
      try {
        return await job(report, stop.signal);
      } finally {
        current = null;
        commits.delete(stop.signal);
        show(null);
        const done = waiting;
        waiting = [];
        for (const resolve of done) resolve();
      }
    },

    stop() {
      if (current?.state.stoppable === true) current.stop.abort();
    },

    idle() {
      if (current === null) return Promise.resolve();
      return new Promise<void>((resolve) => {
        waiting.push(resolve);
      });
    },
  };
}
