// The app's pages. A page is listed only once it does what it says.
import type { ComponentType } from 'react';
import { Home } from './home/Home.tsx';
import type { Texts } from '../texts/en.ts';

export type PageId = 'home';

interface PageEntry {
  title: (t: Texts) => string;
  Page: ComponentType;
}

export const PAGES: Record<PageId, PageEntry> = {
  home: { title: (t) => t.nav.home, Page: Home },
};

/** The sidebar's order. */
export const PAGE_ORDER: readonly PageId[] = ['home'];
