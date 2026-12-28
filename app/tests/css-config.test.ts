import { describe, expect, it } from 'vitest';
import { getCssValue, isCssSetting, setCssValue } from '../src/core/game/css-config.ts';

// As EMI writes config/emi.css: a comment above each value, tabs, and keys that are there more than once.
const EMI = [
  '/** EMI Config */',
  '',
  '#general {',
  '\t/**',
  '\t * Whether EMI is enabled and visible.',
  '\t */',
  '\tenabled: true;',
  '}',
  '',
  '#ui {',
  '\t/**',
  '\t * Which action should be performed when clicking the recipe book.',
  '\t * recipe-book-action: an example in a comment;',
  '\t */',
  '\trecipe-book-action: toggle-craftables;',
  '',
  '\tenabled: false;',
  '}',
  '',
  '#binds {',
  '\ttoggle-visibility: "ctrl key.keyboard.o";',
  '\tview-recipes: "key.keyboard.r";',
  '\tview-recipes: "key.mouse.left";',
  '}',
];

describe('css config', () => {
  it('reads a key of one block', () => {
    expect(getCssValue(EMI, 'ui', 'recipe-book-action')).toBe('toggle-craftables');
    expect(getCssValue(EMI, 'general', 'enabled')).toBe('true');
    expect(getCssValue(EMI, 'ui', 'enabled')).toBe('false');
    expect(getCssValue(EMI, 'binds', 'toggle-visibility')).toBe('"ctrl key.keyboard.o"');
    expect(getCssValue(EMI, 'binds', 'view-recipes')).toBe('"key.mouse.left"');
    expect(getCssValue(EMI, 'general', 'recipe-book-action')).toBeNull();
    expect(getCssValue(EMI, 'ui', 'recipe-book')).toBeNull();
    expect(getCssValue(EMI, 'dev', 'enabled')).toBeNull();
    expect(getCssValue(['.ui{', 'a:b', 'c : "d;e" ; /* f */', '}'], 'ui', 'a')).toBe('b');
    expect(getCssValue(['.ui{', 'a:b', 'c : "d;e" ; /* f */', '}'], 'ui', 'c')).toBe('"d;e"');
  });

  it('sets a value on its line, keeping the indent and what follows the value', () => {
    const lines = [...EMI];
    setCssValue(lines, 'ui', 'recipe-book-action', 'default');
    setCssValue(lines, 'ui', 'enabled', 'true');
    expect(lines).toEqual(
      EMI.map((line) =>
        line === '\trecipe-book-action: toggle-craftables;'
          ? '\trecipe-book-action: default;'
          : line === '\tenabled: false;'
            ? '\tenabled: true;'
            : line,
      ),
    );
    const noted = ['#ui {', '  a : 1 ; /* kept */', '}'];
    setCssValue(noted, 'ui', 'a', '2');
    expect(noted).toEqual(['#ui {', '  a : 2; /* kept */', '}']);
  });

  it('adds a missing key at the top of its block, and a missing block at the end', () => {
    const lines = ['#general {', '\tenabled: true;', '}'];
    setCssValue(lines, 'general', 'cheat-mode', 'false');
    setCssValue(lines, 'ui', 'recipe-book-action', 'default');
    expect(lines).toEqual([
      '#general {',
      '\tcheat-mode: false;',
      '\tenabled: true;',
      '}',
      '',
      '#ui {',
      '\trecipe-book-action: default;',
      '}',
    ]);
    const empty: string[] = [];
    setCssValue(empty, 'ui', 'recipe-book-action', 'default');
    expect(empty).toEqual(['#ui {', '\trecipe-book-action: default;', '}']);
    expect(getCssValue(empty, 'ui', 'recipe-book-action')).toBe('default');
  });

  it('checks what can be written', () => {
    expect(isCssSetting('ui', 'recipe-book-action', 'default')).toBe(true);
    expect(isCssSetting('binds', 'toggle-visibility', '"ctrl key.keyboard.o"')).toBe(true);
    expect(isCssSetting('ui', 'right-sidebar-pages', 'index, craftables')).toBe(true);
    expect(isCssSetting('', 'a', 'b')).toBe(false);
    expect(isCssSetting('#ui', 'a', 'b')).toBe(false);
    expect(isCssSetting('two words', 'a', 'b')).toBe(false);
    expect(isCssSetting('ui', 'a:b', 'c')).toBe(false);
    expect(isCssSetting('ui', 'two words', 'c')).toBe(false);
    expect(isCssSetting('ui', 'a', '')).toBe(false);
    expect(isCssSetting('ui', 'a', ' b')).toBe(false);
    expect(isCssSetting('ui', 'a', 'b;')).toBe(false);
    expect(isCssSetting('ui', 'a', 'b }')).toBe(false);
    expect(isCssSetting('ui', 'a', 'b\nc: d')).toBe(false);
    expect(isCssSetting('ui', 'a', 'b /* c */')).toBe(false);
    expect(isCssSetting('ui', 'a', '"b"c"')).toBe(false);
  });
});
