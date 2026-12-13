// Simple Voice Chat as the app sees it in the game folder.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempFolder } from './helpers.ts';
import {
  readVoiceChat,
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
