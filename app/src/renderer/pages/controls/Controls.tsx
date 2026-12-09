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
import { getControls, resetKeys, restorePackKey, setKey } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { TextButton } from '../../design/Button.tsx';
import { Confirm } from '../../design/Confirm.tsx';
import { Keycap } from '../../design/Keycap.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { TextField } from '../../design/TextField.tsx';
import { useNavigation } from '../../shell/navigation.ts';
import { actionName } from '../../texts/actions.ts';
import { bindingName, keyName, modifierName, type KeyboardLayout } from '../../texts/keys.ts';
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
} from '../../../shared/types.ts';

const NOT_SET = 'key.keyboard.unknown';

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
  const state = after ?? request.value;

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

  if (state === undefined) {
    return (
      <Page title={t.controls.title}>
        {request.status === 'failed' ? (
          <div className={styles.stack}>
            <Status tone="danger">{t.controls.failed}</Status>
            <div>
              <TextButton onClick={request.reload}>{t.controls.tryAgain}</TextButton>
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
            <TextButton
              onClick={() => {
                setAsking(true);
                setResetDone(false);
              }}
            >
              {t.controls.reset}
            </TextButton>
          )}
        </div>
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
        {problem !== null && (
          <div role="alert">
            <Status tone="danger">{t.problems[problem]}</Status>
          </div>
        )}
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
    </Page>
  );
}

function NotReady({
  state,
  onRetry,
}: {
  state: Exclude<ControlsState, { state: 'ready' }>;
  onRetry: () => void;
}) {
  const t = useTexts();
  const { open } = useNavigation();
  if (state.state === 'not-installed') {
    return (
      <div className={styles.stack}>
        <Status tone="idle">{t.controls.notInstalled}</Status>
        <div>
          <TextButton
            onClick={() => {
              open('home');
            }}
          >
            {t.nav.home}
          </TextButton>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.stack}>
      <Status tone="warning">{t.controls.noPackData}</Status>
      <div>
        <TextButton onClick={onRetry}>{t.controls.tryAgain}</TextButton>
      </div>
    </div>
  );
}

/** A recorded key and modifier; a null key when recording was cancelled. */
type OnRecorded = (name: string, key: string | null, modifier: string) => void;

interface KeyListProps {
  rows: KeyRowView[];
  busy: boolean;
  recording: string | null;
  onRecord: (name: string) => void;
  onRecorded: OnRecorded;
  onUsePackKey: (name: string) => void;
}

function KeyList({ rows, busy, recording, onRecord, onRecorded, onUsePackKey }: KeyListProps) {
  const t = useTexts();
  const { language } = useAppData();
  const layout = useKeyboardLayout();
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);

  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.group, (counts.get(row.group) ?? 0) + 1);
    return [...counts];
  }, [rows]);

  const shown = useMemo(() => {
    const words = normalise(deferredQuery);
    return rows.filter(
      (row) =>
        (group === null || row.group === group) &&
        (words === '' || searchText(row, language, layout).includes(words)),
    );
  }, [rows, group, deferredQuery, language, layout]);

  return (
    <div className={styles.columns}>
      <div className={styles.groups}>
        <Panel title={t.controls.groups} size="grow" flush>
          <nav aria-label={t.controls.groups} className={styles.groupList}>
            <GroupButton
              name={t.controls.allGroups}
              count={rows.length}
              pressed={group === null}
              onPick={() => {
                setGroup(null);
              }}
            />
            {groups.map(([name, count]) => (
              <GroupButton
                key={name}
                name={name}
                count={count}
                pressed={group === name}
                onPick={() => {
                  setGroup(name);
                }}
              />
            ))}
          </nav>
        </Panel>
      </div>

      <div className={styles.keys}>
        <Panel
          title={group ?? t.controls.allGroups}
          count={<span aria-live="polite">{t.controls.count(shown.length)}</span>}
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

function GroupButton(props: { name: string; count: number; pressed: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      className={styles.group}
      aria-pressed={props.pressed}
      onClick={props.onPick}
    >
      <span className={styles.groupMark} aria-hidden="true" />
      <span className={styles.groupName}>{props.name}</span>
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
  const label = row.label || (actionName(row.name, language) ?? row.name);
  if (recording) {
    return (
      <li className={styles.row}>
        <div className={styles.rowText}>
          <span>{row.label}</span>
          <About row={row} language={language} />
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
        <span>{row.label}</span>
        <About row={row} language={language} />
        {row.note !== '' && <span className={styles.note}>{row.note}</span>}
        {row.changed && (
          <span className={styles.note}>
            {t.controls.packKey(bindingName(row.pack.key, row.pack.modifier, language, layout))}
          </span>
        )}
        {row.clashesWith.length > 0 && (
          <Status tone="warning">
            {t.controls.sameKeyAs(
              row.clashesWith.map(
                (other) => other.label ?? actionName(other.name, language) ?? other.name,
              ),
            )}
          </Status>
        )}
      </div>
      {row.changed && (
        <TextButton
          disabled={busy}
          onClick={() => {
            onUsePackKey(row.name);
          }}
        >
          {t.controls.usePackKey}
        </TextButton>
      )}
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
      <TextButton
        onClick={() => {
          onKey(NOT_SET, '');
        }}
      >
        {t.controls.noKey}
      </TextButton>
      <TextButton onClick={onCancel}>{t.controls.cancel}</TextButton>
      {unusable && (
        <span className={styles.recordProblem} role="status">
          {t.controls.keyUnusable}
        </span>
      )}
    </div>
  );
}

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

/** What the key does: in Spanish when the app is, otherwise in English, as the pack's key list has it. */
function aboutLine(
  row: KeyRowView,
  language: Language,
): { text: string; lang: string | undefined } {
  if (language === 'es' && row.about.es !== '') return { text: row.about.es, lang: undefined };
  return { text: row.about.en, lang: language === 'en' ? undefined : 'en' };
}

function About({ row, language }: { row: KeyRowView; language: Language }) {
  const about = aboutLine(row, language);
  if (about.text === '') return null;
  return (
    <span className={styles.about} lang={about.lang}>
      {about.text}
    </span>
  );
}

const normalise = (text: string) => text.toLowerCase().replaceAll(/\s+/g, ' ').trim();

/** Everything a search can match on one row: its words, and its key as written ("alt+j"). */
function searchText(row: KeyRowView, language: Language, layout: KeyboardLayout | undefined) {
  const binding = row.current ?? row.pack;
  return normalise(
    [
      row.label,
      aboutLine(row, language).text,
      row.note,
      row.group,
      bindingName(binding.key, binding.modifier, language, layout),
      bindingName(binding.key, binding.modifier, 'en', layout),
    ].join(' | '),
  );
}
