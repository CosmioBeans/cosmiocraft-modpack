// The app's pages. A page is listed only once it does what it says.
import type { ComponentType } from 'react';
import { Controls } from './controls/Controls.tsx';
import { Extras } from './extras/Extras.tsx';
import { Guide } from './guide/Guide.tsx';
import { Help } from './help/Help.tsx';
import { Home } from './home/Home.tsx';
import { Performance } from './performance/Performance.tsx';
import { Screenshots } from './screenshots/Screenshots.tsx';
import { Settings } from './settings/Settings.tsx';
import { Setup } from './setup/Setup.tsx';
import type { Texts } from '../texts/en.ts';

export type PageId =
  | 'home'
  | 'guide'
  | 'screenshots'
  | 'extras'
  | 'controls'
  | 'performance'
  | 'settings'
  | 'help'
  | 'setup';

interface PageEntry {
  title: (t: Texts) => string;
  Page: ComponentType;
}

export const PAGES: Record<PageId, PageEntry> = {
  home: { title: (t) => t.nav.home, Page: Home },
  guide: { title: (t) => t.nav.guide, Page: Guide },
  screenshots: { title: (t) => t.nav.screenshots, Page: Screenshots },
  extras: { title: (t) => t.nav.extras, Page: Extras },
  controls: { title: (t) => t.nav.controls, Page: Controls },
  performance: { title: (t) => t.nav.performance, Page: Performance },
  settings: { title: (t) => t.nav.settings, Page: Settings },
  help: { title: (t) => t.nav.help, Page: Help },
  // Opened from Home's "Set it up", not from the sidebar.
  setup: { title: (t) => t.setup.steps.launcher, Page: Setup },
};

/** The sidebar's order. Setup isn't listed: Home opens it. */
export const PAGE_ORDER: readonly PageId[] = [
  'home',
  'guide',
  'screenshots',
  'extras',
  'controls',
  'performance',
  'help',
  'settings',
];
