// What the World page and its views share: how a world's facts are written.
import { h } from '../../ui.js';
import { t } from '../../i18n.js';
import { dayName, clock } from '../../format.js';

export const mono = (text) => h('span', { class: 'mono' }, text);
/** A place in a world: x, y, z. */
export const place = (p) => mono(`${p.x}, ${p.y}, ${p.z}`);
/** When something was made, with the day's name. */
export const made = (time) => `${dayName(time)}, ${clock(time)}`;
/** A dimension's name in the page's language, or its id. */
export const dimName = (id) => t.dimensions[id] ?? id;
