// A server first in words: "First in the Nether", "First on Mars", "First to Earn Liftoff".
import type { Texts } from './en.ts';
import type { ServerFirst } from '../../shared/types.ts';

/** A world the texts don't name, by its id's path: "mod:deep_caves" is "Deep Caves". */
function worldFromId(id: string): string {
  const path = id.slice(id.lastIndexOf(':') + 1).slice(id.lastIndexOf('/') + 1);
  const words = path.split('_').filter((word) => word !== '');
  if (words.length === 0) return id;
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function firstText(t: Texts, first: ServerFirst): string {
  const m = t.server.milestones;
  switch (first.kind) {
    case 'dimension':
      return t.server.firstIn[first.id] ?? m.dimension(worldFromId(first.id));
    case 'advancement':
      return m.advancement(first.title);
    case 'chapter':
      return m.chapter(first.title);
  }
}

/** A Common Works goal as the server's chat names it: "moon_base" is "moon base". */
export function goalText(goal: string): string {
  return goal.replaceAll('_', ' ');
}
