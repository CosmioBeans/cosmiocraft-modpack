// An install, update, repair or change of extras as the screens follow it: prepare, maybe ask, run, finish.
import { useEffect, useState } from 'react';
import { onTaskProgress, prepareInstall, runInstall } from '../api.ts';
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
  /** Prepares; with autoRun, goes straight on when there is nothing to ask. */
  begin: (choice: InstallChoice, autoRun: boolean) => void;
  run: (answers: InstallAnswers) => void;
  reset: () => void;
}

/** Nothing for the player to decide: no problems, no folder to clear, no new extras. */
function nothingToAsk(preview: InstallPreview): boolean {
  return (
    preview.problems.length === 0 &&
    preview.foreign === 0 &&
    !preview.extraChoices.some((extra) => extra.ask)
  );
}

export function useInstall(onFinished?: (summary: InstallSummary) => void): Install {
  const [phase, setPhase] = useState<InstallPhase>({ name: 'idle' });
  const [progress, setProgress] = useState<TaskProgress | null>(null);
  const [extrasOnly, setExtrasOnly] = useState(false);

  useEffect(() => onTaskProgress(setProgress), []);

  const run = (preview: InstallPreview, answers: InstallAnswers, onlyExtras: boolean) => {
    setPhase({ name: 'running', preview });
    setProgress(null);
    runInstall(answers).then(
      (outcome) => {
        if (outcome.ok) {
          setPhase({ name: 'done', summary: outcome.value, extrasOnly: onlyExtras });
          onFinished?.(outcome.value);
        } else {
          setPhase({ name: 'failed', problem: outcome.problem });
        }
      },
      () => {
        setPhase({ name: 'failed', problem: 'unknown' });
      },
    );
  };

  const begin = (choice: InstallChoice, autoRun: boolean) => {
    const onlyExtras = choice.kind === 'extras';
    setExtrasOnly(onlyExtras);
    setPhase({ name: 'preparing' });
    setProgress(null);
    prepareInstall(choice).then(
      (outcome) => {
        if (!outcome.ok) {
          setPhase({ name: 'failed', problem: outcome.problem });
        } else if (autoRun && nothingToAsk(outcome.value)) {
          run(outcome.value, {}, onlyExtras);
        } else {
          setPhase({ name: 'preview', preview: outcome.value });
        }
      },
      () => {
        setPhase({ name: 'failed', problem: 'unknown' });
      },
    );
  };

  return {
    phase,
    progress,
    begin,
    run: (answers) => {
      if (phase.name === 'preview') run(phase.preview, answers, extrasOnly);
    },
    reset: () => {
      setPhase({ name: 'idle' });
    },
  };
}
