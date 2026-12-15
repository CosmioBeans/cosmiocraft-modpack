import { useEffect, useState } from 'react';
import styles from './Sidebar.module.css';
import { checkAppUpdate, getAppUpdate, onAppUpdate, restartToUpdate } from '../api.ts';
import { Button } from '../design/Button.tsx';
import { ExternalLink } from '../design/ExternalLink.tsx';
import { Status } from '../design/Status.tsx';
import { useTexts } from '../texts/index.tsx';
import type { ActionProblem } from '../../shared/types.ts';
import type { AppUpdateState } from '../../shared/update.ts';

/**
 * The app's own update, at the foot of the sidebar: the look the player can ask for, a download as it goes, a
 * version that is ready with the restart that puts it in, and a look that failed with why. Closing the app puts a
 * ready version in too, so the line never insists.
 */
export function AppUpdateLine() {
  const t = useTexts();
  const [update, setUpdate] = useState<AppUpdateState>({ state: 'off' });
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    let live = true;
    void getAppUpdate().then((state) => {
      if (live) setUpdate(state);
    });
    const stop = onAppUpdate(setUpdate);
    return () => {
      live = false;
      stop();
    };
  }, []);

  const restart = async () => {
    setProblem(null);
    setRestarting(true);
    const outcome = await restartToUpdate();
    // On success the app closes; only a refusal comes back.
    if (!outcome.ok) {
      setProblem(outcome.problem);
      setRestarting(false);
    }
  };

  const check = (label: string) => (
    <Button
      size="small"
      onClick={() => {
        void checkAppUpdate().then(setUpdate);
      }}
    >
      {label}
    </Button>
  );

  switch (update.state) {
    case 'off':
      return null;
    case 'idle':
      return <div className={styles.update}>{check(t.appUpdate.check)}</div>;
    case 'checking':
      return (
        <div className={styles.update} role="status">
          <p className={styles.quiet}>{t.appUpdate.checking}</p>
        </div>
      );
    case 'current':
      return (
        <div className={styles.update} role="status">
          <p className={styles.quiet}>{t.appUpdate.current}</p>
          {check(t.appUpdate.checkAgain)}
        </div>
      );
    case 'downloading': {
      const percent =
        update.total === null || update.total <= 0
          ? null
          : Math.min(100, Math.floor((update.done / update.total) * 100));
      return (
        <div className={styles.update} role="status">
          <p>
            {percent === null
              ? t.appUpdate.downloadingAny(update.version)
              : t.appUpdate.downloading(update.version, percent)}
          </p>
        </div>
      );
    }
    case 'ready':
      return (
        <div className={styles.update} role="status">
          <p>{t.appUpdate.ready(update.version)}</p>
          <Button
            size="small"
            disabled={restarting}
            onClick={() => {
              void restart();
            }}
          >
            {t.appUpdate.restart}
          </Button>
          {problem !== null && <Status tone="warning">{t.problems[problem]}</Status>}
        </div>
      );
    case 'manual':
      return (
        <div className={styles.update} role="status">
          <p>{t.appUpdate.out(update.version)}</p>
          <ExternalLink href={update.page}>{t.appUpdate.download}</ExternalLink>
        </div>
      );
    case 'failed':
      return (
        <div className={styles.update} role="status">
          <Status tone="warning">
            {update.problem === 'rate-limited' && update.retryAt !== null
              ? t.appUpdate.limitedUntil(
                  new Intl.DateTimeFormat(t.locale, { timeStyle: 'short' }).format(update.retryAt),
                )
              : t.appUpdate.failed[update.problem]}
          </Status>
          {check(t.appUpdate.checkAgain)}
        </div>
      );
  }
}
