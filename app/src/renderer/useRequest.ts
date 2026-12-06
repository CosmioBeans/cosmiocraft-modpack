import { useCallback, useEffect, useState } from 'react';

export interface Request<T> {
  /** loading also while checking again: `value` then still holds the last answer. */
  status: 'loading' | 'ready' | 'failed';
  value: T | undefined;
  /** Asks again. */
  reload: () => void;
}

/**
 * Asks the core something and keeps the answer. `load` must be the same function on every render (one from
 * api.ts). A new `key` asks again: for example the server address the answer depends on.
 */
export function useRequest<T>(load: () => Promise<T>, key: unknown = null): Request<T> {
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<{
    status: 'ready' | 'failed';
    value: T | undefined;
    key: unknown;
    round: number;
  } | null>(null);

  useEffect(() => {
    let current = true;
    load().then(
      (value) => {
        if (current) setAnswer({ status: 'ready', value, key, round });
      },
      () => {
        if (current) setAnswer((last) => ({ status: 'failed', value: last?.value, key, round }));
      },
    );
    return () => {
      current = false;
    };
  }, [load, key, round]);

  const reload = useCallback(() => {
    setRound((r) => r + 1);
  }, []);

  // An answer to an earlier question means a new one is on its way.
  const fresh = answer !== null && answer.round === round && Object.is(answer.key, key);
  return { status: fresh ? answer.status : 'loading', value: answer?.value, reload };
}
