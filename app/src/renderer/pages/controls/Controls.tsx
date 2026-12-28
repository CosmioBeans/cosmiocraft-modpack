// The Controls page: the game's keys as the pack lays them out (pack/keybinds.json in the repository), by group,
// with the keys this player changed. A key is changed by pressing it here; the core writes it to the game's
// options.txt (src/core/keys), so the game must be closed to take it.
import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from 'react';
import { heldModifier, keyCode, modifierOfKey, mouseCode } from './capture.ts';
import styles from './Controls.module.css';
import { KeySheet } from './KeySheet.tsx';
import {
  getControls,
  printKeySheet,
  resetKeys,
  restorePackKey,
  saveKeySheet,
  setKey,
  showKeySheet,
} from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Confirm } from '../../design/Confirm.tsx';
import { Keycap } from '../../design/Keycap.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { TextField } from '../../design/TextField.tsx';
import { useMovingMark } from '../../design/useMovingMark.ts';
import { NotInstalled } from '../../shell/NotInstalled.tsx';
import { actionName } from '../../texts/actions.ts';
import { bindingName, keyName, modifierName, type KeyboardLayout } from '../../texts/keys.ts';
import { shownText, type ShownText } from '../../texts/pack-text.ts';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { useTexts } from '../../texts/index.tsx';
import { useKeyboardLayout } from '../../useKeyboardLayout.ts';
import { useRequest } from '../../useRequest.ts';
import type {
  ActionProblem,
  Binding,
  ControlsState,
  KeyRowView,
  Language,
  Outcome,
  PackText,
  SavedReport,
} from '../../../shared/types.ts';

/** The key Minecraft writes for an action that has none. */
const NOT_SET = 'key.keyboard.unknown';

/**
 * The page: how many keys differ from the pack's layout and how many clash, the reset of all of them to the pack's
 * layout (asked first), the keys on a sheet of paper, then the list. One key is recorded at a time.
 */
export function Controls() {
  const t = useTexts();
  const request = useRequest(getControls);
  // An action answers with the keys as they are after it, which replace the first answer.
  const [after, setAfter] = useState<ControlsState | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [keySet, setKeySet] = useState(false);
  // The key being recorded: its options.txt name.
  const [recording, setRecording] = useState<string | null>(null);
  // The key sheet: 'print' or 'save' while one of them runs, and where the last saved sheet is.
  const [sheetJob, setSheetJob] = useState<'print' | 'save' | null>(null);
  const [sheetSaved, setSheetSaved] = useState<SavedReport | null>(null);
  const state = after ?? request.value;

  // Runs a change of keys and takes the keys as they are after it; false when it failed.
  const act = async (action: () => Promise<Outcome<ControlsState>>) => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await action();
      if (outcome.ok) setAfter(outcome.value);
      else setProblem(outcome.problem);
      return outcome.ok;
    } catch {
      setProblem('unknown');
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Prints the sheet or saves it as a PDF. A print dialog the player closed is no problem.
  const sheet = async (job: 'print' | 'save') => {
    setSheetJob(job);
    setProblem(null);
    try {
      const outcome = job === 'print' ? await printKeySheet() : await saveKeySheet();
      if (!outcome.ok) setProblem(outcome.problem);
      else if (typeof outcome.value !== 'boolean') setSheetSaved(outcome.value);
    } catch {
      setProblem('unknown');
    } finally {
      setSheetJob(null);
    }
  };

  if (state === undefined) {
    return (
      <Page title={t.controls.title}>
        {request.status === 'failed' ? (
          <div className={styles.stack}>
            <Status tone="danger">{t.controls.failed}</Status>
            <div>
              <Button size="small" onClick={request.reload}>
                {t.controls.tryAgain}
              </Button>
            </div>
          </div>
        ) : (
          <Status tone="idle">{t.controls.loading}</Status>
        )}
      </Page>
    );
  }

  if (state.state !== 'ready') {
    return (
      <Page title={t.controls.title}>
        <NotReady state={state} onRetry={request.reload} />
      </Page>
    );
  }

  const changed = state.rows.filter((row) => row.changed).length;
  const clashing = state.rows.filter((row) => row.clashesWith.length > 0).length;

  return (
    <Page title={t.controls.title} fit>
      <div className={styles.summary}>
        <div className={styles.statusLine}>
          {!state.played ? (
            <Status tone="idle" size="large">
              {t.controls.notPlayed}
            </Status>
          ) : (
            <Status tone="good" size="large">
              {changed === 0 ? t.controls.allPack : t.controls.yours(changed)}
            </Status>
          )}
          {state.played && (changed > 0 || clashing > 0) && !asking && (
            <Button
              size="small"
              onClick={() => {
                setAsking(true);
                setResetDone(false);
              }}
            >
              {t.controls.reset}
            </Button>
          )}
          <div className={styles.sheetButtons}>
            <Button
              size="small"
              disabled={sheetJob !== null}
              onClick={() => {
                void sheet('print');
              }}
            >
              {t.controls.sheet.print}
            </Button>
            <Button
              size="small"
              disabled={sheetJob !== null}
              onClick={() => {
                void sheet('save');
              }}
            >
              {sheetJob === 'save' ? t.controls.sheet.saving : t.controls.sheet.save}
            </Button>
          </div>
        </div>
        {sheetSaved !== null && (
          <p className={styles.saved} role="status">
            <span>
              {t.controls.sheet.saved[sheetSaved.folder]}{' '}
              <span className={styles.mono}>{sheetSaved.fileName}</span>
            </span>
            <Button
              size="small"
              onClick={() => {
                void showKeySheet();
              }}
            >
              {t.controls.sheet.show}
            </Button>
          </p>
        )}
        {clashing > 0 && <Status tone="warning">{t.controls.clashes(clashing)}</Status>}
        {asking && (
          <Confirm
            question={t.controls.resetQuestion}
            confirm={t.controls.resetConfirm}
            cancel={t.controls.cancel}
            busy={busy}
            onConfirm={() => {
              void act(resetKeys).then((ok) => {
                if (ok) {
                  setAsking(false);
                  setResetDone(true);
                }
              });
            }}
            onCancel={() => {
              setAsking(false);
            }}
          />
        )}
        {resetDone && (
          <Status tone="good" live>
            {t.controls.resetDone}
          </Status>
        )}
        {keySet && (
          <Status tone="good" live>
            {t.controls.keySet}
          </Status>
        )}
        {problem !== null && <ProblemNote problem={problem} />}
      </div>

      <KeyList
        rows={state.rows}
        busy={busy}
        recording={recording}
        onRecord={(name) => {
          setRecording(name);
          setKeySet(false);
          setResetDone(false);
          setProblem(null);
        }}
        onRecorded={(name, key, modifier) => {
          setRecording(null);
          if (key === null) return;
          void act(() => setKey(name, key, modifier)).then(setKeySet);
        }}
        onUsePackKey={(name) => {
          setResetDone(false);
          setKeySet(false);
          void act(() => restorePackKey(name));
        }}
      />
      <KeySheet rows={state.rows} />
    </Page>
  );
}

