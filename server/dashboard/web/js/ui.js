// Building the page. Text always goes in as text, never as HTML: player names, chat and log lines come from players
// and mods and must never become markup.
import { t, problemText } from './i18n.js';
import { LoggedOut } from './api.js';

/**
 * h('p', { class: 'quiet', onclick }, 'text', child, ...): an element with attributes, event handlers and children.
 * Children may be strings, numbers, elements, arrays of them, or null/false (left out).
 */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  if (props) {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2), value);
      } else if (key === 'class') {
        el.className = value;
      } else if (key === 'value') {
        el.value = value;
      } else if (key === 'checked') {
        el.checked = Boolean(value);
      } else if (key === 'style') {
        // Through the CSSOM: the page's content security policy refuses style attributes.
        el.style.cssText = value;
      } else {
        el.setAttribute(key, value === true ? '' : String(value));
      }
    }
  }
  add(el, children);
  return el;
}

function add(el, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) add(el, child);
    else if (child instanceof Node) el.append(child);
    else el.append(document.createTextNode(String(child)));
  }
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

/** Replaces an element's children. */
export function fill(el, ...children) {
  clear(el);
  add(el, children);
  return el;
}

const FOCUSABLE = 'button, a[href], input, summary, [tabindex="0"]';
const labelOf = (el) => el.getAttribute('aria-label') ?? (el.id || el.textContent);

/**
 * fill() for a part of a page that is drawn again while it is in use: the scroll position stays, and so does the
 * keyboard's place, on the control with the same label in the same row (an element with data-key).
 */
export function redraw(el, ...children) {
  const top = el.scrollTop;
  const on = document.activeElement;
  let back = null;
  if (on && on !== el && el.contains(on)) {
    const row = on.closest('[data-key]');
    const key = row && el.contains(row) ? row.dataset.key : null;
    const alike = (scope) => [...scope.querySelectorAll(FOCUSABLE)].filter((x) => x.tagName === on.tagName && labelOf(x) === labelOf(on));
    const nth = alike(key === null ? el : row).indexOf(on);
    back = () => {
      const scope = key === null ? el : [...el.querySelectorAll('[data-key]')].find((x) => x.dataset.key === key);
      if (scope && document.activeElement === document.body) alike(scope)[nth]?.focus({ preventScroll: true });
    };
  }
  fill(el, ...children);
  el.scrollTop = top;
  back?.();
  return el;
}

/**
 * A text with values that are elements: words('Run {0} first.', code) puts the element where {0} is. Used where a
 * translated sentence holds a command or a link.
 */
