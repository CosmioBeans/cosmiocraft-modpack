import { useMemo, useState } from 'react';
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
  return (
    <NavigationContext value={navigation}>
      <JobsProvider>
        <div className={styles.shell}>
          <Sidebar />
          <div className={styles.column}>
            <CloseQuestion />
            {/* A new page starts at its top, so the key makes a fresh scroll area for each. */}
            <main key={current} className={styles.main}>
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
