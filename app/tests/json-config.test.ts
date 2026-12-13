import { describe, expect, it } from 'vitest';
import {
  JsonConfigError,
  getJsonValue,
  isJsonValueText,
  sameJsonValue,
  setJsonValue,
} from '../src/core/game/json-config.ts';

const VEINMINER = `{
    "cooldown": 20,
    "hungerPerBlock": 0.0,
    "metrics": true,
    "client": {
        "allow": true,
        "overrides": {
            "cooldown": null
        }
    }
}`;

describe('JSON config', () => {
  it('reads a value by its path, as written', () => {
    expect(getJsonValue(VEINMINER, ['metrics'])).toBe('true');
    expect(getJsonValue(VEINMINER, ['hungerPerBlock'])).toBe('0.0');
    expect(getJsonValue(VEINMINER, ['client', 'overrides', 'cooldown'])).toBe('null');
    expect(getJsonValue(VEINMINER, ['client'])).toContain('"allow": true');
    expect(getJsonValue(VEINMINER, ['missing'])).toBeNull();
    expect(getJsonValue(VEINMINER, ['client', 'missing', 'deeper'])).toBeNull();
    expect(getJsonValue('', ['metrics'])).toBeNull();
  });

  it('reads the last copy of a name', () => {
    expect(getJsonValue('{"a": 1, "a": "two"}', ['a'])).toBe('"two"');
  });

  it('changes only the value when it is there', () => {
    const changed = setJsonValue(VEINMINER, ['metrics'], 'false');
    expect(changed).toBe(VEINMINER.replace('"metrics": true', '"metrics": false'));
    expect(changed).toContain('"hungerPerBlock": 0.0');
    const nested = setJsonValue(VEINMINER, ['client', 'overrides', 'cooldown'], '40');
    expect(nested).toBe(VEINMINER.replace('"cooldown": null', '"cooldown": 40'));
  });

  it('adds a missing member after the last one, at its indent', () => {
    const added = setJsonValue(VEINMINER, ['client', 'require'], 'false');
    expect(added).toContain(
      '            "cooldown": null\n        },\n        "require": false\n    }',
    );
    expect(JSON.parse(added)).toMatchObject({ client: { require: false, allow: true } });
    const top = setJsonValue(VEINMINER, ['dontDisplayUpdates'], 'true');
    expect(top.endsWith('    },\n    "dontDisplayUpdates": true\n}')).toBe(true);
  });

  it('adds the objects a path needs', () => {
    const made = setJsonValue(VEINMINER, ['client', 'colors', 'block'], '"#ff0000"');
    expect(JSON.parse(made)).toMatchObject({ client: { colors: { block: '#ff0000' } } });
    expect(made).toContain('"colors": {"block": "#ff0000"}');
  });

  it('fills an empty object, and keeps a file on one line on one line', () => {
    const empty = '{\n\t"a": 1,\n\t"b": {}\n}';
    expect(setJsonValue(empty, ['b', 'c'], 'true')).toBe(
      '{\n\t"a": 1,\n\t"b": {\n\t\t"c": true\n\t}\n}',
    );
    expect(setJsonValue('{"a": 1}', ['b'], '2')).toBe('{"a": 1, "b": 2}');
    expect(setJsonValue('{}', ['b'], '2')).toBe('{"b": 2}');
  });

  it('keeps the line endings it is given', () => {
    const crlf = '{\r\n  "a": 1\r\n}';
    expect(setJsonValue(crlf, ['b'], '2', '\r\n')).toBe('{\r\n  "a": 1,\r\n  "b": 2\r\n}');
  });

  it('writes a new document for an empty file', () => {
    const doc = setJsonValue('', ['client', 'allow'], 'false');
    expect(doc).toBe('{\n  "client": {\n    "allow": false\n  }\n}');
    expect(JSON.parse(doc)).toEqual({ client: { allow: false } });
  });

  it('leaves strings with braces and escapes alone', () => {
    const text = '{"name": "a } \\" { b", "x": 1}';
    expect(getJsonValue(text, ['name'])).toBe('"a } \\" { b"');
    expect(setJsonValue(text, ['x'], '2')).toBe('{"name": "a } \\" { b", "x": 2}');
  });

  it('refuses text that is not JSON, and paths through things that are not objects', () => {
    expect(() => getJsonValue('{"a": 1,}', ['a'])).toThrow(JsonConfigError);
    expect(() => getJsonValue('{"a": 1} x', ['a'])).toThrow(JsonConfigError);
    expect(() => getJsonValue('// comment\n{"a": 1}', ['a'])).toThrow(JsonConfigError);
    expect(() => setJsonValue(VEINMINER, ['metrics', 'deeper'], '1')).toThrow(
      'metrics is not an object',
    );
    expect(() => setJsonValue('[1, 2]', ['a'], '1')).toThrow('The file is not a JSON object');
  });

  it('compares values whatever their spacing', () => {
    expect(sameJsonValue('{"a": [1, 2]}', '{"a":[1,2]}')).toBe(true);
    expect(sameJsonValue('0.0', '0')).toBe(true);
    expect(sameJsonValue('true', 'false')).toBe(false);
    expect(isJsonValueText('"text"')).toBe(true);
    expect(isJsonValueText('text')).toBe(false);
    expect(isJsonValueText('[1,\n2]')).toBe(false);
  });
});