export function words(text, ...values) {
  const out = [];
  const re = /\{(\d)\}/g;
  let at = 0;
  for (const m of text.matchAll(re)) {
    out.push(text.slice(at, m.index), values[Number(m[1])]);
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out;
}

/** The dashboard's names for the marker's tones in shared/controls.css, which are the app's. */
const TONES = { warn: 'warning', bad: 'danger', hollow: 'idle' };

/** The pack's square marker. kind: good, warn, bad, hollow, or none; nothing for a quiet gray one. */
export function sq(kind, label) {
  const tone = TONES[kind] ?? kind;
  return h('span', {
    class: `marker${tone ? ' ' + tone : ''}`,
    role: label ? 'img' : null,
    'aria-label': label,
    'aria-hidden': label ? null : 'true',
  });
}

export function button(text, onclick, kind = '', props = {}) {
  return h('button', { type: 'button', class: `button small ${kind}`.trim(), onclick, ...props }, text);
}

/** The smaller button of table rows, lists and panel heads. */
export function rowButton(text, onclick, kind = '', props = {}) {
  return button(text, onclick, `compact ${kind}`.trim(), props);
}

/** A link that looks like a button: it opens a page or downloads a file. */
export function linkButton(text, href, kind = '', props = {}) {
  return h('a', { class: `button small ${kind}`.trim(), href, ...props }, text);
}

/** What an empty table cell or a value that isn't known shows. */
export const NONE = '-';

const blank = (v) => v === null || v === undefined || v === '' || v === false || (Array.isArray(v) && v.length === 0);

/** A table cell, with "-" for no value. */
export function cell(value, props = null) {
  return h('td', props, blank(value) ? NONE : value);
}

/**
 * Values under their labels, side by side: rows of [label, value], with null for one to leave out and "-" for a value
 * that isn't known. A third item is the row's class. kind: 'pairs' puts each label beside its value, one under the
 * other.
 */
export function values(rows, kind = 'values') {
  return h('dl', { class: kind }, rows.filter(Boolean).map(([label, value, name = null]) => h('div', { class: name },
    h('dt', null, label), h('dd', null, blank(value) ? NONE : value))));
}

/** A name's account type on this server, as a value; null for a name the server has no account for. */
export function accountName(account) {
  return { microsoft: t.players.accountMicrosoft, none: t.players.accountOffline }[account] ?? null;
}

export const code = (text) => h('code', null, text);

/** The page's title, its actions at the right, and its facts (values()) under it. Returns { el, actions, meta }. */
export function pageHead(title) {
  const actions = h('div', { class: 'actions' });
  const meta = h('div', { class: 'page-meta' });
  const el = h('header', { class: 'page-head' },
    h('div', { class: 'page-title-row' }, h('h1', { class: 'page-title' }, title), actions),
    meta);
  return { el, actions, meta };
}

/** Where the green square of a list's chosen item is, measured from the list; null without one. */
function markPlace(list, chosenMark) {
  const mark = list.querySelector(chosenMark);
  if (!mark) return null;
  const inside = mark.getBoundingClientRect();
  const around = list.getBoundingClientRect();
  return { mark, x: inside.x - around.x, y: inside.y - around.y };
}

/**
 * Makes `change`, which chooses another item of the list, and moves the green square there from the last one.
 * chosenMark: the selector of the chosen item's square. moves: true for a click; from the keyboard, and with reduced
 * motion, the square changes at once.
 */
export function moveMark(list, chosenMark, moves, change) {
  const from = moves ? markPlace(list, chosenMark) : null;
  change();
  const to = markPlace(list, chosenMark);
  if (!from || !to || from.mark === to.mark || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const style = getComputedStyle(to.mark);
  to.mark.animate(
    [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }],
    { duration: parseFloat(style.getPropertyValue('--open')), easing: style.getPropertyValue('--ease-in-out').trim() },
  );
}

/**
 * A row of exclusive options that looks like one control: a page's views, the console's filters. options: [key,
 * label] pairs. onChoose(key) runs on a click and calls choose(key), which marks the option. Returns { el, choose }.
 */
export function segments(label, options, onChoose) {
  const buttons = new Map(options.map(([key, text]) => [key, h('button', {
    type: 'button',
    class: 'segment',
    'data-key': key,
    'aria-pressed': 'false',
    onclick: (e) => moveMark(el, "[aria-pressed='true'] > .segment-mark", e.detail > 0, () => onChoose(key)),
  }, h('span', { class: 'segment-mark', 'aria-hidden': 'true' }), h('span', { class: 'segment-label' }, text))]));
  const el = h('div', { class: 'segments', role: 'group', 'aria-label': label }, [...buttons.values()]);
  const choose = (chosen) => {
    for (const [key, b] of buttons) b.setAttribute('aria-pressed', String(key === chosen));
  };
  return { el, choose };
}

/**
 * Marks a scrolling area with data-overflows while its content is taller than the area. Only then does it keep the
 * mouse wheel (shared/panel.css); an area with room to spare passes the wheel on to the page.
 */
export function scrollArea(el) {
  const update = () => el.toggleAttribute('data-overflows', el.scrollHeight > el.clientHeight + 1);
  new ResizeObserver(update).observe(el);
  new MutationObserver(update).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] });
  return el;
}

let panels = 0;

/**
 * A framed list, table, chart or log: a head with its title, a count and tools, then a body that scrolls inside the
 * frame when it is long. size: 'short', 'medium' or 'tall' limits the body's height; 'grow' fills the page.
 * Returns the frame, with .body, .count(text or values()) and .tools.
 */
export function panel(title, { size = '', tools = null, flush = false } = {}) {
  const id = `panel-${++panels}`;
  const countEl = h('div', { class: 'panel-count' });
  const toolsEl = h('div', { class: 'panel-tools' }, tools);
  const titleEl = h('h2', { class: 'panel-title', id }, title);
  const body = scrollArea(h('div', { class: `panel-body${flush ? '' : ' pad'}` }));
  const el = h('section', { class: `panel ${size}`.trim(), 'aria-labelledby': id },
    h('div', { class: 'panel-head' }, titleEl, countEl, toolsEl),
    body);
  el.body = body;
  el.tools = toolsEl;
  /** Another title, for a panel whose content changes its kind. */
  el.rename = (text) => {
    if (titleEl.textContent !== text) fill(titleEl, text);
  };
  el.count = (text) => {
    fill(countEl, text ?? '');
  };
  return el;
}

/** A line under a form or list with the result of an action: done (quiet) or an error. */
export function note(where, text, bad = false) {
  where.querySelector(':scope > .message')?.remove();
  if (text) where.append(h('p', { class: `message ${bad ? 'error-text' : 'done-text'}`, role: bad ? 'alert' : 'status' }, text));
}

/** The text of a failed request, in the page's language. */
export const errorText = (err) => (err?.problem ? problemText(err.problem) : err?.message ?? String(err));

// ---- a panel's states: loading, empty, failed ------------------------------------------------------------------

/** A panel body whose content is loading: one quiet line. */
export function showLoading(body) {
  fill(body, h('p', { class: 'panel-empty', role: 'status' }, t.app.loading));
}

/** A panel body with nothing to show: one quiet line that says so. */
export function showEmpty(body, text) {
  fill(body, h('p', { class: 'panel-empty' }, text));
}

/** A panel body whose content could not be loaded: what failed, and Retry. */
export function showFailed(body, err, retry) {
  fill(body, failedLine('panel-empty', err, retry));
}

function failedLine(cls, err, retry) {
  return h('p', { class: `${cls} failed`, role: 'alert' },
    h('span', { class: 'error-text' }, errorText(err)),
    retry ? [' ', rowButton(t.common.retry, retry)] : null);
}

