// The Help page: what happened to the last game, the tools that mend an installation, and answers to common
// problems. The core reads the game's logs and crash reports (src/core/help) and matches them with the pack's crash
// rules (pack/crash-rules.toml in the repository); this page shows the result and offers the fixes.
import { useState, type ReactNode } from 'react';
import styles from './Help.module.css';
import {
  checkFiles,
  fixCrash,
  getControls,
  getHelp,
  makeReport,
  setMemory,
  showReport,
  undoCrashFix,
} from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { cx } from '../../design/cx.ts';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Marker } from '../../design/Marker.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { LinkedText } from '../../shell/LinkedText.tsx';
import type { Texts } from '../../texts/en.ts';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { TEXTS, useTexts } from '../../texts/index.tsx';
import { bindingName } from '../../texts/keys.ts';
import { placeText } from '../../texts/place.ts';
import { whenText } from '../../texts/time.ts';
import { FileCheckResult } from '../../install/FileCheckResult.tsx';
import { InstallView } from '../../install/InstallView.tsx';
import { LogUploadRow } from './LogUpload.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { useKeyboardLayout } from '../../useKeyboardLayout.ts';
import { useRequest } from '../../useRequest.ts';
import { DRIVER_PAGES } from '../../../shared/app.ts';
import { LANGUAGES } from '../../../shared/types.ts';
import type {
  ActionProblem,
  CrashCause,
  CrashFix,
  CrashFixDone,
  CrashRuleMatch,
  FileCheckView,
  GamePlace,
  GpuVendor,
  HelpState,
  LastGame,
  MemoryInfo,
  ModRef,
  Outcome,
  SavedReport,
  StartTimeView,
  VersionTimes,
} from '../../../shared/types.ts';

/** The last game, when it ended in a crash. */
type Crash = Extract<LastGame, { state: 'crashed' }>;

/**
 * The page, top to bottom: how the last game ended and how long its start took, the tools (problem report, check and
 * repair, log upload), then the common problems. The tools that need a game folder show only when there is one.
 */
export function Help() {
  const t = useTexts();
  const help = useRequest(getHelp);
  const state = help.value;

  return (
    <Page title={t.help.title}>
      {state === undefined ? (
        help.status === 'failed' ? (
          <div className={styles.stack}>
            <Status tone="danger">{t.help.failed}</Status>
            <div>
              <Button size="small" onClick={help.reload}>
                {t.help.tryAgain}
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.lastGame}>
            <Status tone="idle" size="large">
              {t.help.loading}
            </Status>
          </div>
        )
      ) : (
        <>
          <LastGameView state={state} onChanged={help.reload} />
          {state.lastGame !== null && <StartTimeLine view={state.startTime} />}
        </>
      )}

      <div className={styles.tools}>
        <Panel title={t.help.tools} flush>
          <div className="panel-rows">
            <ReportRow />
            {state?.lastGame ? <RepairRow onDone={help.reload} /> : null}
            {state?.lastGame ? <LogUploadRow /> : null}
          </div>
        </Panel>
      </div>

      <CommonProblems suggestedGb={state?.memory.suggestedGb ?? null} />
    </Page>
  );
}

/**
 * How the last game ended, in one line: normally, still running, never played, or without a proper end. A crash gets
 * the view below in its place. Under the line, where the player stood when the game stopped, if the game wrote it.
 */
function LastGameView({ state, onChanged }: { state: HelpState; onChanged: () => void }) {
  const t = useTexts();
  const game = state.lastGame;
  if (game?.state === 'crashed') {
    return (
      <CrashView
        key={`${game.file}:${String(game.at)}`}
        crash={game}
        memory={state.memory}
        stoppedAt={state.stoppedAt}
        onChanged={onChanged}
      />
    );
  }
  let line: { tone: 'good' | 'idle' | 'warning'; text: string };
  if (game === null) line = { tone: 'idle', text: t.help.notInstalled };
  else if (game.state === 'normal') line = { tone: 'good', text: t.help.normal };
  else if (game.reason === 'never-played') line = { tone: 'idle', text: t.help.neverPlayed };
  else if (game.maybeRunning) line = { tone: 'idle', text: t.help.running };
  else line = { tone: 'warning', text: t.help.unfinished };
  return (
    <div className={styles.lastGame}>
      <Status tone={line.tone} size="large">
        {line.text}
      </Status>
      {state.stoppedAt !== null && (
        <p className={styles.stoppedAt}>{t.help.stoppedAt(placeText(state.stoppedAt, t))}</p>
      )}
    </div>
  );
}

