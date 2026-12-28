// The Extras page: the graphics level (Low, Medium or High, each a set of game and mod settings) and the optional
// mods, shader packs and gun packs a player can add to the pack. Nothing changes in the game until Apply.
import { useState } from 'react';
import styles from './Extras.module.css';
import { ShaderPacks } from './ShaderPacks.tsx';
import { getExtras, getGraphics, setGraphics } from '../../api.ts';
import { ExtraLine, InstallView, missingNeeds } from '../../install/InstallView.tsx';
import { useInstall } from '../../install/useInstall.ts';
import { Button } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { NotInstalled } from '../../shell/NotInstalled.tsx';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import {
  GRAPHICS_LEVELS,
  type ActionProblem,
  type ExtraView,
  type GraphicsLevel,
  type GraphicsState,
} from '../../../shared/types.ts';

/**
 * The page: the graphics levels, then the optional mods, and under them the shader packs that come with one, each
 * with a picture. All need the pack installed.
 */
export function Extras() {
  const t = useTexts();
  const request = useRequest(getGraphics);
  // What the core answered after Apply replaces the first answer.
  const [after, setAfter] = useState<GraphicsState | null>(null);
  const state = after ?? request.value;

  if (state === undefined) {
    return (
      <Page title={t.extras.title}>
        <div className={styles.stack}>
          {request.status === 'failed' ? (
            <>
              <Status tone="danger">{t.extras.failed}</Status>
              <div>
                <Button size="small" onClick={request.reload}>
                  {t.extras.tryAgain}
                </Button>
              </div>
            </>
          ) : (
            <Status tone="idle">{t.extras.loading}</Status>
          )}
        </div>
      </Page>
    );
  }

  if (state.state === 'not-installed') {
    return (
      <Page title={t.extras.title}>
        <NotInstalled note={t.extras.notInstalled} className={styles.stack} />
      </Page>
    );
  }

  return (
    <Page title={t.extras.title}>
      <Graphics
        saved={state.level}
        incomplete={state.incomplete}
        suggested={state.suggested}
        onSaved={setAfter}
      />
      <OptionalMods />
    </Page>
  );
}

/** The extras: switched here, then applied together, which adds or takes out their files. */
function OptionalMods() {
  const t = useTexts();
  const request = useRequest(getExtras);
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const install = useInstall('extras', () => {
    request.reload();
    setPicked(null);
  });
  const state = request.value;

  if (state === undefined) {
    // The panel stands from the start, so the page doesn't grow by a panel when the list arrives.
    return (
      <div className={styles.mods}>
        <Panel title={t.extras.mods}>
          {request.status === 'failed' ? (
            <div className={styles.modsState}>
              <Status tone="danger">{t.extras.modsFailed}</Status>
              <div>
                <Button size="small" onClick={request.reload}>
                  {t.extras.tryAgain}
                </Button>
              </div>
            </div>
          ) : (
            <Status tone="idle">{t.extras.loading}</Status>
          )}
        </Panel>
      </div>
    );
  }
  if (state.state === 'not-installed') return null;
  if (state.state === 'no-pack-data') {
    return (
      <div className={styles.mods}>
        <Panel title={t.extras.mods}>
          <Status tone="warning">{t.extras.modsOffline}</Status>
        </Panel>
      </div>
    );
  }

  const saved = new Set(state.extras.filter((e) => e.chosen).map((e) => e.slug));
  const chosen = picked ?? saved;
  const changes = state.extras.filter((e) => chosen.has(e.slug) !== saved.has(e.slug)).length;
  const missing = missingNeeds(state.extras, chosen);
  const working = install.phase.name === 'preparing' || install.phase.name === 'running';

  return (
    <div className={styles.mods}>
      <Panel title={t.extras.mods} size="tall" flush>
        <div className="panel-rows">
          {state.extras.map((extra) => (
            <ExtraLine
              key={extra.slug}
              extra={withoutShaderPacks(extra)}
              all={state.extras}
              on={chosen.has(extra.slug)}
              disabled={working}
              onChange={(on) => {
                const next = new Set(chosen);
                if (on) next.add(extra.slug);
                else next.delete(extra.slug);
                setPicked(next);
                if (install.phase.name === 'done' || install.phase.name === 'failed')
                  install.reset();
              }}
            />
          ))}
        </div>
      </Panel>
      {missing.length > 0 && <Status tone="warning">{t.install.missing(missing)}</Status>}
      {changes > 0 && install.phase.name === 'idle' && (
        <div className={styles.actions}>
          <Button
            tone="primary"
            size="large"
            disabled={missing.length > 0}
            onClick={() => {
              install.begin({ kind: 'extras', extras: [...chosen] }, true);
            }}
          >
            {t.extras.applyMods(changes)}
          </Button>
          <Button
            onClick={() => {
              setPicked(null);
            }}
          >
            {t.extras.undo}
          </Button>
        </div>
      )}
      <InstallView
        install={install}
        onCancel={install.reset}
        onRetry={() => {
          install.begin({ kind: 'extras', extras: [...chosen] }, true);
        }}
      />
      {state.extras
        .filter((extra) => extra.shaderPacks.length > 0)
        .map((extra) => (
          <ShaderPacks key={extra.slug} extra={extra.name} packs={extra.shaderPacks} />
        ))}
    </div>
  );
}

