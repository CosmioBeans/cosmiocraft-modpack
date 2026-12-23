// The dashboard's own list and calendar, in place of the browser's: they look like the other controls and open over the
// page, so no panel cuts them. Both work with the keyboard alone, and close with Escape, a click elsewhere, or when
// the page under them scrolls.
import { h, fill, button, rowButton } from './ui.js';
import { t } from './i18n.js';

const MARGIN = 8;
let ids = 0;

/** A popover that opens under its control, or over it when there is more room. onclose runs however it closes. */
function popup(control, props, { onopen = () => {}, onclose = () => {} } = {}) {
  const el = h('div', { popover: 'auto', ...props, class: `popup ${props.class ?? ''}`.trim() });
  // The press that opens or closes it: a press outside closes an open one before the click arrives.
  let wasOpen = false;
  const isOpen = () => el.matches(':popover-open');
  const follow = (e) => {
    if (e.type === 'resize' || !el.contains(e.target)) close();
  };
  function place() {
    const at = control.getBoundingClientRect();
    el.style.minWidth = `${at.width}px`;
    el.style.maxHeight = '';
    const size = el.getBoundingClientRect();
    const below = window.innerHeight - at.bottom - MARGIN - 4;
    const above = at.top - MARGIN - 4;
    const up = size.height > below && above > below;
    const height = Math.min(size.height, up ? above : below);
    el.style.maxHeight = `${height}px`;
    el.style.left = `${Math.max(MARGIN, Math.min(at.left, window.innerWidth - size.width - MARGIN))}px`;
    el.style.top = `${up ? at.top - height - 4 : at.bottom + 4}px`;
  }
  function open() {
    if (isOpen()) return;
    el.showPopover();
    place();
    control.setAttribute('aria-expanded', 'true');
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    onopen();
  }
  function close() {
    if (isOpen()) el.hidePopover();
  }
  el.addEventListener('beforetoggle', (e) => {
    if (e.newState !== 'closed') return;
    control.setAttribute('aria-expanded', 'false');
    window.removeEventListener('scroll', follow, true);
    window.removeEventListener('resize', follow);
    onclose();
  });
  control.setAttribute('aria-expanded', 'false');
  control.addEventListener('pointerdown', () => {
    wasOpen = isOpen();
  });
  control.addEventListener('click', () => {
    if (wasOpen) close();
    else open();
    wasOpen = false;
  });
  return { el, open, close, place, isOpen };
}

/**
 * A list to choose one value from. options: [{ value, label, lang }]. The control shows the choice; arrow keys, Home,
 * End and typing the start of a name move in the open list, Enter chooses. onchange(value) runs on a new choice.
 * Returns the element, with .value, .options (to replace the list) and .disabled.
 */
export function choice({ id, label, options, value, onchange = () => {} }) {
  const listId = `list-${++ids}`;
  const text = h('span', { class: 'picker-text' });
  const control = h('button', {
    type: 'button', class: 'input picker', id, role: 'combobox', 'aria-haspopup': 'listbox', 'aria-controls': listId,
    'aria-label': label ?? null,
  }, text, h('span', { class: 'picker-caret', 'aria-hidden': 'true' }));
  const list = popup(control, { class: 'choices', id: listId, role: 'listbox', 'aria-label': label ?? null }, {
    onopen: () => move(Math.max(0, all.findIndex((o) => o.value === chosen))),
    onclose: () => control.removeAttribute('aria-activedescendant'),
  });
  let all = options;
  let chosen = value;
  let active = 0;
  let typed = '';
  let typedAt = 0;

  function draw() {
    const now = all.find((o) => o.value === chosen);
    text.textContent = now?.label ?? '';
    if (now?.lang) text.lang = now.lang;
    fill(list.el, all.map((o, i) => h('div', {
      class: 'option', role: 'option', id: `${listId}-${i}`, lang: o.lang, 'aria-selected': String(o.value === chosen),
      onclick: () => pick(i),
      onpointermove: () => {
        if (active !== i) move(i, false);
      },
    }, o.label)));
  }

  function move(i, scroll = true) {
    active = Math.max(0, Math.min(all.length - 1, i));
    [...list.el.children].forEach((row, n) => row.classList.toggle('active', n === active));
    control.setAttribute('aria-activedescendant', `${listId}-${active}`);
    if (scroll) list.el.children[active]?.scrollIntoView({ block: 'nearest' });
  }

  function pick(i) {
    const next = all[i];
    list.close();
    control.focus();
    if (!next || next.value === chosen) return;
    chosen = next.value;
    draw();
    onchange(chosen);
  }

  control.addEventListener('keydown', (e) => {
    const open = list.isOpen();
    const steps = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: all.length - 1, PageDown: active + 8, PageUp: active - 8 };
    if (e.key in steps) {
      e.preventDefault();
      if (open) move(steps[e.key]);
      else list.open();
    } else if (open && (e.key === 'Enter' || (e.key === ' ' && !typed))) {
      e.preventDefault();
      pick(active);
    } else if (open && e.key === 'Tab') {
      list.close();
    } else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!open) list.open();
      typed = Date.now() - typedAt > 800 ? e.key : typed + e.key;
      typedAt = Date.now();
      const at = all.findIndex((o) => o.label.toLocaleLowerCase(t.locale).startsWith(typed.toLocaleLowerCase(t.locale)));
      if (at >= 0) move(at);
      setTimeout(() => {
        if (Date.now() - typedAt >= 800) typed = '';
      }, 850);
    }
  });

  const el = h('div', { class: 'picker-box' }, control, list.el);
  Object.defineProperties(el, {
    value: {
      get: () => chosen,
      set: (v) => {
        chosen = v;
        draw();
      },
    },
    options: {
      set: (next) => {
        if (JSON.stringify(next) === JSON.stringify(all)) return;
        all = next;
        if (!all.some((o) => o.value === chosen)) chosen = all[0]?.value;
        draw();
      },
    },
    disabled: {
      get: () => control.disabled,
      set: (v) => {
        control.disabled = v;
      },
    },
  });
  draw();
  return el;
}

