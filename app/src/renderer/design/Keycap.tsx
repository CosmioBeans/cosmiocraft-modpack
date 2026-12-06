import styles from './Keycap.module.css';

/** A key on the keyboard, drawn as a small block like the buttons. */
export function Keycap({ children }: { children: string }) {
  return <kbd className={styles.key}>{children}</kbd>;
}
