// An install as every page shows it: the plan with its questions, the progress, the result or the problem. Home,
// Setup, Extras and Help each start installs (useInstall.ts); this view draws whichever state theirs is in.
import { useState } from 'react';
import { checkDiffers, FileCheckResult } from './FileCheckResult.tsx';
import styles from './InstallView.module.css';
import type { Install } from './useInstall.ts';
import { stopTask } from '../api.ts';
import { useAppData } from '../AppData.ts';
import { Button } from '../design/Button.tsx';
import { Panel } from '../design/Panel.tsx';
import { Progress } from '../design/Progress.tsx';
import { Status } from '../design/Status.tsx';
import { Switch } from '../design/Switch.tsx';
import type { Texts } from '../texts/en.ts';
import { ProblemNote } from '../shell/ProblemNote.tsx';
import { useTexts } from '../texts/index.tsx';
import type {
  ExtraView,
  InstallPreview,
  InstallSummary,
  Language,
  PlanProblemView,
  TaskProgress,
} from '../../shared/types.ts';

/** The install as useInstall holds it, and the two ways out of it. */
interface InstallViewProps {
  install: Install;
  /** Back from the preview without installing. */
  onCancel: () => void;
  /** Starts again after a problem. */
  onRetry: () => void;
}

/** Whatever the install is doing now: its progress, its questions, its result or its problem. */
export function InstallView({ install, onCancel, onRetry }: InstallViewProps) {
  const t = useTexts();
  const { phase, progress } = install;
  switch (phase.name) {
    case 'idle':
      return null;
    case 'preparing':
      return (
        <div className={styles.flow}>
          <Working t={t} progress={progress} fallback={t.install.preparing} />
        </div>
      );
    case 'running':
      return (
        <div className={styles.flow}>
          <Working t={t} progress={progress} fallback={t.install.steps.checking} />
          {/* Past its point of no return, the install runs to the end: Stop would do nothing. */}
          {progress?.stoppable !== false && (
            <div>
              <Button
                size="small"
                onClick={() => {
                  void stopTask();
                }}
              >
                {t.install.stop}
              </Button>
            </div>
          )}
        </div>
      );
    case 'preview':
      return (
        <Preview
          key={phase.preview.version}
          preview={phase.preview}
          onStart={install.run}
          onCancel={onCancel}
        />
      );
    case 'done':
      return (
        <div className={styles.flow}>
          <Done t={t} summary={phase.summary} extrasOnly={phase.extrasOnly} />
        </div>
      );
    case 'failed':
      return (
        <div className={styles.flow}>
          <ProblemNote problem={phase.problem} onRetry={onRetry} size="large" />
          <div className={styles.actions}>
            <Button onClick={onRetry}>{t.install.tryAgain}</Button>
            <Button onClick={onCancel}>{t.install.cancel}</Button>
          </div>
        </div>
      );
  }
}

/** A running job's step and how far it is. */
export function Working({
  t,
  progress,
  fallback,
}: {
  t: Texts;
  progress: TaskProgress | null;
  fallback: string;
}) {
  if (progress === null) return <Progress label={fallback} value={null} />;
  const { step, done, total } = progress;
  const known = done !== null && total !== null && total > 0;
  const amount = !known
    ? undefined
    : step === 'checking' || step === 'removing'
      ? t.install.filesDone(done, total)
      : step === 'mods' || step === 'java'
        ? t.install.bytesDone(done, total)
        : undefined;
  return (
    <Progress
      label={t.install.steps[step]}
      value={known ? done / total : null}
      {...(amount === undefined ? {} : { amount })}
    />
  );
}

/**
 * The result: what was installed, updated or repaired, then what happened to the player's own files (kept, moved to
 * a backup folder) and which old backups were removed.
 */
function Done({
  t,
  summary,
  extrasOnly,
}: {
  t: Texts;
  summary: InstallSummary;
  extrasOnly: boolean;
}) {
  const { platform } = useAppData().info;
  const text = extrasOnly
    ? t.install.extrasDone
    : summary.kind === 'install'
      ? t.install.installed(summary.version)
      : summary.kind === 'update'
        ? t.install.updated(summary.version)
        : t.install.repaired(summary.added);
  return (
    <>
      <Status tone="good" size="large" live>
        {text}
      </Status>
      {summary.theirs > 0 && <p>{t.install.theirs(summary.theirs)}</p>}
      {summary.movedAdded > 0 && summary.addedTo !== null && (
        <p>{t.install.movedAdded(summary.movedAdded, summary.addedTo)}</p>
      )}
      {summary.removedBackups.length > 0 && (
        <p>{t.install.removedBackups[platform](summary.removedBackups)}</p>
      )}
      {/* A repair that found everything right already said so. */}
      {!extrasOnly && (summary.kind !== 'repair' || checkDiffers(summary.check)) && (
        <FileCheckResult check={summary.check} />
      )}
    </>
  );
}

/** The plan the core made, and the answers to its questions on Start. */
interface PreviewProps {
  preview: InstallPreview;
  onStart: (answers: { extras?: string[]; moveForeign?: boolean }) => void;
  onCancel: () => void;
}

