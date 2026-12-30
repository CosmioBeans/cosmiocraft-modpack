// The Setup page: the pack's first install on this computer, in three steps (the launcher, the server's address,
// the install). The install is the core's (src/core/install); it goes on when the player leaves the page.
import { useState } from 'react';
import styles from './Setup.module.css';
import { findLaunchers, getSettings, pickGameFolder, adoptExistingInstall } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { InstallView } from '../../install/InstallView.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import type { Texts } from '../../texts/en.ts';
import { useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import { AddressForm } from '../settings/AddressForm.tsx';
import {
  LAUNCHER_IDS,
  type ActionProblem,
  type ExistingInstallView,
  type InstanceLoader,
  type InstanceView,
  type LauncherId,
  type LauncherScan,
  type PackNeeds,
  type Settings,
} from '../../../shared/types.ts';

/** The steps in their order, as the numbered line above the page shows them; one is open at a time. */
type Step = 'launcher' | 'server' | 'install';
const STEPS: readonly Step[] = ['launcher', 'server', 'install'];

/** The launcher's answer: where the pack goes. */
interface Where {
  launcher: LauncherId;
  /** For another launcher: its instance folder. */
  gameDir: string | null;
}

/** The first install: which launcher, the server's address, then the install itself. */
export function Setup() {
  const t = useTexts();
  const { open } = useNavigation();
  const { settings, updateSettings, pack } = useAppData();
  const install = useInstall('setup', () => {
    pack.reload();
    void getSettings().then(updateSettings);
  });
  // An install started here goes on while the player is on other pages; back here, it shows as it is.
  const started = install.choice?.kind === 'install' ? install.choice : null;
  const [step, setStep] = useState<Step>(started === null ? 'launcher' : 'install');
  const [where, setWhere] = useState<Where | null>(
    started === null ? null : { launcher: started.launcher, gameDir: started.gameDir },
  );

  const startInstall = (to: Where) => {
    setStep('install');
    install.begin(
      { kind: 'install', launcher: to.launcher, gameDir: to.gameDir, extras: [] },
      false,
    );
  };

  return (
    <div className={styles.setup}>
      <ol className={styles.steps} aria-label={t.setup.stepsLabel}>
        {STEPS.map((s, i) => (
          <li key={s} className={styles.step} aria-current={s === step ? 'step' : undefined}>
            <span className={styles.stepNumber}>{i + 1}</span>
            {t.setup.steps[s]}
          </li>
        ))}
      </ol>

      {step === 'launcher' && (
        <LauncherStep
          initial={where}
          onContinue={(picked) => {
            setWhere(picked);
            setStep('server');
          }}
          onUsed={(saved) => {
            updateSettings(saved);
            pack.reload();
            open('home');
          }}
        />
      )}

      {step === 'server' && where !== null && (
        <>
          <h1 className={styles.title}>{t.setup.serverTitle}</h1>
          <div className={styles.body}>
            {settings.serverAddress === null ? (
              <>
                <AddressForm
                  initial=""
                  canCancel={false}
                  onDone={() => {
                    startInstall(where);
                  }}
                />
                <div>
                  <Button
                    size="small"
                    onClick={() => {
                      startInstall(where);
                    }}
                  >
                    {t.setup.skip}
                  </Button>
                </div>
                <p className={styles.note}>{t.setup.skipNote}</p>
              </>
            ) : (
              <>
                <p className={styles.lead}>{t.setup.serverSet(settings.serverAddress)}</p>
                <div className={styles.actions}>
                  <Button
                    tone="primary"
                    onClick={() => {
                      startInstall(where);
                    }}
                  >
                    {t.setup.continue}
                  </Button>
                  <Button
                    onClick={() => {
                      setStep('launcher');
                    }}
                  >
                    {t.setup.back}
                  </Button>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {step === 'install' && where !== null && (
        <>
          <h1 className={styles.title}>{t.setup.installTitle}</h1>
          {install.phase.name === 'preview' &&
            install.phase.preview.extraChoices.some((extra) => extra.ask) && (
              <p className={styles.lead}>{t.setup.installLead}</p>
            )}
          <div className={styles.body}>
            <InstallView
              install={install}
              onCancel={() => {
                install.reset();
                setStep('launcher');
              }}
              onRetry={() => {
                startInstall(where);
              }}
            />
            {install.phase.name === 'done' && (
              <>
                <p className={styles.note}>{t.setup.firstStart}</p>
                <div>
                  <Button
                    tone="primary"
                    onClick={() => {
                      open('home');
                    }}
                  >
                    {t.setup.goHome}
                  </Button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * The first step: which launcher the game is started with. The app looks for the ones it knows and starts from the
 * first it finds; another launcher is a folder the player picks, whose NeoForge the app reads if it can. An install
 * the app finds already there can be taken over as it is.
 */
function LauncherStep({
  initial,
  onContinue,
  onUsed,
}: {
  initial: Where | null;
  onContinue: (where: Where) => void;
  /** The player chose the install the app found: its settings now point there. */
  onUsed: (settings: Settings) => void;
}) {
  const t = useTexts();
  const { info } = useAppData();
  const scan = useRequest(findLaunchers);
  const [picked, setPicked] = useState<LauncherId | null>(initial?.launcher ?? null);
  const [folder, setFolder] = useState<string | null>(initial?.gameDir ?? null);
  // What the picked folder's instance says about NeoForge; null when the app can't tell.
  const [loader, setLoader] = useState<InstanceLoader | null>(null);
  const [folderProblem, setFolderProblem] = useState<string | null>(null);
  const found = scan.value;

  if (found === undefined) {
    return (
      <>
        <h1 className={styles.title}>{t.setup.launcherTitle}</h1>
        <div className={styles.body}>
          <Status tone={scan.status === 'failed' ? 'danger' : 'idle'}>
            {scan.status === 'failed' ? t.problems.unknown : t.setup.looking}
          </Status>
        </div>
      </>
    );
  }

  const isThere = (id: LauncherId) => id === 'other' || found[id];
  const noneFound = !found.official && !found.sklauncher;
  // The first launcher found is the answer to start from.
  const choice =
    picked ?? (found.official ? 'official' : found.sklauncher ? 'sklauncher' : 'other');
  const name = t.setup.launchers[choice];
  const canGo = isThere(choice) && (choice !== 'other' || folder !== null);

  const pick = async () => {
    setFolderProblem(null);
    const answer = await pickGameFolder();
    if (answer === null) return;
    if (answer.ok) {
      setFolder(answer.gameDir);
      setLoader(answer.loader);
    } else {
      setFolderProblem(t.setup.folderProblems[answer.problem]);
    }
  };

  const takeFolder = (to: {
    launcher: LauncherId;
    gameDir: string;
    loader: InstanceLoader | null;
  }) => {
    setPicked(to.launcher);
    setFolderProblem(null);
    if (to.launcher === 'other') {
      setFolder(to.gameDir);
      setLoader(to.loader);
    }
  };

  return (
    <>
      <h1 className={styles.title}>{t.setup.launcherTitle}</h1>
      <p className={styles.lead}>{t.setup.launcherLead}</p>
      <div className={styles.body}>
        {info.settingsSetAside !== null && (
          <Status tone="warning">{t.setup.settingsSetAside(info.settingsSetAside)}</Status>
        )}
        {found.existing.found === 'installed' && (
          <Existing existing={found.existing} onUsed={onUsed} />
        )}
        {found.existing.found === 'played' && (
          <Played
            folders={found.existing.folders}
            onPick={(to) => {
              takeFolder({ ...to, loader: null });
            }}
          />
        )}
        {noneFound && (
          <Status tone="warning">
            {t.setup.noneFound.before}
            <ExternalLink href="https://www.minecraft.net/download">
              {t.setup.noneFound.link}
            </ExternalLink>
            {t.setup.noneFound.after}
          </Status>
        )}
        <Choice
          label={t.setup.launcherLabel}
          layout="list"
          value={choice}
          onChange={setPicked}
          options={LAUNCHER_IDS.map((id) => ({
            value: id,
            label: t.setup.launchers[id],
            detail: launcherDetail(t, id, found),
          }))}
        />

        {choice === 'other' && (
          <div className={styles.folder}>
            {folder !== null && <span className={styles.mono}>{t.setup.picked(folder)}</span>}
            <div>
              <Button
                onClick={() => {
                  void pick();
                }}
              >
                {folder === null ? t.setup.pickFolder : t.setup.pickAnother}
              </Button>
            </div>
            {folderProblem !== null && <Status tone="warning">{folderProblem}</Status>}
            {folder !== null && found.needs !== null && (
              <LoaderCheck loader={loader} needs={found.needs} />
            )}
            {found.instances.length > 0 && (
              <Panel title={t.setup.instances} count={found.instances.length} size="short" flush>
                <ul className="panel-rows">
                  {found.instances.map((instance) => (
                    <li key={instance.gameDir} className={styles.instance}>
                      <div className={styles.instanceText}>
                        <span>{instance.name}</span>
                        <span className={styles.instanceDetail}>{instanceDetail(t, instance)}</span>
                      </div>
                      <Button
                        size="small"
                        aria-label={`${t.setup.select}: ${instance.name}`}
                        onClick={() => {
                          takeFolder({ ...instance, launcher: 'other' });
                        }}
                      >
                        {t.setup.select}
                      </Button>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </div>
        )}

        {!isThere(choice) && <Status tone="warning">{t.setup.notThere(name)}</Status>}
        <p className={styles.note}>{t.setup.ownProfile}</p>
        <div className={styles.actions}>
          <Button
            tone="primary"
            size="large"
            disabled={!canGo}
            onClick={() => {
              onContinue({ launcher: choice, gameDir: choice === 'other' ? folder : null });
            }}
          >
            {t.setup.continue}
          </Button>
          {choice === 'other' && folder === null && (
            <span className={styles.note}>{t.setup.needFolder}</span>
          )}
        </div>
      </div>
    </>
  );
}

/** The install the app found: the way to look after it where it is, instead of installing again. */
function Existing({
  existing,
  onUsed,
}: {
  existing: Extract<ExistingInstallView, { found: 'installed' }>;
  onUsed: (settings: Settings) => void;
}) {
  const t = useTexts();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const adopt = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await adoptExistingInstall(existing.gameDir);
      if (outcome.ok) onUsed(outcome.value);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="existing-heading" className={styles.existing}>
      <h2 id="existing-heading" className={styles.existingHeading}>
        {t.setup.existing.installed(existing.version)}
      </h2>
      <span className={styles.mono}>{t.setup.existing.folder(existing.gameDir)}</span>
      <span className={styles.note}>
        {t.setup.existing.launcher(t.setup.launchers[existing.launcher])}
      </span>
      <div className={styles.actions}>
        <Button
          tone="primary"
          disabled={busy}
          onClick={() => {
            void adopt();
          }}
        >
          {t.setup.existing.use}
        </Button>
        <span className={styles.note}>{t.setup.existing.orAgain}</span>
      </div>
      {problem !== null && <ProblemNote problem={problem} />}
    </section>
  );
}

/** Folders the Pack Was Played In, without the pack's record: installing into one keeps what it holds. */
function Played({
  folders,
  onPick,
}: {
  folders: { gameDir: string; launcher: LauncherId }[];
  onPick: (to: { gameDir: string; launcher: LauncherId }) => void;
}) {
  const t = useTexts();
  return (
    <Panel title={t.setup.existing.played} count={folders.length} size="short" flush>
      <p className="panel-note">{t.setup.existing.playedNote}</p>
      <ul className="panel-rows">
        {folders.map((folder) => (
          <li key={folder.gameDir} className={styles.instance}>
            <div className={styles.instanceText}>
              <span className={styles.mono}>{folder.gameDir}</span>
              <span className={styles.instanceDetail}>{t.setup.launchers[folder.launcher]}</span>
            </div>
            <Button
              size="small"
              aria-label={`${t.setup.select}: ${folder.gameDir}`}
              onClick={() => {
                onPick(folder);
              }}
            >
              {t.setup.select}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Whether the picked instance has the NeoForge the pack needs, or what it must have when the app can't tell. */
function LoaderCheck({ loader, needs }: { loader: InstanceLoader | null; needs: PackNeeds }) {
  const t = useTexts();
  const c = t.setup.loader;
  if (loader === null)
    return <p className={styles.note}>{c.needs(needs.neoForge, needs.minecraft)}</p>;
  if (loader.neoForge === needs.neoForge) {
    return <Status tone="good">{c.right(needs.neoForge)}</Status>;
  }
  return (
    <Status tone="warning">
      {loader.neoForge === null
        ? c.missing(needs.neoForge, needs.minecraft)
        : c.wrong(loader.neoForge, needs.neoForge)}
    </Status>
  );
}

/** Which launcher an instance belongs to, and its NeoForge when the launcher says. */
function instanceDetail(t: Texts, instance: InstanceView): string {
  const launcher = t.setup.instanceLaunchers[instance.launcher];
  if (instance.loader === null) return launcher;
  return instance.loader.neoForge === null
    ? t.setup.loader.listNone(launcher)
    : t.setup.loader.listVersion(launcher, instance.loader.neoForge);
}

/** What a launcher's choice says under its name: found, where, or not found. */
function launcherDetail(
  t: ReturnType<typeof useTexts>,
  id: LauncherId,
  found: LauncherScan,
): string {
  switch (id) {
    case 'official':
      return found.official ? t.setup.foundAt(found.minecraftDir) : t.setup.notFound;
    case 'sklauncher':
      return found.sklauncher ? t.setup.found : t.setup.notFound;
    case 'other':
      return t.setup.otherDetail;
  }
}
