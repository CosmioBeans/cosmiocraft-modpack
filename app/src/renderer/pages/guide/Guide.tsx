// The Pack Guide: the pack's mods and the quest book's chapters, as two lists, read from the release the installed
// pack was built from.
import { useCallback, useDeferredValue, useEffect, useId, useMemo, useState } from 'react';
import styles from './Guide.module.css';
import { WorldList } from './Worlds.tsx';
import { getGuide, openModPage, openModWiki } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { TextField } from '../../design/TextField.tsx';
import { LinkedText } from '../../shell/LinkedText.tsx';
import { shownText } from '../../texts/pack-text.ts';
import { useTexts } from '../../texts/index.tsx';
import { releaseTroubleText } from '../../texts/release.ts';
import { useKeptView } from '../../useKeptView.ts';
import { useRequest } from '../../useRequest.ts';
import type { GuideGroup, GuideMod, GuideQuest, GuideQuestTask } from '../../../shared/types.ts';

/** The guide's two lists. */
type View = 'mods' | 'chapters' | 'worlds';

/**
 * The page: one of the three lists. A mod's row has buttons that open its page and its wiki in the browser, and a
 * world's row a button that opens its quest chapter in the chapters' list. The page opens on the list it was left on.
 */
export function Guide() {
  const t = useTexts();
  const { language } = useAppData();
  // The quest book is asked for in the app's language, and again when the language changes.
  const load = useCallback(() => getGuide(language), [language]);
  const request = useRequest(load, language);
  const [view, setView] = useKeptView<View>('guide', 'mods');
  // The chapter a world's button asked for: the chapters' list opens with it unfolded and in view.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const state = request.value;

  if (state === undefined || state.state === 'no-pack-data') {
    const failed = request.status === 'failed' || state?.state === 'no-pack-data';
    return (
      <Page title={t.guide.title}>
        <div className={styles.stack}>
          {failed ? (
            <>
              <Status tone="warning">
                {state?.state === 'no-pack-data' && state.trouble !== null
                  ? releaseTroubleText(state.trouble, t)
                  : t.guide.offline}
              </Status>
              <div>
                <Button size="small" onClick={request.reload}>
                  {t.guide.tryAgain}
                </Button>
              </div>
            </>
          ) : (
            <Status tone="idle">{t.guide.loading}</Status>
          )}
        </div>
      </Page>
    );
  }

  return (
    <Page title={t.guide.title} fit>
      <div className={styles.views}>
        <Choice
          label={t.guide.view}
          options={[
            { value: 'mods', label: t.guide.views.mods },
            { value: 'chapters', label: t.guide.views.chapters },
            { value: 'worlds', label: t.guide.views.worlds },
          ]}
          value={view}
          onChange={(next) => {
            setOpenAt(null);
            setView(next);
          }}
        />
        <p className={styles.version}>
          {state.installed
            ? t.guide.installed(state.version)
            : state.trouble === null
              ? t.guide.latest(state.version)
              : `${t.guide.cached(state.version)} ${releaseTroubleText(state.trouble, t)}`}
        </p>
      </div>
      <div className={styles.frame}>
        {view === 'mods' ? (
          <ModList mods={state.mods} version={state.version} marksNew={state.marksNew} />
        ) : view === 'chapters' ? (
          <ChapterList groups={state.groups} version={state.version} openAt={openAt} />
        ) : (
          <WorldList
            mods={state.mods}
            groups={state.groups}
            onOpenChapter={(key) => {
              setOpenAt(key);
              setView('chapters');
            }}
          />
        )}
      </div>
    </Page>
  );
}

