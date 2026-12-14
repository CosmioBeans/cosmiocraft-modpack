// Help's log upload: what the cleaner takes out, and what is sent to mclo.gs.
import { mkdir, utimes, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { fakeHttp, tempFolder } from './helpers.ts';
import {
  ADDRESS,
  cleanLog,
  MAX_LINES,
  readCleanLog,
  UPLOAD_URL,
  uploadLog,
} from '../src/core/help/log-upload.ts';
import type { Log } from '../src/core/log.ts';
import { STATE_FILE } from '../src/core/pack/installed.ts';
import { logUploadHandlers } from '../src/core/service/log-upload.ts';
import type { SettingsStore } from '../src/core/settings.ts';
import type { Settings } from '../src/shared/types.ts';

const HOME = 'C:\\Users\\Ann Smith';

const LOG = [
  '[10:00:00] [main/INFO]: ModLauncher running: args [--username, Steve_42, --version, neoforge-21.1.267, --gameDir, C:\\Users\\Ann Smith\\AppData\\Roaming\\.minecraft, --assetsDir, C:\\Users\\Ann Smith\\AppData\\Roaming\\.minecraft\\assets, --uuid, 0123456789abcdef0123456789abcdef, --accessToken, eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnop, --clientId, c2VjcmV0, --xuid, 2535400000000000]',
  '[10:00:01] [main/INFO]: Setting user: Steve_42',
  '[10:00:02] [main/INFO]: Loading NeoForge mod loading, version 21.1.267, for MC 1.21.1 with MCP 20240808',
  '[10:00:03] [Render thread/INFO]: Connecting to play.example.org, 25565',
  "[10:00:04] [VoiceChatClientThread/INFO] [voicechat/]: [voicechat] Connecting to voice chat server: 'play.example.org:24454'",
  '[10:00:05] [Netty Client IO #1/INFO]: Server at 203.0.113.7:25565 and 2001:db8:85a3::8a2e:370:7334',
  '[10:00:06] [Render thread/INFO]: [System] [CHAT] <Alex_99> hi Steve_42',
  '[10:00:07] [Render thread/INFO]: [System] [CHAT] Alex_99 joined the game',
  '[10:00:08] [main/INFO]: Session ID is token:abcdef123456:0123456789abcdef',
  '[10:00:09] [main/INFO]: Mod version 1.2.3 and time 11:00:00.000 stay',
].join('\n');

describe('cleaning a log', () => {
  const clean = cleanLog(LOG, HOME);

  it('takes out the sign-in, the account and the session', () => {
    expect(clean).not.toMatch(/eyJ|0123456789abcdef|c2VjcmV0|2535400000000000|abcdef123456/);
    expect(clean).toContain('--accessToken, <hidden>');
    expect(clean).toContain('--uuid, <hidden>');
  });

  it('takes out player names and the user folder', () => {
    expect(clean).not.toMatch(/Steve_42|Alex_99|Ann Smith/);
    expect(clean).toContain('Setting user: <player>');
    expect(clean).toContain('[CHAT] <<player>> hi <player>');
    expect(clean).toContain('[CHAT] <player> joined the game');
  });

  it('takes out addresses and server names', () => {
    expect(clean).not.toMatch(/203\.0\.113\.7|2001:db8|example\.org/);
    expect(clean).toContain(`Connecting to ${ADDRESS}, 25565`);
    expect(clean).toContain(`voice chat server: '${ADDRESS}`);
  });

  it('takes out the names the chat lines show, in every chat line', () => {
    const chat = cleanLog(
      [
        '[System] [CHAT] Alex_99 joined the game',
        '[System] [CHAT] Teleported Alex_99 to Steve_42',
        '[System] [CHAT] <Alex_99 @Builders> hello',
        '[main/INFO]: Alex_99 is a word outside chat lines',
      ].join('\n'),
      HOME,
      { names: ['Steve_42'], uuids: [] },
    );
    expect(chat).toBe(
      [
        '[System] [CHAT] <player> joined the game',
        '[System] [CHAT] Teleported <player> to <player>',
        '[System] [CHAT] <<player> @Builders> hello',
        '[main/INFO]: Alex_99 is a word outside chat lines',
      ].join('\n'),
    );
  });

  it('takes out account ids given as uuid values', () => {
    const id = '01234567-89ab-cdef-0123-456789abcdef';
    expect(cleanLog(`Got state for Alex_99: {uuid=${id}, name=Alex_99}`, HOME)).not.toContain(id);
  });

  it('keeps versions and times', () => {
    expect(clean).toContain('version 21.1.267, for MC 1.21.1');
    expect(clean).toContain('Mod version 1.2.3 and time 11:00:00.000 stay');
  });
});

describe('reading the log to send', () => {
  it('reads latest.log, cleaned, and keeps the start and the end of a long one', async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    expect(await readCleanLog(game, HOME)).toBeNull();
    const long = Array.from({ length: MAX_LINES + 500 }, (_, i) => `line ${i}`);
    long[0] = 'Setting user: Steve_42';
    await writeFile(join(game, 'logs', 'latest.log'), long.join('\n'));
    const read = await readCleanLog(game, HOME);
    expect(read).toMatchObject({ file: 'latest.log', cut: true });
    expect(read?.lines).toBeLessThanOrEqual(MAX_LINES);
    expect(read?.text.startsWith('Setting user: <player>\nline 1\n')).toBe(true);
    expect(read?.text.endsWith(`line ${MAX_LINES + 499}`)).toBe(true);
  });

  it('hides the account a log without its own sign-in line shows, from debug.log and the rolled log', async () => {
    const id = '0123456789abcdef0123456789abcdef';
    const dashed = '01234567-89ab-cdef-0123-456789abcdef';
    for (const where of ['debug.log', '2026-12-13-1.log.gz']) {
      const game = await tempFolder();
      const logs = join(game, 'logs');
      await mkdir(logs);
      const start = `ModLauncher running: args [--username, Steve_42, --uuid, ${id}]\nSetting user: Steve_42\n`;
      await writeFile(join(logs, where), where.endsWith('.gz') ? gzipSync(start) : start);
      if (where.endsWith('.gz')) {
        // An older rolled log is not the one read.
        await writeFile(join(logs, '2026-12-12-1.log.gz'), gzipSync('Setting user: Other_1\n'));
        await utimes(
          join(logs, '2026-12-12-1.log.gz'),
          new Date(2026, 11, 12),
          new Date(2026, 11, 12),
        );
      }
      // Begun at midnight: no sign-in line of its own.
      await writeFile(
        join(logs, 'latest.log'),
        `[00:00:19] [Render thread/INFO]: [System] [CHAT] Teleported Steve_42 to the spawn\n[00:01:00] id ${dashed} and ${id}\n`,
      );
      const read = await readCleanLog(game, HOME);
      expect(read?.text, where).not.toMatch(/Steve_42|0123456789abcdef|01234567-89ab/);
      expect(read?.text, where).toContain('Teleported <player> to the spawn');
      expect(read?.text, where).toContain('id <player-uuid> and <player-uuid>');
    }
  });

  it('counts the lines of a log that ends with a line break', async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    await writeFile(join(game, 'logs', 'latest.log'), 'first\r\nsecond\r\n');
    expect(await readCleanLog(game, HOME)).toMatchObject({ lines: 2, cut: false });
  });
});

