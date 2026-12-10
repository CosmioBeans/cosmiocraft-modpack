import { useState } from 'react';
import styles from './Setup.module.css';
import { findLaunchers, getSettings, pickGameFolder } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button, TextButton } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Status } from '../../design/Status.tsx';
import { InstallView } from '../../install/InstallView.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import { AddressForm } from '../home/ServerPanel.tsx';
import { LAUNCHER_IDS, type LauncherId, type LauncherScan } from '../../../shared/types.ts';

type Step = 'launcher' | 'server' | 'install';
const STEPS: readonly Step[] = ['launcher', 'server', 'install'];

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
                  <TextButton
                    onClick={() => {
                      startInstall(where);
                    }}
                  >
                    {t.setup.skip}
                  </TextButton>
                </div>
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
                  <TextButton
                    onClick={() => {
                      setStep('launcher');
                    }}
                  >
                    {t.setup.back}
                  </TextButton>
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
            )}
          </div>
        </>
      )}
    </div>
  );
}

function LauncherStep({
  initial,
  onContinue,
}: {
  initial: Where | null;
  onContinue: (where: Where) => void;
}) {
  const t = useTexts();
  const scan = useRequest(findLaunchers);
  const [picked, setPicked] = useState<LauncherId | null>(initial?.launcher ?? null);
  const [folder, setFolder] = useState<string | null>(initial?.gameDir ?? null);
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
    if (answer.ok) setFolder(answer.gameDir);
    else setFolderProblem(t.setup.folderProblems[answer.problem]);
  };

  return (
    <>
      <h1 className={styles.title}>{t.setup.launcherTitle}</h1>
      <p className={styles.lead}>{t.setup.launcherLead}</p>
      <div className={styles.body}>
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
            {found.instances.length > 0 && (
              <>
                <p className={styles.note}>{t.setup.instances}</p>
                <ul className={styles.instances}>
                  {found.instances.map((instance) => (
                    <li key={instance.gameDir}>
                      <TextButton
                        onClick={() => {
                          setFolder(instance.gameDir);
                          setFolderProblem(null);
                        }}
                      >
                        {instance.name}
                      </TextButton>
                    </li>
                  ))}
                </ul>
              </>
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
