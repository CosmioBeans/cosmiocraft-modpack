import styles from './Switch.module.css';

interface SwitchProps {
  /** Read by screen readers; the visible name is next to the switch. */
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

/** On and off for one thing. A square block slides to the green side. */
export function Switch({ label, on, onChange, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={styles.switch}
      disabled={disabled}
      onClick={() => {
        onChange(!on);
      }}
    >
      <span className={styles.thumb} />
    </button>
  );
}
