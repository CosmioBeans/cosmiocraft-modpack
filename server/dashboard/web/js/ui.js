// Building the page. Text always goes in as text, never as HTML: player names, chat and log lines come from players
// and mods and must never become markup.
import { t, problemText } from './i18n.js';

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

/** The pack's square marker. kind: good, warn, bad, hollow, or none; nothing for a quiet gray one. */
export function sq(kind, label) {
  return h('span', {
    class: `sq${kind ? ' ' + kind : ''}`,
    role: label ? 'img' : null,
    'aria-label': label,
    'aria-hidden': label ? null : 'true',
  });
}

export function button(text, onclick, kind = '', props = {}) {
  return h('button', { type: 'button', class: `button small ${kind}`.trim(), onclick, ...props }, text);
}

export function link(text, onclick, props = {}) {
  return h('button', { type: 'button', class: 'link', onclick, ...props }, text);
}

export const code = (text) => h('code', null, text);

/** The page's title, its actions at the right, and a line of facts under it. Returns { el, actions, meta }. */
export function pageHead(title) {
  const actions = h('div', { class: 'actions' });
  const meta = h('p', { class: 'page-meta' });
  const el = h('header', { class: 'page-head' },
    h('div', { class: 'page-title-row' }, h('h1', { class: 'page-title' }, title), actions),
    meta);
  return { el, actions, meta };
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
 * Returns the frame, with .body, .count(text) and .tools.
 */
export function panel(title, { size = '', tools = null, flush = false } = {}) {
  const id = `panel-${++panels}`;
  const countEl = h('span', { class: 'panel-count' });
  const toolsEl = h('div', { class: 'panel-tools' }, tools);
  const body = scrollArea(h('div', { class: `panel-body${flush ? '' : ' pad'}` }));
  const el = h('section', { class: `panel ${size}`.trim(), 'aria-labelledby': id },
    h('div', { class: 'panel-head' }, h('h2', { class: 'panel-title', id }, title), countEl, toolsEl),
    body);
  el.body = body;
  el.tools = toolsEl;
  el.count = (text) => {
    countEl.textContent = text ?? '';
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

/**
 * A button that changes something on the server: disabled while it runs, then the result (or the error) shown in
 * `where`. run returns the text to show, or nothing. Returns the button.
 */
export function action(make, label, run, { kind = '', where = null, after = null } = {}) {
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
  return el;
}

/** Asks before an action that can't be undone, in place: the question and two buttons replace the trigger. */
export function confirmInPlace(trigger, question, yesLabel, onYes, kind = 'danger') {
  const box = h('span', { class: 'confirm', role: 'group' },
    h('span', null, question),
    button(yesLabel, async () => {
      box.replaceWith(trigger);
      await onYes();
    }, kind),
    link(t.common.cancel, () => box.replaceWith(trigger)),
  );
  trigger.replaceWith(box);
  box.querySelector('button')?.focus();
}

/** "View report": loads a crash report into `into` below the trigger, or hides it again. */
export function reportToggle(file, into, getText, open = null) {
  const trigger = link(t.common.viewReport, async () => {
    if (into.firstChild) {
      fill(into);
      trigger.textContent = t.common.viewReport;
      return;
    }
    trigger.disabled = true;
    try {
      const text = await getText(`crash/${encodeURIComponent(file)}`);
      fill(into, scrollArea(h('pre', { class: 'report', tabindex: '0' }, text)));
      trigger.textContent = t.common.hideReport;
      open?.(text);
    } catch (err) {
      fill(into, h('p', { class: 'message error-text' }, errorText(err)));
    } finally {
      trigger.disabled = false;
    }
  });
  return trigger;
}