/** Why there are no keys to show: no pack installed, or its key layout can't be read; each with a way on. */
function NotReady({
  state,
  onRetry,
}: {
  state: Exclude<ControlsState, { state: 'ready' }>;
  onRetry: () => void;
}) {
  const t = useTexts();
  if (state.state === 'not-installed') {
    return <NotInstalled note={t.controls.notInstalled} className={styles.stack} />;
  }
  return (
    <div className={styles.stack}>
      <Status tone="warning">{t.controls.noPackData}</Status>
      <div>
        <Button size="small" onClick={onRetry}>
          {t.controls.tryAgain}
        </Button>
      </div>
    </div>
  );
}

/** A recorded key and modifier; a null key when recording was canceled. */
type OnRecorded = (name: string, key: string | null, modifier: string) => void;

/** The keys with what the page does with one: start recording, take the recorded key, or go back to the pack's. */
interface KeyListProps {
  rows: KeyRowView[];
  busy: boolean;
  recording: string | null;
  onRecord: (name: string) => void;
  onRecorded: OnRecorded;
  onUsePackKey: (name: string) => void;
}

/**
 * Every key in the pack's groups, with a search over names and keys. The group buttons on the left filter the list;
 * a search looks through all groups at once.
 */
function KeyList({ rows, busy, recording, onRecord, onRecorded, onUsePackKey }: KeyListProps) {
  const t = useTexts();
  const { language } = useAppData();
  const layout = useKeyboardLayout();
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const groupList = useRef<HTMLElement>(null);
  useMovingMark(groupList, group ?? '');

  // Each group by its English name, which picks it, with its name as the page shows it and its number of keys.
  const groups = useMemo(() => {
    const found = new Map<string, { name: ShownText; count: number }>();
    for (const row of rows) {
      const known = found.get(row.group);
      if (known === undefined) {
        found.set(row.group, { name: shownText(row.groupName, language), count: 1 });
      } else known.count++;
    }
    return [...found];
  }, [rows, language]);

  const shown = useMemo(() => {
    const words = normalize(deferredQuery);
    return rows.filter(
      (row) =>
        (group === null || row.group === group) &&
        (words === '' || searchText(row, language, layout).includes(words)),
    );
  }, [rows, group, deferredQuery, language, layout]);

  const groupName = group === null ? null : groups.find(([id]) => id === group)?.[1].name;
  const groupTitle =
    group === null ? (
      t.controls.allGroups
    ) : groupName === undefined || groupName === null ? (
      group
    ) : (
      <span lang={groupName.lang}>{groupName.text}</span>
    );

  return (
    <div className={styles.columns}>
      <div className={styles.groups}>
        <Panel title={t.controls.groups} size="grow" flush>
          <nav ref={groupList} aria-label={t.controls.groups} className={styles.groupList}>
            <GroupButton
              name={t.controls.allGroups}
              lang={undefined}
              count={rows.length}
              pressed={group === null}
              onPick={() => {
                setGroup(null);
              }}
            />
            {groups.map(([id, { name, count }]) => (
              <GroupButton
                key={id}
                name={name.text}
                lang={name.lang}
                count={count}
                pressed={group === id}
                onPick={() => {
                  setGroup(id);
                }}
              />
            ))}
          </nav>
        </Panel>
      </div>

      <div className={styles.keys}>
        <Panel
          title={groupTitle}
          count={<span aria-live="polite">{shown.length}</span>}
          tools={
            <div className={styles.find}>
              <TextField
                type="search"
                label={t.controls.find}
                placeholder={t.controls.findHint}
                value={query}
                onChange={setQuery}
              />
            </div>
          }
          size="grow"
          flush
        >
          <p className="panel-note">{t.controls.changeHint}</p>
          {shown.length === 0 && query.trim() !== '' && (
            <p className="panel-empty">{t.controls.noMatch(query.trim())}</p>
          )}
          <ul className="panel-rows">
            {shown.map((row) => (
              <KeyLine
                key={row.name}
                row={row}
                language={language}
                layout={layout}
                busy={busy}
                recording={recording === row.name}
                onRecord={onRecord}
                onRecorded={onRecorded}
                onUsePackKey={onUsePackKey}
              />
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

/** One group of keys with its number of keys; pressed while its keys are the ones listed. */
function GroupButton(props: {
  name: string;
  /** "en" when the name is the English one standing in for the app's language. */
  lang: string | undefined;
  count: number;
  pressed: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.group}
      aria-pressed={props.pressed}
      onClick={props.onPick}
    >
      <span
        className={styles.groupMark}
        data-chosen={props.pressed ? '' : undefined}
        aria-hidden="true"
      />
      <span className={styles.groupName} lang={props.lang}>
        {props.name}
      </span>
      <span className={styles.groupCount}>{props.count}</span>
    </button>
  );
}

interface KeyLineProps {
  row: KeyRowView;
  language: Language;
  layout: KeyboardLayout | undefined;
  busy: boolean;
  recording: boolean;
  onRecord: (name: string) => void;
  onRecorded: OnRecorded;
  onUsePackKey: (name: string) => void;
}

/**
 * One key: its name and what it does, the key it has now, and a button that records another. A key the player
 * changed names the pack's key with a way back to it, and a key shared with another action names that action.
 */
function KeyLine({
  row,
  language,
  layout,
  busy,
  recording,
  onRecord,
  onRecorded,
  onUsePackKey,
}: KeyLineProps) {
  const t = useTexts();
  const binding = row.current ?? row.pack;
  const label = keyLabel(row, language);
  if (recording) {
    return (
      <li className={styles.row}>
        <div className={styles.rowText}>
          <PackText text={row.label} language={language} />
          <PackText text={row.about} language={language} className={styles.about} />
        </div>
        <KeyRecorder
          label={label}
          onKey={(key, modifier) => {
            onRecorded(row.name, key, modifier);
          }}
          onCancel={() => {
            onRecorded(row.name, null, '');
          }}
        />
      </li>
    );
  }
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <PackText text={row.label} language={language} />
        <PackText text={row.about} language={language} className={styles.about} />
        <PackText text={row.note} language={language} className={styles.note} />
        {row.changed && (
          <div className={styles.packKey}>
            <span className={styles.note}>
              {t.controls.packKey(bindingName(row.pack.key, row.pack.modifier, language, layout))}
            </span>
            <Button
              size="small"
              disabled={busy}
              onClick={() => {
                onUsePackKey(row.name);
              }}
            >
              {t.controls.usePackKey}
            </Button>
          </div>
        )}
        {row.clashesWith.length > 0 && (
          <Status tone="warning">
            {t.controls.sameKeyAs(row.clashesWith.map((other) => keyLabel(other, language)))}
          </Status>
        )}
      </div>
      <button
        type="button"
        className={styles.keyButton}
        aria-label={t.controls.changeKey(
          label,
          bindingName(binding.key, binding.modifier, language, layout),
        )}
        disabled={busy}
        onClick={() => {
          onRecord(row.name);
        }}
      >
        <Keys binding={binding} language={language} layout={layout} />
      </button>
    </li>
  );
}

/**
 * Records the next key or mouse button pressed on it, with a modifier held: Ctrl+Z. A modifier pressed and let go
 * on its own is itself the key (Left Alt). Esc stops without a change.
 */
function KeyRecorder({
  label,
  onKey,
  onCancel,
}: {
  label: string;
  onKey: (key: string, modifier: string) => void;
  onCancel: () => void;
}) {
  const t = useTexts();
  const box = useRef<HTMLButtonElement>(null);
  // A modifier key held with no other key yet: its DOM code.
  const lone = useRef<string | null>(null);
  const [unusable, setUnusable] = useState(false);

  useEffect(() => {
    box.current?.focus();
  }, []);

  const keyDown = (event: KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.repeat) return;
    if (event.code === 'Escape') {
      onCancel();
      return;
    }
    if (modifierOfKey(event.code) !== null) {
      lone.current = event.code;
      return;
    }
    lone.current = null;
    const code = keyCode(event.code);
    if (code === null) {
      setUnusable(true);
      return;
    }
    onKey(code, heldModifier(event));
  };

  const keyUp = (event: KeyboardEvent) => {
    event.preventDefault();
    // Windows sends Print Screen only when it is let go.
    if (event.code === 'PrintScreen') {
      onKey('key.keyboard.print.screen', heldModifier(event));
      return;
    }
    if (lone.current !== null && lone.current === event.code) {
      const code = keyCode(event.code);
      lone.current = null;
      if (code !== null) onKey(code, '');
    }
  };

  const mouseDown = (event: MouseEvent) => {
    event.preventDefault();
    const code = mouseCode(event.button);
    if (code === null) {
      setUnusable(true);
      return;
    }
    onKey(code, heldModifier(event));
  };

  return (
    <div className={styles.recorder}>
      <button
        ref={box}
        type="button"
        className={styles.recordBox}
        aria-label={t.controls.recording(label)}
        onKeyDown={keyDown}
        onKeyUp={keyUp}
        onMouseDown={mouseDown}
        // The back and forward buttons would otherwise act when they are let go.
        onMouseUp={(event) => {
          event.preventDefault();
        }}
        onContextMenu={(event) => {
          event.preventDefault();
        }}
      >
        {t.controls.pressKey}
      </button>
      <Button
        size="small"
        onClick={() => {
          onKey(NOT_SET, '');
        }}
      >
        {t.controls.noKey}
      </Button>
      <Button size="small" onClick={onCancel}>
        {t.controls.cancel}
      </Button>
      {unusable && (
        <span className={styles.recordProblem} role="status">
          {t.controls.keyUnusable}
        </span>
      )}
    </div>
  );
}

/** A binding as keycaps: the modifier, a plus and the key, in the names of the player's keyboard layout. */
function Keys({
  binding,
  language,
  layout,
}: {
  binding: Binding;
  language: Language;
  layout: KeyboardLayout | undefined;
}) {
  const t = useTexts();
  if (binding.key.toLowerCase() === NOT_SET) {
    return (
      <span className={styles.keyCaps}>
        <span className={styles.notSet}>{t.controls.notSet}</span>
      </span>
    );
  }
  const modifier = modifierName(binding.modifier, language);
  return (
    <span className={styles.keyCaps}>
      {modifier !== null && (
        <>
          <Keycap>{modifier}</Keycap>
          <span className={styles.plus} aria-hidden="true">
            +
          </span>
        </>
      )}
      <Keycap>{keyName(binding.key, language, layout)}</Keycap>
    </span>
  );
}

/** A text from the pack in the app's language, else in English and marked as English for screen readers. */
function PackText({
  text,
  language,
  className,
}: {
  text: PackText;
  language: Language;
  className?: string | undefined;
}) {
  const shown = shownText(text, language);
  if (shown.text === '') return null;
  return (
    <span className={className} lang={shown.lang}>
      {shown.text}
    </span>
  );
}

/** A key's name as the page shows it; Minecraft's own name, or its options.txt name, when the layout has none. */
function keyLabel(key: { name: string; label: PackText | null }, language: Language): string {
  const label = key.label === null ? '' : shownText(key.label, language).text;
  return label || (actionName(key.name, language) ?? key.name);
}

/** Text as a search compares it: small letters, single spaces. */
const normalize = (text: string) => text.toLowerCase().replaceAll(/\s+/g, ' ').trim();

/** Everything a search can match on one row: its words as shown, and its key as written ("alt+j"). */
function searchText(row: KeyRowView, language: Language, layout: KeyboardLayout | undefined) {
  const binding = row.current ?? row.pack;
  return normalize(
    [
      shownText(row.label, language).text,
      shownText(row.about, language).text,
      shownText(row.note, language).text,
      shownText(row.groupName, language).text,
      bindingName(binding.key, binding.modifier, language, layout),
      bindingName(binding.key, binding.modifier, 'en', layout),
    ].join(' | '),
  );
}