/** Lowercase, without accents, so "cafe" finds "café". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** The pack's mods by name, with a search over names and descriptions. Libraries are hidden until the tick asks. */
function ModList({
  mods,
  version,
  marksNew,
}: {
  mods: GuideMod[];
  version: string;
  marksNew: boolean;
}) {
  const t = useTexts();
  const [query, setQuery] = useState('');
  const [libraries, setLibraries] = useState(false);
  const deferred = useDeferredValue(query);

  const shown = useMemo(() => {
    const words = normalize(deferred);
    return mods.filter(
      (mod) =>
        (libraries || !mod.library) &&
        (words === '' ||
          normalize(
            `${mod.name} ${mod.about.en} ${mod.about.es} ${mod.neededBy.join(' ')}`,
          ).includes(words)),
    );
  }, [mods, libraries, deferred]);

  const fresh = marksNew ? shown.filter((mod) => mod.isNew) : [];
  const rest = marksNew ? shown.filter((mod) => !mod.isNew) : shown;

  return (
    <Panel
      title={t.guide.mods}
      count={<span aria-live="polite">{shown.length}</span>}
      tools={
        <>
          <Tick label={t.guide.libraries} on={libraries} onChange={setLibraries} />
          <div className={styles.find}>
            <TextField
              type="search"
              label={t.guide.find}
              placeholder={t.guide.findHint}
              value={query}
              onChange={setQuery}
            />
          </div>
        </>
      }
      size="grow"
      flush
    >
      {shown.length === 0 && query.trim() !== '' && (
        <p className="panel-empty">{t.guide.noMatch(query.trim())}</p>
      )}
      <ul className="panel-rows">
        {fresh.length > 0 && (
          <>
            <li className={styles.groupHead}>{t.guide.newIn(version)}</li>
            {fresh.map((mod) => (
              <ModRow key={mod.slug} mod={mod} />
            ))}
            {rest.length > 0 && <li className={styles.groupHead}>{t.guide.otherMods}</li>}
          </>
        )}
        {rest.map((mod) => (
          <ModRow key={mod.slug} mod={mod} />
        ))}
      </ul>
    </Panel>
  );
}

/**
 * One mod: its name, what it adds, what kind it is (optional, a library, a shader pack, a gun pack) and which mods
 * need it, with a button to its page on the web.
 */
function ModRow({ mod }: { mod: GuideMod }) {
  const t = useTexts();
  const { language } = useAppData();
  const about = shownText(mod.about, language);
  // Every row's button reads "Mod page": the mod's name tells a screen reader which one.
  const nameId = useId();
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <span id={nameId} className={styles.rowLabel}>
          {mod.name}
        </span>
        {about.text !== '' && (
          <span className={styles.rowDetail} lang={about.lang}>
            {about.text}
          </span>
        )}
        {mod.optional && <span className={styles.rowMeta}>{t.guide.optional}</span>}
        {mod.library && <span className={styles.rowMeta}>{t.guide.library}</span>}
        {mod.type === 'shaderpack' && <span className={styles.rowMeta}>{t.guide.shaderPack}</span>}
        {mod.type === 'gunpack' && <span className={styles.rowMeta}>{t.guide.gunPack}</span>}
        {mod.comesWith.length > 0 && (
          <span className={styles.rowMeta}>{t.guide.comesWith(mod.comesWith)}</span>
        )}
        {mod.neededBy.length > 0 && (
          <span className={styles.rowDetail}>{t.guide.neededBy(mod.neededBy)}</span>
        )}
      </div>
      {(mod.hasPage || mod.hasWiki) && (
        <span className={styles.links}>
          {mod.hasWiki && (
            <button
              type="button"
              className={styles.pageLink}
              aria-describedby={nameId}
              onClick={() => {
                void openModWiki(mod.slug);
              }}
            >
              {t.guide.wiki}
            </button>
          )}
          {mod.hasPage && (
            <button
              type="button"
              className={styles.pageLink}
              aria-describedby={nameId}
              onClick={() => {
                void openModPage(mod.slug);
              }}
            >
              {t.guide.page}
            </button>
          )}
        </span>
      )}
    </li>
  );
}

/** A small square that fills when on: shows or hides part of a list. */
function Tick({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      className={styles.tick}
      onClick={() => {
        onChange(!on);
      }}
    >
      <span className={styles.ring} aria-hidden="true" />
      {label}
    </button>
  );
}