/** Whether a question is being answered, a reason typed or a list open: drawing the page again would take it away. */
const answering = () => document.querySelector('.confirm, .popup:popover-open') !== null;

/**
 * Loads a page's data into its panels and keeps their states. Until the first load ends, each panel in `panels` says
 * it is loading; when the first load fails, each shows the error and Retry. A later load that fails leaves the panels
 * as they are, and `status` (a line under the page's head) says what failed, with Retry, until a load works.
 * source: async () => data. draw(data) fills the panels, with showEmpty() for an empty one. When loads overlap, only
 * the newest draws; while a question on the page is being answered, the drawing waits. Returns load(), which resolves
 * to true when it drew or will.
 */
export function loader({ source, draw, panels = [], status = null }) {
  let newest = 0;
  let drawn = false;
  for (const p of panels) showLoading(p.body);
  async function load() {
    const mine = ++newest;
    let data;
    try {
      data = await source();
    } catch (err) {
      if (mine !== newest || err instanceof LoggedOut) return false;
      if (!drawn) for (const p of panels) showFailed(p.body, err, load);
      if (status && (drawn || panels.length === 0)) fill(status, failedLine('message', err, load));
      return false;
    }
    if (mine !== newest) return false;
    show(mine, data);
    return true;
  }
  function show(mine, data) {
    if (mine !== newest) return;
    if (drawn && answering()) {
      setTimeout(() => show(mine, data), 400);
      return;
    }
    // The page was left meanwhile.
    if (drawn && status && !status.isConnected) return;
    drawn = true;
    if (status) fill(status);
    draw(data);
  }
  return load;
}

/**
 * Calls fn once, ms after the first of a run of calls: a burst of calls (log events arriving together) makes one
 * call, and a steady stream of them one call every ms. Returns the trigger, with .cancel().
 */
export function coalesce(fn, ms) {
  let timer = null;
  const soon = () => {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      fn();
    }, ms);
  };
  soon.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return soon;
}

/**
 * A button that changes something on the server: disabled while it runs, then the result (or the error) shown in
 * `where`. run returns the text to show, or nothing. Returns the button.
 */
export function action(make, label, run, { kind = '', where = null, after = null, disabled = false } = {}) {
  const el = make(label, async () => {
    el.disabled = true;
    const into = where ?? el.parentElement;
    try {
      const done = await run();
      if (into) note(into, typeof done === 'string' ? done : '');
      if (after) await after();
    } catch (err) {
      if (into) note(into, errorText(err), true);
    } finally {
      el.disabled = false;
    }
  }, kind);
  el.disabled = disabled;
  return el;
}

/**
 * Asks before an action that can't be undone, in place: the question and two buttons replace the trigger. The keyboard
 * starts on Cancel for a destructive one, so that pressing Enter twice does nothing.
 */
export function confirmInPlace(trigger, question, yesLabel, onYes, kind = 'danger') {
  const box = h('span', { class: 'confirm', role: 'group' },
    h('span', null, question),
    button(yesLabel, async () => {
      box.replaceWith(trigger);
      trigger.focus();
      await onYes();
    }, kind),
    button(t.common.cancel, () => {
      box.replaceWith(trigger);
      trigger.focus();
    }),
  );
  trigger.replaceWith(box);
  box.querySelector(kind === 'danger' ? 'button:last-of-type' : 'button')?.focus();
}

/**
 * Lets a part the user just opened grow out of its row (shared/base.css), then calls `then`. Only then has it the
 * class: a page is drawn again while the part is open, and it would grow again each time. Call it before anything
 * reads the part's place on the page.
 */
export function unfold(el, then = null) {
  el.classList.add('unfold');
  requestAnimationFrame(async () => {
    // None with reduced motion, or in a browser that can't animate to a height of its own.
    await Promise.allSettled(el.getAnimations().map((a) => a.finished));
    el.classList.remove('unfold');
    then?.();
  });
  return el;
}

/** An id such as minecraft:villager, which breaks only after its colon, a slash or an underscore. */
export const idText = (text) => text.split(/(?<=[:/_])/).flatMap((part, i) => (i ? [h('wbr'), part] : [part]));

/** "View report": loads a crash report into `into` below the trigger, or hides it again; changed(open) after each. */
export function reportToggle(file, into, getText, changed = null) {
  const trigger = rowButton(t.common.viewReport, async (e) => {
    if (into.firstChild) {
      fill(into);
      trigger.textContent = t.common.viewReport;
      changed?.(false);
      return;
    }
    trigger.disabled = true;
    try {
      const text = await getText(`crash/${encodeURIComponent(file)}`);
      const report = scrollArea(h('pre', { class: 'report', tabindex: '0' }, text));
      // Not when a page opens it again after drawing.
      fill(into, e.isTrusted ? unfold(report) : report);
      trigger.textContent = t.common.hideReport;
      changed?.(true);
    } catch (err) {
      fill(into, h('p', { class: 'message error-text' }, errorText(err)));
    } finally {
      trigger.disabled = false;
    }
  });
  return trigger;
}
