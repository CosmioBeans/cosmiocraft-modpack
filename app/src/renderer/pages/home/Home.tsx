import { useCallback } from 'react';
import styles from './Home.module.css';
import { ServerPanel, useServerStatus } from './ServerPanel.tsx';
import { WhatsNew } from './WhatsNew.tsx';
import { checkRelease, getHelp } from '../../api.ts';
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
import type { PackStatus, ReleaseCheck } from '../../../shared/types.ts';

/** The pack on the left, the server on the right. The server's answer also says which pack version it runs. */
export function Home() {
  const { settings } = useAppData();
  const address = settings.serverAddress;
  const server = useServerStatus(address);
  const answer = server.value;
  const serverPack = answer?.state === 'online' && answer.address === address ? answer.pack : null;
  return (
    <div className={styles.home}>
      <PackPanel serverPack={serverPack} />
      <ServerPanel server={server} />
    </div>
  );
}

/** The version the pack's one action installs, and why: the newest release, or the one the server runs. */
interface Target {
  version: string;
  reason: 'newest' | 'server';
}

/** Whether a version is a published release; null until the core has said. */
function useReleaseCheck(version: string | null): ReleaseCheck | null {
  const load = useCallback(
    () => (version === null ? Promise.resolve(null) : checkRelease(version)),
    [version],
  );
  const check = useRequest(load, version);
  return check.status === 'ready' && check.value?.version === version ? check.value : null;
}

function PackPanel({ serverPack }: { serverPack: string | null }) {
  const t = useTexts();
  const { pack } = useAppData();
  const status = pack.value;
  const installedVersion = status?.installed?.version ?? null;
  // The server may run another version than this computer has: an older one, or one newer than the app knows.
  const differs =
    installedVersion !== null && serverPack !== null && serverPack !== installedVersion
      ? serverPack
      : null;
  const release = useReleaseCheck(differs);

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

  const forServer = differs !== null && release?.state === 'published' ? differs : null;
  const target: Target | null =
    forServer !== null
      ? { version: forServer, reason: 'server' }
      : status.state === 'update' && status.latest !== null
        ? { version: status.latest.version, reason: 'newest' }
        : null;

  return (
    <section className={styles.pack}>
      <h1 className={styles.title}>
        {forServer !== null ? t.home.serverTitle : t.home.title[status.state]}
      </h1>
      <p className={styles.lead}>
        {forServer !== null && installedVersion !== null
          ? t.home.serverLead(forServer, installedVersion)
          : lead(t, status)}
      </p>
      {installedVersion !== null && (
        <dl className={styles.versions}>
          <div>
            <dt>{t.home.versions.installed}</dt>
            <dd>{installedVersion}</dd>
          </div>
          {status.latest !== null && (
            <div>
              <dt>{t.home.versions.newest}</dt>
              <dd>{status.latest.version}</dd>
            </div>
          )}
          {serverPack !== null && (
            <div>
              <dt>{t.home.versions.server}</dt>
              <dd>{serverPack}</dd>
            </div>
          )}
        </dl>
      )}
      <PackAction status={status} target={target} onChanged={pack.reload} />
      {differs !== null && release?.state === 'not-published' && (
        <p className={styles.note}>
          <Marker tone="warning" />
          <span>{t.home.serverNotPublished(differs)}</span>
        </p>
      )}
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

/**
 * The one thing to do about the pack: set it up, update it, or install the version the server runs. A ready pack
 * needs nothing here.
 */
function PackAction({
  status,
  target,
  onChanged,
}: {
  status: PackStatus;
  target: Target | null;
  onChanged: () => void;
}) {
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
  if (target === null && install.phase.name !== 'done') return null;
  // Exactly the version this page announces: never another one the core finds meanwhile.
  const update = () => {
    if (target !== null) install.begin({ kind: 'update', version: target.version }, true);
  };
  return (
    <div className={styles.actions}>
      {install.phase.name === 'idle' && target !== null ? (
        <>
          <Button tone="warning" size="large" onClick={update}>
            {target.reason === 'newest' ? t.home.updateNow : t.home.installVersion(target.version)}
          </Button>
          {target.reason === 'server' && (
            <span className={styles.reason}>{t.home.serverReason(target.version)}</span>
          )}
        </>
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
