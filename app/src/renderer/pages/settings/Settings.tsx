// The Settings page: the launcher and the game folder, the game's memory, the server's address, the app's language
// and version, and the repair rows (Fix.tsx). Each row carries its own buttons: nothing is saved for the page as a
// whole.
import { useState } from 'react';
import { AddressForm } from './AddressForm.tsx';
import { AppDataRow, CleanupRow, ReinstallRow, UninstallRow } from './Fix.tsx';
import styles from './Settings.module.css';
import { getMemory, openGameFolder, setLanguage, setMemory, setServerNotices } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Page, Row, Section } from '../../design/Page.tsx';
import { Slider } from '../../design/Slider.tsx';
import { Status } from '../../design/Status.tsx';
import { Switch } from '../../design/Switch.tsx';
import { useNavigation } from '../../shell/navigation.ts';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { TEXTS, useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import { LANGUAGES, type ActionProblem, type MemoryInfo } from '../../../shared/types.ts';

/** The page's four sections: the game, the server, the app, and repairs. */
export function Settings() {
  const t = useTexts();
  const { info, settings } = useAppData();

  return (
    <Page title={t.settings.title}>
      <Section title={t.settings.game}>
        <Row
          label={t.settings.launcher}
          detail={
            settings.launcher === null
              ? t.settings.noLauncher
              : t.settings.launcherNames[settings.launcher]
          }
        />
        <GameFolderRow />
        <MemoryRow />
      </Section>

      <Section title={t.settings.server}>
        <ServerRow />
        {settings.serverAddress !== null && <NoticesRow />}
      </Section>

      <Section title={t.settings.app}>
        <LanguageRow />
        <Row label={t.settings.version} detail={info.version} mono />
      </Section>

      <Section title={t.settings.fix}>
        <CleanupRow />
        <ReinstallRow />
        <UninstallRow />
        {info.platform !== 'windows' && <AppDataRow />}
      </Section>
    </Page>
  );
}

/** System notices about the server; with them on, the app stays open after its window closes. */
function NoticesRow() {
  const t = useTexts();
  const { info, settings, updateSettings } = useAppData();

  return (
    <Row
      label={t.settings.notices}
      detail={t.settings.noticesDetail[info.platform]}
      action={
        <Switch
          label={t.settings.notices}
          on={settings.serverNotices}
          onChange={(on) => {
            void setServerNotices(on).then(updateSettings);
          }}
        />
      }
    />
  );
}

/** Every language by its own name; the app starts in the computer's language until one is picked here. */
function LanguageRow() {
  const t = useTexts();
  const { language, updateSettings } = useAppData();

  return (
    <Row label={t.settings.language}>
      <Choice
        label={t.settings.language}
        layout="grid"
        value={language}
        options={LANGUAGES.map((l) => ({ value: l, label: TEXTS[l].languageName, lang: l }))}
        onChange={(l) => {
          void setLanguage(l).then(updateSettings);
        }}
      />
    </Row>
  );
}

/** Where the game is installed, with a button that opens the folder. */
function GameFolderRow() {
  const t = useTexts();
  const { info, settings } = useAppData();
  const [opened, setOpened] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const folder = settings.gameDir;

  const open = async () => {
    setProblem(null);
    setOpened(false);
    try {
      const outcome = await openGameFolder();
      if (outcome.ok) setOpened(true);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    }
  };

  return (
    <Row
      label={t.settings.gameFolder}
      detail={folder ?? t.settings.noGameFolder}
      mono={folder !== null}
      action={
        folder === null ? undefined : (
          <Button
            size="small"
            onClick={() => {
              void open();
            }}
          >
            {t.settings.openFolder}
          </Button>
        )
      }
    >
      {opened && (
        <Status tone="good" live>
          {t.settings.opened[info.platform]}
        </Status>
      )}
      {problem !== null && (
        <div role="alert">
          <Status tone="danger">{t.problems[problem]}</Status>
        </div>
      )}
    </Row>
  );
}

/**
 * The memory the launcher gives the game. The app sets it only where it can write the launcher's profile; with
 * another launcher the row names the size to set there, and before an install there is no profile to set it in.
 */
function MemoryRow() {
  const t = useTexts();
  const request = useRequest(getMemory);
  const [after, setAfter] = useState<MemoryInfo | null>(null);
  const memory = after ?? request.value;

  if (memory === undefined) {
    return (
      <Row
        label={t.settings.memory}
        detail={request.status === 'failed' ? t.problems.unknown : t.settings.memoryLoading}
      />
    );
  }
  if (!memory.canSet) {
    return (
      <Row
        label={t.settings.memory}
        detail={t.settings.memoryElsewhere(memory.suggestedGb, memory.computerGb)}
      />
    );
  }
  if (memory.gameGb === null) {
    return <Row label={t.settings.memory} detail={t.settings.memoryNoProfile} />;
  }
  return (
    <MemorySlider key={memory.gameGb} memory={memory} gameGb={memory.gameGb} onSaved={setAfter} />
  );
}

interface MemorySliderProps {
  memory: MemoryInfo;
  /** What the launcher gives the game now. */
  gameGb: number;
  onSaved: (memory: MemoryInfo) => void;
}

/** What the slider names: the suggested size and the ends, without an end whose label would run into it. */
function memoryMarks({ minGb, maxGb, suggestedGb }: MemoryInfo): number[] {
  const apart = (maxGb - minGb) / 10;
  return [
    ...(suggestedGb - minGb > apart ? [minGb] : []),
    suggestedGb,
    ...(maxGb - suggestedGb > apart ? [maxGb] : []),
  ];
}

/** The memory, slid to a size, then saved: a slide alone changes nothing. */
function MemorySlider({ memory, gameGb, onSaved }: MemorySliderProps) {
  const t = useTexts();
  const [gb, setGb] = useState(Math.min(memory.maxGb, Math.max(memory.minGb, gameGb)));
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<number | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const changed = gb !== gameGb;

  const verdict =
    gb < memory.suggestedGb - 1
      ? { tone: 'warning' as const, text: t.settings.memoryLow }
      : gb > memory.suggestedGb + 2
        ? { tone: 'warning' as const, text: t.settings.memoryHigh }
        : { tone: 'good' as const, text: t.settings.memoryRight(memory.computerGb) };

  const save = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await setMemory(gb);
      if (outcome.ok) {
        setSaved(gb);
        onSaved(outcome.value);
      } else {
        setProblem(outcome.problem);
      }
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.memory}>
      <Slider
        label={t.settings.memory}
        value={gb}
        min={memory.minGb}
        max={memory.maxGb}
        shown={t.settings.gb(gb)}
        marks={memoryMarks(memory).map((value) => ({
          value,
          label: t.settings.gb(value),
          good: value === memory.suggestedGb,
        }))}
        disabled={busy}
        onChange={(value) => {
          setGb(value);
          setSaved(null);
        }}
        note={<Status tone={verdict.tone}>{verdict.text}</Status>}
      />
      {changed && (
        <div className={styles.actions}>
          <Button
            tone="primary"
            disabled={busy}
            onClick={() => {
              void save();
            }}
          >
            {busy ? t.settings.saving : t.settings.save}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setGb(gameGb);
              setProblem(null);
            }}
          >
            {t.settings.undo}
          </Button>
        </div>
      )}
      {saved !== null && !changed && (
        <Status tone="good" live>
          {t.settings.memorySaved(saved)}
        </Status>
      )}
      {problem !== null && (
        <ProblemNote
          problem={problem}
          onRetry={() => {
            void save();
          }}
        />
      )}
    </div>
  );
}

/** The server's address and its form. A button on Home opens the page here, with the field ready for typing. */
function ServerRow() {
  const t = useTexts();
  const { settings } = useAppData();
  const led = useNavigation().part === 'server-address';
  const [editing, setEditing] = useState(led);
  const address = settings.serverAddress;

  if (editing || address === null) {
    return (
      <div>
        <AddressForm
          initial={address ?? ''}
          canCancel={address !== null}
          focus={led || address !== null}
          onDone={() => {
            setEditing(false);
          }}
        />
      </div>
    );
  }
  return (
    <Row
      label={t.settings.serverAddress}
      detail={address}
      mono
      action={
        <Button
          size="small"
          onClick={() => {
            setEditing(true);
          }}
        >
          {t.settings.change}
        </Button>
      }
    />
  );
}
