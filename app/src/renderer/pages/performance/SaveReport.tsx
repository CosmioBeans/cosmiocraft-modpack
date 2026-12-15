import { useState } from 'react';
import styles from './Performance.module.css';
import { showCheckReport } from '../../api.ts';
import { Button } from '../../design/Button.tsx';
import { Status } from '../../design/Status.tsx';
import { useTexts } from '../../texts/index.tsx';
import type { ActionProblem, Outcome, SavedReport } from '../../../shared/types.ts';

/** Saves a report as a file to share, then offers to show it in its folder. */
export function SaveReport({
  label,
  save,
}: {
  /** The button's text; without one, "Save report". */
  label?: string;
  save: () => Promise<Outcome<SavedReport>>;
}) {
  const t = useTexts();
  const p = t.performance;
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const start = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await save();
      if (outcome.ok) setSaved(outcome.value);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.save}>
      {saved !== null && (
        <span className={styles.saved} role="status">
          {p.saved[saved.folder]} <span className={styles.fileName}>{saved.fileName}</span>
        </span>
      )}
      {problem !== null && (
        <div role="alert">
          <Status tone="danger">{t.problems[problem]}</Status>
        </div>
      )}
      {saved === null ? (
        <Button
          size="small"
          disabled={busy}
          onClick={() => {
            void start();
          }}
        >
          {busy ? p.saving : (label ?? p.saveReport)}
        </Button>
      ) : (
        <Button
          size="small"
          onClick={() => {
            void showCheckReport();
          }}
        >
          {p.showReport}
        </Button>
      )}
    </div>
  );
}
