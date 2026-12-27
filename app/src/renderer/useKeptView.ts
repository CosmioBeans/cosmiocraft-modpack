import { useCallback, useState } from 'react';

/** The view each page was left on, for as long as the app is open. */
const kept = new Map<string, string>();

/**
 * A page's chosen view, kept while the app is open: a page that is left and opened again shows the view it was left
 * on, as the dashboard keeps its view in the address. `page` names the page; `first` is its view at the first visit.
 */
export function useKeptView<View extends string>(
  page: string,
  first: View,
): [View, (view: View) => void] {
  const [view, setView] = useState<View>(() => (kept.get(page) as View | undefined) ?? first);
  const choose = useCallback(
    (next: View) => {
      kept.set(page, next);
      setView(next);
    },
    [page],
  );
  return [view, choose];
}
