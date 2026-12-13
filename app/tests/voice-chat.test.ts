// Simple Voice Chat as the app sees it in the game folder.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import { sessionJson, writeSessionFiles } from './session-fixtures.ts';
import { parseSession } from '../src/core/game/sessions.ts';
import {
  readVoiceChat,
  sessionVoice,
  VOICE_CLIENT_SETTINGS,
  voiceConnection,
} from '../src/core/game/voice-chat.ts';

// Lines as Simple Voice Chat 2.6 logs them (the strings are from its jar).
const CONNECTING =
  "[12:00:01] [VoiceChatConnectingThread/INFO] [voicechat/]: [voicechat] Connecting to voice chat server: '<address>:24454'";
const TRYING =
  '[12:00:02] [VoiceChatAuthenticationThread/INFO] [voicechat/]: [voicechat] Trying to authenticate voice chat connection';
const ACK =
  '[12:00:02] [VoiceChatPacketProcessingThread/INFO] [voicechat/]: [voicechat] Server acknowledged authentication';
const TIMEOUT =
  '[12:00:30] [VoiceChatPacketProcessingThread/INFO] [voicechat/]: [voicechat] Connection timeout';

describe('the last voice connection', () => {
  it('is connected once the server acknowledged it', () => {
    expect(voiceConnection([CONNECTING, TRYING, ACK].join('\n'))).toBe('connected');
  });

  it('had no answer when the server never acknowledged it', () => {
    expect(voiceConnection([CONNECTING, TRYING, TRYING, TIMEOUT].join('\n'))).toBe('no-answer');
    // An earlier connection that worked doesn't count for the last one.
    expect(voiceConnection([CONNECTING, ACK, CONNECTING, TRYING].join('\n'))).toBe('no-answer');
  });

  it('was not tried without a voice server to connect to', () => {
    expect(voiceConnection('[12:00:00] [main/INFO]: Loading world')).toBe('not-tried');
  });
});

describe('reading the game folder', () => {
  it('finds the mod, its settings, the push-to-talk key and the last connection', async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'mods'));
    expect(await readVoiceChat(game)).toMatchObject({ installed: false, last: null });

    await writeFile(join(game, 'mods', 'voicechat-neoforge-1.21.1-2.6.22.jar'), 'jar');
    await mkdir(join(game, 'config', 'voicechat'), { recursive: true });
    await writeFile(
      join(game, VOICE_CLIENT_SETTINGS),
      '# Simple Voice Chat client config\nmicrophone_activation_type=PTT\ndisabled=false\n',
    );
    await writeFile(
      join(game, 'options.txt'),
      'key_key.jump:key.keyboard.space\nkey_key.push_to_talk:key.keyboard.z\n',
    );
    await mkdir(join(game, 'logs'));
    await writeFile(join(game, 'logs', 'latest.log'), [CONNECTING, ACK].join('\n'));
    expect(await readVoiceChat(game)).toEqual({
      installed: true,
      disabled: false,
      activation: 'push-to-talk',
      pushToTalk: 'key.keyboard.z',
      last: 'connected',
    });

    await writeFile(
      join(game, VOICE_CLIENT_SETTINGS),
      'microphone_activation_type=VOICE\ndisabled=true\n',
    );
    await writeFile(join(game, 'options.txt'), 'key_key.push_to_talk:key.keyboard.unknown\n');
    expect(await readVoiceChat(game)).toMatchObject({
      disabled: true,
      activation: 'voice',
      pushToTalk: null,
    });
  });
});

describe("the pack's mod on the last voice connection", () => {
  const server = (name: string, appServer: boolean, voice: string | null) => ({
    kind: 'server',
    name,
    app_server: appServer,
    voice_chat: voice,
  });

  it("counts over the log when the mod's newest session is the last game", async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'mods'));
    await writeFile(join(game, 'mods', 'voicechat-neoforge-1.21.1-2.6.22.jar'), 'jar');
    await mkdir(join(game, 'logs'));
    const log = join(game, 'logs', 'latest.log');
    // The log's lines were cut short; the mod saw the app's server not connect.
    await writeFile(log, [CONNECTING, ACK].join('\n'));
    const written = new Date('2026-12-10T15:10:40+01:00');
    await utimes(log, written, written);
    await writeSessionFiles(game, {
      'session-20261210-140305.json': sessionJson('session-20261210-140305', {
        worlds: [
          server('CosmioCraft', true, 'not connected'),
          server('Another server', false, 'connected'),
          { kind: 'singleplayer', name: 'singleplayer', voice_chat: null },
        ],
      }),
    });
    expect((await readVoiceChat(game)).last).toBe('no-answer');

    // A log written long after the session is of a game the mod didn't record: the log says.
    const later = new Date('2026-12-11T09:00:00+01:00');
    await utimes(log, later, later);
    expect((await readVoiceChat(game)).last).toBe('connected');
  });

  it('leaves it to the log when no server with voice chat was joined', () => {
    const record = parseSession(
      sessionJson('s', { worlds: [server('Plain server', false, null)] }),
      's',
    );
    expect(sessionVoice(record ?? undefined, null)).toBeNull();
    const other = parseSession(
      sessionJson('s', { worlds: [server('Other', false, 'connected')] }),
      's',
    );
    expect(sessionVoice(other ?? undefined, null)).toBe('connected');
  });
});