/**
 * A crash: when it happened, its cause and what to do about it in plain words, the fix the app can make itself (more
 * memory, or a crash rule's fix), and the raw details on request.
 */
function CrashView({
  crash,
  memory,
  stoppedAt,
  onChanged,
}: {
  crash: Crash;
  memory: MemoryInfo;
  stoppedAt: GamePlace | null;
  onChanged: () => void;
}) {
  const t = useTexts();
  const { settings } = useAppData();
  const [details, setDetails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  // "Today" and "yesterday" count from when the page opened.
  const [now] = useState(() => Date.now());
  // The rule as it matched when the crash was shown: its fix may make it stop matching.
  const [rule] = useState(crash.rule);
  const offer = rule === null ? memoryOffer(crash.cause, memory) : null;

  const giveMemory = async (gb: number) => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await setMemory(gb);
      if (outcome.ok) {
        setDone(gb);
        onChanged();
      } else {
        setProblem(outcome.problem);
      }
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  const fileName = crash.file.split(/[\\/]/).pop() ?? crash.file;

  return (
    <section aria-labelledby="crash-heading" className={styles.crash}>
      <div className={styles.crashHeading}>
        <Marker tone="danger" />
        <h2 id="crash-heading" className={styles.crashTitle}>
          {t.help.crashed}
        </h2>
        <span className={styles.when}>{whenText(crash.at, now, t)}</span>
      </div>
      {stoppedAt !== null && (
        <p className={styles.where}>{t.help.stoppedAt(placeText(stoppedAt, t))}</p>
      )}

      {rule === null ? (
        <div className={styles.reason}>
          {explain(t, crash.cause, memory, settings.launcher, offer).map((part, i) => (
            <p key={i}>{part}</p>
          ))}
        </div>
      ) : (
        <CrashRuleView rule={rule} memory={memory} onChanged={onChanged} />
      )}

      {(offer !== null && done === null) || crash.excerpt.length > 0 ? (
        <div className={styles.actions}>
          {offer !== null && done === null && (
            <Button
              tone="primary"
              size="large"
              disabled={busy}
              onClick={() => {
                void giveMemory(offer);
              }}
            >
              {t.help.giveMemory(offer)}
            </Button>
          )}
          {crash.excerpt.length > 0 && (
            <Button
              aria-expanded={details}
              onClick={() => {
                setDetails(!details);
              }}
            >
              {details ? t.help.hideDetails : t.help.showDetails}
            </Button>
          )}
        </div>
      ) : null}

      {done !== null && (
        <Status tone="good" size="large" live>
          {t.help.memoryDone(done)}
        </Status>
      )}
      {problem !== null && <ProblemNote problem={problem} />}

      {details && (
        <div className={cx(styles.excerpt, 'unfold')}>
          <pre>{crash.excerpt.join('\n')}</pre>
          <span className={styles.file}>{t.help.from(fileName)}</span>
        </div>
      )}
    </section>
  );
}

/**
 * How long the last start took, then a line per pack version with the medians of its recent starts and server
 * joins. Without session files there are no medians, and the one start the logs have of the version before stands
 * beside the last.
 */
function StartTimeLine({ view }: { view: StartTimeView | null }) {
  const t = useTexts();
  const s = t.help.startTime;
  if (view === null) return <p className={styles.startTime}>{s.none}</p>;
  const format = new Intl.NumberFormat(t.locale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  let last = s.none;
  if (view.last !== null) {
    const seconds = format.format(view.last.seconds);
    last =
      view.last.version === null ? s.lastNoVersion(seconds) : s.last(seconds, view.last.version);
  }
  const versionLine = ({ version, starts, joins }: VersionTimes) =>
    s.version(
      version,
      starts === null ? null : s.versionStart(format.format(starts.seconds), starts.count),
      joins === null ? null : s.versionJoin(format.format(joins.seconds), joins.count),
    );
  const lines =
    view.versions.length > 0
      ? [last, ...view.versions.map(versionLine)]
      : view.previous === null
        ? [last]
        : [`${last} ${s.previous(format.format(view.previous.seconds), view.previous.version)}`];
  return (
    <div className={styles.startTime}>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

/** A crash rule's words in the shown language, else in English. */
function ruleWords(words: Readonly<Record<string, string>>, t: Texts): string {
  const language = LANGUAGES.find((l) => TEXTS[l] === t) ?? 'en';
  return words[language] ?? words.en ?? '';
}

/** The memory a crash rule's raise-memory fix gives: as the core works it out (service/crash-fix.ts). */
function raisedMemory(memory: MemoryInfo): number | null {
  if (!memory.canSet || memory.gameGb === null) return null;
  const target = Math.min(
    memory.maxGb,
    Math.max(memory.suggestedGb, Math.floor(memory.gameGb) + 2),
  );
  return target > memory.gameGb ? target : null;
}

type RuleFixState =
  { name: 'idle' } | { name: 'busy' } | { name: 'fixed'; done: CrashFixDone } | { name: 'undone' };

/**
 * A crash the pack's crash rules know: the owner's words for it, and its fix with an undo. The restore-pinned fix
 * is the installer's repair, shown here while it runs.
 */
function CrashRuleView({
  rule,
  memory,
  onChanged,
}: {
  rule: CrashRuleMatch;
  memory: MemoryInfo;
  onChanged: () => void;
}) {
  const t = useTexts();
  const r = t.help.rule;
  const [state, setState] = useState<RuleFixState>({ name: 'idle' });
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const install = useInstall('help', onChanged);
  const [repairing, setRepairing] = useState(false);
  const raiseTo = rule.fix === 'raise-memory' ? raisedMemory(memory) : null;
  const repairDone = repairing && install.phase.name === 'done';
  const fixed: CrashFixDone | null =
    state.name === 'fixed' ? state.done : repairDone ? { fix: 'restore-pinned' } : null;

  const run = async (action: () => Promise<Outcome<unknown>>, after: (value: unknown) => void) => {
    setProblem(null);
    setState({ name: 'busy' });
    try {
      const outcome = await action();
      if (outcome.ok) {
        after(outcome.value);
      } else {
        setProblem(outcome.problem);
        setState({ name: 'idle' });
      }
    } catch {
      setProblem('unknown');
      setState({ name: 'idle' });
    }
  };
  const applyFix = () =>
    run(
      () => fixCrash(rule.id),
      (value) => {
        setState({ name: 'fixed', done: value as CrashFixDone });
        if ((value as CrashFixDone).fix === 'raise-memory') onChanged();
      },
    );
  const undo = (fix: CrashFix) =>
    run(
      () => undoCrashFix(fix),
      () => {
        setRepairing(false);
        install.reset();
        setState({ name: 'undone' });
        onChanged();
      },
    );
  const restore = () => {
    setProblem(null);
    setRepairing(true);
    install.begin({ kind: 'repair' }, true);
  };

  const canFix =
    rule.fix === 'move-added-jars' ||
    rule.fix === 'shaders-off' ||
    rule.fix === 'restore-pinned' ||
    raiseTo !== null;
  const showButton = canFix && fixed === null && state.name !== 'undone' && !repairing;

  return (
    <>
      <div className={styles.reason}>
        <p className={styles.ruleTitle}>{ruleWords(rule.title, t)}</p>
        <p>{ruleWords(rule.advice, t)}</p>
      </div>
      {rule.jars.length > 0 && (
        <ul className={styles.ruleJars} aria-label={r.jars}>
          {rule.jars.map((jar) => (
            <li key={jar}>{jar}</li>
          ))}
        </ul>
      )}
      {showButton && (
        <div className={styles.actions}>
          <Button
            tone="primary"
            size="large"
            disabled={state.name === 'busy'}
            onClick={() => {
              if (rule.fix === 'restore-pinned') restore();
              else void applyFix();
            }}
          >
            {rule.fix === 'move-added-jars'
              ? r.moveJars(rule.jars.length)
              : rule.fix === 'shaders-off'
                ? r.shadersOff
                : rule.fix === 'restore-pinned'
                  ? t.help.repair.restore
                  : t.help.giveMemory(raiseTo ?? 0)}
          </Button>
        </div>
      )}
      {repairing && !repairDone && (
        <div className={styles.toolResult}>
          <InstallView install={install} onCancel={install.reset} onRetry={restore} />
        </div>
      )}
      {fixed !== null && (
        <div className={styles.ruleDone}>
          <Status tone="good" size="large" live>
            {fixedText(t, fixed)}
          </Status>
          <Button
            size="small"
            disabled={state.name === 'busy'}
            onClick={() => {
              void undo(fixed.fix);
            }}
          >
            {r.undo}
          </Button>
        </div>
      )}
      {state.name === 'undone' && (
        <Status tone="idle" live>
          {r.undone}
        </Status>
      )}
      {problem !== null && <ProblemNote problem={problem} />}
    </>
  );
}

/** What a crash rule's fix did, as a line for the player. */
function fixedText(t: Texts, done: CrashFixDone): string {
  switch (done.fix) {
    case 'move-added-jars':
      return t.help.rule.moved(done.moved.length, done.folder);
    case 'shaders-off':
      return t.help.rule.shadersAreOff;
    case 'raise-memory':
      return t.help.memoryDone(done.toGb);
    case 'restore-pinned':
      return t.help.rule.restored;
  }
}

/** The memory to offer after a crash, when the app can set it and more (or less) would help. */
function memoryOffer(cause: CrashCause, memory: MemoryInfo): number | null {
  if (!memory.canSet || memory.gameGb === null) return null;
  if (cause.code === 'out-of-memory') {
    const target = memoryTarget(cause, memory);
    return target !== null && target > memory.gameGb ? target : null;
  }
  if (cause.code === 'computer-out-of-memory' && memory.gameGb > memory.suggestedGb) {
    return memory.suggestedGb;
  }
  return null;
}

/** For a game that ran out of memory: what suits this computer, or 2 GB more than it had, up to what it can spare. */
function memoryTarget(
  cause: Extract<CrashCause, { code: 'out-of-memory' }>,
  memory: MemoryInfo,
): number | null {
  const had = hadGb(cause) ?? memory.gameGb;
  if (had === null) return memory.suggestedGb;
  const target = Math.min(memory.maxGb, Math.max(memory.suggestedGb, had + 2));
  return target > had ? target : null;
}

/** The memory the crashed game had, in GB with one decimal, when the log gave it. */
function hadGb(cause: { memoryMB: number | null }): number | null {
  return cause.memoryMB === null ? null : Math.round((cause.memoryMB / 1024) * 10) / 10;
}

const modName = (mod: ModRef) => mod.name ?? mod.id;

/** The crash's cause and what to do, a paragraph each. */
function explain(
  t: Texts,
  cause: CrashCause,
  memory: MemoryInfo,
  launcher: keyof Texts['help']['javaFix'] | null,
  offer: number | null,
): ReactNode[] {
  const c = t.help.cause;
  switch (cause.code) {
    case 'out-of-memory': {
      const had = hadGb(cause);
      const first = had === null ? c.outOfMemoryUnknown : c.outOfMemory(had);
      const target = memoryTarget(cause, memory);
      if (target === null) return [first, t.help.memoryAtMost];
      if (offer !== null) return [first, t.help.memorySuits(memory.computerGb, offer)];
      if (!memory.canSet) return [first, t.help.memoryInLauncher(target)];
      if (memory.gameGb !== null && had !== null && memory.gameGb > had) {
        return [first, t.help.memoryRaised(memory.gameGb)];
      }
      return [first, t.help.sendReport];
    }
    case 'computer-out-of-memory':
      return offer !== null && memory.gameGb !== null
        ? [c.computerOutOfMemory, t.help.memoryLess(memory.gameGb, memory.computerGb)]
        : [c.computerOutOfMemory];
    case 'mod-missing':
      return [
        c.modMissing(cause.mods.map((missing) => modName(missing.mod))),
        c.modFilesHint,
        t.help.repairHint,
      ];
    case 'mod-loading-failed':
      return [
        c.modLoadingFailed(
          cause.mods.length > 0 ? cause.mods.map(modName) : cause.files.slice(0, 3),
        ),
        c.modFilesHint,
        t.help.repairHint,
      ];
    case 'wrong-java':
      return [
        cause.found === null
          ? c.wrongJavaUnknown(cause.needed)
          : c.wrongJava(cause.found, cause.needed),
        t.help.javaFix[launcher ?? 'other'],
      ];
    case 'graphics-driver':
      return [
        cause.driver === null ? c.graphicsDriver : c.graphicsDriverNamed(cause.driver),
        <DriverFix key="fix" vendor={cause.vendor} />,
      ];
    case 'mod-error':
      return [
        cause.mixin
          ? c.modChangeFailed(cause.mods.map(modName))
          : c.modError(cause.mods.map(modName)),
        t.help.sendReport,
      ];
    case 'unknown':
      return [c.unknown, t.help.sendReport];
  }
}

/** Where a newer graphics driver comes from, by the card's maker; Apple's come with the system. */
function DriverFix({ vendor }: { vendor: GpuVendor | null }) {
  const t = useTexts();
  if (vendor === null) return <>{t.help.driverFixUnknown}</>;
  if (vendor === 'apple') return <>{t.help.driverFix.apple}</>;
  return (
    <>
      {t.help.driverFix[vendor]}{' '}
      <ExternalLink href={DRIVER_PAGES[vendor]}>{t.help.driverPage[vendor]}</ExternalLink>
    </>
  );
}

/**
 * Problem Report: one file with logs, crash reports and the pack's details, with sign-in tokens, user names and
 * folder names taken out, for the player to send to the server's operator. The row shows where it was saved.
 */
function ReportRow() {
  const t = useTexts();
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<SavedReport | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);

  const make = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await makeReport();
      if (outcome.ok) setSaved(outcome.value);
      else setProblem(outcome.problem);
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.tool}>
      <div className={styles.toolText}>
        <h3 className={styles.toolHeading}>{t.help.report.heading}</h3>
        <p className={styles.toolAbout}>{t.help.report.about}</p>
        {saved !== null && (
          <p className={styles.saved} role="status">
            <span>
              {t.help.report.saved[saved.folder]}{' '}
              <span className={styles.mono}>{saved.fileName}</span>
            </span>
            <Button
              size="small"
              onClick={() => {
                void showReport();
              }}
            >
              {t.help.report.show}
            </Button>
          </p>
        )}
        {problem !== null && (
          <div role="alert">
            <Status tone="danger">{t.problems[problem]}</Status>
          </div>
        )}
      </div>
      <Button
        size="small"
        disabled={busy}
        onClick={() => {
          void make();
        }}
      >
        {busy ? t.help.report.making : t.help.report.make}
      </Button>
    </div>
  );
}

type FileCheckState =
  | { name: 'idle' }
  | { name: 'checking' }
  | { name: 'done'; check: FileCheckView }
  | { name: 'failed'; problem: ActionProblem };

/**
 * Check and Repair: first a check of every file against the pack's list, which changes nothing; then, when
 * something differs, one fix that puts the pack's list back through the installer. Files the player added go to a
 * backup folder, never away.
 */
function RepairRow({ onDone }: { onDone: () => void }) {
  const t = useTexts();
  const { settings } = useAppData();
  const [state, setState] = useState<FileCheckState>({ name: 'idle' });
  const install = useInstall('help', onDone);
  // The crash view can start a repair too: each place shows only the install it started.
  const [started, setStarted] = useState(false);
  const working =
    started && (install.phase.name === 'preparing' || install.phase.name === 'running');
  const restore = () => {
    setState({ name: 'idle' });
    setStarted(true);
    install.begin({ kind: 'repair', moveAdded: true }, true);
  };

  const runCheck = async () => {
    install.reset();
    setState({ name: 'checking' });
    try {
      const outcome = await checkFiles();
      setState(
        outcome.ok
          ? { name: 'done', check: outcome.value }
          : { name: 'failed', problem: outcome.problem },
      );
    } catch {
      setState({ name: 'failed', problem: 'unknown' });
    }
  };

  // A different NeoForge in another launcher's instance is set there: the app can't change it.
  const check = state.name === 'done' ? state.check : null;
  const canRestore =
    check !== null &&
    (check.missing.length + check.changed.length + check.disabled.length + check.extra.length > 0 ||
      (check.neoForge !== null && settings.launcher !== 'other'));

  return (
    <div className={styles.tool}>
      <div className={styles.toolText}>
        <h3 className={styles.toolHeading}>{t.help.repair.heading}</h3>
        <p className={styles.toolAbout}>{t.help.repair.about}</p>
      </div>
      {!working && (
        <Button
          size="small"
          disabled={state.name === 'checking'}
          onClick={() => {
            void runCheck();
          }}
        >
          {state.name === 'checking' ? t.help.repair.checking : t.help.repair.check}
        </Button>
      )}
      {check !== null && (!started || install.phase.name === 'idle') && (
        <div className={styles.toolResult}>
          <FileCheckResult check={check} live />
          {canRestore && (
            <div className={styles.restore}>
              <Button tone="primary" onClick={restore}>
                {t.help.repair.restore}
              </Button>
              <p className={styles.toolAbout}>{t.help.repair.restoreNote}</p>
            </div>
          )}
          {check.neoForge !== null && settings.launcher === 'other' && (
            <p className={styles.toolAbout}>{t.help.repair.neoForgeElsewhere}</p>
          )}
        </div>
      )}
      {state.name === 'failed' && (
        <div className={styles.toolResult}>
          <ProblemNote problem={state.problem} />
        </div>
      )}
      {started && install.phase.name !== 'idle' && (
        <div className={styles.toolResult} aria-busy={working}>
          <InstallView install={install} onCancel={install.reset} onRetry={restore} />
        </div>
      )}
    </div>
  );
}

/**
 * The questions players ask most, each folded shut until opened. The answers name this player's own keys and the
 * memory that suits this computer.
 */
function CommonProblems({ suggestedGb }: { suggestedGb: number | null }) {
  const t = useTexts();
  const { language } = useAppData();
  const layout = useKeyboardLayout();
  const controls = useRequest(getControls);
  const common = t.help.common;

  /** The key the player has for an action now, by name, or null when it has none. */
  const keyFor = (name: string): string | null | undefined => {
    const state = controls.value;
    if (state?.state !== 'ready') return undefined;
    const row = state.rows.find((r) => r.name === name);
    if (row === undefined) return undefined;
    const binding = row.current ?? row.pack;
    if (binding.key.toLowerCase() === 'key.keyboard.unknown') return null;
    return bindingName(binding.key, binding.modifier, language, layout);
  };
  const lockKey = keyFor('quark.keybind.lock_rotation');
  const shaderKey = keyFor('iris.keybind.toggleShaders');

  return (
    <div className={styles.common}>
      <Panel title={common.heading} flush>
        <div className="panel-rows">
          <Problem question={common.wontStart.question}>{common.wontStart.answer}</Problem>
          <Problem question={common.cantJoin.question}>
            <LinkedText parts={common.cantJoin.answer} />
          </Problem>
          {suggestedGb !== null && (
            <Problem question={common.slow.question}>
              <LinkedText parts={common.slow.answer(suggestedGb)} />
            </Problem>
          )}
          {lockKey !== undefined && (
            <Problem question={common.crosshair.question}>
              {lockKey === null ? (
                <LinkedText parts={common.crosshair.noKey} />
              ) : (
                common.crosshair.answer(lockKey)
              )}
            </Problem>
          )}
          {typeof shaderKey === 'string' && (
            <Problem question={common.looks.question}>{common.looks.answer(shaderKey)}</Problem>
          )}
        </div>
      </Panel>
    </div>
  );
}

/** One question with its answer, folded shut until opened. */
function Problem({ question, children }: { question: string; children: ReactNode }) {
  return (
    <details className={styles.problem}>
      <summary>
        <span className={styles.sign} aria-hidden="true" />
        {question}
      </summary>
      <p className={styles.answer}>{children}</p>
    </details>
  );
}
