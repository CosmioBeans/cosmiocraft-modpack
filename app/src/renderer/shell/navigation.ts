import { createContext, use } from 'react';
import type { PageId } from '../pages/index.ts';

export interface Navigation {
  current: PageId;
  open: (page: PageId) => void;
}

export const NavigationContext = createContext<Navigation | null>(null);

/** Lets a page send the player to another page, as the sidebar does. */
export function useNavigation(): Navigation {
  const navigation = use(NavigationContext);
  if (navigation === null) throw new Error('useNavigation outside Shell');
  return navigation;
}
