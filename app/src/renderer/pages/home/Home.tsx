// Home: the pack on this computer and the server it is played on. The page announces one version to install and
// installs exactly that one; everything else about the pack is on the other pages.
import { useCallback, useState } from 'react';
import styles from './Home.module.css';
import { offersInstall } from './offer.ts';
import { ServerPanel, useServerStatus } from './ServerPanel.tsx';
import { WhatsNew } from './WhatsNew.tsx';
import { canOpenLauncher, checkRelease, getHelp, getPackChanges, openLauncher } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button, PageLink } from '../../design/Button.tsx';
import { cx } from '../../design/cx.ts';
import { Marker } from '../../design/Marker.tsx';
import { InstallView } from '../../install/InstallView.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import { shownText } from '../../texts/pack-text.ts';
import { releaseTroubleText } from '../../texts/release.ts';
import { useRequest } from '../../useRequest.ts';
import type {
  ActionProblem,
  Language,
  PackChanges,
  PackStatus,
  ReleaseCheck,
} from '../../../shared/types.ts';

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

/**
 * The version the pack's one action installs, and why: the newest release, the one the server runs, or the one
 * before the last update.
 */
interface Target {
  version: string;
  reason: 'newest' | 'server' | 'back';
}

/**
 * Whether a version is a published release; null until the core has said. Asked again with each answer about the
 * pack (`asked`): a server can run a version shortly before its release is out.
 */
function useReleaseCheck(version: string | null, asked: unknown): ReleaseCheck | null {
  const load = useCallback(
    () => (version === null ? Promise.resolve(null) : checkRelease(version)),
    [version],
  );
  const check = useRequest(load, asked);
  return check.value?.version === version ? check.value : null;
}

