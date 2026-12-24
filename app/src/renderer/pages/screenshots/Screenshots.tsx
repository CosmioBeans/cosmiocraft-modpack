// The Screenshots page: the pictures in the game folder's screenshots folder, as a grid of small copies and a viewer
// for one at a time. The files are read in the app's main process (src/core/service/screenshots.ts); this page only
// asks.
import { useEffect, useRef, useState } from 'react';
import styles from './Screenshots.module.css';
import {
  copyPicture,
  getControls,
  getPicture,
  getScreenshots,
  getThumbnail,
  openPicture,
  openScreenshotsFolder,
  showPicture,
  trashPicture,
} from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button, PageLink } from '../../design/Button.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { decimal } from '../../format.ts';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import { bindingName } from '../../texts/keys.ts';
import { useKeyboardLayout } from '../../useKeyboardLayout.ts';
import { useRequest } from '../../useRequest.ts';
import type { ActionProblem, Screenshot, ScreenshotsState } from '../../../shared/types.ts';

/**
 * The page: the grid, or the viewer on the picture the player opened. The list is read again whenever the app's
 * window comes back to the front.
 */
export function Screenshots() {
  const t = useTexts();
  const request = useRequest(getScreenshots);
  // The list after a picture went to the Trash, until the next look.
  const [after, setAfter] = useState<ScreenshotsState | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const state = after ?? request.value;
  const { reload } = request;

  // Pictures taken while the app was behind the game show when it comes back to the front.
  useEffect(() => {
    const look = () => {
      setAfter(null);
      reload();
    };
    window.addEventListener('focus', look);
    return () => {
      window.removeEventListener('focus', look);
    };
  }, [reload]);

  if (state === undefined) {
    return (
      <Page title={t.screenshots.title}>
        <div className={styles.stack}>
          {request.status === 'failed' ? (
            <>
              <Status tone="danger">{t.screenshots.failed}</Status>
              <div>
                <Button size="small" onClick={reload}>
                  {t.screenshots.tryAgain}
                </Button>
              </div>
            </>
          ) : (
            <Status tone="idle">{t.screenshots.loading}</Status>
          )}
        </div>
      </Page>
    );
  }

  if (state.state === 'not-installed') {
    return (
      <Page title={t.screenshots.title}>
        <NotInstalled />
      </Page>
    );
  }

  const index = viewing === null ? -1 : state.shots.findIndex((s) => s.name === viewing);
  return (
    <Page title={t.screenshots.title} fit>
      <div className={styles.frame}>
        {index >= 0 ? (
          <Viewer
            shots={state.shots}
            index={index}
            onMove={setViewing}
            onTrashed={(next, remaining) => {
              setAfter(remaining);
              setViewing(next);
            }}
          />
        ) : (
          <Grid shots={state.shots} onOpen={setViewing} />
        )}
      </div>
    </Page>
  );
}

/** Without a game folder there is nothing to show: a note, and a button to Home, which installs the pack. */
function NotInstalled() {
  const t = useTexts();
  const { open } = useNavigation();
  return (
    <div className={styles.stack}>
      <Status tone="idle">{t.screenshots.notInstalled}</Status>
      <div>
        <PageLink
          onClick={() => {
            open('home');
          }}
        >
          {t.nav.home}
        </PageLink>
      </div>
    </div>
  );
}

