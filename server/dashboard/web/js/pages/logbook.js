// The logbook: the server's state and controls, what needs attention, who is online, and the event history by day.
import { get, post, getText } from '../api.js';
import {
  h, fill, sq, button, link, code, words, action, confirmInPlace, pageHead, panel, note, errorText, reportToggle,
  showEmpty, loader, coalesce,
} from '../ui.js';
import { t } from '../i18n.js';
import { clock, dayName, dayKey, duration, ago, when, seconds, bytes, ms, number, percent } from '../format.js';

const SHOW_CHAT = 'dashboard.showChat';
/** Addresses shown with a refusal; the rest are counted. */
const ADDRESSES = 3;

export async function show(main, ctx) {
  const head = pageHead(t.logbook.title);
  const needs = panel(t.logbook.needs, { size: 'short', flush: true });
  const online = panel(t.logbook.online, { size: 'short', flush: true });
  const chat = h('input', { type: 'checkbox', checked: localStorage.getItem(SHOW_CHAT) !== 'no' });
  const book = panel(t.logbook.events, { size: 'grow', flush: true, tools: h('label', { class: 'choice' }, chat, t.logbook.chat) });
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
  let tick = null;

  chat.addEventListener('change', () => {
    localStorage.setItem(SHOW_CHAT, chat.checked ? 'yes' : 'no');
    drawBook();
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

  function drawHead() {
    const s = overview.server;
    const facts = [];
    const mark = { running: 'good', starting: 'warn', stopping: 'warn' }[s.state] ?? 'bad';
    facts.push(h('span', { class: 'fact' }, sq(mark), t.state[s.state] ?? t.state.stopped));
    if (s.state === 'running' && s.since) facts.push(h('span', { class: 'fact' }, t.logbook.upSince(when(s.since))));
    if (s.state !== 'running' && s.stoppedAt) facts.push(h('span', { class: 'fact' }, t.logbook.downSince(when(s.stoppedAt))));
    if (s.state === 'running' && overview.playing.max) {
      facts.push(h('span', { class: 'fact' }, t.logbook.slots(overview.playing.count, overview.playing.max)));
    }
    if (overview.backups.busy) facts.push(h('span', { class: 'fact' }, t.logbook.backingUp));
    else if (overview.backups.next && s.state === 'running') facts.push(h('span', { class: 'fact' }, t.logbook.nextBackup(when(overview.backups.next))));
    const plan = s.plan ?? {};
    if (plan.begun) facts.push(h('span', { class: 'fact' }, sq('warn'), t.logbook.restartBegun));
    else if (plan.restartAt) {
      facts.push(h('span', { class: 'fact' }, sq('warn'), t.logbook.restartAt(when(plan.restartAt), duration(plan.restartAt - Date.now()))));
    }
    if (plan.maintenance) facts.push(h('span', { class: 'fact' }, t.logbook.maintenanceFact));
    fill(head.meta, facts);
    fill(head.actions, s.updating ? [] : controls(s));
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
        else label.textContent = t.control[c.doing] ?? c.doing;
      };
      update();
      clearInterval(tick);
      tick = setInterval(update, 1000);
      const out = [label];
      if (c.due && c.due > Date.now()) {
        out.push(action(button, t.control.cancel, () => post('server', { action: 'cancel' }).then(() => ''), { where: head.el, after: afterControl }));
      }
      return out;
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
    fill(needs.body, h('ul', { class: 'panel-rows needs' }, items.map(need)));
  }

  function need(n) {
    const li = h('li', { class: 'need' });
    const add = (kind, title, meta, detail, actions = []) => {
      li.append(...[
        sq(kind),
        h('p', { class: 'need-title' }, title),
        meta ? h('p', { class: 'need-meta' }, meta) : null,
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
        add('warn', L.held(n.player), n.time ? ago(n.time) : '',
          [L.heldDetail(n.address), L.profileLine[n.account] ?? L.profileLine.missing].join(' '),
          [action(button, L.approve, () => post('players', { name: n.player, action: 'approve', address: n.address }).then(doneText), { kind: 'primary', where: li, after: soon }),
            h('a', { class: 'link', href: `#/players/addresses/name/${encodeURIComponent(n.player)}` }, t.players.addressView.showAttempts)]);
        break;
      case 'maintenance':
        add('warn', L.maintenance, '', L.maintenanceDetail,
          [action(button, L.turnOff, () => post('server', { action: 'maintenance', on: false }).then(() => ''), { where: li, after: afterControl })]);
        break;
      case 'down':
        add('bad', L.down, n.time ? ago(n.time) : '', L.downDetail,
          overview.server.control.canStart && !updating
            ? [action(button, t.control.start, () => post('server', { action: 'start' }).then(() => ''), { kind: 'primary', where: li, after: afterControl })]
            : []);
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
          words(L.lagDetail('{0}', '{1}'), code('spark profiler start'), code('spark profiler stop')));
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
        add('warn', L.update(n.latest, n.installed), '', words(L.updateDetail('{0}'), code(n.command)));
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
    const meta = n.count > 1 ? `${ago(n.time)}, ${t.common.attempts(n.count)}` : ago(n.time);
    const detail = [addresses(n.addresses ?? []), L.profileLine[n.account] ?? L.profileLine.missing];
    if (n.joins > 0) detail.push(L.newAddressJoins(n.joins));
    if (n.reasons?.length) detail.push(L.newAddressRefused(t.common.list(n.reasons.map((w) => L.reasons[w] ?? w))));
    add('warn', L.newAddress(n.player), meta, detail.join(' '),
      [h('a', { class: 'link', href: `#/players/addresses/name/${encodeURIComponent(n.player)}` }, t.players.addressView.showAttempts)]);
  }

  /**
   * A refused name: what the client lacked, where its attempts came from, and what helps. The log only shows the
   * name a client gave, so the texts say what the client did, not who it was.
   */
  function refused(n, add, li) {
    const name = n.player;
    const L = t.logbook;
    const meta = n.count > 1 ? `${ago(n.time)}, ${t.common.attempts(n.count)}` : ago(n.time);
    const from = addresses(n.addresses ?? []);
    const detail = (text) => [text, text && from ? ' ' : '', from];
    switch (n.why) {
      case 'whitelist':
        add('warn', L.refused.whitelist(name), meta, detail(''), [letIn(n, li)]);
        break;
      case 'neoforge':
        add('warn', L.refused.neoforge(name), meta, detail(L.neoforgeDetail));
        break;
      case 'mods':
        add('warn', L.refused.mods(name), meta, detail(n.mods?.length ? L.modsNamed(n.mods) : L.modsDetail(n.message)));
        break;
      case 'version':
        add('warn', L.refused.version(name), meta, detail(L.serverMessage(n.message)));
        break;
      case 'banned':
        add('warn', L.refused.banned(name), meta, detail(''),
          [action(button, L.unban, () => post('players', { name, action: 'pardon' }).then(doneText), { where: li, after: load })]);
        break;
      case 'verify':
        add('warn', L.refused.verify(name), meta, detail(L.verifyDetail));
        break;
      default:
        add('warn', L.refused.other(name), meta, detail(n.message ? L.serverMessage(n.message) : ''));
    }
  }

  /** Where a refused name's attempts came from: the most recent addresses, with their counts; the rest counted. */
  function addresses(list) {
    if (list.length === 0) return '';
    const shown = list.slice(0, ADDRESSES).map((a) => t.logbook.address(a.address, [
      a.count > 1 ? t.common.attempts(a.count) : null,
      a.joined ? t.logbook.joinedFrom : null,
    ].filter(Boolean)));
    if (list.length > ADDRESSES) shown.push(t.logbook.andMore(list.length - ADDRESSES));
    return t.logbook.from(t.common.list(shown));
  }

  /**
   * "Add to the whitelist": the latest attempt's address and the name's profile on this server beside it; then asks
   * for the account type, with a warning while it is offline, and adds the player. The choice starts at the profile's
   * type when the server knows the name.
   */
  function letIn(n, where) {
    const name = n.player;
    const L = t.logbook;
    const last = n.addresses?.[0]?.address;
    const facts = h('p', { class: 'need-detail' },
      [last ? L.attemptFrom(last) : L.attemptNoAddress, L.profileLine[n.account] ?? L.profileLine.missing].join(' '));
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
        action(button, t.players.addButton, async () => {
          const r = await post('players', { name, action: 'add', account: offline.checked ? 'none' : 'microsoft' });
          soon();
          return doneText(r);
        }, { kind: 'primary', where }),
        link(t.common.cancel, () => {
          form.replaceWith(trigger);
          warning.remove();
        }),
      );
      trigger.replaceWith(form);
      facts.after(warning);
      (offline.checked ? offline : microsoft).focus();
    });
    return [trigger, facts];
  }

  // ---- online -------------------------------------------------------------------------------------------------

  function drawOnline() {
    const list = overview.playing.list ?? [];
    online.count(list.length ? String(list.length) : '');
    if (overview.server.state !== 'running') {
      showEmpty(online.body, t.logbook.serverStopped);
      return;
    }
    if (list.length === 0) {
      showEmpty(online.body, t.logbook.onlineNone);
      return;
    }
    fill(online.body, h('ul', { class: 'panel-rows online' }, list.map((p) => h('li', null,
      sq('good'),
      h('span', { class: 'who' }, p.name),
      h('span', { class: 'mono faint session' }, p.since ? duration(Date.now() - p.since) : ''),
      p.place ? h('span', { class: 'where' }, placeName(p.place), ' ', h('span', { class: 'mono' }, `${p.place.x} ${p.place.y} ${p.place.z}`)) : null,
    ))));
  }

  // ---- events -------------------------------------------------------------------------------------------------

  function drawBook() {
    const all = [...events, ...older];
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
    const more = noMore
      ? h('p', { class: 'panel-empty' }, t.logbook.noEarlier)
      : h('p', { class: 'more' }, link(t.logbook.earlier, async (e) => {
        e.target.disabled = true;
        // The oldest event shown, by its number: events of one millisecond are neither skipped nor shown twice.
        const oldest = all[all.length - 1];
        try {
          const r = await get(`events?before=${oldest.time}&seq=${oldest.seq}`);
          if (r.events.length === 0) noMore = true;
          older = older.concat(r.events);
          drawBook();
        } catch (err) {
          note(e.target.parentElement, errorText(err), true);
          e.target.disabled = false;
        }
      }));
    const scroll = book.body.scrollTop;
    fill(book.body,
      all.length === 0 ? h('p', { class: 'panel-empty' }, t.logbook.eventsNone) : h('ol', { class: 'days' }, days),
      all.length === 0 ? null : more);
    book.body.scrollTop = scroll;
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
        return row('', L.command(e.player, e.text.startsWith('/') ? e.text : `/${e.text}`), 'minor');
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
    const text = actionText(e);
    if (!d.via) return text;
    const by = t.logbook.dashboard.by;
    const who = d.via === 'game' ? by.game(d.by ?? '') : d.via === 'console' ? by.console : by.rcon;
    return by.line(text, who);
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
        return text(d.from ?? '');
      case 'banIp':
      case 'pardonIp':
        return text(d.address ?? '');
      case 'historyStart':
        return text(when(d.start));
      case 'sessionsEnded':
        return text(d.count ?? 0);
      case 'certificate':
        return text(d.reason ?? '');
      case 'restartPlanned':
      case 'restartUnplanned':
      case 'restartSkipped':
      case 'restartMissed':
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
    drawBook();
    if (['joined', 'left', 'started', 'stopped', 'crash', 'dashboard', 'approved'].includes(e.kind)) soon();
    else if (['refused', 'scanner'].includes(e.kind)) later();
  });
  // A restarted dashboard numbers its events anew: the earlier days loaded so far are read again.
  const offHello = ctx.on('hello', (run, restarted) => {
    if (!restarted) return;
    older = [];
    noMore = false;
    load();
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
  };
}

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
