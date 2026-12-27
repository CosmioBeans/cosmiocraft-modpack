// The Players page's address view: every name a connection used and every address one came from, as the log shows
// them, and the game's bans. Selecting a name narrows the addresses to those it came from; selecting an address
// narrows the names to those it used. The attempts panel lists each matching attempt with what became of it, and says
// when the name had joined before but never from that address. The log only shows the name a client gave, not who it
// was.
import { get, post } from '../api.js';
import {
  h, fill, redraw, sq, button, rowButton, panel, note, errorText, showEmpty, showLoading, showFailed, loader, coalesce,
  values, accountName,
} from '../ui.js';
import { t } from '../i18n.js';
import { ago, when, clock, dayName, dayKey, number } from '../format.js';
import { doneText, reasonText } from './logbook.js';

/** Rows a list draws at most: the dashboard sends the most recently seen first. */
const ROWS = 300;

/** The line over a list that is longer than it is drawn: how many of how many it holds. */
const cut = (list, rows) => (list.length > rows
  ? h('p', { class: 'panel-note' }, t.common.mostRecent(rows, list.length))
  : null);
/** Names written out in an address's row; the rest are counted. */
const NAMES = 3;

const IPV4 = /^(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/;

/** Whether the game can ban an address: it matches its address bans against IPv4 addresses only. */
export const isIpv4 = (address) => IPV4.test(address) && address.split('.').every((n) => Number(n) <= 255);

const same = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();

/**
 * Draws the view. columns: the element that takes the page's height; head: the page's head (pageHead()); status: the
 * line under it. selected: { name, address } to start with; onSelect(name, address) hears of each change. Returns the
 * function that ends the view.
 */
export function showAddresses({ columns, head, status, ctx, selected = {}, onSelect = () => {} }) {
  const P = t.players;
  const V = P.addressView;
  const names = panel(V.names, { size: 'grow', flush: true });
  const addresses = panel(V.addresses, { size: 'grow', flush: true });
  const showAll = rowButton(V.showAll, () => select(null, null));
  const attempts = panel(V.attempts, { size: 'grow', flush: true, tools: showAll });
  const bans = panel(V.bans, { size: 'short', flush: true });
  fill(columns,
    h('div', { class: 'column names-column' }, names),
    h('div', { class: 'column addresses-column' }, addresses),
    h('div', { class: 'column attempts-column' }, attempts, bans));

  /** GET attempts: { names, addresses, attempts }, the most recently seen. */
  let data = null;
  /** GET bans: { running, updating, players, addresses }. */
  let banned = null;
  /** GET attempts?name=&address= for the selection, or null. */
  let picked = null;
  let name = selected.name ?? null;
  let address = selected.address ?? null;
  let picking = 0;
  /**
   * What the last ban or unban came to, kept across the reload it causes: { where: 'selection' or 'bans', text, bad }.
   * A new selection clears it.
   */
  let said = null;

  const key = () => `${name ?? ''}\n${address ?? ''}`;

  function selection() {
    if (!name && !address) return Promise.resolve(null);
    const q = [];
    if (name) q.push(`name=${encodeURIComponent(name)}`);
    if (address) q.push(`address=${encodeURIComponent(address)}`);
    return get(`attempts?${q.join('&')}`);
  }

  const load = loader({
    source: async () => {
      const asked = key();
      const [all, b, p] = await Promise.all([get('attempts'), get('bans'), selection()]);
      return { all, b, p, asked };
    },
    draw: ({ all, b, p, asked }) => {
      data = all;
      banned = b;
      if (asked === key()) picked = p;
      draw();
    },
    panels: [names, addresses, attempts, bans],
    status,
  });
  const soon = coalesce(load, 1500);
  const later = coalesce(load, 5000);

  /** Selects a name, an address, both or neither: the lists narrow at once, the attempts follow. */
  async function select(n, a) {
    name = n;
    address = a;
    onSelect(name, address);
    picked = null;
    said = null;
    if (!data) return;
    drawLists();
    const mine = ++picking;
    if (!name && !address) {
      drawAttempts();
      return;
    }
    showAttemptsHead();
    showLoading(attempts.body);
    try {
      const p = await selection();
      if (mine !== picking) return;
      picked = p;
      drawAttempts();
    } catch (err) {
      if (mine === picking) showFailed(attempts.body, err, () => select(name, address));
    }
  }

  function draw() {
    fill(head.meta, values([[V.names, number(data.names.length)], [V.addresses, number(data.addresses.length)]]));
    drawLists();
    if (name || address) {
      if (picked) drawAttempts();
    } else {
      drawAttempts();
    }
    drawBans();
  }

  // ---- the two lists ------------------------------------------------------------------------------------------

  function addressInfo() {
    return picked?.address ?? data.addresses.find((a) => a.address === address) ?? null;
  }

  function nameInfo() {
    return picked?.name ?? data.names.find((n) => same(n.name, name)) ?? null;
  }

  function bannedNames() {
    return new Set((banned?.players ?? []).map((b) => b.name.toLowerCase()));
  }

  function drawLists() {
    drawNames();
    drawAddresses();
  }

  function drawNames() {
    let list = data.names;
    const from = address ? addressInfo() : null;
    if (address) list = list.filter((n) => (from?.names ?? []).some((x) => same(x.name, n.name)));
    names.count(number(list.length));
    if (list.length === 0) {
      showEmpty(names.body, address ? V.noNamesFrom : V.namesEmpty);
      return;
    }
    const isBanned = bannedNames();
    redraw(names.body, cut(list, ROWS), h('ul', { class: 'panel-rows picks' }, list.slice(0, ROWS).map((n) => {
      const on = same(n.name, name);
      const here = from?.names.find((x) => same(x.name, n.name));
      const out = isBanned.has(n.name.toLowerCase());
      return h('li', { 'data-key': n.name }, pick({
        on,
        mark: n.flagged ? sq('warn', V.flaggedMark) : out ? sq('bad', P.banned) : sq('none'),
        main: [n.name, out ? h('span', { class: 'tag' }, P.banned) : null],
        side: ago(n.last),
        sub: here ? V.fromThisAddress(here.attempts, here.joins) : V.nameLine(profile(n.account), n.attempts, n.joins),
        onclick: () => select(on ? null : n.name, address),
      }));
    })));
  }

  function drawAddresses() {
    let list = data.addresses;
    if (name) {
      // Every address the name came from: those the lists know, and any the name's own attempts add.
      const used = new Set((picked?.attempts ?? []).map((x) => x.address).filter(Boolean));
      list = list.filter((a) => used.has(a.address) || a.names.some((x) => same(x.name, name)));
    }
    addresses.count(number(list.length));
    if (list.length === 0) {
      showEmpty(addresses.body, name ? V.noAddressesFor : V.addressesEmpty);
      return;
    }
    redraw(addresses.body, cut(list, ROWS), h('ul', { class: 'panel-rows picks' }, list.slice(0, ROWS).map((a) => {
      const on = a.address === address;
      const as = name ? a.names.find((x) => same(x.name, name)) : null;
      let sub;
      if (as) sub = V.asThisName(as.attempts, as.joins);
      else if (a.names.length === 0) sub = V.scansOnly(a.scans);
      else sub = V.addressLine(claimed(a.names), a.attempts);
      return h('li', { 'data-key': a.address }, pick({
        on,
        mark: a.banned ? sq('bad', P.banned) : a.flagged ? sq('warn', V.flaggedMark) : sq('none'),
        main: [h('span', { class: 'mono' }, a.address), a.banned ? h('span', { class: 'tag' }, P.banned) : null],
        side: ago(a.last),
        sub,
        onclick: () => select(name, on ? null : a.address),
      }));
    })));
  }

  /** A row that selects: its marker, its main text and when it was last seen, and a line under them. */
  function pick({ on, mark, main, side, sub, onclick }) {
    return h('button', { type: 'button', class: 'pick', 'aria-pressed': on ? 'true' : 'false', onclick },
      mark,
      h('span', { class: 'pick-main' }, main),
      h('span', { class: 'pick-side' }, side),
      h('span', { class: 'pick-sub' }, sub));
  }

  function claimed(list) {
    const shown = list.slice(0, NAMES).map((n) => n.name);
    if (list.length > NAMES) shown.push(V.moreNames(list.length - NAMES));
    return t.common.list(shown);
  }

  function profile(account) {
    return V.profiles[account] ?? V.profiles.missing;
  }

  // ---- the attempts -------------------------------------------------------------------------------------------

  function showAttemptsHead() {
    showAll.hidden = !name && !address;
  }

  function drawAttempts() {
    showAttemptsHead();
    const selecting = Boolean(name || address);
    const list = selecting ? picked?.attempts ?? [] : data.attempts;
    attempts.count(number(list.length));
    const top = selecting ? selectionFacts() : [h('p', { class: 'panel-note' }, V.hint)];
    redraw(attempts.body,
      top,
      cut(list, ROWS * 2),
      list.length === 0
        ? h('p', { class: 'panel-empty' }, selecting ? V.noAttempts : V.attemptsEmpty)
        : h('ol', { class: 'days' }, byDay(list)));
  }

  function byDay(list) {
    const days = new Map();
    for (const x of list.slice(0, ROWS * 2)) {
      const k = dayKey(x.time);
      if (!days.has(k)) days.set(k, []);
      days.get(k).push(x);
    }
    return [...days].map(([k, rows]) => h('li', { class: 'day' },
      h('h3', { class: 'day-name' }, dayName(k)),
      h('ol', { class: 'entries' }, rows.map((x) => h('li', { class: x.newAddress ? 'flagged' : null },
        h('time', { datetime: new Date(x.time).toISOString() }, clock(x.time)),
        x.newAddress ? sq('warn', V.flaggedMark) : sq('none'),
        h('div', { class: 'attempt' },
          name ? null : h('span', { class: 'strong' }, x.name),
          address ? null : h('span', { class: 'mono' }, x.address ?? '-'),
          h('span', { class: x.outcome === 'refused' ? 'error-text' : null }, outcome(x)),
          x.newAddress ? h('span', { class: 'warn-text' }, V.newAddress) : null))))));
  }

  /** What became of an attempt. */
  function outcome(x) {
    if (x.outcome === 'joined') return V.outcomes.joined;
    if (x.outcome === 'refused') return V.outcomes.refused(reasonText(x));
    return V.facts.ended;
  }

  /** What is known of the selected name and address, with the address's ban actions. */
  function selectionFacts() {
    const out = [];
    if (name) {
      const n = nameInfo();
      const rows = [[V.facts.profile, accountName(n?.account ?? accountFromAttempts())]];
      if (n) {
        rows.push(
          [V.facts.attempts, number(n.attempts)],
          [V.facts.joins, number(n.joins)],
          [V.facts.refused, number(n.refusedCount)],
          [V.facts.first, when(n.first)],
          [V.facts.last, when(n.last)]);
      }
      out.push(facts(name, false, n ? rows : null));
    }
    if (address) {
      const a = addressInfo();
      const rows = a ? [
        [V.facts.names, a.names.length ? t.common.list(a.names.map((x) => x.name)) : V.noName],
        [V.facts.attempts, number(a.attempts)],
        [V.facts.joins, number(a.joins)],
        [V.facts.refused, number(a.refused)],
        a.reasons ? [V.facts.reasons, t.common.list(Object.entries(a.reasons)
          .sort((x, y) => y[1] - x[1])
          .map(([r, n]) => V.reasonCount(t.logbook.modReasons[r] ?? r, n)))] : null,
        a.disconnected ? [V.facts.ended, number(a.disconnected)] : null,
        a.scans ? [V.facts.scans, number(a.scans)] : null,
        [V.facts.first, when(a.first)],
        [V.facts.last, when(a.last)],
      ].filter(Boolean) : null;
      const box = facts(address, true, rows);
      box.append(addressActions(address, a, box));
      if (said?.where === 'selection') note(box, said.text, said.bad);
      out.push(box);
    }
    return out;
  }

  function accountFromAttempts() {
    return (picked?.attempts ?? []).find((x) => x.account)?.account ?? null;
  }

  function facts(title, mono, rows) {
    return h('section', { class: 'selection', 'aria-label': title },
      h('h3', { class: mono ? 'selection-title mono' : 'selection-title' }, title),
      rows ? values(rows) : h('p', { class: 'faint' }, V.notInLog));
  }

  /** Ban or unban the selected address, when the game can. */
  function addressActions(addr, info, box) {
    if (!banned) return null;
    const isBanned = banned.addresses.some((b) => b.address === addr);
    if (banned.updating) return h('p', { class: 'faint' }, V.updatingNote);
    if (!banned.running) return h('p', { class: 'faint' }, V.stoppedNote);
    if (isBanned) {
      return h('div', { class: 'actions' },
        act(button, P.unban, () => post('addresses', { address: addr, action: 'pardon' }), 'selection', box));
    }
    if (!isIpv4(addr)) return h('p', { class: 'faint' }, V.ipv6Note);
    const joined = (info?.names ?? []).filter((x) => x.joins > 0).map((x) => x.name);
    return h('div', { class: 'actions' }, banWithReason(addr, joined, box));
  }

  /**
   * A ban action's control: runs the request, says what it came to where the control was, and reloads, which draws
   * the saying again in the redrawn panel.
   */
  function act(make, label, run, where, into) {
    const el = make(label, async () => {
      el.disabled = true;
      await settle(run, where, into);
      el.disabled = false;
    });
    return el;
  }

  async function settle(run, where, into) {
    try {
      said = { where, text: doneText(await run()), bad: false };
    } catch (err) {
      said = { where, text: errorText(err), bad: true };
    }
    if (into) note(into, said.text, said.bad);
    await load();
  }

  /** "Ban address": asks first, with what a ban does and who has joined from the address, and takes a reason. */
  function banWithReason(addr, joined, where) {
    const trigger = button(V.ban, () => {
      const reason = h('input', { class: 'input reason', placeholder: t.common.reasonPlaceholder, maxlength: '200', 'aria-label': t.common.reason });
      const form = h('form', {
        class: 'confirm',
        onsubmit: async (e) => {
          e.preventDefault();
          const submit = form.querySelector('button[type=submit]');
          submit.disabled = true;
          await settle(() => post('addresses', { address: addr, action: 'ban', reason: reason.value.trim() }), 'selection', where);
          if (!said.bad) form.replaceWith(trigger);
          submit.disabled = false;
        },
      },
        h('span', null, V.confirmBan(addr, joined)),
        reason,
        h('button', { type: 'submit', class: 'button small danger' }, V.ban),
        button(t.common.cancel, () => {
          form.replaceWith(trigger);
          trigger.focus();
        }),
      );
      trigger.replaceWith(form);
      reason.focus();
    }, 'danger');
    return trigger;
  }

  // ---- the bans -----------------------------------------------------------------------------------------------

  function drawBans() {
    const people = banned.players;
    const ips = banned.addresses;
    const total = people.length + ips.length;
    bans.count(total ? number(total) : '');
    if (total === 0) {
      showEmpty(bans.body, V.bansEmpty);
      return;
    }
    const can = banned.running && !banned.updating;
    const rows = [];
    if (people.length) {
      rows.push(h('li', { class: 'group' }, V.bannedPlayers));
      for (const b of people) {
        rows.push(banRow(b.name, false, b, can ? () => post('players', { name: b.name, action: 'pardon' }) : null));
      }
    }
    if (ips.length) {
      rows.push(h('li', { class: 'group' }, V.bannedAddresses));
      for (const b of ips) {
        rows.push(banRow(b.address, true, b, can ? () => post('addresses', { address: b.address, action: 'pardon' }) : null));
      }
    }
    const told = said?.where === 'bans'
      ? h('p', { class: `panel-note ${said.bad ? 'error-text' : 'done-text'}`, role: said.bad ? 'alert' : 'status' }, said.text)
      : null;
    redraw(bans.body,
      can ? null : h('p', { class: 'panel-note' }, banned.updating ? V.updatingNote : V.stoppedNote),
      told,
      h('ul', { class: 'panel-rows bans' }, rows));
  }

  function banRow(label, mono, b, unban) {
    return h('li', null,
      sq('bad'),
      h('span', { class: mono ? 'who mono' : 'who' }, label),
      h('span', { class: 'row-action' }, unban ? act(rowButton, P.unban, unban, 'bans', null) : null),
      values([
        [V.banFacts.created, b.created ? when(b.created) : null],
        // The game's names for its console and for RCON, which the dashboard's actions go through.
        [V.banFacts.by, b.source === 'Rcon' ? 'RCON' : b.source],
        b.expires ? [V.banFacts.until, when(b.expires)] : null,
        [t.common.reason, b.reason === 'Banned by an operator.' ? null : b.reason],
      ]));
  }

  // ---- live ---------------------------------------------------------------------------------------------------

  // Joins and the dashboard's own actions change the lists: they reload soon after. Refused connections can come in
  // floods: for them at most every few seconds.
  const off = ctx.on('logbook', (e) => {
    if (['joined', 'dashboard'].includes(e.kind)) soon();
    else if (['refused', 'scanner'].includes(e.kind)) later();
  });
  showAll.hidden = !name && !address;
  load();
  return () => {
    off();
    soon.cancel();
    later.cancel();
  };
}
