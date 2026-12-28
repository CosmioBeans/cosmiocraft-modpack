import { useState } from 'react';
import styles from './ShaderPacks.module.css';
import { useAppData } from '../../AppData.ts';
import { Choice } from '../../design/Choice.tsx';
import { Panel } from '../../design/Panel.tsx';
import { aboutLine } from '../../install/InstallView.tsx';
import { useTexts } from '../../texts/index.tsx';
import type { ShaderPackView } from '../../../shared/types.ts';

/**
 * One picture for each shader pack, by its slug in the pack's mods.json, and off.webp without one: the same place
 * and time of day in a game with the pack's mods, each shader pack at its own settings.
 */
const PICTURES = import.meta.glob<string>('./shaders/*.webp', { eager: true, import: 'default' });

const OFF = 'off';

/** The pictures the app has: a shader pack's, or the game's without one. */
function pictureOf(slug: string): string | undefined {
  return PICTURES[`./shaders/${slug}.webp`];
}

/**
 * The shader packs that come with an extra: the list on one side, and beside it the same place drawn by the chosen
 * one, so two packs are compared by switching between them. It starts without a shader pack, as the game is
 * installed.
 */
export function ShaderPacks({ extra, packs }: { extra: string; packs: readonly ShaderPackView[] }) {
  const t = useTexts();
  const { language } = useAppData();
  const s = t.extras.shaders;
  const [chosen, setChosen] = useState(OFF);
  const shown = packs.some((pack) => pack.slug === chosen) ? chosen : OFF;
  const picture = pictureOf(shown);

  return (
    <Panel title={s.title} count={s.count(packs.length)}>
      <p className={styles.note}>{s.note(extra)}</p>
      <div className={styles.compare}>
        <div className={styles.list}>
          <Choice
            label={s.choose}
            layout="list"
            options={[
              { value: OFF, label: s.off, detail: s.offDetail },
              ...packs.map((pack) => {
                const about = aboutLine(pack, language);
                return {
                  value: pack.slug,
                  label: pack.name,
                  ...(about.text === '' ? {} : { detail: about.text }),
                };
              }),
            ]}
            value={shown}
            onChange={setChosen}
          />
        </div>
        <div className={styles.view}>
          {picture === undefined ? (
            <p className={styles.none}>{s.noPicture}</p>
          ) : (
            <img className={styles.picture} src={picture} alt="" width={960} height={540} />
          )}
        </div>
      </div>
    </Panel>
  );
}
