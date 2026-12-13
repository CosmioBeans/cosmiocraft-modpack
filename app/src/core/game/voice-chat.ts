// What the app can see of Simple Voice Chat in the game folder: whether it is installed and turned on, how the
// microphone is activated, the push-to-talk key, and how the last game's voice connection went, from latest.log.
// The log lines are Simple Voice Chat 2.6's own (ClientVoicechat and ClientVoicechatConnection).
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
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

export async function readVoiceChat(gameDir: string): Promise<VoiceChatView> {
  const installed = (await listModFiles(gameDir)).some((file) => VOICE_JAR.test(file));
  if (!installed) {
    return { installed: false, disabled: false, activation: null, pushToTalk: null, last: null };
  }
  const settings = await readFile(join(gameDir, VOICE_CLIENT_SETTINGS), 'utf8').catch(() => '');
  const options = await readFile(join(gameDir, 'options.txt'), 'utf8').catch(() => '');
  const activation = property(settings, 'microphone_activation_type')?.toUpperCase();
  const pushToTalk = /^key_key\.push_to_talk:(\S+)\s*$/m.exec(options)?.[1] ?? null;
  const log = await readHeadAndTail(join(gameDir, 'logs', 'latest.log'), 0, LOG_TAIL_BYTES);
  return {
    installed: true,
    disabled: property(settings, 'disabled') === 'true',
    // Simple Voice Chat starts with push to talk.
    activation: activation === 'VOICE' ? 'voice' : 'push-to-talk',
    pushToTalk: pushToTalk === 'key.keyboard.unknown' ? null : pushToTalk,
    last: log === null ? null : voiceConnection(log.text),
  };
}
