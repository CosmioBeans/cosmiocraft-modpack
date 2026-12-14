// Players, in two views. The whitelist view: adding players to the whitelist, the whitelist with each player's status
// and actions, former players, Common works and the server's records (from the server mod's files, when it has
// written them), and quest progress by party. The address view (addresses.js): every name and address
// in the log's connection attempts, and the game's bans. The page fits the window: in each view the long lists take
// the height left and scroll inside their frames.
//
// The view and its selection are in the page's address: #/players, #/players/addresses, and
// #/players/addresses/name/<name>/address/<address> (either part may be left out), so a link can open them.
import { get, post } from '../api.js';
import {
  h, fill, sq, button, link, code, words, action, confirmInPlace, pageHead, panel, note, errorText, showEmpty, loader, coalesce,
} from '../ui.js';
import { t, language } from '../i18n.js';
import { ago, when, played, distance, number } from '../format.js';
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

function readHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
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

  const views = ['whitelist', 'addresses'];
  const viewButtons = views.map((v) => h('button', {
    type: 'button',
    class: 'segment',
    'data-view': v,
    onclick: () => openView(v, {}),
  }, P.views[v]));
  fill(head.actions, h('div', { class: 'segments', role: 'group', 'aria-label': P.views.label }, viewButtons));

  let columns = null;
  let leaveView = null;

  /** Shows a view in place of the other: a new set of columns, the page's address kept in step. */
  async function openView(view, selected) {
    leaveView?.();
    leaveView = null;
    for (const b of viewButtons) b.setAttribute('aria-pressed', b.dataset.view === view ? 'true' : 'false');
    history.replaceState(null, '', playersHash(view, selected));
    fill(head.meta);
    fill(status);
    const next = h('div', { class: view === 'addresses' ? 'columns access' : 'columns' });
    if (columns) columns.replaceWith(next);
    else page.append(next);
    columns = next;
    if (view === 'addresses') {
      leaveView = showAddresses({
        columns, head, status, ctx, selected,
        onSelect: (name, address) => history.replaceState(null, '', playersHash('addresses', { name, address })),
      });
    } else {
      leaveView = await showWhitelist({
        into: columns, head, status, ctx,
        showAttempts: (name) => openView('addresses', { name }),
      });
    }
  }

  const start = readHash();
  await openView(start.view, start.selected);
  return () => {
    leaveView?.();
    leaveView = null;
  };
}

