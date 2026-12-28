import { describe, expect, it } from 'vitest';
import { en } from '../src/renderer/texts/en.ts';
import { es } from '../src/renderer/texts/es.ts';
import { firstText, goalText } from '../src/renderer/texts/milestone.ts';
import type { ServerFirst } from '../src/shared/types.ts';

const first = (id: string): ServerFirst => ({ kind: 'dimension', id, who: 'Alder', time: 1 });

describe("a server first's words", () => {
  it("names the pack's worlds, and reads another world from its id", () => {
    expect(firstText(en, first('minecraft:the_nether'))).toBe('First in the Nether');
    expect(firstText(en, first('northstar:mars'))).toBe('First on Mars');
    expect(firstText(en, first('othermod:deep_caves'))).toBe('First in Deep Caves');
    expect(firstText(es, first('northstar:moon'))).toBe('Primero en la Luna');
    expect(firstText(es, first('othermod:deep_caves'))).toBe('Primero en Deep Caves');
  });

  it('names an advancement and a chapter by the title the server sent', () => {
    const titled = (kind: 'advancement' | 'chapter'): ServerFirst => ({
      kind,
      id: 'x',
      title: 'Liftoff',
      who: 'Alder',
      time: 1,
    });
    expect(firstText(en, titled('advancement'))).toBe('First to Earn Liftoff');
    expect(firstText(en, titled('chapter'))).toBe('First to Complete Liftoff');
    expect(firstText(es, titled('advancement'))).toBe('Primero en conseguir Liftoff');
    expect(firstText(es, titled('chapter'))).toBe('Primero en completar Liftoff');
  });

  it('every world the English texts name has a Spanish name', () => {
    expect(Object.keys(es.server.firstIn).toSorted()).toEqual(
      Object.keys(en.server.firstIn).toSorted(),
    );
  });

  it("a goal's name is the server's own word, with spaces", () => {
    expect(goalText('moon_base')).toBe('moon base');
  });
});
