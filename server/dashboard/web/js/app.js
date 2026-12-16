// The frame around every page: the server's name and state, the page list, the language, signing in and out, and
// the live feed of log lines and logbook events.
import { get, post, whenLoggedOut, LoggedOut } from './api.js';
import { h, fill, sq, button, code, errorText, coalesce } from './ui.js';
import { choice } from './pickers.js';
import { t, loadTexts, chooseLanguage, LANGUAGES, NAMES, language } from './i18n.js';
import { setClockLengths } from './format.js';
import * as logbook from './pages/logbook.js';
import * as players from './pages/players.js';
import * as consolePage from './pages/console.js';
import * as world from './pages/world.js';
import * as health from './pages/health.js';
import * as server from './pages/server.js';

const PAGES = [
  { path: '', key: 'logbook', page: logbook },
  { path: 'players', key: 'players', page: players },
  { path: 'console', key: 'console', page: consolePage },
  { path: 'world', key: 'world', page: world },
  { path: 'health', key: 'health', page: health },
  { path: 'server', key: 'server', page: server },
];

const MARKS = { running: 'good', starting: 'warn', stopping: 'warn', stopped: 'bad', failed: 'bad' };

const root = document.getElementById('root');
let leave = null;
let stream = null;
let stateTimer = null;
const listeners = { line: new Set(), logbook: new Set(), state: new Set(), hello: new Set() };

/**
 * What every page gets: the server's state as last read, the live feed, and a way to read the state again.
 * on(kind, fn) listens to the feed and returns the way to stop: 'line' (a log line), 'logbook' (an event; one sent
 * again with the same seq replaces the first copy), 'state' (the state as read again), and 'hello' (fn(run,
 * restarted): the feed opened; restarted when the dashboard restarted since the last one, which numbers its lines
 * and events anew). run: the dashboard's run the feed is from.
 */
const ctx = {
  state: null,
  run: null,
  on(kind, fn) {
    listeners[kind].add(fn);
    return () => listeners[kind].delete(fn);
  },
  refreshState: () => refreshState(),
};

// The state is read again soon after events that change it; after refused connections, which can come in floods, at
// most every few seconds.
const stateSoon = coalesce(() => refreshState(), 500);
const stateLater = coalesce(() => refreshState(), 5000);

start();

async function start() {
  await loadTexts();
  setClockLengths();
  whenLoggedOut(() => showLogin());
  window.addEventListener('hashchange', () => route());
  let session;
  try {
    session = await get('session');
  } catch (err) {
    fill(root, h('main', { class: 'login' }, h('h1', { class: 'page-title' }, t.app.title), h('p', { class: 'error-text' }, errorText(err))));
    return;
  }
  if (session.loggedIn) showFrame(session.name);
  else showLogin(session);
}

// ---- signing in -----------------------------------------------------------------------------------------------

async function showLogin(session) {
  stop();
  if (!session) {
    try {
      session = await get('session');
    } catch {
      session = { hasPassword: true, name: t.app.title };
    }
  }
  document.title = session.name;
  if (!session.hasPassword) {
    fill(root, h('main', { class: 'login' },
      h('h1', { class: 'page-title' }, session.name),
      h('div', { class: 'prose' },
        h('p', null, session.asRoot ? t.login.noPasswordRoot : t.login.noPassword),
        h('p', null, code(session.passwordCommand ?? '')),
        h('p', null, t.login.reload)),
      languagePicker()));
    return;
  }
  const input = h('input', { class: 'input', type: 'password', id: 'password', autocomplete: 'current-password', required: true });
  const error = h('p', { class: 'error-text', role: 'alert' });
  const submit = h('button', { type: 'submit', class: 'button primary' }, t.login.signIn);
  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      submit.disabled = true;
      error.textContent = '';
      try {
        await post('login', { password: input.value });
        showFrame(session.name);
      } catch (err) {
        error.textContent = errorText(err);
        input.select();
      } finally {
        submit.disabled = false;
      }
    },
  },
    h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'password' }, t.login.password), input),
    submit,
    error,
  );
  fill(root, h('main', { class: 'login' }, h('h1', { class: 'page-title' }, session.name), form, languagePicker()));
  input.focus();
}

function languagePicker() {
  return h('div', { class: 'field language' },
    h('label', { class: 'field-label', for: 'language' }, t.nav.language),
    choice({ id: 'language', options: LANGUAGES.map((l) => ({ value: l, label: NAMES[l], lang: l })), value: language, onchange: chooseLanguage }));
}

// ---- the frame ------------------------------------------------------------------------------------------------

let nav;
let sideName;
let sideState;
let main;

