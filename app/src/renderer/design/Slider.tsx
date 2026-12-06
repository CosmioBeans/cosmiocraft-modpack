import { useId, type CSSProperties, type ReactNode } from 'react';
import styles from './Slider.module.css';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** The value as shown at the right, with its unit: "6 GB". */
  shown: string;
  /** Under the slider: what the chosen value means. */
  note?: ReactNode;
  disabled?: boolean;
  onChange: (value: number) => void;
}

/** A number picked by sliding, with the value written out large beside its label. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  shown,
  note,
  disabled = false,
  onChange,
}: SliderProps) {
  const id = useId();
  const filled = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <div className={styles.slider}>
      <div className={styles.top}>
        <label htmlFor={id} className={styles.label}>
          {label}
        </label>
        <output htmlFor={id} className={styles.value}>
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className={styles.range}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={shown}
        style={{ '--filled': `${String(filled)}%` } as CSSProperties}
        onChange={(event) => {
          onChange(Number(event.target.value));
        }}
      />
      {note}
    </div>
  );
}