/** The day a week starts on in the page's language: 0 for Sunday, 1 for Monday. */
function firstDay() {
  try {
    const locale = new Intl.Locale(t.locale);
    const info = locale.getWeekInfo?.() ?? locale.weekInfo;
    if (info) return info.firstDay % 7;
  } catch {
    // the browser doesn't know: below
  }
  return /^(en|pt|ja|ko)/.test(t.locale) ? 0 : 1;
}

const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** The same day n months on, or that month's last day. */
function addMonths(d, n) {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
}

/**
 * A field for a day, or with `time` a day and a time of day in steps of five minutes. min and max bound the days: a
 * time in ms, or a function that gives one, read each time the calendar is drawn (a page left open keeps its limits
 * at the present).
 * In the calendar, arrow keys move by a day or a week, Page Up and Page Down by a month, Home and End within the
 * week. Returns the element, with .value (ms, or null) and .focus().
 */
export function dateField({ id, label, time = false, min = null, max = null, onchange = () => {} }) {
  let value = null;
  /** The day the keyboard is on, and whose month shows. */
  let day = dayStart(new Date());
  let hour = 0;
  let minute = 0;

  const text = h('span', { class: 'picker-text' });
  const control = h('button', { type: 'button', class: 'input picker', id, 'aria-haspopup': 'dialog' },
    text, h('span', { class: 'picker-caret', 'aria-hidden': 'true' }));
  const pop = popup(control, { class: 'calendar', role: 'dialog', 'aria-label': label }, { onopen: opened });
  const month = h('p', { class: 'calendar-month', 'aria-live': 'polite' });
  const grid = h('table', { class: 'calendar-days', role: 'grid', onkeydown: keys });
  const hours = time ? column(t.common.hour, 24, (n) => new Intl.DateTimeFormat(t.locale, { hour: 'numeric' }).format(new Date(2000, 0, 1, n)), () => hour, (n) => {
    hour = n;
  }) : null;
  const minutes = time ? column(t.common.minute, 12, (n) => String(n * 5).padStart(2, '0'), () => minute / 5, (n) => {
    minute = n * 5;
  }) : null;
  const turn = (n, name, mark) => rowButton(mark, () => {
    day = addMonths(day, n);
    draw();
  }, '', { 'aria-label': name });
  fill(pop.el,
    h('div', { class: 'calendar-main' },
      h('div', { class: 'calendar-head' }, turn(-1, t.common.previousMonth, '\u2039'), month, turn(1, t.common.nextMonth, '\u203a')),
      grid),
    time ? h('div', { class: 'calendar-time' }, hours.el, minutes.el) : null,
    time ? h('div', { class: 'calendar-foot' }, button(t.common.set, () => {
      set(new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).getTime());
      pop.close();
      control.focus();
    }, 'primary')) : null);

  const bound = (limit) => (typeof limit === 'function' ? limit() : limit);

  function opened() {
    const from = new Date(value ?? (time ? Date.now() + 3_600_000 : Math.min(Date.now(), bound(max) ?? Infinity)));
    day = dayStart(from);
    hour = from.getHours();
    minute = value === null ? 0 : Math.floor(from.getMinutes() / 5) * 5;
    draw();
    hours?.draw();
    minutes?.draw();
    pop.place();
    grid.querySelector('button[tabindex="0"]')?.focus();
  }

  const allowed = (d) => {
    const from = bound(min);
    const to = bound(max);
    return (from === null || addDays(d, 1).getTime() > from) && (to === null || d.getTime() <= to);
  };

  function draw() {
    month.textContent = new Intl.DateTimeFormat(t.locale, { month: 'long', year: 'numeric' }).format(day);
    const first = new Date(day.getFullYear(), day.getMonth(), 1);
    const start = addDays(first, -((first.getDay() - firstDay() + 7) % 7));
    const today = dayStart(new Date()).getTime();
    const chosen = time ? day.getTime() : value === null ? null : dayStart(new Date(value)).getTime();
    const weekday = (d, style) => new Intl.DateTimeFormat(t.locale, { weekday: style }).format(d);
    const full = new Intl.DateTimeFormat(t.locale, { dateStyle: 'full' });
    const weeks = [];
    for (let w = start; w.getMonth() === day.getMonth() || w <= first; w = addDays(w, 7)) weeks.push(w);
    fill(grid,
      h('thead', null, h('tr', null, [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(start, n)).map((d) =>
        h('th', { scope: 'col', 'aria-label': weekday(d, 'long') }, weekday(d, 'short'))))),
      h('tbody', null, weeks.map((w) => h('tr', null, [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(w, n)).map((d) => {
        if (d.getMonth() !== day.getMonth()) return h('td');
        const at = d.getTime();
        return h('td', { 'aria-selected': String(at === chosen) }, h('button', {
          type: 'button',
          class: 'calendar-day',
          tabindex: at === day.getTime() ? '0' : '-1',
          'aria-current': at === today ? 'date' : null,
          'aria-label': full.format(d),
          disabled: !allowed(d),
          onclick: () => pick(d),
        }, String(d.getDate())));
      })))));
  }

  function pick(d) {
    day = d;
    if (time) {
      draw();
      grid.querySelector('button[tabindex="0"]')?.focus();
      return;
    }
    set(d.getTime());
    pop.close();
    control.focus();
  }

  function keys(e) {
    const inWeek = (day.getDay() - firstDay() + 7) % 7;
    const next = {
      ArrowLeft: () => addDays(day, -1),
      ArrowRight: () => addDays(day, 1),
      ArrowUp: () => addDays(day, -7),
      ArrowDown: () => addDays(day, 7),
      Home: () => addDays(day, -inWeek),
      End: () => addDays(day, 6 - inWeek),
      PageUp: () => addMonths(day, -1),
      PageDown: () => addMonths(day, 1),
    }[e.key]?.();
    if (!next) return;
    e.preventDefault();
    if (!allowed(next)) return;
    day = next;
    draw();
    grid.querySelector('button[tabindex="0"]')?.focus();
  }

  /** The hours or the minutes: a list that arrow keys move in. */
  function column(name, count, show, get, change) {
    const rows = Array.from({ length: count }, (_, n) => h('div', {
      class: 'option', role: 'option', onclick: () => {
        change(n);
        update();
      },
    }, show(n)));
    const el = h('div', {
      class: 'calendar-column', role: 'listbox', tabindex: '0', 'aria-label': name,
      onkeydown: (e) => {
        const to = { ArrowDown: get() + 1, ArrowUp: get() - 1, Home: 0, End: count - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        change(Math.max(0, Math.min(count - 1, to)));
        update();
      },
    }, rows);
    const key = `column-${++ids}`;
    rows.forEach((row, n) => {
      row.id = `${key}-${n}`;
    });
    function update() {
      rows.forEach((row, n) => row.setAttribute('aria-selected', String(n === get())));
      el.setAttribute('aria-activedescendant', `${key}-${get()}`);
      el.scrollTop = rows[get()].offsetTop - el.clientHeight / 2 + rows[get()].offsetHeight / 2;
    }
    return { el, draw: update };
  }

  function set(v) {
    value = v;
    show();
    onchange(v);
  }

  function show() {
    text.textContent = value === null
      ? t.common.chooseDate
      : new Intl.DateTimeFormat(t.locale, time ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' }).format(new Date(value));
    text.classList.toggle('faint', value === null);
  }

  const el = h('div', { class: 'picker-box' }, control, pop.el);
  Object.defineProperty(el, 'value', {
    get: () => value,
    set: (v) => {
      value = v;
      show();
    },
  });
  el.focus = () => control.focus();
  show();
  return el;
}