/** Every picture as a tile, newest first, with the time it was taken; a tile opens the viewer. */
function Grid({ shots, onOpen }: { shots: Screenshot[]; onOpen: (name: string) => void }) {
  const t = useTexts();
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <>
      <Panel
        title={t.screenshots.title}
        count={shots.length}
        tools={
          <Button
            size="small"
            onClick={() => {
              setProblem(null);
              void openScreenshotsFolder().then(
                (outcome) => {
                  if (!outcome.ok) setProblem(outcome.problem);
                },
                () => {
                  setProblem('unknown');
                },
              );
            }}
          >
            {t.screenshots.openFolder}
          </Button>
        }
        size="grow"
        flush
      >
        {shots.length === 0 ? (
          <EmptyNote />
        ) : (
          <ul className={styles.grid}>
            {shots.map((shot) => (
              <li key={shot.name}>
                <button
                  type="button"
                  className={styles.tile}
                  onClick={() => {
                    onOpen(shot.name);
                  }}
                >
                  <Thumbnail shot={shot} />
                  <span className={styles.when}>{when.format(shot.at)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {problem !== null && (
        <div role="alert" className={styles.result}>
          <Status tone="danger">{t.problems[problem]}</Status>
        </div>
      )}
    </>
  );
}

/** "No screenshots yet", with the key the player's game takes them with. */
function EmptyNote() {
  const t = useTexts();
  const { language } = useAppData();
  const layout = useKeyboardLayout();
  const controls = useRequest(getControls);
  const state = controls.value;
  let key: string | null = null;
  if (state?.state === 'ready') {
    const row = state.rows.find((r) => r.name === 'key.screenshot');
    const binding = row === undefined ? null : (row.current ?? row.pack);
    if (binding !== null && binding.key.toLowerCase() !== 'key.keyboard.unknown') {
      key = bindingName(binding.key, binding.modifier, language, layout);
    }
  }
  return (
    <p className="panel-empty">
      {key === null ? t.screenshots.empty : t.screenshots.emptyKey(key)}
    </p>
  );
}

// Small copies stay for the app's session, so going back to the grid shows them at once. A few are made at a
// time: each is read from disk in the app's main process.
const thumbnails = new Map<string, string | null>();
const waiting: (() => void)[] = [];
let making = 0;
const AT_ONCE = 3;

/** A picture's small copy is kept under its name, time and size: a changed file gets a new one. */
function thumbnailKey(shot: Screenshot): string {
  return `${shot.name}\n${String(shot.at)}\n${String(shot.size)}`;
}

/**
 * Asks for a picture's small copy, AT_ONCE at a time; the others wait their turn. The function it returns calls the
 * request off, for a tile that left the screen before its turn came.
 */
function queueThumbnail(shot: Screenshot, done: (url: string | null) => void): () => void {
  let canceled = false;
  const run = () => {
    if (canceled) {
      next();
      return;
    }
    making++;
    void getThumbnail(shot.name)
      .catch(() => null)
      .then((url) => {
        thumbnails.set(thumbnailKey(shot), url);
        if (!canceled) done(url);
      })
      .finally(() => {
        making--;
        next();
      });
  };
  if (making < AT_ONCE) run();
  else waiting.push(run);
  return () => {
    canceled = true;
  };
}

/** Starts waiting requests while there is room. */
function next() {
  while (making < AT_ONCE && waiting.length > 0) waiting.shift()?.();
}

/** A tile's picture, asked for once the tile scrolls into view. */
function Thumbnail({ shot }: { shot: Screenshot }) {
  const t = useTexts();
  const box = useRef<HTMLSpanElement>(null);
  const known = thumbnails.get(thumbnailKey(shot));
  const [url, setUrl] = useState<string | null | undefined>(known);

  useEffect(() => {
    if (url !== undefined) return;
    const element = box.current;
    if (element === null) return;
    let cancel: (() => void) | null = null;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting) || cancel !== null) return;
        cancel = queueThumbnail(shot, setUrl);
        seen.disconnect();
      },
      { rootMargin: '200px' },
    );
    seen.observe(element);
    return () => {
      seen.disconnect();
      cancel?.();
    };
  }, [shot, url]);

  return (
    <span ref={box} className={styles.thumb}>
      {typeof url === 'string' ? (
        <img src={url} alt="" draggable={false} />
      ) : url === null ? (
        <span className={styles.unreadable}>{t.screenshots.unreadable}</span>
      ) : null}
    </span>
  );
}

/**
 * One picture at its full size, with its time, size and place in the list, and what can be done with it: copy it,
 * open it, show it in its folder, move it to the Recycle Bin or the Trash. The arrow keys move to the pictures beside
 * it and Escape goes back to the grid. The small copy stands in until the full picture has loaded.
 */
function Viewer({
  shots,
  index,
  onMove,
  onTrashed,
}: {
  shots: Screenshot[];
  index: number;
  onMove: (name: string | null) => void;
  onTrashed: (next: string | null, remaining: ScreenshotsState) => void;
}) {
  const t = useTexts();
  const { info } = useAppData();
  const shot = shots[index];
  const previous = shots[index - 1];
  const following = shots[index + 1];
  const [picture, setPicture] = useState<{ name: string; url: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ name: string; text: string } | null>(null);
  const [problem, setProblem] = useState<ActionProblem | null>(null);
  const name = shot?.name ?? '';

  useEffect(() => {
    let current = true;
    getPicture(name).then(
      (url) => {
        if (current) setPicture({ name, url });
      },
      () => {
        if (current) setPicture({ name, url: null });
      },
    );
    return () => {
      current = false;
    };
  }, [name]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
      ) {
        return;
      }
      if (event.key === 'ArrowLeft' && previous !== undefined) onMove(previous.name);
      else if (event.key === 'ArrowRight' && following !== undefined) onMove(following.name);
      else if (event.key === 'Escape') onMove(null);
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', keys);
    return () => {
      window.removeEventListener('keydown', keys);
    };
  }, [previous, following, onMove]);

  if (shot === undefined) return null;
  const when = new Intl.DateTimeFormat(t.locale, { dateStyle: 'long', timeStyle: 'short' });
  const loaded = picture?.name === shot.name ? picture.url : undefined;
  const placeholder = thumbnails.get(thumbnailKey(shot)) ?? undefined;
  const size =
    shot.size >= 1024 * 1024
      ? t.screenshots.megabytes(decimal(t.locale, shot.size / 1024 / 1024))
      : t.screenshots.kilobytes(String(Math.max(1, Math.round(shot.size / 1024))));

  // Runs one of the picture's actions and keeps its outcome: a line that says it is done, or the problem.
  const act = async (
    action: () => Promise<{ ok: boolean; problem?: ActionProblem }>,
    done: string,
  ) => {
    setBusy(true);
    setProblem(null);
    setNote(null);
    try {
      const outcome = await action();
      if (outcome.ok) setNote({ name: shot.name, text: done });
      else setProblem(outcome.problem ?? 'unknown');
    } catch {
      setProblem('unknown');
    } finally {
      setBusy(false);
    }
  };

  // After a picture went to the Trash the viewer moves to the one after it, else the one before, else the grid.
  const trash = async () => {
    setBusy(true);
    setProblem(null);
    setNote(null);
    try {
      const outcome = await trashPicture(shot.name);
      if (outcome.ok) {
        const remaining = outcome.value;
        const names = remaining.state === 'ready' ? remaining.shots.map((s) => s.name) : [];
        const next = [following?.name, previous?.name].find(
          (n) => n !== undefined && names.includes(n),
        );
        setNote({ name: next ?? '', text: t.screenshots.trashed[info.platform] });
        onTrashed(next ?? null, remaining);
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
    <Panel
      title={t.screenshots.picture(when.format(shot.at))}
      count={t.screenshots.position(index + 1, shots.length)}
      tools={
        <>
          <Button
            size="small"
            disabled={previous === undefined}
            onClick={() => {
              if (previous !== undefined) onMove(previous.name);
            }}
          >
            {t.screenshots.previous}
          </Button>
          <Button
            size="small"
            disabled={following === undefined}
            onClick={() => {
              if (following !== undefined) onMove(following.name);
            }}
          >
            {t.screenshots.next}
          </Button>
          <Button
            size="small"
            onClick={() => {
              onMove(null);
            }}
          >
            {t.screenshots.all}
          </Button>
        </>
      }
      size="grow"
      flush
    >
      <div className={styles.viewer}>
        <div className={styles.picture}>
          {loaded === null ? (
            <span className={styles.unreadable}>{t.screenshots.unreadable}</span>
          ) : (
            (loaded ?? placeholder) !== undefined && (
              <img src={loaded ?? placeholder} alt={t.screenshots.picture(when.format(shot.at))} />
            )
          )}
        </div>
        <div className={styles.actions}>
          <Button
            tone="primary"
            disabled={busy || loaded === null}
            onClick={() => {
              void act(() => copyPicture(shot.name), t.screenshots.copied);
            }}
          >
            {t.screenshots.copy}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              void act(() => openPicture(shot.name), '');
            }}
          >
            {t.screenshots.open}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              void showPicture(shot.name);
            }}
          >
            {t.screenshots.show}
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              void trash();
            }}
          >
            {t.screenshots.trash[info.platform]}
          </Button>
          <span className={styles.facts}>{`${shot.name}, ${size}`}</span>
        </div>
        {note !== null && note.text !== '' && note.name === shot.name && (
          <Status tone="good" live>
            {note.text}
          </Status>
        )}
        {problem !== null && (
          <div role="alert">
            <Status tone="danger">{t.problems[problem]}</Status>
          </div>
        )}
        <p className={styles.keys}>{t.screenshots.keys}</p>
      </div>
    </Panel>
  );
}
