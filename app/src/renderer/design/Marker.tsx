import styles from './Marker.module.css';
import { cx } from './cx.ts';

export type MarkerTone = 'good' | 'warning' | 'danger' | 'idle';

/**
 * A small square in front of a status line. It repeats what the words say, so it is hidden from screen readers.
 * The app uses it instead of badges, pills and coloured stripes.
 */
export function Marker({ tone }: { tone: MarkerTone }) {
  return <span className={cx(styles.marker, styles[tone])} aria-hidden="true" />;
}