/**
 * The pack's side of Home: the installed version and what it needs, the one action that brings it to the version to
 * play on, the way back to the version before the last update, and the button that opens the launcher.
 */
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
  const release = useReleaseCheck(differs, status);
  // The way back is offered, then asked for: the player sees what changes before it starts.
  const [goingBack, setGoingBack] = useState(false);
  // Whether the app found the launcher's program; asked again with each answer about the pack.
  const launcher = useRequest(canOpenLauncher, status);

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
      : goingBack && status.back !== null
        ? { version: status.back, reason: 'back' }
        : status.state === 'update' && status.latest !== null
          ? { version: status.latest.version, reason: 'newest' }
          : null;
  const offerBack =
    status.back !== null && status.state === 'ready' && forServer === null && !goingBack;
  // The way into the game is offered only for a pack that needs nothing first.
  const opens = status.state === 'ready' && target === null && launcher.value === true;

  return (
    <section className={styles.pack}>
      <h1 className={styles.title}>
        {forServer !== null ? t.home.serverTitle : t.home.title[status.state]}
      </h1>
      <p className={styles.lead}>
        {forServer !== null && installedVersion !== null
          ? t.home.serverLead(forServer, installedVersion)
          : lead(t, status, opens)}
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
      <PackAction
        status={status}
        target={target}
        onChanged={() => {
          setGoingBack(false);
          pack.reload();
        }}
        onCancel={() => {
          setGoingBack(false);
        }}
      />
      {opens && <OpenLauncher />}
      {target !== null && <Changes version={target.version} />}
      {offerBack && status.back !== null && (
        <div className={styles.back}>
          <Button
            size="small"
            onClick={() => {
              setGoingBack(true);
            }}
          >
            {t.home.back(status.back)}
          </Button>
        </div>
      )}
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

/** The sentence under the pack's name: not installed, an update waits, or ready (with the launcher button or not). */
function lead(t: ReturnType<typeof useTexts>, status: PackStatus, opens: boolean): string {
  const { installed, latest } = status;
  if (installed === null) return t.home.notInstalledLead;
  if (status.state === 'update' && latest !== null) {
    return t.home.updateLead(installed.version, latest.version);
  }
  return opens
    ? t.home.openLead(installed.version, installed.launcher)
    : t.home.readyLead(installed.version, installed.launcher);
}

/**
 * The way into the game: starts the launcher the pack is installed in, with CosmioCraft selected. While the
 * launcher starts, the button waits; a launcher that doesn't start leaves a note that says so.
 */
function OpenLauncher() {
  const t = useTexts();
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const open = async () => {
    setOpening(true);
    setProblem(null);
    try {
      const outcome = await openLauncher();
      if (!outcome.ok) setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setOpening(false);
    }
  };

  return (
    <>
      <div className={styles.actions}>
        <Button
          tone="primary"
          size="large"
          disabled={opening}
          onClick={() => {
            void open();
          }}
        >
          {opening ? t.home.openingLauncher : t.home.openLauncher}
        </Button>
      </div>
      {problem !== null && (
        <p className={styles.note} role="alert">
          <Marker tone="warning" />
          <span>{t.problems[problem]}</span>
        </p>
      )}
    </>
  );
}

/**
 * The one thing to do about the pack: set it up, update it, or install the version the server runs. A ready pack
 * needs nothing here.
 */
function PackAction({
  status,
  target,
  onChanged,
  onCancel,
}: {
  status: PackStatus;
  target: Target | null;
  onChanged: () => void;
  /** Back from the way back, before it started. */
  onCancel: () => void;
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
  const offers = offersInstall(install.phase, target?.version ?? null);
  // Exactly the version this page announces: never another one the core finds meanwhile.
  const update = () => {
    if (target !== null) install.begin({ kind: 'update', version: target.version }, true);
  };
  // After a problem, the same install again, also when the page has another answer about the pack by then.
  const retry = () => {
    if (install.choice === null) update();
    else install.begin(install.choice, true);
  };
  return (
    <>
      {install.phase.name !== 'idle' && (
        <div className={styles.actions}>
          <InstallView install={install} onCancel={install.reset} onRetry={retry} />
        </div>
      )}
      {offers && target !== null && (
        <div className={styles.actions}>
          <Button tone="warning" size="large" onClick={update}>
            {target.reason === 'newest' ? t.home.updateNow : t.home.installVersion(target.version)}
          </Button>
          {target.reason === 'server' && (
            <span className={styles.reason}>{t.home.serverReason(target.version)}</span>
          )}
          {target.reason === 'back' && (
            <>
              <span className={styles.reason}>{t.home.backReason(target.version)}</span>
              <Button onClick={onCancel}>{t.home.cancel}</Button>
            </>
          )}
        </div>
      )}
    </>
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
      <PageLink
        onClick={() => {
          open('help');
        }}
      >
        {t.home.seeWhy}
      </PageLink>
    </p>
  );
}

/** Names listed before "and N more". */
const SHOWN_NAMES = 12;

/** What the target version changes, by name, from the cached data of both versions. */
function Changes({ version }: { version: string }) {
  const t = useTexts();
  const { language } = useAppData();
  const load = useCallback(() => getPackChanges(version), [version]);
  const request = useRequest(load, version);
  const changes = request.status === 'ready' ? (request.value ?? null) : null;
  if (changes?.to !== version) return null;
  const c = t.home.changes;
  const names = (all: string[]) =>
    all.length > SHOWN_NAMES
      ? [...all.slice(0, SHOWN_NAMES), c.more(all.length - SHOWN_NAMES)]
      : all;
  const lines = changeLines(changes, language)
    .filter(([, list]) => list.length > 0)
    .map(([kind, list]) => c[kind](names(list)));
  return (
    <div className={styles.changes}>
      <h2 className={styles.changesHeading}>{c.heading(changes.from, changes.to)}</h2>
      {lines.length === 0 ? (
        <p className={styles.reason}>{c.none}</p>
      ) : (
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The kinds of change between two pack versions, in the order the list shows them. */
type ChangeKind =
  'added' | 'removed' | 'updated' | 'chaptersAdded' | 'chaptersRemoved' | 'keysAdded';

/** What changed, by kind, as names in the player's language. */
function changeLines(changes: PackChanges, language: Language): [ChangeKind, string[]][] {
  return [
    ['added', changes.added],
    ['removed', changes.removed],
    ['updated', changes.updated.map((mod) => mod.name)],
    ['chaptersAdded', changes.chaptersAdded],
    ['chaptersRemoved', changes.chaptersRemoved],
    ['keysAdded', changes.keysAdded.map((label) => shownText(label, language).text)],
  ];
}
