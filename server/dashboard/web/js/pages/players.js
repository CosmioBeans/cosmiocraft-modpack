// Players, in two views. The whitelist view: the whitelist with each player's status and actions and a line to add a
// player, former players, Common Works and the server's records (from the server mod's files, when it has
// written them), and quest progress by party. The address view (addresses.js): every name and address
// in the log's connection attempts, and the game's bans. The page fits the window: in each view the long lists take
// the height left and scroll inside their frames.
//
// The view and its selection are in the page's address: #/players, #/players/addresses, and
// #/players/addresses/name/<name>/address/<address> (either part may be left out), so a link can open them.
import { get, post } from '../api.js';
import {
  h, fill, redraw, sq, button, rowButton, code, words, action, confirmInPlace, pageHead, panel, note, errorText, showEmpty,
  loader, coalesce, values, cell, segments, unfold,
} from '../ui.js';
import { t, language } from '../i18n.js';
import { ago, date, when, played, distance, number } from '../format.js';
import { placeName, doneText } from './logbook.js';
import { showAddresses } from './addresses.js';

const NAME = /^[A-Za-z0-9_]{3,16}$/;
/** Join addresses shown in a player's details; the rest are counted. */
const JOINED_FROM = 3;

/** The page's address for a view and selection. */
function playersHash(view, { name = null, address = null } = {}) {
  if (view !== 'addresses') return '#/players';
  let out = '#/players/addresses';
  if (name) out += `/name/${encodeURIComponent(name)}`;
  if (address) out += `/address/${encodeURIComponent(address)}`;
  return out;
}

/** The page's view and selection from its address; `player` is a name whose row opens (logbook.js, playerHash). */
function readHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  if (parts[1] === 'player' && parts[2]) {
    try {
      return { view: 'whitelist', selected: {}, player: decodeURIComponent(parts[2]) };
    } catch {
      return { view: 'whitelist', selected: {} };
    }
  }
  if (parts[1] !== 'addresses') return { view: 'whitelist', selected: {} };
  const selected = {};
  for (let i = 2; i + 1 < parts.length; i += 2) {
    let value;
    try {
      value = decodeURIComponent(parts[i + 1]);
    } catch {
      continue;
    }
    if (parts[i] === 'name' || parts[i] === 'address') selected[parts[i]] = value;
  }
  return { view: 'addresses', selected };
}

export async function show(main, ctx) {
  const P = t.players;
  const head = pageHead(P.title);
  const status = h('div', { class: 'page-status' });
  const page = h('div', { class: 'page fit' }, head.el, status);
  fill(main, page);

  const views = segments(P.views.label, ['whitelist', 'addresses'].map((v) => [v, P.views[v]]), (v) => openView(v, {}));
  fill(head.actions, views.el);

  let columns = null;
  let leaveView = null;
  // Counts the views opened: one that is still loading when the next one opens, or the page is left, ends at once.
  let opened = 0;

  /** Shows a view in place of the other: a new set of columns, the page's address kept in step. */
  async function openView(view, selected) {
    const mine = ++opened;
    leaveView?.();
    leaveView = null;
    views.choose(view);
    history.replaceState(null, '', playersHash(view, selected));
    fill(head.meta);
    fill(status);
    const next = h('div', { class: view === 'addresses' ? 'columns access' : 'columns players-columns stack-early' });
    // The whitelist's columns go one under the other in a window of medium width, and the page then scrolls.
    page.classList.toggle('stacks-early', view !== 'addresses');
    if (columns) columns.replaceWith(next);
    else page.append(next);
    columns = next;
    if (view === 'addresses') {
      leaveView = showAddresses({
        columns, head, status, ctx, selected,
        onSelect: (name, address) => history.replaceState(null, '', playersHash('addresses', { name, address })),
      });
    } else {
      const end = await showWhitelist({
        into: columns, head, status, ctx,
        showAttempts: (name) => openView('addresses', { name }),
        openPlayer: selected.player ?? null,
      });
      if (mine === opened) leaveView = end;
      else end?.();
    }
  }

  const start = readHash();
  await openView(start.view, start.player ? { player: start.player } : start.selected);
  return () => {
    opened++;
    leaveView?.();
    leaveView = null;
  };
}