function showFrame(name) {
  sideName = h('p', { class: 'side-name' }, name);
  sideState = h('p', { class: 'side-state', role: 'status' }, h('span', { class: 'faint' }, t.state.checking));
  nav = h('nav', {
    class: 'nav',
    'aria-label': t.nav.label,
    // A click has a count; a link opened from the keyboard has none.
    onclick: (e) => {
      clicked = e.detail > 0;
    },
  },
    PAGES.map((p) => h('a', { href: `#/${p.path}`, 'data-path': p.path }, h('span', { class: 'nav-mark', 'aria-hidden': 'true' }), t.nav[p.key])));
  main = h('main', { class: 'main', id: 'main' });
  const signOut = button(t.nav.signOut, async () => {
    try {
      await post('logout');
    } catch {
      // Signed out either way: the session cookie is cleared below by the login page.
    }
    showLogin();
  });
  fill(root, h('div', { class: 'frame' },
    h('aside', { class: 'side' }, sideName, sideState, nav, h('div', { class: 'side-foot' }, languagePicker(), signOut)),
    main,
  ));
  openStream();
  refreshState();
  stateTimer = setInterval(() => {
    if (!document.hidden) refreshState();
  }, 15_000);
  route();
}

function stop() {
  visit++;
  if (leave) leave();
  leave = null;
  stream?.close();
  stream = null;
  ctx.run = null;
  clearInterval(stateTimer);
  stateSoon.cancel();
  stateLater.cancel();
}

async function refreshState() {
  try {
    const s = await get('state');
    ctx.state = s;
    // On its way up or down: the next answer soon, instead of at the timer's next turn.
    const state = s.server.state;
    if (state === 'starting' || state === 'stopping') stateLater();
    document.title = s.name;
    sideName.textContent = s.name;
    fill(sideState, sq(MARKS[state] ?? ''), h('span', null, t.state[state] ?? state));
    nav.querySelector('a[data-path=""] .nav-count')?.remove();
    if (s.needs > 0) {
      nav.querySelector('a[data-path=""]').append(
        h('span', { class: 'nav-count', title: t.nav.attention(s.needs), 'aria-label': t.nav.attention(s.needs) }, String(s.needs)));
    }
    for (const fn of listeners.state) fn(s);
  } catch (err) {
    if (err instanceof LoggedOut) return;
    fill(sideState, sq('bad'), h('span', null, t.state.unreachable));
  }
}

function openStream() {
  stream?.close();
  stream = new EventSource('/api/stream');
  stream.addEventListener('hello', (e) => {
    const { run } = JSON.parse(e.data);
    const restarted = ctx.run !== null && run !== ctx.run;
    ctx.run = run;
    for (const fn of listeners.hello) fn(run, restarted);
    if (restarted) stateSoon();
  });
  stream.addEventListener('line', (e) => {
    const line = JSON.parse(e.data);
    for (const fn of listeners.line) fn(line);
  });
  stream.addEventListener('logbook', (e) => {
    const event = JSON.parse(e.data);
    for (const fn of listeners.logbook) fn(event);
    if (['started', 'stopped', 'joined', 'left', 'crash', 'dashboard'].includes(event.kind)) stateSoon();
    else if (event.kind === 'refused') stateLater();
  });
}

/** Where the green square of the page list is, measured from the list; null before the first page. */
function markPlace() {
  const mark = nav.querySelector('[aria-current] .nav-mark');
  if (!mark) return null;
  const inside = mark.getBoundingClientRect();
  const around = nav.getBoundingClientRect();
  return { mark, x: inside.x - around.x, y: inside.y - around.y };
}

/** Moves the square from the page left to the one opened. Only a click moves it, and not with reduced motion. */
function moveMark(from) {
  const to = markPlace();
  if (!from || !to || from.mark === to.mark || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const style = getComputedStyle(to.mark);
  to.mark.animate(
    [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }],
    { duration: parseFloat(style.getPropertyValue('--open')), easing: style.getPropertyValue('--ease-in-out').trim() },
  );
}

let clicked = false;

// Counts the pages opened: a page that is still loading when the next one opens is ended as soon as it has loaded.
let visit = 0;

async function route() {
  if (!main) return;
  const mine = ++visit;
  const path = location.hash.replace(/^#\/?/, '').split('/')[0];
  const entry = PAGES.find((p) => p.path === path) ?? PAGES[0];
  const from = clicked ? markPlace() : null;
  clicked = false;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.path === entry.path) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  moveMark(from);
  if (leave) leave();
  leave = null;
  for (const set of Object.values(listeners)) set.clear();
  fill(main);
  main.scrollTop = 0;
  // On a phone the whole frame scrolls (style.css).
  main.parentElement.scrollTop = 0;
  const end = (await entry.page.show(main, ctx)) ?? null;
  if (mine === visit) leave = end;
  else end?.();
}
