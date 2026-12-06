import styles from './Sidebar.module.css';
import { Logo } from './Logo.tsx';
import { setLanguage } from '../api.ts';
import { useAppData } from '../AppData.ts';
import { PAGE_ORDER, PAGES, type PageId } from '../pages/index.ts';
import { TEXTS, useTexts } from '../texts/index.tsx';
import { APP_NAME } from '../../shared/app.ts';
import { LANGUAGES } from '../../shared/types.ts';

interface SidebarProps {
  current: PageId;
  onOpen: (page: PageId) => void;
}

export function Sidebar({ current, onOpen }: SidebarProps) {
  const t = useTexts();
  const { info, language, pack, updateSettings } = useAppData();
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
                // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- always true while Home is the only page
                aria-current={id === current ? 'page' : undefined}
                onClick={() => {
                  onOpen(id);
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
        <div role="group" aria-label={t.sidebar.language} className={styles.languages}>
          {LANGUAGES.map((l) => (
            <button
              key={l}
              type="button"
              lang={l}
              className={styles.language}
              aria-pressed={l === language}
              onClick={() => {
                void setLanguage(l).then(updateSettings);
              }}
            >
              {TEXTS[l].languageName}
            </button>
          ))}
        </div>
        <p className={styles.version}>{t.sidebar.appVersion(info.version)}</p>
      </div>
    </aside>
  );
}
