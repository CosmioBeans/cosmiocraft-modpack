import { cx } from './cx.ts';

export type MarkerTone = 'good' | 'warning' | 'danger' | 'idle';

/**
 * A small square in front of a status line. It repeats what the words say, so it is hidden from screen readers.
 * The app uses it instead of badges, pills and colored stripes. The styles are in controls.css.
 */
export function Marker({ tone }: { tone: MarkerTone }) {
  return <span className={cx('marker', tone)} aria-hidden="true" />;
}