/** The whitelist view, drawn into `into`; returns the function that ends it. */
async function showWhitelist({ into, head, status, ctx, showAttempts }) {
  const P = t.players;
  const add = panel(P.add);
  const list = panel(P.whitelist, { size: 'grow', flush: true });
  const others = panel(P.former, { size: 'short', flush: true });
  const works = panel(P.works, { size: 'short', flush: true });
  const records = panel(P.records, { size: 'grow', flush: true });
  const quests = panel(P.quests, { size: 'grow', flush: true });
  others.hidden = true;
  works.hidden = true;
  records.hidden = true;
  fill(into,
    h('div', { class: 'column' }, add, list, others),
    h('div', { class: 'column progress-column' }, works, records, quests));

  let data = null;
  const open = new Set();

  const load = loader({
    // The page's language, for the quest book's titles.
    source: () => get(`players?lang=${encodeURIComponent(language)}`),
    draw: (d) => {
      data = d;
      draw();
    },
    panels: [add, list, quests],
    status,
  });
  const soon = coalesce(load, 700);

  function draw() {
    const allowed = data.players.filter((p) => p.whitelisted || p.operator);
    const onlineCount = data.players.filter((p) => p.online).length;
    fill(head.meta,
      h('span', { class: 'fact' }, data.whitelist ? P.onWhitelist(allowed.length) : P.whitelistOff),
      h('span', { class: 'fact' }, data.running ? P.onlineNow(onlineCount) : P.serverStopped));
    drawAdd();
    drawList(allowed);
    drawOthers(data.players.filter((p) => !p.whitelisted && !p.operator));
    drawWorks();
    drawRecords();
    drawQuests();
  }

  // ---- adding a player ----------------------------------------------------------------------------------------

  function drawAdd() {
    if (add.body.querySelector('form')) return;
    const name = h('input', {
      class: 'input',
      id: 'add-name',
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: '16',
      pattern: '[A-Za-z0-9_]{3,16}',
      required: true,
    });
    const microsoft = h('input', { type: 'radio', name: 'account', value: 'microsoft', checked: true });
    const offline = h('input', { type: 'radio', name: 'account', value: 'none' });
    const submit = h('button', { type: 'submit', class: 'button primary' }, P.addButton);
    const result = h('div', { class: 'form-result' });
    const form = h('form', {
      class: 'add-form',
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
      h('div', { class: 'field name-field' }, h('label', { class: 'field-label', for: 'add-name' }, P.name), name),
      data.easyAuth
        ? h('fieldset', { class: 'field' },
          h('legend', { class: 'field-label' }, P.account),
          h('div', { class: 'choice-row' },
            h('label', { class: 'choice' }, microsoft, P.microsoft),
            h('label', { class: 'choice' }, offline, P.offline)))
        : null,
      submit,
    );
    fill(add.body,
      form,
      data.easyAuth ? h('p', { class: 'hint' }, words(P.offlineHint('{0}', '{1}'), code('/register'), code('/login'))) : null,
      result);
  }

  // ---- the whitelist ------------------------------------------------------------------------------------------

  function drawList(players) {
    list.count(number(players.length));
    if (players.length === 0) {
      showEmpty(list.body, P.whitelistEmpty);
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
          if (open.has(p.uuid)) open.delete(p.uuid);
          else open.add(p.uuid);
          drawList(players);
        },
      }, h('span', { class: 'caret', 'aria-hidden': 'true' }), p.name);
      const tags = [];
      if (p.operator) tags.push(P.operator);
      if (p.banned) tags.push(P.banned);
      rows.push(h('tr', { class: isOpen ? 'open' : null },
        h('td', { class: 'name' }, nameButton, tags.length ? h('span', { class: 'tag' }, tags.join(', ')) : null),
        h('td', null, here(p)),
        h('td', { class: 'num' }, p.playSeconds ? played(p.playSeconds) : ''),
        h('td', { class: 'hide-small' }, p.account === 'none' ? P.accountOffline : p.account === 'microsoft' ? P.accountMicrosoft : ''),
        h('td', { class: 'hide-small' }, party.get(p.name.toLowerCase()) ?? ''),
      ));
      if (isOpen) rows.push(h('tr', { class: 'detail-row' }, h('td', { colspan: '5' }, detail(p))));
    }
    const scroll = list.body.scrollTop;
    fill(list.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, P.columns.name),
        h('th', { scope: 'col' }, P.columns.status),
        h('th', { scope: 'col', class: 'num' }, P.columns.played),
        h('th', { scope: 'col', class: 'hide-small' }, P.columns.account),
        h('th', { scope: 'col', class: 'hide-small' }, P.columns.party))),
      h('tbody', null, rows)));
    list.body.scrollTop = scroll;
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
    const place = p.online ? p.place : p.savedPlace;
    if (place) {
      stats.push([p.online ? P.position : P.lastPosition,
        [placeName(place), ' ', h('span', { class: 'mono' }, `${place.x} ${place.y} ${place.z}`)]]);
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
      stats.push([P.addressView.facts.joinedFrom, [t.common.list(shown), ' ',
        link(P.addressView.showAttempts, () => showAttempts(p.name))]]);
    }
    box.append(stats.length
      ? h('dl', { class: 'stats' }, stats.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))))
      : h('p', { class: 'faint' }, P.noStats));

    const acts = h('div', { class: 'actions' });
    const done = () => load();
    if (!data.running) {
      box.append(h('p', { class: 'faint' }, P.stoppedNote));
    } else {
      if (p.online) acts.append(withReason(P.kick, P.confirmKick(p.name), (reason) => post('players', { name: p.name, action: 'kick', reason }), box));
      if (p.operator) acts.append(action(button, P.removeOperator, () => post('players', { name: p.name, action: 'deop' }).then(doneText), { where: box, after: done }));
      else acts.append(action(button, P.makeOperator, () => post('players', { name: p.name, action: 'op' }).then(doneText), { where: box, after: done }));
      if (p.banned) acts.append(action(button, P.unban, () => post('players', { name: p.name, action: 'pardon' }).then(doneText), { where: box, after: done }));
      else acts.append(withReason(P.ban, P.confirmBan(p.name), (reason) => post('players', { name: p.name, action: 'ban', reason }), box, 'danger'));
      if (data.easyAuth && p.account === 'none') {
        const reset = link(P.clearPassword, () => confirmInPlace(reset, P.confirmClear(p.name), P.clear,
          () => post('players', { name: p.name, action: 'reset-password' }).then((r) => note(box, doneText(r)), (err) => note(box, errorText(err), true))));
        acts.append(reset);
      }
    }
    if (p.whitelisted) {
      const remove = link(P.remove, () => confirmInPlace(remove, P.confirmRemove(p.name), P.removeConfirm,
        () => post('players', { name: p.name, action: 'remove' }).then(load, (err) => note(box, errorText(err), true))), { class: 'link danger' });
      acts.append(remove);
    }
    box.append(acts);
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
        link(t.common.cancel, () => form.replaceWith(trigger)),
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
    fill(others.body,
      h('p', { class: 'panel-note' }, P.formerHint),
      h('ul', { class: 'panel-rows former' }, people.map((p) => h('li', null,
        sq(p.banned ? 'bad' : 'hollow'),
        h('span', { class: 'who' }, p.name),
        h('span', { class: 'quiet' }, p.banned ? P.banned : p.lastSeen ? P.lastSeen(ago(p.lastSeen)) : ''),
        h('span', { class: 'row-action' }, p.banned
          ? (data.running ? action(link, P.unban, () => post('players', { name: p.name, action: 'pardon' }).then(doneText), { where: others.body, after: load }) : null)
          : action(link, P.addAgain, () => post('players', { name: p.name, action: 'add', account: p.account === 'none' ? 'none' : 'microsoft' }).then(doneText), { where: others.body, after: load })),
      ))));
  }

  // ---- Common works and the server's records --------------------------------------------------------------------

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
    const row = (what, who, time, more) => h('li', null,
      h('span', null, what),
      h('span', { class: 'who' }, who ?? ''),
      h('span', { class: 'quiet' }, [time > 0 ? when(time) : '', more].filter(Boolean).join('; ')));
    const groups = [
      [P.firstIn, r.dimensions.map((d) => row(t.dimensions[d.id] ?? d.id, d.name, d.time))],
      [P.firstToEarn, r.advancements.map((a) => row(a.title ?? a.id, a.name, a.time))],
      [P.firstChapter, r.chapters.map((c) => row(titles.get(c.id) ?? c.title ?? c.id, c.party, c.time, P.parties(c.parties)))],
    ].filter(([, rows]) => rows.length);
    const count = r.dimensions.length + r.advancements.length + r.chapters.length;
    records.count(count ? number(count) : '');
    if (!groups.length) {
      showEmpty(records.body, P.recordsEmpty);
      return;
    }
    fill(records.body, groups.map(([title, rows]) => [
      h('h3', { class: 'panel-subhead' }, title),
      h('ul', { class: 'panel-rows records' }, rows),
    ]));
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
    quests.count(P.questsSize(q.total, q.chapters.length));
    const teams = [...q.teams].sort((a, b) => b.done - a.done);
    const openChapters = new Set([...quests.body.querySelectorAll('details[open]')].map((d) => d.dataset.team));
    fill(quests.body,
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

  await load();
  return () => {
    off();
    soon.cancel();
  };
}
