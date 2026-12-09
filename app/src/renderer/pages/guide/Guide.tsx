import { useDeferredValue, useMemo, useState } from 'react';
import styles from './Guide.module.css';
import { getGuide, openModPage } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { TextButton } from '../../design/Button.tsx';
import { Choice } from '../../design/Choice.tsx';
import { Page } from '../../design/Page.tsx';
import { Panel } from '../../design/Panel.tsx';
import { Status } from '../../design/Status.tsx';
import { TextField } from '../../design/TextField.tsx';
import { LinkedText } from '../../shell/LinkedText.tsx';
import { useTexts } from '../../texts/index.tsx';
import { useRequest } from '../../useRequest.ts';
import type { GuideGroup, GuideMod, Language } from '../../../shared/types.ts';

type View = 'mods' | 'chapters';

export function Guide() {
  const t = useTexts();
  const request = useRequest(getGuide);
  const [view, setView] = useState<View>('mods');
  const state = request.value;

  if (state === undefined || state.state === 'no-pack-data') {
    const failed = request.status === 'failed' || state?.state === 'no-pack-data';
    return (
      <Page title={t.guide.title}>
        <div className={styles.stack}>
          {failed ? (
            <>
              <Status tone="warning">{t.guide.offline}</Status>
              <div>
                <TextButton onClick={request.reload}>{t.guide.tryAgain}</TextButton>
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
    <Page title={t.guide.title} width="wide" fit>
      <p className={styles.version}>
        {state.installed ? t.guide.installed(state.version) : t.guide.latest(state.version)}
      </p>
      <div className={styles.views}>
        <Choice
          label={t.guide.view}
          options={[
            { value: 'mods', label: t.guide.views.mods },
            { value: 'chapters', label: t.guide.views.chapters },
          ]}
          value={view}
          onChange={setView}
        />
      </div>
      <div className={styles.frame}>
        {view === 'mods' ? (
          <ModList mods={state.mods} version={state.version} marksNew={state.marksNew} />
        ) : (
          <ChapterList groups={state.groups} version={state.version} />
        )}
      </div>
    </Page>
  );
}

/** Lowercase, without accents, so "cafe" finds "café". */
function normalise(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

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
    const words = normalise(deferred);
    return mods.filter(
      (mod) =>
        (libraries || !mod.library) &&
        (words === '' || normalise(`${mod.name} ${mod.about.en} ${mod.about.es}`).includes(words)),
    );
  }, [mods, libraries, deferred]);

  const fresh = marksNew ? shown.filter((mod) => mod.isNew) : [];
  const rest = marksNew ? shown.filter((mod) => !mod.isNew) : shown;

  return (
    <Panel
      title={t.guide.mods}
      count={<span aria-live="polite">{t.guide.modCount(shown.length)}</span>}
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

/** The line in the player's language: Spanish where the pack has it, else English. */
function aboutLine(mod: GuideMod, language: Language): { text: string; lang: string | undefined } {
  if (language === 'es' && mod.about.es !== '') return { text: mod.about.es, lang: undefined };
  return { text: mod.about.en, lang: language === 'en' ? undefined : 'en' };
}

function ModRow({ mod }: { mod: GuideMod }) {
  const t = useTexts();
  const { language } = useAppData();
  const about = aboutLine(mod, language);
  return (
    <li className={styles.row}>
      <div className={styles.rowText}>
        <span className={styles.rowLabel}>{mod.name}</span>
        {about.text !== '' && (
          <span className={styles.rowDetail} lang={about.lang}>
            {about.text}
          </span>
        )}
        {mod.optional && <span className={styles.rowMeta}>{t.guide.optional}</span>}
        {mod.library && <span className={styles.rowMeta}>{t.guide.library}</span>}
      </div>
      {mod.hasPage && (
        <button
          type="button"
          className={styles.pageLink}
          onClick={() => {
            void openModPage(mod.slug);
          }}
        >
          {t.guide.page}
        </button>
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

function ChapterList({ groups, version }: { groups: GuideGroup[]; version: string }) {
  const t = useTexts();
  const chapters = groups.reduce((n, g) => n + g.chapters.length, 0);
  const quests = groups.reduce((n, g) => n + g.chapters.reduce((m, c) => m + c.quests, 0), 0);
  return (
    <Panel
      title={t.guide.chapters}
      count={chapters === 0 ? undefined : t.guide.chapterCount(chapters, quests)}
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
          <ul className="panel-rows">
            {groups.map((group, g) => (
              <GroupRows key={g} group={group} version={version} />
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

function GroupRows({ group, version }: { group: GuideGroup; version: string }) {
  const t = useTexts();
  // The quest book is written in English.
  const english = t.locale === 'en' ? undefined : 'en';
  return (
    <>
      {group.title === '' ? (
        <li className={styles.groupHead}>{t.guide.ungrouped}</li>
      ) : (
        <li className={styles.groupHead} lang={english}>
          {group.title}
        </li>
      )}
      {group.chapters.map((chapter) => (
        <li key={chapter.key} className={styles.row}>
          <div className={styles.rowText}>
            <span className={styles.rowLabel} lang={english}>
              {chapter.title}
            </span>
            {chapter.subtitle !== '' && (
              <span className={styles.rowDetail} lang={english}>
                {chapter.subtitle}
              </span>
            )}
            {chapter.isNew && <span className={styles.newMark}>{t.guide.newIn(version)}</span>}
          </div>
          <span className={styles.quests}>{t.guide.questCount(chapter.quests)}</span>
        </li>
      ))}
    </>
  );
}
