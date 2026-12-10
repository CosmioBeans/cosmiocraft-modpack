import styles from './Home.module.css';
import { ServerPanel } from './ServerPanel.tsx';
import { WhatsNew } from './WhatsNew.tsx';
import { getHelp } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button, TextButton } from '../../design/Button.tsx';
import { cx } from '../../design/cx.ts';
import { Marker } from '../../design/Marker.tsx';
import { InstallView } from '../../install/InstallView.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import { releaseTroubleText } from '../../texts/release.ts';
import { useRequest } from '../../useRequest.ts';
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
      <PackAction status={status} onChanged={pack.reload} />
      {status.installed !== null && <CrashNotice />}
      {status.latestProblem !== null && (
        <p className={styles.note}>
          <Marker tone="warning" />
          <span>
            {releaseTroubleText(
              {
                problem: status.latestProblem,
                version: status.latest?.version ?? null,
                appMin: status.appMin,
                retryAt: status.retryAt,
              },
              t,
            )}
          </span>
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

/** The one thing to do about the pack: set it up, or update it. A ready pack needs nothing here. */
function PackAction({ status, onChanged }: { status: PackStatus; onChanged: () => void }) {
  const t = useTexts();
  const { open } = useNavigation();
  const install = useInstall('home', onChanged);

  if (status.state === 'not-installed') {
    return (
      <div className={styles.actions}>
        <Button
          tone="primary"
          size="large"
          onClick={() => {
            open('setup');
          }}
        >
          {t.home.setUp}
        </Button>
      </div>
    );
  }
  if (status.state !== 'update' && install.phase.name !== 'done') return null;
  // Exactly the version this page announces: never another one the core finds meanwhile.
  const version = status.latest?.version;
  const update = () => {
    install.begin(version === undefined ? { kind: 'update' } : { kind: 'update', version }, true);
  };
  return (
    <div className={styles.actions}>
      {install.phase.name === 'idle' ? (
        <Button tone="warning" size="large" onClick={update}>
          {t.home.updateNow}
        </Button>
      ) : (
        <InstallView install={install} onCancel={install.reset} onRetry={update} />
      )}
    </div>
  );
}

/** A crash since the last game, with the way to Help, where it is explained. */
function CrashNotice() {
  const t = useTexts();
  const { open } = useNavigation();
  const help = useRequest(getHelp);
  if (help.value?.lastGame?.state !== 'crashed') return null;
  return (
    <p className={styles.note}>
      <Marker tone="danger" />
      <span>{t.home.crashed}</span>
      <TextButton
        onClick={() => {
          open('help');
        }}
      >
        {t.home.seeWhy}
      </TextButton>
    </p>
  );
}
