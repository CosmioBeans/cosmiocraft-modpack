import { useEffect, useState } from 'react';
import styles from './Sidebar.module.css';
import { getAppUpdate, onAppUpdate, restartToUpdate } from '../api.ts';
import { TextButton } from '../design/Button.tsx';
import { ExternalLink } from '../design/ExternalLink.tsx';
import { Status } from '../design/Status.tsx';
import { useTexts } from '../texts/index.tsx';
import type { ActionProblem } from '../../shared/types.ts';
import type { AppUpdateState } from '../../shared/update.ts';

/**
 * The app's own update, at the foot of the sidebar. A download says nothing; a version that is ready offers the
 * restart that puts it in. Closing the app puts it in too, so the line never insists.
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

  switch (update.state) {
    case 'ready':
      return (
        <div className={styles.update} role="status">
          <p>{t.appUpdate.ready(update.version)}</p>
          <TextButton
            disabled={restarting}
            onClick={() => {
              void restart();
            }}
          >
            {t.appUpdate.restart}
          </TextButton>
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
    case 'off':
    case 'idle':
    case 'downloading':
      return null;
  }
}
