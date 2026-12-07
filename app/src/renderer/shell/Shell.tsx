import { useMemo, useState } from 'react';
import styles from './Shell.module.css';
import { NavigationContext } from './navigation.ts';
import { Sidebar } from './Sidebar.tsx';
import { PAGES, type PageId } from '../pages/index.ts';

export function Shell() {
  const [current, setCurrent] = useState<PageId>('home');
  const navigation = useMemo(() => ({ current, open: setCurrent }), [current]);
  const { Page } = PAGES[current];
  return (
    <NavigationContext value={navigation}>
      <div className={styles.shell}>
        <Sidebar />
        {/* A new page starts at its top, so the key makes a fresh scroll area for each. */}
        <main key={current} className={styles.main}>
          <Page />
        </main>
      </div>
    </NavigationContext>
  );
}
