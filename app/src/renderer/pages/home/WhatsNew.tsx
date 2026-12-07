import styles from './Home.module.css';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Panel } from '../../design/Panel.tsx';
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
    <div className={styles.whatsNew}>
      <Panel title={t.home.whatsNew(release.version)} flush>
        {release.summary !== '' && <p className={styles.summary}>{release.summary}</p>}
        {shown.length > 0 && (
          <ul className="panel-rows">
            {shown.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        )}
        <p className="panel-foot">
          {more > 0 ? (
            <ExternalLink href={release.page}>{t.home.moreChanges(more)}</ExternalLink>
          ) : (
            <ExternalLink href={RELEASES_PAGE}>{t.home.allReleases}</ExternalLink>
          )}
        </p>
      </Panel>
    </div>
  );
}