describe('sending to mclo.gs', () => {
  it('sends the text as the form field "content" and answers with the link', async () => {
    const postForm = vi.fn(() =>
      Promise.resolve('{"success":true,"id":"abc","url":"https://mclo.gs/abc","raw":"x"}'),
    );
    expect(await uploadLog(fakeHttp({ postForm }), 'text')).toBe('https://mclo.gs/abc');
    expect(postForm).toHaveBeenCalledWith(UPLOAD_URL, { content: 'text' });
  });

  it('refuses a failure, an answer that is not JSON, and a link elsewhere', async () => {
    const answer = (text: string) => fakeHttp({ postForm: () => Promise.resolve(text) });
    await expect(uploadLog(answer('{"success":false,"error":"Too big"}'), 'x')).rejects.toThrow(
      /Too big/,
    );
    await expect(uploadLog(answer('<html>'), 'x')).rejects.toThrow(/JSON/);
    await expect(
      uploadLog(answer('{"success":true,"url":"https://example.com/abc"}'), 'x'),
    ).rejects.toThrow(/unexpected link/);
  });
});

describe('the log upload requests', () => {
  it('sends only the text it showed, and nothing before it was shown', async () => {
    const game = await tempFolder();
    await mkdir(join(game, 'logs'));
    await writeFile(join(game, STATE_FILE), JSON.stringify({ version: '1.2.0', installed: [] }));
    await writeFile(join(game, 'logs', 'latest.log'), 'Setting user: Steve_42\nboom');
    const postForm = vi.fn(() => Promise.resolve('{"success":true,"url":"https://mclo.gs/x"}'));
    const handlers = logUploadHandlers({
      settings: { current: { gameDir: game } as Settings } as unknown as SettingsStore,
      http: fakeHttp({ postForm }),
      homeDir: HOME,
      log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as Log,
    });
    expect(await handlers['log:upload']()).toMatchObject({ ok: false });
    expect(postForm).not.toHaveBeenCalled();
    const shown = await handlers['log:prepare']();
    expect(shown).toMatchObject({ ok: true, value: { text: 'Setting user: <player>\nboom' } });
    expect(await handlers['log:upload']()).toEqual({
      ok: true,
      value: { url: 'https://mclo.gs/x' },
    });
    expect(postForm).toHaveBeenCalledWith(UPLOAD_URL, { content: 'Setting user: <player>\nboom' });
  });
});
