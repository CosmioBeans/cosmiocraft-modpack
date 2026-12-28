import { useMemo } from 'react';
import styles from './Worlds.module.css';
import { Button } from '../../design/Button.tsx';
import { Panel } from '../../design/Panel.tsx';
import { useTexts } from '../../texts/index.tsx';
import type { GuideGroup, GuideMod } from '../../../shared/types.ts';
import { worldsOf, type WorldKey } from '../../../shared/worlds.ts';

/** Each world's picture, taken in the game with the pack's mods and no shader pack: worlds/<key>.webp. */
const PICTURES = import.meta.glob<string>('./worlds/*.webp', { eager: true, import: 'default' });

/**
 * The pack's worlds, one row each: the world as the pack draws it, the way in, and a button to the quest chapter
 * that leads there, where the guide's quest book has that chapter. A world is listed when the pack has its mod.
 */
export function WorldList({
  mods,
  groups,
  onOpenChapter,
}: {
  mods: GuideMod[];
  groups: GuideGroup[];
  onOpenChapter: (key: string) => void;
}) {
  const t = useTexts();
  const w = t.guide.worlds;
  const titles = useMemo(
    () =>
      new Map(groups.flatMap((group) => group.chapters.map((chapter) => [chapter.key, chapter]))),
    [groups],
  );
  const worlds = useMemo(() => worldsOf(mods.map((mod) => mod.slug)), [mods]);
  // The quest book is written in English.
  const english = t.locale === 'en' ? undefined : 'en';

  return (
    <Panel title={w.title} count={w.count(worlds.length)} size="grow" flush>
      <p className="panel-note">{w.note}</p>
      <ul className="panel-rows">
        {worlds.map((world) => {
          const text = w.list[world.key as WorldKey];
          const chapter = titles.get(world.chapter);
          const picture = PICTURES[`./worlds/${world.key}.webp`];
          return (
            <li key={world.key} className={styles.world}>
              {picture !== undefined && (
                <img
                  className={styles.picture}
                  src={picture}
                  alt=""
                  width={640}
                  height={360}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div className={styles.text}>
                <h3 className={styles.name}>{text.name}</h3>
                <p className={styles.way}>{text.way}</p>
                {chapter !== undefined && (
                  <div lang={english}>
                    <Button
                      size="small"
                      onClick={() => {
                        onOpenChapter(chapter.key);
                      }}
                    >
                      {w.chapter(chapter.title)}
                    </Button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
