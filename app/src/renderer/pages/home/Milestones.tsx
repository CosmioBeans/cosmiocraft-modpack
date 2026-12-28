import styles from './Milestones.module.css';
import { Panel } from '../../design/Panel.tsx';
import { useTexts } from '../../texts/index.tsx';
import { firstText, goalText } from '../../texts/milestone.ts';
import type { ServerMilestones } from '../../../shared/types.ts';

/**
 * The world's story as the server shares it: who was first where, and how far the goals every player adds to have
 * come. A server shares it only when its owner turned that on, so without it there is no panel.
 */
export function Milestones({ milestones }: { milestones: ServerMilestones }) {
  const t = useTexts();
  const m = t.server.milestones;
  const date = new Intl.DateTimeFormat(t.locale, { dateStyle: 'medium' });
  const number = new Intl.NumberFormat(t.locale);
  const { firsts, works } = milestones;

  // The goals come first: they are few, and under a long list of firsts nobody would find them.
  return (
    <Panel title={m.heading} size="short" flush>
      {firsts.length === 0 && works.length === 0 && <p className="panel-empty">{m.none}</p>}
      {works.length > 0 && (
        <>
          <h3 className={styles.heading}>{m.works}</h3>
          <ul className="panel-rows">
            {works.map((work) => (
              <li key={work.goal} className={styles.work}>
                <span>{goalText(work.goal)}</span>
                <span className={styles.score}>
                  {m.score(
                    number.format(work.score),
                    work.next === null ? null : number.format(work.next),
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {firsts.length > 0 && (
        <>
          <h3 className={styles.heading}>{m.firsts}</h3>
          <ul className="panel-rows">
            {firsts.map((first) => (
              <li key={`${first.kind} ${first.id}`} className={styles.first}>
                <span className={styles.what}>{firstText(t, first)}</span>
                <span className={styles.who}>{first.who}</span>
                <time className={styles.when} dateTime={new Date(first.time).toISOString()}>
                  {date.format(first.time)}
                </time>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