/** "aether:ambrosium_shard" as "Ambrosium shard": the book names things by ID, and the guide has no game texts. */
function idName(id: string): string {
  const path = id.replace(/^#/, '').split(':').pop() ?? id;
  const words = (path.split('/').pop() ?? path).replace(/[_.]+/g, ' ').trim();
  return words === '' ? id : words.charAt(0).toUpperCase() + words.slice(1);
}

type Texts = ReturnType<typeof useTexts>;

/** What a task asks for, in a line. */
function taskLine(t: Texts, task: GuideQuestTask): string {
  const what = task.kind === 'checkmark' ? task.what : idName(task.what);
  const words = t.guide.task;
  switch (task.kind) {
    case 'item':
      return words.item(what, task.count);
    case 'kill':
      return words.kill(what, task.count);
    case 'advancement':
      return words.advancement(what);
    case 'structure':
      return words.structure(what);
    case 'biome':
      return words.biome(what);
    case 'dimension':
      return words.dimension(what);
    case 'stat':
      return words.stat(what, task.count);
    case 'checkmark':
      return what === '' ? words.tick : words.checkmark(what);
    default:
      return words.other;
  }
}

/** The words a search can find in a quest: its title, texts and tasks, in English as the book is. */
function questText(t: Texts, quest: GuideQuest): string {
  return normalize(
    [
      quest.title,
      quest.subtitle,
      ...quest.text,
      ...quest.tasks.map((task) => taskLine(t, task)),
    ].join(' '),
  );
}

/**
 * The quest book's chapters in their groups, each folded shut until opened, with a search over the quests' titles,
 * texts and tasks.
 */
function ChapterList({
  groups,
  version,
  openAt,
}: {
  groups: GuideGroup[];
  version: string;
  /** A chapter to show unfolded and in view when the list opens. */
  openAt: string | null;
}) {
  const t = useTexts();
  const [open, setOpen] = useState<ReadonlySet<string>>(
    () => new Set(openAt === null ? [] : [openAt]),
  );
  useEffect(() => {
    if (openAt !== null) {
      document.getElementById(chapterId(openAt))?.scrollIntoView({ block: 'start' });
    }
  }, [openAt]);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const chapters = groups.reduce((n, g) => n + g.chapters.length, 0);
  const quests = groups.reduce(
    (n, g) => n + g.chapters.reduce((m, c) => m + c.quests.length, 0),
    0,
  );

  // While searching, each chapter shows the quests that match: all of them when its own title does.
  const found = useMemo(() => {
    const words = normalize(deferred);
    if (words === '') return null;
    const shown = new Map<string, GuideQuest[]>();
    for (const group of groups) {
      for (const chapter of group.chapters) {
        const titleMatches = normalize(`${chapter.title} ${chapter.subtitle}`).includes(words);
        const matches = titleMatches
          ? chapter.quests
          : chapter.quests.filter((quest) => questText(t, quest).includes(words));
        if (matches.length > 0) shown.set(chapter.key, matches);
      }
    }
    return shown;
  }, [groups, deferred, t]);

  const matchCount =
    found === null ? 0 : [...found.values()].reduce((n, list) => n + list.length, 0);
  const toggle = (key: string) => {
    const next = new Set(open);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setOpen(next);
  };

  return (
    <Panel
      title={t.guide.chapters}
      count={
        chapters === 0 ? undefined : (
          <span aria-live="polite">
            {found === null
              ? t.guide.chapterCount(chapters, quests)
              : t.guide.questMatches(matchCount)}
          </span>
        )
      }
      tools={
        chapters === 0 ? undefined : (
          <div className={styles.find}>
            <TextField
              type="search"
              label={t.guide.findQuest}
              placeholder={t.guide.findQuestHint}
              value={query}
              onChange={setQuery}
            />
          </div>
        )
      }
      size="grow"
      flush
    >
      {chapters === 0 ? (
        <p className="panel-empty">{t.guide.noBook}</p>
      ) : (
        <>
          <p className="panel-note">
            <LinkedText parts={t.guide.bookNote} />
          </p>
          {found !== null && found.size === 0 && (
            <p className="panel-empty">{t.guide.noQuestMatch(query.trim())}</p>
          )}
          <ul className="panel-rows">
            {groups.map((group, g) => (
              <GroupRows
                key={g}
                group={group}
                version={version}
                open={open}
                found={found}
                onToggle={toggle}
              />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

/** The id of a chapter's row, by which the list scrolls to it. */
function chapterId(key: string): string {
  return `chapter-${key}`;
}

/** One group of chapters: a row per chapter, and under an open one its quests. */
function GroupRows({
  group,
  version,
  open,
  found,
  onToggle,
}: {
  group: GuideGroup;
  version: string;
  open: ReadonlySet<string>;
  /** While searching: the quests to show in each chapter that has any. */
  found: ReadonlyMap<string, GuideQuest[]> | null;
  onToggle: (key: string) => void;
}) {
  const t = useTexts();
  // The quest book is written in English.
  const english = t.locale === 'en' ? undefined : 'en';
  const chapters =
    found === null ? group.chapters : group.chapters.filter((chapter) => found.has(chapter.key));
  if (chapters.length === 0) return null;
  return (
    <>
      {group.title === '' ? (
        <li className={styles.groupHead}>{t.guide.ungrouped}</li>
      ) : (
        <li className={styles.groupHead} lang={english}>
          {group.title}
        </li>
      )}
      {chapters.map((chapter) => {
        const listId = `quests-${chapter.key}`;
        const head = (
          <>
            <span className={styles.sign} aria-hidden="true" />
            <span className={styles.rowText}>
              <span className={styles.rowLabel} lang={english}>
                {chapter.title}
              </span>
              {chapter.subtitle !== '' && (
                <span className={styles.rowDetail} lang={english}>
                  {chapter.subtitle}
                </span>
              )}
              {chapter.isNew && <span className={styles.newMark}>{t.guide.newIn(version)}</span>}
            </span>
            <span className={styles.quests}>{t.guide.questCount(chapter.quests.length)}</span>
          </>
        );
        // While searching, every chapter with a match is open and shows only what matches.
        if (found !== null) {
          return (
            <li key={chapter.key} className={styles.chapter}>
              <div className={styles.chapterHead} data-open="">
                {head}
              </div>
              <QuestList id={listId} quests={found.get(chapter.key) ?? []} english={english} />
            </li>
          );
        }
        const expanded = open.has(chapter.key);
        return (
          <li key={chapter.key} id={chapterId(chapter.key)} className={styles.chapter}>
            <button
              type="button"
              className={styles.chapterHead}
              aria-expanded={expanded}
              aria-controls={expanded ? listId : undefined}
              onClick={() => {
                onToggle(chapter.key);
              }}
            >
              {head}
            </button>
            {expanded && (
              <div className="unfold">
                <QuestList id={listId} quests={chapter.quests} english={english} />
              </div>
            )}
          </li>
        );
      })}
    </>
  );
}

/** A chapter's quests: each with its title, its tasks, and whether it is optional or can be done again. */
function QuestList({
  id,
  quests,
  english,
}: {
  id: string;
  quests: GuideQuest[];
  english: string | undefined;
}) {
  const t = useTexts();
  return (
    <ol id={id} className={styles.questList}>
      {quests.map((quest, index) => {
        const tasks = quest.tasks.map((task) => taskLine(t, task));
        const marks = [
          quest.optional ? t.guide.questOptional : null,
          quest.repeatable ? t.guide.questRepeatable : null,
        ].filter((mark): mark is string => mark !== null);
        return (
          <li key={index} className={styles.quest}>
            <span className={styles.questTitle} lang={english}>
              {quest.title === '' ? (tasks[0] ?? '') : quest.title}
            </span>
            {quest.subtitle !== '' && (
              <span className={styles.questSubtitle} lang={english}>
                {quest.subtitle}
              </span>
            )}
            {marks.length > 0 && <span className={styles.rowMeta}>{marks.join(', ')}</span>}
            {quest.text.map((paragraph, p) => (
              <p key={p} className={styles.questText} lang={english}>
                {paragraph}
              </p>
            ))}
            {tasks.length > 0 && (
              <ul className={styles.tasks} aria-label={t.guide.questTasks}>
                {tasks.map((line, n) => (
                  <li key={n}>{line}</li>
                ))}
              </ul>
            )}
            {quest.after.length > 0 && (
              <span className={styles.rowMeta}>{t.guide.questAfter(quest.after)}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
