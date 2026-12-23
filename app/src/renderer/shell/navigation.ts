import { createContext, use } from 'react';
import type { PageId } from '../pages/index.ts';

/** A part of a page that a button on another page leads to: the page opens with it ready for the keyboard. */
export type PagePart = 'server-address';

export interface Navigation {
  current: PageId;
  /** The part the current page was opened at, when the button that led here named one. */
  part: PagePart | null;
  open: (page: PageId, part?: PagePart) => void;
}

export const NavigationContext = createContext<Navigation | null>(null);

/** Lets a page send the player to another page, as the sidebar does. */
export function useNavigation(): Navigation {
  const navigation = use(NavigationContext);
  if (navigation === null) throw new Error('useNavigation outside Shell');
  return navigation;
}
