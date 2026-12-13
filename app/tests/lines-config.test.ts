import { describe, expect, it } from 'vitest';
import { getLineValue, isLineSetting, setLineValue } from '../src/core/game/lines-config.ts';

describe('lines config', () => {
  it('reads key: value, key=value and key = value lines', () => {
    const lines = [
      '# Whether the sky colour is cached.',
      'enable_sky_color_caching: true',
      'disableUpdateMessage=false',
      '  update_notifications = true  ',
      '# enable_sky_color_caching: commented',
    ];
    expect(getLineValue(lines, 'enable_sky_color_caching')).toBe('true');
    expect(getLineValue(lines, 'disableUpdateMessage')).toBe('false');
    expect(getLineValue(lines, 'update_notifications')).toBe('true');
    expect(getLineValue(lines, 'enable_sky')).toBeNull();
    expect(getLineValue(lines, 'missing')).toBeNull();
  });

  it('sets a value on its line, keeping the indent and the separator', () => {
    const lines = ['a: 1', '  b = 2', 'c=3', 'a: 4'];
    setLineValue(lines, 'a', '=', 'x');
    setLineValue(lines, 'b', ': ', 'y');
    setLineValue(lines, 'c', ' = ', 'z');
    expect(lines).toEqual(['a: 1', '  b = y', 'c=z', 'a: x']);
  });

  it('adds a missing key at the end with the given separator', () => {
    const lines = ['# BadOptimizations configuration'];
    setLineValue(lines, 'enable_sky_color_caching', ': ', 'false');
    expect(lines).toEqual(['# BadOptimizations configuration', 'enable_sky_color_caching: false']);
  });

  it('checks what can be written', () => {
    expect(isLineSetting('enable_sky_color_caching', ': ', 'false')).toBe(true);
    expect(isLineSetting('key', '=', 'a b')).toBe(true);
    expect(isLineSetting('two words', '=', 'x')).toBe(false);
    expect(isLineSetting('#key', '=', 'x')).toBe(false);
    expect(isLineSetting('key', ' - ', 'x')).toBe(false);
    expect(isLineSetting('key', '=', ' x')).toBe(false);
  });
});
