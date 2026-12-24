// The sidebar: the way to every page.
import { useRef } from 'react';
import styles from './Sidebar.module.css';
import { AppUpdateLine } from './AppUpdateLine.tsx';
import { JobLine } from './JobLine.tsx';
import { Logo, Wordmark } from './Logo.tsx';
import { useAppData } from '../AppData.ts';
import { useNavigation } from './navigation.ts';
import { useMovingMark } from '../design/useMovingMark.ts';
import { PAGE_ORDER, PAGES } from '../pages/index.ts';
import { useTexts } from '../texts/index.tsx';
import { APP_NAME } from '../../shared/app.ts';

/** The pack's name, the pages in their order with a mark on the open one, and the pack's and the app's versions. */
export function Sidebar() {
  const t = useTexts();
  const { current, open } = useNavigation();
  const { info, pack } = useAppData();
  const installed = pack.value?.installed ?? null;
  const pages = useRef<HTMLUListElement>(null);
  useMovingMark(pages, current);

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <Logo />
        <Wordmark label={APP_NAME} />
      </div>

      <nav aria-label={t.nav.label}>
        <ul ref={pages} className={styles.nav}>
          {PAGE_ORDER.map((id) => (
            <li key={id}>
              <button
                type="button"
                className={styles.navItem}
                aria-current={id === current ? 'page' : undefined}
                onClick={() => {
                  open(id);
                }}
              >
                <span
                  className={styles.navMark}
                  data-chosen={id === current ? '' : undefined}
                  aria-hidden="true"
                />
                {PAGES[id].title(t)}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.foot}>
        {installed !== null && (
          <p className={styles.version}>{t.sidebar.packVersion(installed.version)}</p>
        )}
        <JobLine />
        <AppUpdateLine />
        <p className={styles.version}>{t.sidebar.appVersion(info.version)}</p>
      </div>
    </aside>
  );
}
