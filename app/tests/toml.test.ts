import { describe, expect, it } from 'vitest';
import { getTomlValue, setTomlValue, splitTomlValue } from '../src/core/game/toml.ts';

describe('TOML', () => {
  it('read a key in a section', () => {
    const lines = [
      'top = 1',
      '[client]',
      '\tother = 5',
      '\t[client.visual_options]',
      "\t\thide_waila = false # Jade's tooltip",
      '\t\tname = "a # not a comment"',
      '[server]',
      '\thide_waila = 9',
    ];
    expect(getTomlValue(lines, 'client.visual_options', 'hide_waila')).toBe('false');
    expect(getTomlValue(lines, 'CLIENT.Visual_Options', 'hide_waila')).toBe('false');
    expect(getTomlValue(lines, 'client.visual_options', 'name')).toBe('"a # not a comment"');
    expect(getTomlValue(lines, '', 'top')).toBe('1');
    expect(getTomlValue(lines, '', 'other')).toBeNull();
    expect(getTomlValue(lines, 'client', 'hide_waila')).toBeNull();
    expect(getTomlValue(lines, 'missing', 'hide_waila')).toBeNull();
  });

  it('read and set the last copy of a key', () => {
    const lines = ['[a]', 'x = 1', 'x = 2', '[b]', 'x = 3'];
    expect(getTomlValue(lines, 'a', 'x')).toBe('2');
    setTomlValue(lines, 'a', 'x', '7');
    expect(lines).toEqual(['[a]', 'x = 1', 'x = 7', '[b]', 'x = 3']);
  });

  it('keep the indent and the comment of a key it sets', () => {
    const lines = ['[client.visual_options]', "\t\thide_waila = false # Jade's tooltip"];
    setTomlValue(lines, 'client.visual_options', 'hide_waila', 'true');
    expect(lines[1]).toBe("\t\thide_waila = true # Jade's tooltip");
  });

  it('find a section whose name is in double quotes, as a name with a space is', () => {
    const lines = [
      '["Dog Constants"]',
      '\tall_player_cannot_attack_dog = false',
      '',
      '[other]',
      'x = 1',
    ];
    setTomlValue(lines, '"Dog Constants"', 'all_player_cannot_attack_dog', 'true');
    expect(lines[1]).toBe('\tall_player_cannot_attack_dog = true');
    expect(getTomlValue(lines, '"Dog Constants"', 'all_player_cannot_attack_dog')).toBe('true');
    expect(lines).toHaveLength(5);
  });

  it('put a new key right after its header', () => {
    const lines = ['[client]', '\ta = 1', '\t[client.visual_options]', '\t\tb = 2'];
    setTomlValue(lines, 'client.visual_options', 'hide_waila', 'true');
    expect(lines).toEqual([
      '[client]',
      '\ta = 1',
      '\t[client.visual_options]',
      '\t\thide_waila = true',
      '\t\tb = 2',
    ]);
  });

  it('add a missing section at the end', () => {
    const lines = ['[a]', 'x = 1'];
    setTomlValue(lines, 'client.visual_options', 'hide_waila', 'true');
    expect(lines).toEqual(['[a]', 'x = 1', '', '[client.visual_options]', 'hide_waila = true']);

    const empty: string[] = [];
    setTomlValue(empty, 's', 'k', 'v');
    expect(empty).toEqual(['[s]', 'k = v']);
  });

  it('end a section at an array header', () => {
    const lines = ['[a]', 'x = 1', '[[a.list]]', 'y = 2'];
    expect(getTomlValue(lines, 'a', 'y')).toBeNull();
    setTomlValue(lines, 'a', 'y', '3');
    expect(lines).toEqual(['[a]', '\ty = 3', 'x = 1', '[[a.list]]', 'y = 2']);
  });

  it('put a top-level key before the first section and its comments', () => {
    const lines = ['first = 1', '', '# About [a]', '[a]', 'x = 1'];
    setTomlValue(lines, '', 'second', '2');
    expect(lines).toEqual(['first = 1', '', 'second = 2', '', '# About [a]', '[a]', 'x = 1']);
    expect(getTomlValue(lines, '', 'second')).toBe('2');

    const noHeaders = ['first = 1'];
    setTomlValue(noHeaders, '', 'second', '2');
    expect(noHeaders).toEqual(['first = 1', '', 'second = 2']);
  });

  it('match a key name with dots as written, not as a pattern', () => {
    const lines = ['[a]', 'axb = 1'];
    expect(getTomlValue(lines, 'a', 'a.b')).toBeNull();
  });

  it.each([
    [' true ', 'true', ''],
    [' true # yes', 'true', '# yes'],
    [' "a#b" # c', '"a#b"', '# c'],
    [" 'a#b'", "'a#b'", ''],
    [' "a\\"#b"', '"a\\"#b"', ''],
  ])('split %j into value and comment', (text, value, comment) => {
    expect(splitTomlValue(text)).toEqual({ value, comment });
  });
});
