// Help's log upload: the game log, cleaned, is shown in full before anything is sent, with a plain notice that it
// goes to mclo.gs, an outside service, and gets a link anyone can open. Nothing is sent without the second click.
// This file, core/help/log-upload.ts and core/service/log-upload.ts are the whole feature.
import { useState } from 'react';
import styles from './Help.module.css';
import { prepareLog, uploadLog } from '../../api.ts';
import { Button } from '../../design/Button.tsx';
import { ExternalLink } from '../../design/ExternalLink.tsx';
import { Status } from '../../design/Status.tsx';
import { ProblemNote } from '../../shell/ProblemNote.tsx';
import { useTexts } from '../../texts/index.tsx';
import type { ActionProblem, CleanedLogView } from '../../../shared/types.ts';

type UploadState =
  | { name: 'idle' }
  | { name: 'cleaning' }
  | { name: 'none' }
  | { name: 'shown'; log: CleanedLogView }
  | { name: 'sending'; log: CleanedLogView }
  | { name: 'sent'; url: string }
  | { name: 'failed'; problem: ActionProblem; log: CleanedLogView | null };

export function LogUploadRow() {
  const t = useTexts();
  const u = t.help.upload;
  const [state, setState] = useState<UploadState>({ name: 'idle' });

  const clean = async () => {
    setState({ name: 'cleaning' });
    try {
      const outcome = await prepareLog();
      if (!outcome.ok) setState({ name: 'failed', problem: outcome.problem, log: null });
      else if (outcome.value === null) setState({ name: 'none' });
      else setState({ name: 'shown', log: outcome.value });
    } catch {
      setState({ name: 'failed', problem: 'unknown', log: null });
    }
  };

  const send = async (log: CleanedLogView) => {
    setState({ name: 'sending', log });
    try {
      const outcome = await uploadLog();
      setState(
        outcome.ok
          ? { name: 'sent', url: outcome.value.url }
          : { name: 'failed', problem: outcome.problem, log },
      );
    } catch {
      setState({ name: 'failed', problem: 'unknown', log });
    }
  };

  const log =
    state.name === 'shown' || state.name === 'sending' || state.name === 'failed'
      ? state.log
      : null;

  return (
    <div className={styles.tool}>
      <div className={styles.toolText}>
        <h3 className={styles.toolHeading}>{u.heading}</h3>
        <p className={styles.toolAbout}>{u.about}</p>
      </div>
      {log === null && state.name !== 'sent' && (
        <Button
          size="small"
          disabled={state.name === 'cleaning'}
          onClick={() => {
            void clean();
          }}
        >
          {state.name === 'cleaning' ? u.cleaning : u.prepare}
        </Button>
      )}
      {state.name === 'none' && (
        <div className={styles.toolResult}>
          <Status tone="idle">{u.none}</Status>
        </div>
      )}
      {log !== null && (
        <div className={styles.toolResult}>
          <p className={styles.uploadNotice}>{u.notice}</p>
          <pre className={styles.uploadPreview} tabIndex={0} aria-label={u.preview(log.file)}>
            {log.text}
          </pre>
          <span className={styles.toolAbout}>
            {log.cut ? u.linesCut(log.lines) : u.lines(log.lines)}
          </span>
          <div className={styles.actions}>
            <Button
              tone="primary"
              disabled={state.name === 'sending'}
              onClick={() => {
                void send(log);
              }}
            >
              {state.name === 'sending' ? u.sending : u.send}
            </Button>
            <Button
              disabled={state.name === 'sending'}
              onClick={() => {
                setState({ name: 'idle' });
              }}
            >
              {u.cancel}
            </Button>
          </div>
        </div>
      )}
      {state.name === 'failed' && (
        <div className={styles.toolResult}>
          <ProblemNote problem={state.problem} />
        </div>
      )}
      {state.name === 'sent' && (
        <div className={styles.toolResult}>
          <Status tone="good" live>
            {u.sent}
          </Status>
          <p className={styles.uploadLink}>
            <ExternalLink href={state.url}>{state.url}</ExternalLink>
          </p>
          <p className={styles.toolAbout}>{u.sentNote}</p>
        </div>
      )}
    </div>
  );
}
