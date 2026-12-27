// The logbook: the server's state and controls, what needs attention, who is online, and the event history by day.
import { get, post, getText } from '../api.js';
import {
  h, fill, redraw, sq, button, linkButton, code, words, action, confirmInPlace, pageHead, panel, note, errorText,
  reportToggle, showEmpty, loader, coalesce, values, accountName,
} from '../ui.js';
import { t } from '../i18n.js';
import { choice } from '../pickers.js';
import { clock, gameClock, dayName, dayKey, duration, ago, when, seconds, bytes, ms, number, percent } from '../format.js';

const SHOW_CHAT = 'dashboard.showChat';
/** The views of the events, in the chooser's order; the server knows them by these names. */
const VIEWS = ['all', 'players', 'deaths', 'quests', 'server', 'signins'];
/** The kinds of events the page words itself; a dashboard action is worded by its name. */
const KINDS = [
  'joined', 'left', 'advancement', 'refused', 'scanner', 'lag', 'started', 'stopped', 'crash', 'throttle', 'address-alert',
  'approved', 'first', 'chapter', 'world', 'works', 'countdown', 'lagging', 'pregen',
];
/** Addresses shown with a refusal; the rest are counted. */
const ADDRESSES = 3;

export async function show(main, ctx) {
  const head = pageHead(t.logbook.title);
  const needs = panel(t.logbook.needs, { size: 'short', flush: true });
  const online = panel(t.logbook.online, { size: 'short', flush: true });
  const chat = h('input', { type: 'checkbox', checked: localStorage.getItem(SHOW_CHAT) !== 'no' });
  // The search: a view of the events and a text. The dashboard looks through everything the logbook holds, so a
  // match from weeks ago shows without the days between being loaded.
  let view = 'all';
  let find = '';
  const viewChoice = choice({
    id: 'events-view',
    label: t.logbook.viewLabel,
    options: VIEWS.map((v) => ({ value: v, label: t.logbook.views[v] })),
    value: view,
    onchange: (v) => {
      view = v;
      search();
    },
  });
  const findField = h('input', {
    class: 'input small',
    type: 'search',
    placeholder: t.logbook.find,
    'aria-label': t.logbook.findLabel,
    oninput: () => typed(),
  });
  const book = panel(t.logbook.events, {
    size: 'grow',
    flush: true,
    tools: [viewChoice, findField, h('label', { class: 'choice' }, chat, t.logbook.chat)],
  });
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page fit' },
    head.el,
    status,
    h('div', { class: 'split' }, needs, online),
    book));

  let overview = null;
  let events = [];
  let older = [];
  let noMore = false;
  // While a search is on: what it found, newest first, and whether its last page was the end. null without one.
  let found = null;
  let foundAll = false;
  let asked = 0;
  let tick = null;

  chat.addEventListener('change', () => {
    localStorage.setItem(SHOW_CHAT, chat.checked ? 'yes' : 'no');
    if (found === null) drawBook();
    else search();
  });

  const load = loader({
    source: () => get('overview'),
    draw: (data) => {
      overview = data;
      events = data.events;
      draw();
    },
    panels: [needs, online, book],
    status,
  });
  // Joins, departures, starts and stops change what the page shows: it reloads soon after them. Refused and scanning
  // connections can come in floods: for them it reloads at most every few seconds.
  const soon = coalesce(load, 700);
  const later = coalesce(load, 5000);

  function draw() {
    drawHead();
    drawNeeds();
    drawOnline();
    drawBook();
  }

  // ---- state and controls -------------------------------------------------------------------------------------

  /** What the controls were last drawn for. */
  let controlsFor = '';

  function drawHead() {
    const s = overview.server;
    const F = t.logbook.facts;
    const mark = { running: 'good', starting: 'warn', stopping: 'warn' }[s.state] ?? 'bad';
    const running = s.state === 'running';
    const B = overview.backups;
    const plan = s.plan ?? {};
    const W = overview.world ?? {};
    let restart = null;
    if (plan.begun) restart = t.logbook.restartBegun;
    else if (plan.restartAt) restart = t.logbook.restartAt(when(plan.restartAt), duration(plan.restartAt - Date.now()));
    fill(head.meta, values([
      [F.state, h('span', { class: 'status' }, sq(mark), t.state[s.state] ?? t.state.stopped)],
      running && s.since ? [F.upSince, when(s.since)] : null,
      !running && s.stoppedAt ? [F.downSince, when(s.stoppedAt)] : null,
      running ? [t.players.title, overview.playing.max ? t.logbook.slots(overview.playing.count, overview.playing.max) : null] : null,
      running && W.day ? [F.worldTime, W.timeOfDay == null ? t.logbook.worldDay(W.day) : t.logbook.worldDayAt(W.day, gameClock(W.timeOfDay))] : null,
      B.newest ? [F.newestBackup, when(B.newest)] : null,
      running || B.busy ? [F.nextBackup, B.busy ? t.logbook.backingUp : B.next ? when(B.next) : null] : null,
      restart ? [F.restart, h('span', { class: 'status' }, sq('warn'), restart)] : null,
      plan.maintenance ? [t.server.maintenance, h('span', { class: 'status' }, sq('warn'), t.common.on)] : null,
    ]));
    // A redraw would close the question Restart or Stop asks: it stays while what it asks about stays.
    const now = JSON.stringify([s.state, s.updating, s.control]);
    if (now !== controlsFor || !head.actions.querySelector('.confirm')) redraw(head.actions, s.updating ? [] : controls(s));
    controlsFor = now;
    head.el.querySelector(':scope > .message')?.remove();
    if (s.updating) note(head.el, t.control.updating);
    else if (s.control.error) note(head.el, `${t.control.failed} ${errorText({ problem: s.control.error })}`, true);
  }

  function controls(s) {
    const c = s.control;
    if (c.doing) {
      const label = h('span', { class: 'quiet', role: 'status' });
      const update = () => {
        const left = c.due ? Math.max(0, Math.round((c.due - Date.now()) / 1000)) : 0;
        if (c.due && left > 0) label.textContent = c.doing === 'stopping' ? t.control.stoppingIn(left) : t.control.restartingIn(left);
        else {
          label.textContent = t.control[c.doing] ?? c.doing;
          cancel?.remove();
        }
      };
      const cancel = c.due && c.due > Date.now()
        ? action(button, t.control.cancel, () => post('server', { action: 'cancel' }).then(() => ''), { where: head.el, after: afterControl }) : null;
      update();
      clearInterval(tick);
      tick = setInterval(update, 1000);
      return [label, cancel];
    }
    const warning = c.warnSeconds > 0 ? ` ${t.control.warning(c.warnSeconds)}` : '';
    const send = (what) => post('server', {
      action: what,
      soon: what === 'stop' ? t.control.notices.stopSoon : t.control.notices.restartSoon,
      cancelled: what === 'stop' ? t.control.notices.stopCancelled : t.control.notices.restartCancelled,
    });
    const out = [];
    if (s.state === 'running') {
      if (c.canStart) {
        const restart = button(t.control.restart, () => confirmInPlace(restart, `${t.control.confirmRestart}${warning}`, t.control.restart,
          () => send('restart').then(afterControl, failed), 'warning'));
        out.push(restart);
      }
      const stopButton = button(t.control.stop, () => confirmInPlace(stopButton,
        `${t.control.confirmStop}${warning}${c.canStart ? '' : ` ${t.control.noStartAgain}`}`, t.control.stop,
        () => send('stop').then(afterControl, failed)));
      out.push(stopButton);
    } else if ((s.state === 'stopped' || s.state === 'failed') && c.canStart) {
      out.push(action(button, t.control.start, () => send('start').then(() => ''), { kind: 'primary', where: head.el, after: afterControl }));
    }
    return out;
  }

  function failed(err) {
    note(head.el, errorText(err), true);
  }

  function afterControl() {
    soon();
    ctx.refreshState();
  }

  // ---- what needs attention -----------------------------------------------------------------------------------

  function drawNeeds() {
    const items = overview.needs;
    needs.count(items.length ? String(items.length) : '');
    if (items.length === 0) {
      showEmpty(needs.body, t.logbook.needsNone);
      return;
    }
    redraw(needs.body, h('ul', { class: 'panel-rows needs' }, items.map(need)));
  }

  function need(n) {
    const li = h('li', { class: 'need', 'data-key': n.dismiss ?? [n.kind, n.player, n.file].filter(Boolean).join('/') });
    const add = (kind, title, meta, detail, actions = [], facts = null) => {
      if (n.dismiss) {
        actions.push(action(button, t.logbook.dismiss, () => post('dismiss', { key: n.dismiss }).then(() => ''), { where: li, after: afterControl }));
      }
      li.append(...[
        sq(kind),
        h('p', { class: 'need-title' }, title),
        meta ? h('p', { class: 'need-meta' }, meta) : null,
        facts ? values(facts) : null,
        detail && (!Array.isArray(detail) || detail.some(Boolean)) ? h('p', { class: 'need-detail' }, detail) : null,
        actions.length ? h('div', { class: 'actions' }, actions) : null,
      ].filter(Boolean));
    };
    const L = t.logbook;
    // While the server is being updated, the dashboard refuses starts and backups: no buttons for them.
    const updating = overview.server.updating;
    switch (n.kind) {
      case 'new-address':
        newAddress(n, add);
        break;
      case 'refused':
        refused(n, add, li);
        break;
      case 'held':
        add('warn', L.held(n.player), n.time ? ago(n.time) : '', L.heldDetail,
          [action(button, L.approve, () => post('players', { name: n.player, action: 'approve', address: n.address }).then(doneText), { kind: 'primary', where: li, after: soon }),
            linkButton(t.players.addressView.showAttempts, `#/players/addresses/name/${encodeURIComponent(n.player)}`)],
          [accountFact(n), [t.players.addressView.addresses, n.address && h('span', { class: 'mono' }, n.address)]]);
        break;
      case 'maintenance':
        add('warn', L.maintenance, '', L.maintenanceDetail,
          [action(button, L.turnOff, () => post('server', { action: 'maintenance', on: false }).then(() => ''), { where: li, after: afterControl })]);
        break;
      case 'down':
        add('bad', n.gaveUp ? L.downGaveUp : L.down, n.time ? ago(n.time) : '', n.gaveUp ? L.downGaveUpDetail : L.downDetail,
          [overview.server.control.canStart && !updating
            ? action(button, t.control.start, () => post('server', { action: 'start' }).then(() => ''), { kind: 'primary', where: li, after: afterControl })
            : null,
          linkButton(L.consoleOpen, '#/console')].filter(Boolean));
        break;
      case 'crash': {
        const report = h('div', { class: 'need-report' });
        add('bad', L.crash(when(n.time), n.description), '',
          [n.exception ? h('span', { class: 'mono' }, n.exception) : null, n.mods ? ` ${L.crashMods(n.mods)}` : null],
          [reportToggle(n.file, report, getText)]);
        li.append(report);
        break;
      }
      case 'lag':
        add('warn', L.lag(t.common.times(n.count), seconds(n.worst)), '',
          words(L.lagDetail('{0}', '{1}'), code('spark profiler start'), code('spark profiler stop')),
          [linkButton(L.healthOpen, '#/health'), linkButton(L.consoleOpen, '#/console')]);
        break;
      case 'disk':
        add('bad', L.disk(bytes(n.free), bytes(n.total)), '', L.diskDetail);
        break;
      case 'backup-failed':
        add('bad', L.backupFailed, '', errorText({ problem: n.problem }),
          updating ? [] : [action(button, t.common.retry, () => post('backups').then(() => L.backupStarted), { where: li })]);
        break;
      case 'backup-old':
        add('warn', n.time ? L.backupOld(ago(n.time)) : L.backupNone, '', L.backupDetail,
          updating ? [] : [action(button, L.backUpNow, () => post('backups').then(() => L.backupStarted), { where: li })]);
        break;
      case 'update':
        // Where the dashboard can run the updater, the Server page does it; elsewhere the terminal's command.
        if (n.here) add('warn', L.update(n.latest, n.installed), '', L.updateDetailHere, [linkButton(L.updateOpen, '#/server')]);
        else add('warn', L.update(n.latest, n.installed), '', words(L.updateDetail('{0}'), code(n.command)));
        break;
      case 'update-ready':
        add('warn', L.updateReady(n.pending), '', L.updateReadyDetail(n.installed));
        break;
      case 'rcon':
        add('bad', L.rcon, '', words(L.rconDetail('{0}'), code(n.command)));
        break;
      default:
        add('warn', n.kind, '', '');
    }
    return li;
  }

  /**
   * A name that has joined before, from addresses it never joined from: where from, its profile on this server, what
   * became of the attempts, and a link to them on the Players page.
   */
  function newAddress(n, add) {
    const L = t.logbook;
    const V = t.players.addressView.facts;
    add('warn', L.newAddress(n.player), ago(n.time), '',
      [linkButton(t.players.addressView.showAttempts, `#/players/addresses/name/${encodeURIComponent(n.player)}`)],
      [
        accountFact(n),
        [V.attempts, number(n.count)],
        [V.joins, number(n.joins)],
        n.reasons?.length ? [V.reasons, t.common.list(n.reasons.map((w) => L.reasons[w] ?? w))] : null,
        addressesFact(n),
      ]);
  }

  /** The name's account type on this server. */
  function accountFact(n) {
    return [t.players.addressView.facts.profile, accountName(n.account)];
  }

  /**
   * A refused name: what the client lacked, where its attempts came from, and what helps. The log only shows the
   * name a client gave, so the texts say what the client did, not who it was.
   */
  function refused(n, add, li) {
    const name = n.player;
    const L = t.logbook;
    const facts = [accountFact(n), [t.players.addressView.facts.attempts, number(n.count)], addressesFact(n)];
    const tell = (title, detail, actions = []) => add('warn', title, ago(n.time), detail, actions, facts);
    switch (n.why) {
      case 'whitelist':
        tell(L.refused.whitelist(name), '', [letIn(n, li)]);
        break;
      case 'neoforge':
        tell(L.refused.neoforge(name), L.neoforgeDetail);
        break;
      case 'mods':
        tell(L.refused.mods(name), n.mods?.length ? L.modsNamed(n.mods) : L.modsDetail(n.message));
        break;
      case 'version':
        tell(L.refused.version(name), L.serverMessage(n.message));
        break;
      case 'banned':
        tell(L.refused.banned(name), '',
          [action(button, L.unban, () => post('players', { name, action: 'pardon' }).then(doneText), { where: li, after: load })]);
        break;
      case 'verify':
        tell(L.refused.verify(name), L.verifyDetail);
        break;
      default:
        tell(L.refused.other(name), n.message ? L.serverMessage(n.message) : '');
    }
  }

  /** Where the attempts came from: the most recent addresses, with their counts; the rest counted. */
  function addressesFact(n) {
    const list = n.addresses ?? [];
    const shown = list.slice(0, ADDRESSES).map((a) => t.logbook.address(a.address, [
      a.count > 1 ? t.common.attempts(a.count) : null,
      a.joined ? t.logbook.joinedFrom : null,
    ].filter(Boolean)));
    if (list.length > ADDRESSES) shown.push(t.logbook.andMore(list.length - ADDRESSES));
    return [t.players.addressView.addresses, shown.length ? t.common.list(shown) : null];
  }

  /**
   * "Add to the whitelist": asks for the account type, with a warning while it is offline, and adds the player. The
   * choice starts at the profile's type when the server knows the name. Without EasyAuth there is no choice: only
   * Microsoft accounts can be added.
   */
  function letIn(n, where) {
    const name = n.player;
    const L = t.logbook;
    const add = async (account) => {
      const r = await post('players', { name, action: 'add', account });
      soon();
      return doneText(r);
    };
    if (!overview.easyAuth) return action(button, L.addToWhitelist(name), () => add('microsoft'), { where });
    const trigger = button(L.addToWhitelist(name), () => {
      const group = `account-${name}`;
      const microsoft = h('input', { type: 'radio', name: group, value: 'microsoft', checked: n.account !== 'none' });
      const offline = h('input', { type: 'radio', name: group, value: 'none', checked: n.account === 'none' });
      const warning = h('p', { class: 'need-detail warn-text' }, L.offlineWarning);
      const showWarning = () => {
        warning.hidden = !offline.checked;
      };
      microsoft.addEventListener('change', showWarning);
      offline.addEventListener('change', showWarning);
      showWarning();
      const form = h('div', { class: 'confirm' },
        h('label', { class: 'choice' }, microsoft, t.players.microsoft),
        h('label', { class: 'choice' }, offline, t.players.offline),
        action(button, t.players.addButton, () => add(offline.checked ? 'none' : 'microsoft'), { kind: 'primary', where }),
        button(t.common.cancel, () => {
          form.replaceWith(trigger);
          warning.remove();
          trigger.focus();
        }),
      );
      trigger.replaceWith(form);
      form.after(warning);
      (offline.checked ? offline : microsoft).focus();
    });
    return trigger;
  }

  // ---- online -------------------------------------------------------------------------------------------------

  function drawOnline() {
    const list = overview.playing.list ?? [];
    online.count(list.length ? String(list.length) : '');
    if (overview.server.state !== 'running') {
      const between = ['starting', 'stopping'].includes(overview.server.state);
      showEmpty(online.body, between ? errorText({ problem: { code: 'server.starting' } }) : t.logbook.serverStopped);
      return;
    }
    if (list.length === 0) {
      showEmpty(online.body, t.logbook.onlineNone);
      return;
    }
    fill(online.body, h('ul', { class: 'panel-rows online' }, list.map((p) => h('li', null,
      sq('good'),
      h('a', { class: 'who', href: playerHash(p.name) }, p.name),
      h('span', { class: 'mono faint session' }, p.since ? duration(Date.now() - p.since) : ''),
      p.place ? h('span', { class: 'where' }, placeName(p.place), ' ', h('span', { class: 'mono' }, `${p.place.x} ${p.place.y} ${p.place.z}`)) : null,
    ))));
  }

  // ---- events -------------------------------------------------------------------------------------------------

  /**
   * The words this page writes for each kind of event and each dashboard action, apart from an event's own values:
   * an event without values, drawn as the list draws it, without its numbers. The dashboard looks for a text in an
   * event's values; these words find the events whose wording here holds it, in the page's language.
   */
  let wording = null;
  function shownWords() {
    if (wording) return wording;
    const drawn = (e) => {
      const empty = { seq: 0, time: 0, player: '', text: '', ...e };
      try {
        const row = e.kind === 'scanner' ? scannerLine([empty]) : entry(empty);
        return (row.querySelector('.text')?.textContent ?? '').replace(/[0-9]+|undefined/g, '').toLowerCase();
      } catch {
        return '';
      }
    };
    const actions = Object.keys(t.logbook.dashboard).filter((name) => name !== 'byCommand');
    wording = {
      kinds: KINDS.map((kind) => [kind, drawn({ kind, detail: {} })]),
      // An action asked for by a command in the game has words of its own.
      actions: actions.map((what) => [what,
        `${drawn({ kind: 'dashboard', detail: { what } })} ${drawn({ kind: 'dashboard', detail: { what, via: 'console' } })}`]),
    };
    return wording;
  }

  /** The search as the request names it; '' without one. */
  function searchQuery() {
    if (view === 'all' && find === '') return '';
    const q = new URLSearchParams();
    if (view !== 'all') q.set('view', view);
    if (!chat.checked) q.set('chat', 'no');
    if (find !== '') {
      q.set('find', find);
      const holding = (list) => list.filter(([, words]) => words.includes(find)).map(([name]) => name).join(',');
      const { kinds, actions } = shownWords();
      if (holding(kinds)) q.set('kinds', holding(kinds));
      if (holding(actions)) q.set('actions', holding(actions));
    }
    return q.toString();
  }

  /** Asks for what the search finds; an answer that a newer search has overtaken is dropped. */
  async function search() {
    const query = searchQuery();
    const mine = ++asked;
    if (query === '') {
      found = null;
      drawBook();
      return;
    }
    try {
      const r = await get(`events?${query}`);
      if (mine !== asked) return;
      found = r.events;
      foundAll = r.events.length === 0;
      drawBook();
    } catch (err) {
      if (mine !== asked) return;
      found = [];
      foundAll = true;
      drawBook();
      note(book.body, errorText(err), true);
    }
  }
  const typed = coalesce(() => {
    const text = findField.value.trim().toLowerCase();
    if (text === find) return;
    find = text;
    search();
  }, 300);
  // A new event may belong to what a search shows: the search is asked again, at most every few seconds.
  const searchAgain = coalesce(() => {
    if (found !== null) search();
  }, 3000);

  function drawBook() {
    const searching = found !== null;
    const all = searching ? found : [...events, ...older];
    const byDay = new Map();
    for (const e of all) {
      if (e.kind === 'chat' && !chat.checked) continue;
      const key = dayKey(e.time);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(e);
    }
    const days = [];
    for (const [key, list] of byDay) {
      days.push(h('li', { class: 'day' }, h('h3', { class: 'day-name' }, dayName(key)), h('ol', { class: 'entries' }, entries(list))));
    }
    const more = (searching ? foundAll : noMore)
      ? h('p', { class: 'panel-empty' }, t.logbook.noEarlier)
      : h('p', { class: 'more' }, button(t.logbook.earlier, async (e) => {
        e.target.disabled = true;
        // The oldest event shown, by its number: events of one millisecond are neither skipped nor shown twice.
        const oldest = all[all.length - 1];
        const query = searchQuery();
        const mine = asked;
        try {
          const r = await get(`events?before=${oldest.time}&seq=${oldest.seq}${query && `&${query}`}`);
          // A search that changed while the page waited has its own answer on the way.
          if (mine !== asked) return;
          if (searching) {
            if (r.events.length === 0) foundAll = true;
            found = found.concat(r.events);
          } else {
            if (r.events.length === 0) noMore = true;
            older = older.concat(r.events);
          }
          drawBook();
        } catch (err) {
          note(e.target.parentElement, errorText(err), true);
          e.target.disabled = false;
        }
      }));
    const none = searching ? t.logbook.eventsNoMatch : t.logbook.eventsNone;
    redraw(book.body,
      days.length === 0 ? h('p', { class: 'panel-empty' }, none) : h('ol', { class: 'days' }, days),
      all.length === 0 ? null : more);
  }

  /** One day's entries, newest first. A day's scanner connections are one line, where the newest of them was. */
  function entries(list) {
    const out = [];
    const scanners = list.filter((e) => e.kind === 'scanner');
    for (const e of list) {
      if (e.kind !== 'scanner') out.push(entry(e));
      else if (e === scanners[0]) out.push(scannerLine(scanners));
    }
    return out;
  }

  function scannerLine(scanners) {
    const addresses = [...new Set(scanners.map((e) => e.detail?.address).filter(Boolean))];
    const shown = addresses.length > 3 ? [...addresses.slice(0, 3), t.logbook.andMore(addresses.length - 3)] : addresses;
    return h('li', { class: 'minor' },
      h('time', null, clock(scanners[0].time)),
      sq('none'),
      h('span', { class: 'text' }, t.logbook.scanner(scanners.length, shown.length ? t.common.list(shown) : '')));
  }

  function entry(e) {
    const time = h('time', { datetime: new Date(e.time).toISOString() }, clock(e.time));
    const row = (kind, text, cls = '') => h('li', { class: cls || null }, time, sq(kind), h('span', { class: 'text' }, text));
    const d = e.detail ?? {};
    const L = t.logbook;
    switch (e.kind) {
      case 'joined':
        return row('good', L.joined(e.player));
      case 'left':
        return row('hollow', d.since ? L.leftAfter(e.player, duration(e.time - d.since)) : L.left(e.player));
      case 'chat':
        return row('none', [h('b', null, e.player), ` ${e.text}`], 'chat');
      case 'advancement': {
        const how = d.how === 'completed the challenge' ? L.challenge : d.how === 'reached the goal' ? L.goal : L.advancement;
        return row('', d.first ? L.firstEarned(how(e.player, e.text)) : how(e.player, e.text));
      }
      case 'death':
      case 'happening':
        return row('', e.text);
      case 'command':
        // The game logs what an operator's command did, not the command itself.
        return row('', `${e.player}: ${e.text}`, 'minor');
      case 'refused':
        return row('warn', L.refusedEvent(e.player, reasonText(d), d.address ?? ''));
      case 'lag':
        return row('warn', d.dimension
          ? L.lagIn(seconds(d.ms), placeName({ dimension: d.dimension, place: d.dimension }))
          : L.lagEvent(seconds(d.ms)));
      case 'started': {
        const text = d.seconds ? L.startedIn(Math.round(d.seconds)) : L.started;
        return row('good', d.pack ? L.withPack(text, d.pack) : text);
      }
      case 'stopped':
        if (d.killed) return row('bad', L.stoppedKilled);
        if (d.clean === false) return row('bad', L.stoppedCrash(d.crashReport ?? ''));
        return d.unexpected ? row('bad', L.stoppedUnexpectedly) : row('hollow', L.stopped);
      case 'crash':
        return row('bad', L.crashed);
      case 'dashboard':
        return row('', dashboardText(e), 'minor');
      case 'throttle':
        return row('warn', L.throttle(d.address ?? '', d.refusals ?? 0, d.until ? clock(d.until) : ''));
      case 'address-alert':
        return row('warn', L.addressAlert(e.player, d.address ?? '', d.knownAddresses ?? 0));
      case 'approved':
        return row('good', L.approved(e.player, d.address ?? '', d.by ?? ''));
      case 'first':
        return row('good', L.firstArrival(placeName({ dimension: d.dimension, place: d.dimension }), e.player));
      case 'chapter':
        return row('good', d.first ? L.chapterFirst(d.party ?? e.player, e.text) : L.chapter(d.party ?? e.player, e.text));
      case 'world':
        return row('', L.worldRecorded(d.name ?? '', d.seed ?? ''), 'minor');
      case 'works':
        return row('good', L.works(d.goal ?? '', d.threshold ?? 0, d.score ?? 0));
      case 'countdown':
        return row('', (d.kind === 'stop' ? L.countdownStop : L.countdown)(d.minutes ?? 0, d.players ?? 0), 'minor');
      case 'lagging': {
        const place = placeName({ dimension: d.dimension, place: d.dimension });
        return d.ended
          ? row('warn', L.laggingEnded(place, duration((d.seconds ?? 0) * 1000), ms(d.worstMs ?? 0)))
          : row('warn', L.lagging(place, ms(d.meanMs ?? 0), ms(d.worstMs ?? 0)));
      }
      case 'pregen':
        return row('', pregenText(d), 'minor');
      default:
        return row('', e.text);
    }
  }

  function pregenText(d) {
    const L = t.logbook;
    const place = placeName({ dimension: d.world, place: d.world });
    switch (d.what) {
      case 'paused':
        return L.pregenPaused;
      case 'continued':
        return L.pregenContinued;
      case 'done':
        return L.pregenDone(place, number(d.chunks ?? 0));
      default:
        return L.pregenProgress(place, percent((d.percent ?? 0) / 100), number(d.chunks ?? 0));
    }
  }

  /** A dashboard action asked for by a /cosmiocraft command says who asked: the server console, a name in game, RCON. */
  function dashboardText(e) {
    const d = e.detail ?? {};
    const changed = actionDetail(d);
    const text = changed ? `${actionText(e)}: ${changed}` : actionText(e);
    if (!d.via) return text;
    const by = t.logbook.dashboard.by;
    const who = d.via === 'game' ? by.game(d.by ?? '') : d.via === 'console' ? by.console : by.rcon;
    return by.line(text, who);
  }

  /**
   * What an action changed, where its record says so and its text does not: the reason of a kick or a ban, the
   * backup kept or restored, a pregeneration's dimension and radius, a new world's seed, the server list message
   * before and after. It follows the action's text after a colon.
   */
  function actionDetail(d) {
    const L = t.logbook;
    // A message as one line of plain text: without the game's formatting codes, its two lines side by side.
    const plain = (motd) => String(motd ?? '').replace(/§./g, '').split('\n').map((line) => line.trim()).filter(Boolean).join(' / ');
    switch (d.what) {
      case 'kick':
      case 'ban':
      case 'banIp':
        return d.reason || null;
      case 'backupKept':
      case 'backupUnkept':
      case 'worldRestore':
      case 'worldRestored':
      case 'worldSettingsRestored':
        return d.file || null;
      case 'pregenStart':
      case 'pregenPause':
      case 'pregenContinue':
      case 'pregenCancel': {
        if (!d.dimension) return null;
        const place = placeName({ dimension: d.dimension, place: d.dimension });
        return d.what === 'pregenStart' && d.radius ? L.pregenArea(place, number(d.radius)) : place;
      }
      case 'newWorld':
      case 'newWorldReady':
      case 'newWorldRetry':
      case 'newWorldKept':
        return d.seed === undefined || d.seed === null || d.seed === '' ? null : L.seedOf(d.seed);
      case 'motd':
        return typeof d.after === 'string' && typeof d.before === 'string' ? L.messageChange(plain(d.after), plain(d.before)) : null;
      // The note for players who join: the note set, or the one taken away.
      case 'joinNote':
      case 'joinNoteCleared':
        return L.quoted(d.after ?? d.before ?? '');
      default:
        return null;
    }
  }

  function actionText(e) {
    const d = e.detail ?? {};
    const command = d.via ? t.logbook.dashboard.byCommand?.[d.what] : null;
    if (command) return typeof command === 'function' ? command(errorText({ problem: d.problem })) : command;
    if (d.what === 'restarted' && d.planned) return t.logbook.dashboard.restartedPlanned;
    const text = t.logbook.dashboard[d.what];
    if (typeof text === 'string') return text;
    if (typeof text !== 'function') return e.text;
    switch (d.what) {
      case 'backup':
        return text(d.file);
      case 'backupFailed':
      case 'startFailed':
      case 'stopFailed':
      case 'restartFailed':
        return text(errorText({ problem: d.problem }));
      case 'console':
        return text(d.command ?? '');
      case 'signIn':
      case 'signInFailed':
      case 'lockout':
      case 'passwordChanged':
        return text(d.from ?? '');
      case 'banIp':
      case 'pardonIp':
        return text(d.address ?? '');
      case 'backupDeleted':
        return text(d.file ?? '');
      case 'backupSettings':
        return text(d.every ?? 0, d.keep ?? 0);
      case 'gameRule':
        return text(d.rule ?? '', d.value ?? '', d.before ?? '');
      case 'setting':
        return text(d.setting ?? '', d.value ?? '', d.before ?? '');
      case 'historyStart':
        return text(when(d.start));
      case 'sessionsEnded':
        return text(d.count ?? 0);
      case 'certificate':
        return text(d.reason ?? '');
      case 'updateDownloaded':
      case 'updateInstalled':
        return text(d.version ?? '');
      case 'updateFailed':
        return text(d.version ?? '', d.detail ?? '');
      case 'restartPlanned':
      case 'restartUnplanned':
      case 'restartSkipped':
      case 'restartMissed':
      case 'restartHeldBack':
        return text(d.at ? when(d.at) : '');
      default:
        return text(e.player);
    }
  }

  // ---- live ---------------------------------------------------------------------------------------------------

  const off = ctx.on('logbook', (e) => {
    if (!overview) return;
    // An event sent again, such as a refusal once its address is known, takes the place of the first copy.
    const at = events.findIndex((x) => x.seq === e.seq);
    if (at >= 0) events[at] = e;
    else events = [e, ...events];
    if (found === null) drawBook();
    else searchAgain();
    if (['joined', 'left', 'started', 'stopped', 'crash', 'dashboard', 'approved'].includes(e.kind)) soon();
    else if (['refused', 'scanner'].includes(e.kind)) later();
  });
  // A restarted dashboard numbers its events anew: the earlier days loaded so far are read again.
  const offHello = ctx.on('hello', (run, restarted) => {
    if (!restarted) return;
    older = [];
    noMore = false;
    load();
    if (found !== null) search();
  });
  const every = setInterval(() => {
    if (!document.hidden) load();
  }, 20_000);

  await load();
  return () => {
    off();
    offHello();
    clearInterval(every);
    clearInterval(tick);
    soon.cancel();
    later.cancel();
    typed.cancel();
    searchAgain.cancel();
  };
}

/** The address that opens a player's row on the Players page, for a name on another page. */
export const playerHash = (name) => `#/players/player/${encodeURIComponent(name)}`;

/** A dimension by its name in the page's language, or the server's English name for one the texts don't have. */
export function placeName(place) {
  return t.dimensions[place.dimension] ?? place.place;
}

/**
 * Why a connection was refused: the server mod's reason when it gave one (with the mods behind a channel mismatch),
 * else the log's.
 */
export function reasonText(d) {
  const L = t.logbook;
  const mod = d.reason ? L.modReasons[d.reason] : null;
  if (mod) return d.mods?.length ? L.withMods(mod, d.mods) : mod;
  return L.reasons[d.why] ?? d.message ?? '';
}

/** The text for a player change the dashboard made, from its code. */
export function doneText(r) {
  const text = t.players.done[r.done];
  return typeof text === 'function' ? text(r.args?.name ?? '') : '';
}
