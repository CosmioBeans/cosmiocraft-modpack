import styles from './Home.module.css';
import { ServerPanel } from './ServerPanel.tsx';
import { WhatsNew } from './WhatsNew.tsx';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { cx } from '../../design/cx.ts';
import { Marker } from '../../design/Marker.tsx';
import { useTexts } from '../../texts/index.tsx';
import type { PackStatus } from '../../../shared/types.ts';

/** The pack on the left, the server on the right. */
export function Home() {
  return (
    <div className={styles.home}>
      <PackPanel />
      <ServerPanel />
    </div>
  );
}

function PackPanel() {
  const t = useTexts();
  const { pack } = useAppData();
  const status = pack.value;

  if (status === undefined) {
    if (pack.status === 'failed') {
      return (
        <section className={styles.pack}>
          <h1 className={styles.title}>{t.home.failed}</h1>
          <p className={styles.lead}>{t.home.failedLead}</p>
          <div className={styles.actions}>
            <Button onClick={pack.reload}>{t.home.tryAgain}</Button>
          </div>
        </section>
      );
    }
    return (
      <section className={styles.pack} aria-busy="true">
        <h1 className={cx(styles.title, styles.pending)}>{t.home.checking}</h1>
      </section>
    );
  }

  return (
    <section className={styles.pack}>
      <h1 className={styles.title}>{t.home.title[status.state]}</h1>
      <p className={styles.lead}>{lead(t, status)}</p>
      {status.latestProblem !== null && (
        <p className={styles.note}>
          <Marker tone="warning" />
          <span>{status.latestProblem === 'offline' ? t.home.offline : t.home.noRelease}</span>
        </p>
      )}
      {status.latest !== null && <WhatsNew release={status.latest} />}
    </section>
  );
}

function lead(t: ReturnType<typeof useTexts>, status: PackStatus): string {
  const { installed, latest } = status;
  if (installed === null) return t.home.notInstalledLead;
  if (status.state === 'update' && latest !== null) {
    return t.home.updateLead(installed.version, latest.version);
  }
  return t.home.readyLead(installed.version, installed.launcher);
}