/** The whitelist view, drawn into `into`; returns the function that ends it. */
async function showWhitelist({ into, head, status, ctx, showAttempts, openPlayer }) {
  const P = t.players;
  const list = panel(P.whitelist, { size: 'grow', flush: true });
  const others = panel(P.former, { size: 'short', flush: true });
  const works = panel(P.works, { size: 'short', flush: true });
  const records = panel(P.records, { size: 'grow', flush: true });
  const quests = panel(P.quests, { size: 'grow', flush: true });
  others.hidden = true;
  works.hidden = true;
  records.hidden = true;
  fill(into,
    h('div', { class: 'column' }, list, others),
    h('div', { class: 'column progress-column' }, works, records, quests));

  let data = null;
  const open = new Set();
  /** A player named in the page's address: their row opens once, when the list first has them. */
  let wanted = openPlayer;

  const load = loader({
    // The page's language, for the quest book's titles.
    source: () => get(`players?lang=${encodeURIComponent(language)}`),
    draw: (d) => {
      data = d;
      draw();
    },
    panels: [list, quests],
    status,
  });
  // A redraw would close a question being answered in a row, with the reason typed so far: it waits for the answer.
  const soon = coalesce(() => {
    if (into.querySelector('.confirm')) soon();
    else load();
  }, 700);

  function draw() {
    const allowed = data.players.filter((p) => p.whitelisted || p.operator);
    const onlineCount = data.players.filter((p) => p.online).length;
    fill(head.meta, values([
      [P.whitelist, data.whitelist ? number(allowed.length) : h('span', { class: 'warn-text' }, P.whitelistOff)],
      [P.online, data.running ? (data.max ? t.logbook.slots(onlineCount, data.max) : number(onlineCount)) : P.serverStopped],
    ]));
    drawAdd();
    drawSwitch();
    // With the whitelist off anyone can join, so the list holds every player the server knows: each can be kicked,
    // banned or put on the whitelist from there.
    list.rename(data.whitelist ? P.whitelist : P.title);
    const listed = data.whitelist ? allowed : data.players;
    const asked = wanted ? listed.find((p) => p.name.toLowerCase() === wanted.toLowerCase()) : null;
    wanted = null;
    if (asked) open.add(asked.uuid);
    drawList(listed, asked?.uuid ?? null);
    if (asked) {
      [...list.body.querySelectorAll('tr')].find((row) => row.dataset.key === asked.uuid)?.scrollIntoView({ block: 'nearest' });
    }
    drawOthers(data.players.filter((p) => !p.whitelisted && !p.operator));
    drawWorks();
    drawRecords();
    drawQuests();
  }

  // ---- adding a player ----------------------------------------------------------------------------------------

  let adding = null;

  /** The line over the whitelist that adds a player. Made once, so a load keeps what is typed. */
  function drawAdd() {
    adding ??= makeAdd();
    // With the whitelist off, turning it on is what the page asks for.
    adding.submit.classList.toggle('primary', data.whitelist);
    if (!adding.form.isConnected) list.body.before(adding.form);
  }

  function makeAdd() {
    const name = h('input', {
      class: 'input small',
      id: 'add-name',
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: '16',
      pattern: '[A-Za-z0-9_]{3,16}',
      required: true,
    });
    const microsoft = h('input', { type: 'radio', name: 'account', value: 'microsoft', checked: true });
    const offline = h('input', { type: 'radio', name: 'account', value: 'none' });
    const submit = h('button', { type: 'submit', class: 'button small' }, P.addButton);
    const result = h('div', { class: 'form-result' });
    const form = h('form', {
      class: 'panel-bar',
      'aria-label': P.add,
      onsubmit: async (e) => {
        e.preventDefault();
        const value = name.value.trim();
        if (!NAME.test(value)) {
          note(result, P.nameRule, true);
          name.focus();
          return;
        }
        submit.disabled = true;
        try {
          const r = await post('players', { name: value, action: 'add', account: offline.checked ? 'none' : 'microsoft' });
          name.value = '';
          note(result, doneText(r));
          await load();
        } catch (err) {
          note(result, errorText(err), true);
        } finally {
          submit.disabled = false;
        }
      },
    },
      h('div', { class: 'bar-fields' },
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'add-name' }, P.add), name),
        data.easyAuth
          ? h('fieldset', { class: 'field' },
            h('legend', { class: 'field-label' }, P.account),
            h('div', { class: 'choice-row' },
              h('label', { class: 'choice' }, microsoft, P.microsoft),
              h('label', { class: 'choice' }, offline, P.offline)))
          : null,
        submit),
      data.easyAuth ? h('p', { class: 'hint' }, words(P.offlineHint('{0}', '{1}'), code('/register'), code('/login'))) : null,
      result);
    return { form, submit };
  }

  // ---- the whitelist ------------------------------------------------------------------------------------------

  /** Turns the whitelist on, or off after a question. */
  function drawSwitch() {
    if (list.tools.querySelector('.confirm')) return;
    const turn = (on) => post('whitelist', { on }).then(() => '');
    if (!data.whitelist) {
      redraw(list.tools, action(rowButton, P.turnOn, () => turn(true), { kind: 'primary', where: list.tools, after: load }));
      return;
    }
    const off = rowButton(P.turnOff, () => confirmInPlace(off, P.confirmOff, P.turnOff, async () => {
      try {
        await turn(false);
        await load();
      } catch (err) {
        note(list.tools, errorText(err), true);
      }
    }));
    redraw(list.tools, off);
  }

  /** justOpened: the player whose row was opened now. */
  function drawList(players, justOpened = null) {
    list.count(number(players.length));
    if (players.length === 0) {
      showEmpty(list.body, data.whitelist ? P.whitelistEmpty : P.noPlayers);
      return;
    }
    const party = partyOf();
    const rows = [];
    for (const p of players) {
      const isOpen = open.has(p.uuid);
      const nameButton = h('button', {
        type: 'button',
        class: 'row-toggle',
        'aria-expanded': isOpen ? 'true' : 'false',
        onclick: () => {
          const opens = !open.delete(p.uuid);
          if (opens) open.add(p.uuid);
          drawList(players, opens ? p.uuid : null);
        },
      }, h('span', { class: 'caret', 'aria-hidden': 'true' }), p.name);
      const tags = [];
      if (p.operator) tags.push(P.operator);
      if (p.banned) tags.push(P.banned);
      if (!data.whitelist && !p.whitelisted) tags.push(P.notWhitelisted);
      rows.push(h('tr', { class: isOpen ? 'open' : null, 'data-key': p.uuid },
        h('td', { class: 'name' }, nameButton, tags.length ? h('span', { class: 'tag' }, tags.join(', ')) : null),
        h('td', null, here(p)),
        // On a phone, in the open row only.
        cell(p.playSeconds ? played(p.playSeconds) : null, { class: 'num hide-phone' }),
        cell(p.account === 'none' ? P.accountOffline : p.account === 'microsoft' ? P.accountMicrosoft : null, { class: 'hide-small' }),
        cell(party.get(p.name.toLowerCase()), { class: 'hide-small' }),
      ));
      if (isOpen) {
        const box = detail(p);
        rows.push(h('tr', { class: 'detail-row', 'data-key': `${p.uuid}/open` },
          h('td', { colspan: '5' }, p.uuid === justOpened ? unfold(box) : box)));
      }
    }
    redraw(list.body, h('table', { class: 'table players' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.name),
        h('th', { scope: 'col' }, P.columns.status),
        h('th', { scope: 'col', class: 'num hide-phone' }, P.columns.played),
        h('th', { scope: 'col', class: 'hide-small' }, P.columns.account),
        h('th', { scope: 'col', class: 'hide-small' }, P.columns.party))),
      h('tbody', null, rows)));
  }

  function here(p) {
    if (p.online) return h('span', { class: 'status' }, sq('good'), p.place ? P.onlineIn(placeName(p.place)) : P.online);
    if (p.lastSeen) return h('span', { class: 'quiet' }, ago(p.lastSeen));
    return h('span', { class: 'faint' }, P.neverJoined);
  }

  /** The open row: statistics, position, ban details and the actions for this player. */
  function detail(p) {
    const box = h('div', { class: 'player-detail' });
    const stats = [];
    if (p.playSeconds) stats.push([P.stats.played, played(p.playSeconds)]);
    if (p.metres) stats.push([P.stats.distance, distance(p.metres)]);
    if (p.mobKills) stats.push([P.stats.mobKills, number(p.mobKills)]);
    if (p.playerKills) stats.push([P.stats.playerKills, number(p.playerKills)]);
    if (p.deaths !== undefined) stats.push([P.stats.deaths, number(p.deaths)]);
    if (p.online && p.onlineSince) stats.push([P.onlineSince, when(p.onlineSince)]);
    const place = p.online ? p.place : p.savedPlace;
    if (place) {
      stats.push([p.online ? P.position : P.lastPosition,
        [placeName(place), ' ', h('span', { class: 'mono coords' }, `${place.x} ${place.y} ${place.z}`)]]);
    }
    if (p.banned) {
      const ban = [];
      if (p.banned.reason && p.banned.reason !== 'Banned by an operator.') ban.push(P.banReason(p.banned.reason));
      if (p.banned.expiresAt) ban.push(P.banUntil(when(p.banned.expiresAt)));
      stats.push([P.banEntry, ban.length ? ban.join('. ') : P.banned]);
    }
    if (p.joinedFrom?.length) {
      const shown = p.joinedFrom.slice(0, JOINED_FROM);
      if (p.joinedFrom.length > JOINED_FROM) shown.push(t.logbook.andMore(p.joinedFrom.length - JOINED_FROM));
      stats.push([P.addressView.facts.joinedFrom, t.common.list(shown), 'wide']);
    }
    box.append(stats.length ? values(stats) : h('p', { class: 'faint' }, P.noStats));

    // What is done often, then what shuts a player out, apart at the end of the line.
    const acts = h('div', { class: 'actions' });
    const apart = h('div', { class: 'actions apart' });
    const done = () => load();
    if (!data.running) {
      box.append(h('p', { class: 'faint' }, P.stoppedNote));
    } else {
      if (p.online) acts.append(withReason(P.kick, P.confirmKick(p.name), (reason) => post('players', { name: p.name, action: 'kick', reason }), box));
      if (p.operator) acts.append(action(button, P.removeOperator, () => post('players', { name: p.name, action: 'deop' }).then(doneText), { where: box, after: done }));
      else acts.append(action(button, P.makeOperator, () => post('players', { name: p.name, action: 'op' }).then(doneText), { where: box, after: done }));
      if (p.banned) acts.append(action(button, P.unban, () => post('players', { name: p.name, action: 'pardon' }).then(doneText), { where: box, after: done }));
      else apart.append(withReason(P.ban, P.confirmBan(p.name), (reason) => post('players', { name: p.name, action: 'ban', reason }), box, 'danger'));
      if (!p.whitelisted && !p.banned) {
        const account = p.account === 'none' ? 'none' : 'microsoft';
        acts.append(action(button, P.add, () => post('players', { name: p.name, action: 'add', account }).then(doneText), { where: box, after: done }));
      }
      if (data.easyAuth && p.account === 'none') {
        const reset = button(P.clearPassword, () => confirmInPlace(reset, P.confirmClear(p.name), P.clear,
          () => post('players', { name: p.name, action: 'reset-password' }).then((r) => note(box, doneText(r)), (err) => note(box, errorText(err), true))));
        acts.append(reset);
      }
    }
    if (p.joinedFrom?.length) acts.append(button(P.addressView.showAttempts, () => showAttempts(p.name)));
    if (p.whitelisted) {
      const remove = button(P.remove, () => confirmInPlace(remove, P.confirmRemove(p.name), P.removeConfirm,
        () => post('players', { name: p.name, action: 'remove' }).then(load, (err) => note(box, errorText(err), true))));
      apart.prepend(remove);
    }
    box.append(h('div', { class: 'detail-actions' }, acts, apart));
    return box;
  }

  /** A button that asks for an optional reason before it acts. */
  function withReason(label, question, run, where, kind = '') {
    const trigger = button(label, () => {
      const reason = h('input', { class: 'input reason', placeholder: t.common.reasonPlaceholder, maxlength: '200', 'aria-label': t.common.reason });
      const form = h('form', {
        class: 'confirm',
        onsubmit: async (e) => {
          e.preventDefault();
          try {
            const r = await run(reason.value.trim());
            form.replaceWith(trigger);
            note(where, doneText(r));
            setTimeout(load, 800);
          } catch (err) {
            note(where, errorText(err), true);
          }
        },
      },
        h('span', null, question),
        reason,
        h('button', { type: 'submit', class: `button small ${kind}`.trim() }, label),
        button(t.common.cancel, () => {
          form.replaceWith(trigger);
          trigger.focus();
        }),
      );
      trigger.replaceWith(form);
      reason.focus();
    });
    return trigger;
  }

  // ---- former players -----------------------------------------------------------------------------------------

  function drawOthers(people) {
    others.hidden = people.length === 0 || !data.whitelist;
    if (others.hidden) return;
    others.count(number(people.length));
    const result = h('div', { class: 'form-result' });
    redraw(others.body,
      h('p', { class: 'panel-note' }, P.formerHint),
      result,
      h('table', { class: 'table' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, P.columns.name),
          h('th', { scope: 'col' }, P.columns.lastSeen),
          h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, P.columns.actions)))),
        h('tbody', null, people.map((p) => h('tr', { 'data-key': p.uuid },
          h('td', { class: 'name' }, p.name, p.banned ? h('span', { class: 'tag' }, P.banned) : null),
          cell(p.lastSeen ? ago(p.lastSeen) : null),
          h('td', { class: 'row-actions' }, p.banned
            ? action(rowButton, P.unban, () => post('players', { name: p.name, action: 'pardon' }).then(doneText), { where: result, after: load, disabled: !data.running })
            : action(rowButton, P.addAgain, () => post('players', { name: p.name, action: 'add', account: p.account === 'none' ? 'none' : 'microsoft' }).then(doneText), { where: result, after: load })))))));
  }

  // ---- Common Works and the server's records --------------------------------------------------------------------

  /** Each goal's score against its next threshold, and when it passed the ones behind it. */
  function drawWorks() {
    const goals = data.works;
    works.hidden = !goals;
    if (!goals) return;
    works.count(number(goals.length));
    fill(works.body,
      h('p', { class: 'panel-note' }, P.worksNote),
      h('ul', { class: 'panel-rows parties' }, goals.map((g) => {
        const passed = Object.entries(g.reached).map(([n, time]) => [Number(n), time]).sort((a, b) => a[0] - b[0]);
        const next = g.score === null ? null : g.thresholds.find((n) => n > g.score);
        const share = g.score === null || !next ? (g.score === null ? 0 : 1) : g.score / next;
        return h('li', null,
          h('div', { class: 'party-top' },
            h('p', { class: 'party-name mono' }, g.goal),
            h('p', { class: 'mono party-count' }, g.score === null ? '' : P.worksScore(g.score, next))),
          g.score === null ? h('p', { class: 'quiet' }, P.worksNoScore)
            : h('div', { class: 'bar', role: 'img', 'aria-label': P.percentDone(Math.round(share * 100)) },
              h('span', { style: `width:${(Math.min(1, share) * 100).toFixed(1)}%` })),
          h('p', { class: 'quiet' }, passed.length
            ? P.worksPassed(t.common.list(passed.map(([n, time]) => P.worksAt(n, when(time)))))
            : P.worksNone));
      })));
  }

  /** The first player in each dimension, the first to earn each advancement, the first party through each chapter. */
  function drawRecords() {
    const r = data.records;
    records.hidden = !r;
    if (!r) return;
    const titles = new Map((data.quests?.chapters ?? []).filter((c) => c.id).map((c) => [c.id.toUpperCase(), c.title]));
    // Under a heading each, the newest first.
    const groups = [
      [P.recordTypes.chapters, r.chapters.map((c) => [titles.get(c.id) ?? c.title ?? c.id, c.party, c.time])],
      [P.recordTypes.advancements, r.advancements.map((a) => [a.title ?? a.id, a.name, a.time])],
      [P.recordTypes.dimensions, r.dimensions.map((d) => [t.dimensions[d.id] ?? d.id, d.name, d.time])],
    ].filter(([, rows]) => rows.length);
    const total = groups.reduce((sum, [, rows]) => sum + rows.length, 0);
    records.count(total ? number(total) : '');
    if (!total) {
      showEmpty(records.body, P.recordsEmpty);
      return;
    }
    redraw(records.body, h('table', { class: 'table stack records' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.record),
        h('th', { scope: 'col' }, P.columns.firstBy),
        h('th', { scope: 'col' }, P.columns.date))),
      h('tbody', null, groups.map(([title, rows]) => [
        h('tr', { class: 'group' }, h('th', { scope: 'colgroup', colspan: '3' }, title)),
        rows.sort((a, b) => b[2] - a[2]).map(([what, who, time]) => h('tr', null,
          h('td', { class: 'name' }, what),
          cell(who, { 'data-label': P.columns.firstBy }),
          cell(time > 0 ? date(time) : null, { class: 'when', 'data-label': P.columns.date, title: time > 0 ? when(time) : null }))),
      ]))));
  }

  // ---- quest progress -----------------------------------------------------------------------------------------

  function partyOf() {
    const m = new Map();
    for (const team of data.quests?.teams ?? []) {
      if (!team.party) continue;
      for (const member of team.members) m.set(member.toLowerCase(), team.name);
    }
    return m;
  }

  function drawQuests() {
    const q = data.quests;
    if (!q || q.total === 0) {
      quests.count('');
      showEmpty(quests.body, P.noQuestBook);
      return;
    }
    quests.count(values([[P.questFacts.quests, number(q.total)], [P.questFacts.chapters, number(q.chapters.length)]]));
    const teams = [...q.teams].sort((a, b) => b.done - a.done);
    const openChapters = new Set([...quests.body.querySelectorAll('details[open]')].map((d) => d.dataset.team));
    redraw(quests.body,
      h('p', { class: 'panel-note' }, P.questsShared),
      teams.length === 0
        ? h('p', { class: 'panel-empty' }, P.noQuests)
        : h('ul', { class: 'panel-rows parties' }, teams.map((team) => teamRow(team, q, openChapters.has(team.name)))));
  }

  function teamRow(team, q, isOpen) {
    const share = q.total ? team.done / q.total : 0;
    const chapterList = h('ul', { class: 'chapters' });
    let group = null;
    q.chapters.forEach((c, i) => {
      if (c.group !== group) {
        group = c.group;
        if (group) chapterList.append(h('li', { class: 'group' }, group));
      }
      const n = team.byChapter[i] ?? 0;
      chapterList.append(h('li', { class: n === c.quests && n > 0 ? 'full' : null },
        h('span', null, c.title), h('span', { class: 'mono' }, `${n}/${c.quests}`)));
    });
    return h('li', null,
      h('div', { class: 'party-top' },
        h('p', { class: 'party-name' }, team.name),
        h('p', { class: 'mono party-count' }, P.progress(team.done, q.total))),
      h('p', { class: 'quiet' }, team.party ? t.common.list(team.members) : P.solo),
      h('div', { class: 'bar', role: 'img', 'aria-label': P.percentDone(Math.round(share * 100)) },
        h('span', { style: `width:${(share * 100).toFixed(1)}%` })),
      h('details', { 'data-team': team.name, open: isOpen }, h('summary', null, P.byChapter), chapterList),
    );
  }

  // ---- live ---------------------------------------------------------------------------------------------------

  const off = ctx.on('logbook', (e) => {
    if (['joined', 'left', 'dashboard'].includes(e.kind)) soon();
  });
  // Where each player is, and how long ago the others were here, change without an event.
  const every = setInterval(() => {
    if (!document.hidden) soon();
  }, 20_000);

  await load();
  return () => {
    off();
    clearInterval(every);
    soon.cancel();
  };
}
