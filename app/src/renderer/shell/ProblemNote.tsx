import { useState } from 'react';
import styles from './ProblemNote.module.css';
import { confirmClosed } from '../api.ts';
import { Button } from '../design/Button.tsx';
import { Status } from '../design/Status.tsx';
import { useTexts } from '../texts/index.tsx';
import type { ActionProblem } from '../../shared/types.ts';

interface ProblemNoteProps {
  problem: ActionProblem;
  /** Runs the action again; for 'cant-tell', after the player says Minecraft is closed. */
  onRetry?: (() => void) | undefined;
  size?: 'normal' | 'large';
}

/**
 * Why an action couldn't be done. When the app can't tell whether Minecraft is running, the player can say that it
 * is closed: the action then runs again, or, without onRetry, the player starts it again.
 */
export function ProblemNote({ problem, onRetry, size = 'normal' }: ProblemNoteProps) {
  const t = useTexts();
  const [confirmed, setConfirmed] = useState(false);
  return (
    <div role="alert" className={styles.note}>
      <Status tone="danger" size={size}>
        {t.problems[problem]}
      </Status>
      {problem === 'cant-tell' &&
        (confirmed ? (
          <Status tone="idle">{t.gameCheck.retryNow}</Status>
        ) : (
          <div>
            <Button
              size="small"
              onClick={() => {
                void confirmClosed().then(() => {
                  if (onRetry === undefined) setConfirmed(true);
                  else onRetry();
                });
              }}
            >
              {t.gameCheck.closed}
            </Button>
          </div>
        ))}
    </div>
  );
}
