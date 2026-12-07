import { describe, expect, it } from 'vitest';
import { MARKERS, redact, redactSecrets } from '../src/core/help/redact.ts';

const JWT =
  'eyJraWQiOiJhYzg0YSIsImFsZyI6IkhTMjU2In0.eyJ4dWlkIjoiMjUzNTQ3MTk5MjEyMzQ1NiJ9.c2lnbmF0dXJlLXNpZ25hdHVyZQ';
const UUID = '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0';
const UUID_PLAIN = UUID.replace(/-/g, '');

describe('secrets (the earlier app redact, extended)', () => {
  it('hides the sign-in in launcher arguments, as a command line and as ModLauncher lists them', () => {
    expect(
      redactSecrets(
        `--uuid ${UUID_PLAIN} --accessToken ${JWT} --clientId MTIz --xuid 2535471992123456`,
      ),
    ).toBe('--uuid <hidden> --accessToken <hidden> --clientId <hidden> --xuid <hidden>');
    expect(redactSecrets('args [--uuid, abc, --accessToken, ❄❄❄❄❄❄❄❄, --userType, msa]')).toBe(
      'args [--uuid, <hidden>, --accessToken, <hidden>, --userType, msa]',
    );
    expect(redactSecrets('--accessToken="abc" --session=token:abc:def')).toBe(
      '--accessToken="<hidden>" --session=<hidden>',
    );
  });

  it('hides named tokens, session ids and passwords in JSON, properties and logs', () => {
    expect(redactSecrets('{"accessToken" : "abc.def", "refresh_token":"xyz", "name":"x"}')).toBe(
      '{"accessToken" : "<hidden>", "refresh_token":"<hidden>", "name":"x"}',
    );
    expect(redactSecrets('access_token=abc&expires=10')).toBe('access_token=<hidden>&expires=10');
    expect(redactSecrets('session: token:abc123:0f1e2d3c')).toBe('session: token:<hidden>');
    expect(redactSecrets('sessionId=42 password: hunter2')).toBe(
      'sessionId=<hidden> password: <hidden>',
    );
    expect(redactSecrets('Authorization: Bearer abc.def-ghi')).toBe(
      'Authorization: Bearer <hidden>',
    );
  });

  it('hides a Minecraft access token wherever it shows', () => {
    expect(redactSecrets(`Using ${JWT} now`)).toBe('Using <hidden> now');
  });

  it('leaves alone text that only looks close', () => {
    const text = [
      "Unexpected token: '}' at line 3",
      'Loaded 5 tokens',
      'at TRANSFORMER/create@6.0.4/com.simibubi.create.Create.init(Create.java:10)',
      '--username Tester --version neoforge-21.1.77',
    ].join('\n');
    expect(redactSecrets(text)).toBe(text);
  });
});

describe('redacting a report', () => {
  const windows = { homeDir: 'C:\\Users\\Tester', userName: 'Tester', userUuid: UUID };

  it('takes the home folder out of Windows paths, with either slash, escaped, or as a file URL', () => {
    expect(
      redact(
        [
          '--gameDir C:\\Users\\Tester\\AppData\\Roaming\\.minecraft',
          'Mod file: /C:/Users/Tester/AppData/Roaming/.minecraft/mods/create.jar',
          '"gameDir": "C:\\\\Users\\\\Tester\\\\AppData\\\\Roaming\\\\.minecraft"',
          'jar:file:///c:/users/tester/AppData/x.jar',
        ].join('\n'),
        windows,
      ),
    ).toBe(
      [
        '--gameDir <home>\\AppData\\Roaming\\.minecraft',
        'Mod file: /<home>/AppData/Roaming/.minecraft/mods/create.jar',
        '"gameDir": "<home>\\\\AppData\\\\Roaming\\\\.minecraft"',
        'jar:file:///<home>/AppData/x.jar',
      ].join('\n'),
    );
  });

  it('takes out user names in other folders: short names, other users, macOS and Linux homes', () => {
    expect(
      redact(
        [
          'java.io.tmpdir=C:\\Users\\TESTER~1\\AppData\\Local\\Temp',
          'C:\\Users\\Someone\\Desktop',
          '/Users/tester/Library/Application Support/minecraft',
          '/home/tester/.minecraft/logs',
          '/mnt/c/Users/Tester/AppData',
        ].join('\n'),
      ),
    ).toBe(
      [
        'java.io.tmpdir=C:\\Users\\<user>\\AppData\\Local\\Temp',
        'C:\\Users\\<user>\\Desktop',
        '/Users/<user>/Library/Application Support/minecraft',
        '/home/<user>/.minecraft/logs',
        '/mnt/c/Users/<user>/AppData',
      ].join('\n'),
    );
  });

  it('takes out a home folder in an unusual place, with spaces, without touching longer names', () => {
    const options = { homeDir: 'D:\\Gamers\\Tester Name' };
    expect(redact('D:\\Gamers\\Tester Name\\mods and D:/Gamers/Tester%20Name/x', options)).toBe(
      '<home>\\mods and <home>/x',
    );
    expect(redact('/home/ann/a /home/anna/b', { homeDir: '/home/ann' })).toBe(
      '<home>/a /home/<user>/b',
    );
    // A home at the root of a drive would match every path, so only the usual patterns apply.
    expect(redact('C:\\games\\x', { homeDir: 'C:\\' })).toBe('C:\\games\\x');
  });

  it("takes out the user's name and the computer's name from a Java crash file's environment", () => {
    expect(
      redact(
        'USERNAME=Tester\nCOMPUTERNAME=DESKTOP-4F2K9\nOS=Windows_NT\nuser.name = Tester',
        windows,
      ),
    ).toBe('USERNAME=<user>\nCOMPUTERNAME=<user>\nOS=Windows_NT\nuser.name = <user>');
  });

  it("takes out the player's name and id, in any form, as whole words only", () => {
    expect(
      redact(
        [
          `--username Steve --uuid ${UUID_PLAIN}`,
          'Setting user: Steve',
          `[CHAT] tester joined the game; id ${UUID.toUpperCase()}`,
          'Testers and contesters',
        ].join('\n'),
        windows,
      ),
    ).toBe(
      [
        '--username <player> --uuid <hidden>',
        'Setting user: <player>',
        '[CHAT] <player> joined the game; id <player-uuid>',
        'Testers and contesters',
      ].join('\n'),
    );
  });

  it('leaves hashes, mod versions and the markers alone, and gives the same text when run again', () => {
    const sha = 'a'.repeat(40) + UUID_PLAIN + 'b'.repeat(56) + '  6534211  create-1.21.1-6.0.4.jar';
    const text = [
      sha,
      'at TRANSFORMER/create@6.0.4/com.simibubi.create.Create.init(Create.java:10)',
      `--accessToken ${JWT} in C:\\Users\\Tester\\x`,
      `Setting user: Player and its id ${UUID}`,
    ].join('\n');
    // A player named like a marker must not change the markers.
    const options = { ...windows, userName: 'player' };
    const once = redact(text, options);
    expect(once.split('\n')).toEqual([
      sha,
      'at TRANSFORMER/create@6.0.4/com.simibubi.create.Create.init(Create.java:10)',
      `--accessToken ${MARKERS.hidden} in ${MARKERS.home}\\x`,
      `Setting user: ${MARKERS.player} and its id ${MARKERS.playerUuid}`,
    ]);
    expect(redact(once, options)).toBe(once);
  });
});
