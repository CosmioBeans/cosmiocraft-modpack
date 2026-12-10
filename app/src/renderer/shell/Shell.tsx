import { useEffect, useMemo, useRef, useState } from 'react';
import { CloseQuestion } from './CloseQuestion.tsx';
import { NavigationContext } from './navigation.ts';
import { PageError } from './PageError.tsx';
import styles from './Shell.module.css';
import { Sidebar } from './Sidebar.tsx';
import { JobsProvider } from '../jobs/Jobs.tsx';
import { PAGES, type PageId } from '../pages/index.ts';
import { useTexts } from '../texts/index.tsx';

export function Shell() {
  const t = useTexts();
  const [current, setCurrent] = useState<PageId>('home');
  const navigation = useMemo(() => ({ current, open: setCurrent }), [current]);
  const { Page } = PAGES[current];
  const main = useRef<HTMLElement>(null);
  const opened = useRef(false);
  const pageTitle = PAGES[current].title(t);

  // The window's title names the page.
  useEffect(() => {
    document.title = t.windowTitle(pageTitle);
  }, [t, pageTitle]);

  // A page opened from the sidebar or a link starts at its heading, so a screen reader reads the new page and the
  // keyboard goes on from there. The first page keeps the focus where the window put it.
  useEffect(() => {
    if (!opened.current) {
      opened.current = true;
      return;
    }
    const area = main.current;
    if (area === null) return;
    const heading = area.querySelector('h1') ?? area;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }, [current]);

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
                        setCurrent('home');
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
