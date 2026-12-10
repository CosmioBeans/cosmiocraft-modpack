import { useEffect, useRef, useState } from 'react';
import styles from './Shell.module.css';
import { jobLine } from './JobLine.tsx';
import { closeApp, onCloseAsked } from '../api.ts';
import { Button, TextButton } from '../design/Button.tsx';
import { Status } from '../design/Status.tsx';
import { useJobs } from '../jobs/context.ts';
import { useTexts } from '../texts/index.tsx';

/**
 * The player closed the window while a job runs: stop it and close, close once it is done, or keep the app open.
 * A job past its point of no return can only finish first. The question goes when the job ends.
 */
export function CloseQuestion() {
  const t = useTexts();
  const { running } = useJobs();
  const [asked, setAsked] = useState(false);
  const [closing, setClosing] = useState(false);
  const question = useRef<HTMLDivElement>(null);

  useEffect(
    () =>
      onCloseAsked(() => {
        setAsked(true);
      }),
    [],
  );

  useEffect(() => {
    if (asked) question.current?.focus();
  }, [asked]);

  // The job ended before the player answered: the window closes as usual now, so the question goes.
  if (asked && running === null) {
    setAsked(false);
    setClosing(false);
  }
  if (!asked || running === null) return null;

  const close = (stop: boolean) => {
    setClosing(true);
    void closeApp(stop);
  };

  return (
    <div
      ref={question}
      role="alertdialog"
      aria-labelledby="close-question"
      tabIndex={-1}
      className={styles.closeQuestion}
    >
      <p id="close-question" className={styles.closeText}>
        {running.stoppable
          ? t.jobs.closeStops(jobLine(t, running))
          : t.jobs.closeWaits(jobLine(t, running))}
      </p>
      {closing ? (
        <Status tone="idle">{t.jobs.closing}</Status>
      ) : (
        <div className={styles.closeActions}>
          {running.stoppable && (
            <Button
              tone="danger"
              onClick={() => {
                close(true);
              }}
            >
              {t.jobs.stopAndClose}
            </Button>
          )}
          <Button
            onClick={() => {
              close(false);
            }}
          >
            {t.jobs.closeWhenDone}
          </Button>
          <TextButton
            onClick={() => {
              setAsked(false);
            }}
          >
            {t.jobs.keepOpen}
          </TextButton>
        </div>
      )}
    </div>
  );
}