/** What will happen, the questions to answer first, and the button that starts it. */
function Preview({ preview, onStart, onCancel }: PreviewProps) {
  const t = useTexts();
  const [extras, setExtras] = useState<ReadonlySet<string>>(new Set(preview.extras));
  const [moveForeign, setMoveForeign] = useState(true);
  const shown = preview.extraChoices.filter((extra) => extra.ask);
  const changedExtras =
    extras.size !== preview.extras.length || preview.extras.some((slug) => !extras.has(slug));
  const missing = missingNeeds(preview.extraChoices, extras);

  return (
    <div className={styles.flow}>
      <ul className={styles.facts}>
        {changedExtras ? null : (
          <li>
            {preview.files === 0
              ? t.install.nothingToDownload
              : t.install.download(preview.files, preview.downloadBytes)}
          </li>
        )}
        {preview.neoForge && <li>{t.install.neoForgeToo}</li>}
        {preview.downloadJava && <li>{t.install.javaToo}</li>}
        {preview.move > 0 && !changedExtras && <li>{t.install.moveOld(preview.move)}</li>}
      </ul>

      {preview.problems.map((problem) => (
        <Status key={problem.problem} tone="warning">
          {problemText(t, problem)}
        </Status>
      ))}

      {shown.length > 0 && (
        <Panel
          title={preview.kind === 'install' ? t.install.extras : t.install.newExtras}
          size="medium"
          flush
        >
          <div className="panel-rows">
            {shown.map((extra) => (
              <ExtraLine
                key={extra.slug}
                extra={extra}
                all={preview.extraChoices}
                on={extras.has(extra.slug)}
                onChange={(on) => {
                  const next = new Set(extras);
                  if (on) next.add(extra.slug);
                  else next.delete(extra.slug);
                  setExtras(next);
                }}
              />
            ))}
          </div>
        </Panel>
      )}
      {missing.length > 0 && <Status tone="warning">{t.install.missing(missing)}</Status>}

      {preview.foreign > 0 && (
        <label className={styles.switchLine}>
          <Switch
            label={t.install.foreign(preview.foreign)}
            on={moveForeign}
            onChange={setMoveForeign}
          />
          <span>{t.install.foreign(preview.foreign)}</span>
        </label>
      )}

      <div className={styles.actions}>
        <Button
          tone="primary"
          size="large"
          disabled={preview.problems.length > 0 || missing.length > 0}
          onClick={() => {
            onStart({ extras: [...extras], moveForeign });
          }}
        >
          {t.install.start[preview.kind]}
        </Button>
        <Button onClick={onCancel}>{t.install.cancel}</Button>
      </div>
    </div>
  );
}

/** What an extra or a shader pack does, in the player's language: Spanish where the pack has it, else English. */
export function aboutLine(
  extra: Pick<ExtraView, 'about'>,
  language: Language,
): { text: string; lang: string | undefined } {
  if (language === 'es' && extra.about.es !== '') return { text: extra.about.es, lang: undefined };
  return { text: extra.about.en, lang: language === 'en' ? undefined : 'en' };
}

/**
 * One extra with its switch: its name, what it does, its size, and the extras it needs, which are named when one of
 * them is switched off.
 */
export function ExtraLine({
  extra,
  all,
  on,
  disabled = false,
  onChange,
}: {
  extra: ExtraView;
  all: readonly ExtraView[];
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const t = useTexts();
  const { language } = useAppData();
  const about = aboutLine(extra, language);
  const needs = extra.requires
    .map((slug) => all.find((other) => other.slug.toLowerCase() === slug.toLowerCase())?.name)
    .filter((name): name is string => name !== undefined);
  return (
    <div className={styles.extra}>
      <div className={styles.extraText}>
        <span className={styles.extraName}>{extra.name}</span>
        {about.text !== '' && (
          <span className={styles.extraNote} lang={about.lang}>
            {about.text}
          </span>
        )}
        {needs.length > 0 && <span className={styles.extraNote}>{t.install.needs(needs)}</span>}
        {extra.comesWith.length > 0 && (
          <span className={styles.extraNote}>{t.install.comesWith(extra.comesWith)}</span>
        )}
      </div>
      <Switch label={extra.name} on={on} onChange={onChange} disabled={disabled} />
    </div>
  );
}

/** The names of chosen extras that need another extra that isn't chosen. Core mods are always there. */
export function missingNeeds(all: readonly ExtraView[], chosen: ReadonlySet<string>): string[] {
  const slugs = new Set([...chosen].map((slug) => slug.toLowerCase()));
  const extraSlugs = new Set(all.map((extra) => extra.slug.toLowerCase()));
  return all
    .filter((extra) => slugs.has(extra.slug.toLowerCase()))
    .filter((extra) =>
      extra.requires.some(
        (need) => extraSlugs.has(need.toLowerCase()) && !slugs.has(need.toLowerCase()),
      ),
    )
    .map((extra) => extra.name);
}

/** Why the plan can't start, as a line for the player. */
function problemText(t: Texts, problem: PlanProblemView): string {
  switch (problem.problem) {
    case 'no-minecraft-folder':
      return t.install.noLauncherFolder;
    case 'launcher-not-set-up':
      return t.install.launcherNotSetUp;
    case 'missing-requirement':
      return t.install.missing(problem.missing.map((m) => m.mod));
    case 'not-enough-space':
      return t.install.space(problem.needBytes, problem.freeBytes);
  }
}
