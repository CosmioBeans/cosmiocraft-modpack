// Where the game was, as the pack's CosmioCraft mod notes it in its breadcrumb: "in a world on CosmioCraft".
import type { Texts } from './en.ts';
import type { GamePlace } from '../../shared/types.ts';

/** The mod's word for a world of one's own, where a server's name would be. */
const SINGLEPLAYER = 'singleplayer';

export function placeText(place: Pick<GamePlace, 'phase' | 'where'>, t: Texts): string {
  const p = t.gamePlace;
  const server = place.where === SINGLEPLAYER ? null : place.where;
  switch (place.phase) {
    case 'loading':
      return p.loading;
    case 'title-screen':
      return p.titleScreen;
    case 'joining':
      return server === null ? p.joining : p.joiningServer(server);
    case 'in-world':
      return place.where === SINGLEPLAYER
        ? p.singleplayer
        : server === null
          ? p.inWorld
          : p.inServer(server);
    case 'clean-exit':
      return p.closed;
  }
}
