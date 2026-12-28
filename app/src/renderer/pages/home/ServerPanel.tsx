import { useEffect, useState } from 'react';
import { Milestones } from './Milestones.tsx';
import styles from './ServerPanel.module.css';
import { getServerStatus, getVoiceChat } from '../../api.ts';
import { useAppData } from '../../AppData.ts';
import { Button } from '../../design/Button.tsx';
import { Marker, type MarkerTone } from '../../design/Marker.tsx';
import { Panel } from '../../design/Panel.tsx';
import { useNavigation } from '../../shell/navigation.ts';
import { useTexts } from '../../texts/index.tsx';
import { bindingName } from '../../texts/keys.ts';
import { whenText } from '../../texts/time.ts';
import { useKeyboardLayout } from '../../useKeyboardLayout.ts';
import { useRequest, type Request } from '../../useRequest.ts';
import type { ServerProblem, ServerStatus, VoiceChatView } from '../../../shared/types.ts';

/** How often the status is asked again while Home is open. */
const RECHECK_MS = 60_000;
/** Names listed before "and N more". */
const SHOWN_PLAYERS = 8;

const PROBLEM_TONE: Record<ServerProblem, MarkerTone> = {
  'not-found': 'warning',
  'bad-reply': 'warning',
  'no-answer': 'idle',
  refused: 'idle',
};

/** The server's status, asked again every minute while Home is open. */
export function useServerStatus(address: string | null): Request<ServerStatus> {
  const server = useRequest(getServerStatus, address);
  const { reload } = server;
  useEffect(() => {
    if (address === null) return;
    const timer = setInterval(reload, RECHECK_MS);
    return () => {
      clearInterval(timer);
    };
  }, [reload, address]);
  return server;
}

/**
 * The server and its state. The address is set and changed in one place, the Settings page: the buttons here open
 * that page at its field.
 */
export function ServerPanel({ server }: { server: Request<ServerStatus> }) {
  const t = useTexts();
  const { settings } = useAppData();
  const { open } = useNavigation();
  const address = settings.serverAddress;
  const toField = () => {
    open('settings', 'server-address');
  };
  // What the server shares of its world, from the answer about the address that is set now.
  const answer = server.value;
  const milestones =
    answer?.state === 'online' && answer.address === address ? answer.milestones : null;

  return (
    <aside className={styles.server}>
      <Panel title={t.server.heading}>
        <div className={styles.body}>
          {address === null ? (
            <>
              <p>{t.server.noAddress}</p>
              <div>
                <Button onClick={toField}>{t.server.setAddress}</Button>
              </div>
            </>
          ) : (
            <ServerStatusView address={address} server={server} onChange={toField} />
          )}
        </div>
      </Panel>
      {milestones !== null && <Milestones milestones={milestones} />}
    </aside>
  );
}

function ServerStatusView({
  address,
  server,
  onChange,
}: {
  address: string;
  server: Request<ServerStatus>;
  onChange: () => void;
}) {
  const t = useTexts();
  const { reload } = server;
  // "Today" and a planned restart count from when the answer came.
  const [now] = useState(() => Date.now());

  // An answer about an address the player has since changed doesn't count.
  const answer =
    server.value !== undefined &&
    server.value.state !== 'no-address' &&
    server.value.address === address
      ? server.value
      : null;
  const checking = server.status === 'loading';

  return (
    <>
      <div className={styles.addressRow}>
        {answer?.state === 'online' && answer.icon !== null && (
          <img className={styles.icon} src={answer.icon} width={32} height={32} alt="" />
        )}
        <span className={styles.address}>{address}</span>
        <Button size="small" onClick={onChange}>
          {t.server.change}
        </Button>
      </div>

      {answer === null ? (
        server.status === 'failed' ? (
          <StatusLine tone="warning" text={t.server.checkFailed} />
        ) : (
          <StatusLine tone="idle" text={t.server.checking} />
        )
      ) : answer.state === 'online' ? (
        <>
          <StatusLine tone="good" text={t.server.online(answer.playersOnline, answer.playersMax)} />
          {answer.maintenance && <StatusLine tone="warning" text={t.server.maintenance} />}
          {answer.restartAt !== null && answer.restartAt > now && (
            <p>{t.server.restart(whenText(answer.restartAt, now, t))}</p>
          )}
          <PlayerList names={answer.players} online={answer.playersOnline} />
          {/* The server counts the first day as 0; the game's pause menu and the dashboard call it Day 1. */}
          {answer.day !== null && <p className={styles.day}>{t.server.day(answer.day + 1)}</p>}
          {answer.motd !== '' && <p className={styles.motd}>{answer.motd}</p>}
        </>
      ) : (
        <StatusLine tone={PROBLEM_TONE[answer.problem]} text={t.server.problem[answer.problem]} />
      )}

      <VoiceChatLine />

      {(answer !== null || server.status === 'failed') && (
        <div>
          <Button size="small" onClick={reload} disabled={checking}>
            {checking ? t.server.checking : t.server.checkAgain}
          </Button>
        </div>
      )}
    </>
  );
}

/** Simple Voice Chat as the app sees it in the game folder: on or off, the last connection, and the key. */
function VoiceChatLine() {
  const t = useTexts();
  const v = t.server.voice;
  const { language } = useAppData();
  const layout = useKeyboardLayout();
  const voice = useRequest(getVoiceChat);
  if (voice.status === 'loading') return <StatusLine tone="idle" text={v.checking} />;
  if (voice.status === 'failed') return <StatusLine tone="warning" text={v.failed} />;
  const view = voice.value ?? null;
  // Without the pack there is no game folder to look in.
  if (view === null) return null;
  if (!view.installed) return <StatusLine tone="idle" text={v.notInstalled} />;
  if (view.disabled) return <StatusLine tone="idle" text={v.disabled} />;
  const key =
    view.activation === 'voice'
      ? v.voiceActivated
      : view.pushToTalk === null
        ? v.noKey
        : v.pushToTalk(bindingName(view.pushToTalk, '', language, layout));
  return (
    <div className={styles.voice}>
      <StatusLine tone={voiceTone(view.last)} text={voiceText(v, view.last)} />
      {view.last === 'no-answer' && <p className={styles.voiceNote}>{v.noAnswerHint}</p>}
      <p className={styles.voiceNote}>{key}</p>
    </div>
  );
}

function voiceTone(last: VoiceChatView['last']): MarkerTone {
  return last === 'connected' ? 'good' : last === 'no-answer' ? 'warning' : 'idle';
}

function voiceText(v: ReturnType<typeof useTexts>['server']['voice'], last: VoiceChatView['last']) {
  return last === 'connected' ? v.connected : last === 'no-answer' ? v.noAnswer : v.notTried;
}

function StatusLine({ tone, text }: { tone: MarkerTone; text: string }) {
  return (
    <p className={styles.status} role="status">
      <Marker tone={tone} />
      <span>{text}</span>
    </p>
  );
}

/** A server may share some of its players' names, or none: then only the count shows. */
function PlayerList({ names, online }: { names: string[]; online: number }) {
  const t = useTexts();
  if (names.length === 0) return null;
  const shown = names.slice(0, SHOWN_PLAYERS);
  const more = Math.max(online, names.length) - shown.length;
  return (
    <ul className={styles.players}>
      {shown.map((name) => (
        <li key={name}>{name}</li>
      ))}
      {more > 0 && <li className={styles.more}>{t.server.morePlayers(more)}</li>}
    </ul>
  );
}
