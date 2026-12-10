import styles from './Sidebar.module.css';
import { AppUpdateLine } from './AppUpdateLine.tsx';
import { JobLine } from './JobLine.tsx';
import { Logo } from './Logo.tsx';
import { useAppData } from '../AppData.ts';
import { useNavigation } from './navigation.ts';
import { PAGE_ORDER, PAGES } from '../pages/index.ts';
import { useTexts } from '../texts/index.tsx';
import { APP_NAME } from '../../shared/app.ts';

export function Sidebar() {
  const t = useTexts();
  const { current, open } = useNavigation();
  const { info, pack } = useAppData();
  const installed = pack.value?.installed ?? null;

  return (
    <aside className={styles.sidebar}>
      <div className={styles.brand}>
        <Logo />
        <span className={styles.wordmark}>{APP_NAME}</span>
      </div>

      <nav aria-label={t.nav.label}>
        <ul className={styles.nav}>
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
                <span className={styles.navMark} aria-hidden="true" />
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
