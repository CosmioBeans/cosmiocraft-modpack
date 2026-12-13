// What the app can see of Simple Voice Chat in the game folder: whether it is installed and turned on, how the
// microphone is activated, the push-to-talk key, and how the last game's voice connection went. The pack's
// CosmioCraft mod notes that per server joined in its session file (connected, or not connected 20 s after joining
// a server with voice chat); where its newest session is the last game and says, that counts. Otherwise latest.log
// tells, by Simple Voice Chat 2.6's own lines (ClientVoicechat and ClientVoicechatConnection).
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { isSameRun, readSessionRecords, type SessionRecord } from './sessions.ts';
import { readHeadAndTail } from '../help/crashes.ts';
import { listModFiles } from '../install/plan.ts';
import type { VoiceChatView } from '../../shared/types.ts';

export const VOICE_CLIENT_SETTINGS = 'config/voicechat/voicechat-client.properties';
const VOICE_JAR = /^voicechat-/i;
const LOG_TAIL_BYTES = 4 * 1024 * 1024;

const CONNECTING = /voice ?chat.*Connecting to voice chat server/i;
const ACKNOWLEDGED = /voice ?chat.*Server acknowledged (?:authentication|connection check)/i;

/** A `key=value` line of a properties file, or null. */
function property(text: string, key: string): string | null {
  const found = new RegExp(`^\\s*${key}\\s*[=:]\\s*(.*?)\\s*$`, 'm').exec(text);
  return found?.[1] ?? null;
}

/** How the last voice connection in a log went: the lines after its last "Connecting" decide. */
export function voiceConnection(log: string): VoiceChatView['last'] {
  const lines = log.split('\n');
  let start = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (CONNECTING.test(lines[i] ?? '')) {
      start = i;
      break;
    }
  }
  if (start < 0) return 'not-tried';
  const after = lines.slice(start + 1);
  if (after.some((line) => ACKNOWLEDGED.test(line))) return 'connected';
  // Without an acknowledgement the server never answered: "Connection timeout", "Failed to connect to voice chat
  // server", or only "Trying to authenticate voice chat connection" until the game closed.
  return 'no-answer';
}

/**
 * The last voice connection as the mod saw it in its newest session, when that session is the run latest.log is of
 * (written at `logTime`): the app's server first, else the last server joined. null when the mod didn't say: no
 * server joined, or one without voice chat.
 */
export function sessionVoice(
  record: SessionRecord | undefined,
  logTime: number | null,
): VoiceChatView['last'] {
  if (record === undefined || (logTime !== null && !isSameRun(record, logTime))) return null;
  const servers = record.session.worlds.filter((w) => w.kind === 'server' && w.voiceChat !== null);
  const world = servers.findLast((w) => w.appServer) ?? servers.at(-1);
  if (world === undefined) return null;
  return world.voiceChat === 'connected' ? 'connected' : 'no-answer';
}

export async function readVoiceChat(gameDir: string): Promise<VoiceChatView> {
  const installed = (await listModFiles(gameDir)).some((file) => VOICE_JAR.test(file));
  if (!installed) {
    return { installed: false, disabled: false, activation: null, pushToTalk: null, last: null };
  }
  const settings = await readFile(join(gameDir, VOICE_CLIENT_SETTINGS), 'utf8').catch(() => '');
  const options = await readFile(join(gameDir, 'options.txt'), 'utf8').catch(() => '');
  const activation = property(settings, 'microphone_activation_type')?.toUpperCase();
  const pushToTalk = /^key_key\.push_to_talk:(\S+)\s*$/m.exec(options)?.[1] ?? null;
  const logPath = join(gameDir, 'logs', 'latest.log');
  const [newest] = await readSessionRecords(gameDir, 1);
  const logTime = (await stat(logPath).catch(() => null))?.mtimeMs ?? null;
  const fromMod = sessionVoice(newest, logTime);
  const log = fromMod === null ? await readHeadAndTail(logPath, 0, LOG_TAIL_BYTES) : null;
  return {
    installed: true,
    disabled: property(settings, 'disabled') === 'true',
    // Simple Voice Chat starts with push to talk.
    activation: activation === 'VOICE' ? 'voice' : 'push-to-talk',
    pushToTalk: pushToTalk === 'key.keyboard.unknown' ? null : pushToTalk,
    last: fromMod ?? (log === null ? null : voiceConnection(log.text)),
  };
}
