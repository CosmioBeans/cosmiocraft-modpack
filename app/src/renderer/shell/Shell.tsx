// The app's frame: which page is open, the window's title, and where the keyboard's focus goes when a page opens.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CloseQuestion } from './CloseQuestion.tsx';
import { NavigationContext, type PagePart } from './navigation.ts';
import { useServerNotices } from './notices.ts';
import { PageError } from './PageError.tsx';
import styles from './Shell.module.css';
import { Sidebar } from './Sidebar.tsx';
import { JobsProvider } from '../jobs/Jobs.tsx';
import { PAGES, type PageId } from '../pages/index.ts';
import { useTexts } from '../texts/index.tsx';

/** The window's layout: the sidebar, and the page it has open. Pages reach each other through useNavigation. */
export function Shell() {
  const t = useTexts();
  const [place, setPlace] = useState<{ page: PageId; part: PagePart | null }>({
    page: 'home',
    part: null,
  });
  const current = place.page;
  const open = useCallback((page: PageId, part: PagePart | null = null) => {
    setPlace({ page, part });
  }, []);
  const navigation = useMemo(
    () => ({ current, part: place.part, open }),
    [current, place.part, open],
  );
  const { Page } = PAGES[current];
  const main = useRef<HTMLElement>(null);
  const opened = useRef(false);
  const pageTitle = PAGES[current].title(t);
  useServerNotices();

  // The window's title names the page.
  useEffect(() => {
    document.title = t.windowTitle(pageTitle);
  }, [t, pageTitle]);

  // A page opened from the sidebar or a link starts at its heading, so a screen reader reads the new page and the
  // keyboard goes on from there. The first page keeps the focus where the window put it, and a page opened at one
  // of its parts gives the keyboard to that part itself.
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    if (place.part !== null) return;
    const area = main.current;
    if (area === null) return;
    const heading = area.querySelector('h1') ?? area;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [place]);

  return (
    <NavigationContext value={navigation}>
      <JobsProvider>
        <div className={styles.shell}>
          <Sidebar />
          <div className={styles.column}>
            <CloseQuestion />
            {/* A new page starts at its top, so the key makes a fresh scroll area for each. */}
            <main ref={main} key={current} className={styles.main}>
              <PageError
                t={t}
                onHome={
                  current === 'home'
                    ? null
                    : () => {
                        open('home');
                      }
                }
              >
                <Page />
              </PageError>
            </main>
          </div>
        </div>
      </JobsProvider>
    </NavigationContext>
  );
}
