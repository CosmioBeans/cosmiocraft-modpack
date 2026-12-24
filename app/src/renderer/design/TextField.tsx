import { useId, type InputHTMLAttributes } from 'react';
import styles from './TextField.module.css';
import { cx } from './cx.ts';
import { Marker } from './Marker.tsx';

type NativeProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'className' | 'style' | 'id' | 'value' | 'onChange'
>;

interface TextFieldProps extends NativeProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Shown under the field, and the field is marked as wrong. */
  error?: string | null;
  /** Monospaced, for addresses, paths and versions. */
  mono?: boolean;
}

/** A text field under its label. An error shows under the field and is read out with it. */
export function TextField({
  label,
  value,
  onChange,
  error,
  mono = false,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hasError = error !== undefined && error !== null;
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        className={cx('input', mono && 'mono')}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        aria-invalid={hasError}
        aria-describedby={hasError ? errorId : undefined}
        spellCheck={false}
        autoComplete="off"
        {...rest}
      />
      {hasError && (
        <p id={errorId} className={styles.error}>
          <Marker tone="danger" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
