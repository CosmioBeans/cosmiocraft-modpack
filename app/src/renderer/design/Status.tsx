import type { ReactNode } from 'react';
import styles from './Status.module.css';
import { cx } from './cx.ts';
import { Marker, type MarkerTone } from './Marker.tsx';

interface StatusProps {
  tone: MarkerTone;
  children: ReactNode;
  /** Announce changes to screen readers: for results that arrive after an action. */
  live?: boolean;
  size?: 'normal' | 'large';
}

/** A status sentence with its square in front: the app's way of saying how something stands. */
export function Status({ tone, children, live = false, size = 'normal' }: StatusProps) {
  return (
    <p
      className={cx(styles.status, size === 'large' && styles.large)}
      role={live ? 'status' : undefined}
    >
      <Marker tone={tone} />
      <span>{children}</span>
    </p>
  );
}
