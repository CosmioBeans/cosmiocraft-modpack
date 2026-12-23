import { useState, type SubmitEvent } from 'react';
import styles from './AddressForm.module.css';
import { setServerAddress } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { TextField } from '../../design/TextField.tsx';
import { useTexts } from '../../texts/index.tsx';
import { parseServerAddress } from '../../../shared/server-address.ts';

/**
 * The one form for the server's address: on the Settings page, and as a step of the first setup. Home shows the
 * address and leads here.
 */
interface AddressFormProps {
  initial: string;
  /** False the first time, when there is no address to go back to. */
  canCancel: boolean;
  /** Whether the field takes the keyboard when the form appears; without it, only a form that can be canceled does. */
  focus?: boolean;
  onDone: () => void;
}

export function AddressForm({ initial, canCancel, focus, onDone }: AddressFormProps) {
  const t = useTexts();
  const { updateSettings } = useAppData();
  const [text, setText] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (parseServerAddress(text) === null) {
      setError(t.server.invalid);
      return;
    }
    setSaving(true);
    setServerAddress(text).then(
      (next) => {
        updateSettings(next);
        onDone();
      },
      () => {
        setSaving(false);
        setError(t.server.saveFailed);
      },
    );
  };

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      {!canCancel && <p>{t.server.askAddress}</p>}
      <TextField
        label={t.server.addressLabel}
        value={text}
        onChange={(value) => {
          setText(value);
          setError(null);
        }}
        error={error}
        mono
        placeholder="play.example.com"
        inputMode="url"
        autoFocus={focus ?? canCancel}
      />
      <div className={styles.actions}>
        <Button type="submit" disabled={saving}>
          {t.server.save}
        </Button>
        {canCancel && <Button onClick={onDone}>{t.server.cancel}</Button>}
      </div>
    </form>
  );
}