/** An extra without the names of its shader packs: the panel under the list shows those, each with a picture. */
function withoutShaderPacks(extra: ExtraView): ExtraView {
  if (extra.shaderPacks.length === 0) return extra;
  const shown = new Set(extra.shaderPacks.map((pack) => pack.name));
  return { ...extra, comesWith: extra.comesWith.filter((name) => !shown.has(name)) };
}

interface GraphicsProps {
  /** The level the game is at now, or null for the player's own mix. */
  saved: GraphicsLevel | null;
  /** The saved level lacks some of its mod settings, so it can be applied again. */
  incomplete: boolean;
  suggested: GraphicsLevel;
  onSaved: (state: GraphicsState) => void;
}

/** The three levels. A pick is only a choice until Apply, so trying the notes out changes nothing. */
function Graphics({ saved, incomplete, suggested, onSaved }: GraphicsProps) {
  const t = useTexts();
  const [picked, setPicked] = useState<GraphicsLevel | null>(saved);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const changed = picked !== null && (picked !== saved || incomplete);

  const apply = async (level: GraphicsLevel) => {
    setBusy(true);
    setProblem(null);
    try {
      const outcome = await setGraphics(level);
      if (outcome.ok) {
        setDone(true);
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
    <section aria-labelledby="graphics-heading" className={styles.graphics}>
      <h2 id="graphics-heading" className={styles.heading}>
        {t.extras.graphics}
      </h2>
      <Choice
        label={t.extras.level}
        options={GRAPHICS_LEVELS.map((level) => ({ value: level, label: t.extras.levels[level] }))}
        value={picked}
        onChange={(level) => {
          setPicked(level);
          setDone(false);
        }}
      />
      <p className={styles.note}>
        {picked === null ? t.extras.ownMix : t.extras.levelNotes[picked]}
      </p>
      <p className={styles.aside}>{t.extras.suits(t.extras.levels[suggested])}</p>

      {changed && (
        <div className={styles.actions}>
          <Button
            tone="primary"
            size="large"
            disabled={busy}
            onClick={() => {
              void apply(picked);
            }}
          >
            {busy ? t.extras.saving : t.extras.apply}
          </Button>
          {picked !== saved && (
            <Button
              disabled={busy}
              onClick={() => {
                setPicked(saved);
                setProblem(null);
              }}
            >
              {t.extras.undo}
            </Button>
          )}
        </div>
      )}
      {done && !changed && (
        <div className={styles.result}>
          <Status tone="good" size="large" live>
            {t.extras.saved}
          </Status>
        </div>
      )}
      {problem !== null && (
        <div className={styles.result}>
          <ProblemNote
            problem={problem}
            onRetry={() => {
              if (picked !== null) void apply(picked);
            }}
          />
        </div>
      )}
    </section>
  );
}
