import { useState } from 'react';
import styles from './Shell.module.css';
import { Sidebar } from './Sidebar.tsx';
import { PAGES, type PageId } from '../pages/index.ts';

export function Shell() {
  const [pageId, setPageId] = useState<PageId>('home');
  const { Page } = PAGES[pageId];
  return (
    <div className={styles.shell}>
      <Sidebar current={pageId} onOpen={setPageId} />
      <main className={styles.main}>
        <Page />
      </main>
    </div>
  );
}
