// The app's pages. A page is listed only once it does what it says.
import type { ComponentType } from 'react';
import { Controls } from './controls/Controls.tsx';
import { Extras } from './extras/Extras.tsx';
import { Help } from './help/Help.tsx';
import { Home } from './home/Home.tsx';
import { Settings } from './settings/Settings.tsx';
import { Setup } from './setup/Setup.tsx';
import type { Texts } from '../texts/en.ts';

export type PageId = 'home' | 'extras' | 'controls' | 'settings' | 'help' | 'setup';

interface PageEntry {
  title: (t: Texts) => string;
  Page: ComponentType;
}

export const PAGES: Record<PageId, PageEntry> = {
  home: { title: (t) => t.nav.home, Page: Home },
  extras: { title: (t) => t.nav.extras, Page: Extras },
  controls: { title: (t) => t.nav.controls, Page: Controls },
  settings: { title: (t) => t.nav.settings, Page: Settings },
  help: { title: (t) => t.nav.help, Page: Help },
  // Opened from Home's "Set it up", not from the sidebar.
  setup: { title: (t) => t.setup.steps.launcher, Page: Setup },
};

/** The sidebar's order. Setup isn't listed: Home opens it. */
export const PAGE_ORDER: readonly PageId[] = ['home', 'extras', 'controls', 'help', 'settings'];
