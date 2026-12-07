import { describe, expect, it } from 'vitest';
import { parseServerAddress } from '../src/shared/server-address.ts';

describe('server addresses', () => {
  it('reads names, ports and IP addresses as players type them', () => {
    expect(parseServerAddress('play.example.com')).toEqual({
      host: 'play.example.com',
      port: null,
    });
    expect(parseServerAddress('  Play.Example.com:25566 ')).toEqual({
      host: 'play.example.com',
      port: 25566,
    });
    expect(parseServerAddress('203.0.113.5')).toEqual({ host: '203.0.113.5', port: null });
    expect(parseServerAddress('203.0.113.5:25565')).toEqual({ host: '203.0.113.5', port: 25565 });
    expect(parseServerAddress('localhost')).toEqual({ host: 'localhost', port: null });
    expect(parseServerAddress('example.com.')).toEqual({ host: 'example.com', port: null });
  });

  it('reads IPv6 addresses, with a port only in brackets', () => {
    expect(parseServerAddress('2001:db8::1')).toEqual({ host: '2001:db8::1', port: null });
    expect(parseServerAddress('[2001:db8::1]')).toEqual({ host: '2001:db8::1', port: null });
    expect(parseServerAddress('[2001:db8::1]:25570')).toEqual({ host: '2001:db8::1', port: 25570 });
  });

  it('turns down things that are not addresses', () => {
    for (const text of [
      '',
      '   ',
      'play example com',
      'https://play.example.com',
      'play.example.com:',
      'play.example.com:0',
      'play.example.com:70000',
      'play.example.com:25565:1',
      '[2001:db8::1',
      '[2001:db8::1]x',
      '-start.example.com',
      'a'.repeat(64) + '.com',
    ]) {
      expect(parseServerAddress(text), text).toBeNull();
    }
  });
});
