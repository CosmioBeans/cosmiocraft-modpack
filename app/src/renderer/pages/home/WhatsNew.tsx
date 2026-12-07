import styles from './Home.module.css';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { useTexts } from '../../texts/index.tsx';
import { RELEASES_PAGE } from '../../../shared/app.ts';
import type { Release } from '../../../shared/types.ts';

/** Enough to see what changed; the rest is on the release page. */
const SHOWN = 4;

export function WhatsNew({ release }: { release: Release }) {
  const t = useTexts();
  const shown = release.forPlayers.slice(0, SHOWN);
  const more = release.forPlayers.length - shown.length;
  return (
    <section className={styles.whatsNew} aria-labelledby="whats-new">
      <h2 id="whats-new" className={styles.heading}>
        {t.home.whatsNew(release.version)}
      </h2>
      {release.summary !== '' && <p>{release.summary}</p>}
      {shown.length > 0 && (
        <ul className={styles.changes}>
          {shown.map((change) => (
            <li key={change}>{change}</li>
          ))}
        </ul>
      )}
      <p>
        {more > 0 ? (
          <ExternalLink href={release.page}>{t.home.moreChanges(more)}</ExternalLink>
        ) : (
          <ExternalLink href={RELEASES_PAGE}>{t.home.allReleases}</ExternalLink>
        )}
      </p>
    </section>
  );
}
