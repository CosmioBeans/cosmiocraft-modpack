import { useDeferredValue, useMemo, useState } from 'react';
import styles from './Controls.module.css';
import { getControls, resetKeys, restorePackKey } from '../../api.ts';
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
    <Page title={t.controls.title} width="wide" fit>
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
        {problem !== null && (
          <div role="alert">
            <Status tone="danger">{t.problems[problem]}</Status>
          </div>
        )}
      </div>

      <KeyList
        rows={state.rows}
        busy={busy}
        onUsePackKey={(name) => {
          setResetDone(false);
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

interface KeyListProps {
  rows: KeyRowView[];
  busy: boolean;
  onUsePackKey: (name: string) => void;
}

function KeyList({ rows, busy, onUsePackKey }: KeyListProps) {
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
  onUsePackKey: (name: string) => void;
}

function KeyLine({ row, language, layout, busy, onUsePackKey }: KeyLineProps) {
  const t = useTexts();
  const binding = row.current ?? row.pack;
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <span>{row.label}</span>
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
      <Keys binding={binding} language={language} layout={layout} />
    </li>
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

const normalise = (text: string) => text.toLowerCase().replaceAll(/\s+/g, ' ').trim();

/** Everything a search can match on one row: its words, and its key as written ("alt+j"). */
function searchText(row: KeyRowView, language: Language, layout: KeyboardLayout | undefined) {
  const binding = row.current ?? row.pack;
  return normalise(
    [
      row.label,
      row.note,
      row.group,
      bindingName(binding.key, binding.modifier, language, layout),
      bindingName(binding.key, binding.modifier, 'en', layout),
    ].join(' | '),
  );
}
