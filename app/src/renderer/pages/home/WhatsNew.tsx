import styles from './Home.module.css';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Panel } from '../../design/Panel.tsx';
import { useTexts } from '../../texts/index.tsx';
import { RELEASES_PAGE } from '../../../shared/app.ts';
import type { Release } from '../../../shared/types.ts';

/**
 * The owner's release note for the newest version, as plain text: the section of CHANGELOG.md that the release
 * page carries, with its first paragraph and every change listed for players. A long list scrolls inside the panel.
 */
export function WhatsNew({ release }: { release: Release }) {
  const t = useTexts();
  const changes = release.forPlayers;
  return (
    <div className={styles.whatsNew}>
      <Panel
        title={t.home.whatsNew(release.version)}
        {...(changes.length > 0 ? { count: changes.length } : {})}
        size="medium"
        flush
      >
        {release.summary !== '' && <p className={styles.summary}>{release.summary}</p>}
        {changes.length > 0 ? (
          <ul className="panel-rows">
            {changes.map((change) => (
              <li key={change.text}>
                {change.text}
                {change.points.length > 0 && (
                  <ul className={styles.points}>
                    {change.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        ) : (
          release.summary === '' && <p className="panel-empty">{t.home.noNotes}</p>
        )}
        <p className={`panel-foot ${styles.releaseLinks}`}>
          <ExternalLink href={release.page}>{t.home.releasePage}</ExternalLink>
          <ExternalLink href={RELEASES_PAGE}>{t.home.allReleases}</ExternalLink>
        </p>
      </Panel>
    </div>
  );
}
