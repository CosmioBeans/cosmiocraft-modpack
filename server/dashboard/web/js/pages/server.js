// Server, in three views. The game server: the pack installed and its updates, a restart planned for a set time and the
// maintenance flag, and the server's line in players' server lists (its message and icon). Settings: PvP, difficulty
// and the other settings of server.properties (settings.js). The dashboard: its HTTPS certificate, where the history
// the pages show starts, its password, and the signed-in sessions. The page fits the window: the server list and the
// sessions take their column's height, and scroll inside their frames when the window is short.
//
// The view is in the page's address: #/server, #/server/settings and #/server/dashboard.
import { get, post, postFile } from '../api.js';
import {
  h, fill, redraw, sq, button, rowButton, linkButton, code, words, action, confirmInPlace, pageHead, panel, scrollArea,
  note, errorText, showEmpty, loader, coalesce, values, cell, unfold, segments as viewStrip,
} from '../ui.js';
import { dateField } from '../pickers.js';
import { t, problemText } from '../i18n.js';
import { when, ago, number, duration, bytes } from '../format.js';
import { settingsPanel } from './settings.js';

/**
 * Minecraft's formatting codes: the colors, then the styles (k obfuscated, l bold, m strikethrough, n underlined,
 * o italic, r reset).
 */
const COLOURS = '0123456789abcdef';
const STYLES = 'lonmkr';
/** The addresses that mean the server itself on every machine: not worth a place in the certificate's list. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '0:0:0:0:0:0:0:1']);
const WEEK = 7 * 86_400_000;
const OBFUSCATED = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@';

export async function show(main, ctx) {
  const S = t.server;
  const head = pageHead(S.title);
  const pack = panel(S.pack);
  const listing = panel(S.listing, { size: 'grow' });
  const restart = panel(S.plan);
  const settings = settingsPanel(() => soon());
  const history = panel(S.history);
  const certificate = panel(S.certificate);
  const password = panel(S.password);
  const sessions = panel(S.sessions, { size: 'grow', flush: true });
  const status = h('div', { class: 'page-status' });
  const views = {
    server: h('div', { class: 'columns game-view' }, h('div', { class: 'column' }, pack, restart), h('div', { class: 'column' }, listing)),
    settings: h('div', { class: 'columns one' }, h('div', { class: 'column' }, settings.el)),
    dashboard: h('div', { class: 'columns stack-early' },
      h('div', { class: 'column' }, certificate, history), h('div', { class: 'column' }, password, sessions)),
  };
  const strip = viewStrip(S.views.label, Object.keys(views).map((v) => [v, S.views[v]]), openView);
  fill(head.actions, strip.el);
  const page = h('div', { class: 'page fit server-page' }, head.el, status, Object.values(views));
  fill(main, page);

  /** Shows a view in place of the other, the page's address kept in step. */
  function openView(view) {
    for (const [name, columns] of Object.entries(views)) columns.hidden = name !== view;
    // The dashboard's columns go one under the other in a window of medium width, and the page then scrolls.
    page.classList.toggle('stacks-early', view === 'dashboard');
    strip.choose(view);
    window.history.replaceState(null, '', view === 'server' ? '#/server' : `#/server/${view}`);
  }
  const asked = location.hash.split('/')[2];
  openView(Object.hasOwn(views, asked ?? '') ? asked : 'server');

  let data = null;
  let editor = null;

  const load = loader({
    source: () => get('server'),
    draw: (d) => {
      data = d;
      drawPack();
      drawListing();
      drawRestart();
      settings.draw(data);
      drawCertificate();
      drawHistory();
      drawPassword();
      drawSessions();
    },
    panels: [pack, listing, restart, settings.el, history, certificate, password, sessions],
    status,
  });
  const soon = coalesce(load, 700);

  // ---- the pack --------------------------------------------------------------------------------------------------

  let notesOpen = false;

  function drawPack() {
    const p = data.pack;
    const latest = p.latest?.version ? p.latest : null;
    // An update downloaded while the server ran waits for its next start.
    const waiting = p.pending && p.pending !== p.installed ? p.pending : null;
    const ahead = latest && newer(latest.version, p.installed) ? latest : null;
    const toUpdate = ahead && (!waiting || newer(ahead.version, waiting)) ? ahead : null;
    const u = data.update ?? { can: false };
    const job = u.job ?? null;
    // What the last job found or what stopped it, while it is about the release on offer.
    const last = u.last && toUpdate && u.last.version === toUpdate.version ? u.last : null;
    const lines = [];
    if (waiting) lines.push(h('p', { class: 'state-line' }, sq('warn'), S.pending(waiting)));
    if (toUpdate) {
      lines.push(h('p', { class: 'state-line' }, sq('warn'), S.available(toUpdate.version)));
      if (!u.can) lines.push(h('p', { class: 'quiet' }, words(S.updateHow('{0}'), code(p.command))));
    }
    if (latest && !waiting && !toUpdate) lines.push(h('p', { class: 'state-line' }, sq('good'), S.upToDate));
    if (p.checkError) lines.push(h('p', { class: 'error-text' }, S.checkFailed(errorText({ problem: p.checkError }))));
    // What stopped the last job, in the updater's own words, over the buttons that start the next one.
    if (!job && last && !last.ok) {
      lines.push(h('p', { class: 'error-text', role: 'alert' },
        (last.kind === 'check' ? S.compareStopped : S.updateStopped)(last.message ?? '')));
    }
    if (job) {
      const stage = S.updateStages[job.stage] ?? S.updateStages.start;
      lines.push(h('div', { role: 'status' },
        values([[S.updateJob[job.kind](job.version), typeof stage === 'function' ? stage(job.done ?? 0, job.total ?? 0) : stage]])));
      followJob();
    } else if (toUpdate && u.can) {
      const result = h('div', { class: 'form-result' });
      const start = (action) => post('server', { action }).then(() => '');
      const compare = action(button, S.showChanges, () => start('update-check'), { where: result, after: changed });
      // While the server runs the update only downloads; on a stopped server it replaces files, so it asks first.
      const update = data.running
        ? action(button, S.updateAtStart, () => start('update'), { kind: 'primary', where: result, after: changed })
        : button(S.updateNow, () => confirmInPlace(update, S.updateNowAsk(toUpdate.version), S.updateNow, async () => {
          try {
            await start('update');
            await changed();
          } catch (err) {
            note(result, errorText(err), true);
          }
        }, 'primary'), 'primary');
      lines.push(h('div', { class: 'actions' }, compare, update), result,
        h('p', { class: 'hint' }, data.running ? S.updateAtStartHint : S.updateNowHint));
    }
    const found = !job && last?.ok && last.kind === 'check' ? changesOf(last) : null;
    const text = latest?.notes ? scrollArea(h('p', { class: 'notes', tabindex: '0', hidden: !notesOpen }, latest.notes)) : null;
    const toggle = text ? rowButton(S.notes, () => {
      notesOpen = !notesOpen;
      text.hidden = !notesOpen;
      if (notesOpen) unfold(text);
      toggle.setAttribute('aria-expanded', String(notesOpen));
    }, '', { 'aria-expanded': String(notesOpen) }) : null;
    redraw(pack.tools, toggle);
    fill(pack.body,
      values([
        [S.packFacts.installed, p.installed ? `${p.name} ${p.installed}` : null],
        [S.packFacts.latest, latest ? [latest.version, latest.published ? h('span', { class: 'tag' }, ago(latest.published)) : null] : null],
        ['Minecraft', p.minecraft],
        ['NeoForge', p.neoforge],
      ]),
      lines,
      found,
      text);
  }

  /** While a job of the updater runs, the page is read again every second and a half; once more when it has ended. */
  let following = null;
  function followJob() {
    if (following !== null) return;
    following = setTimeout(async () => {
      following = null;
      await load();
      if (!data?.update?.job) ctx.refreshState();
    }, 1500);
  }

  /**
   * What a comparison found, under a heading: the counts, then the files and settings the release changes on this
   * server, one row each. A release whose updater writes no list for the page gives its own lines instead.
   */
  function changesOf(last) {
    const head = h('h3', { class: 'panel-subhead flat' }, S.changes(last.version));
    const plan = last.plan;
    if (!plan) {
      return [head, scrollArea(h('p', { class: 'notes changes', tabindex: '0' }, (last.lines ?? []).join('\n')))];
    }
    const kinds = S.changeKinds;
    const mods = plan.mods ?? {};
    const packs = plan.packs ?? {};
    const added = [...(mods.add ?? []), ...(packs.add ?? [])];
    const removed = [...(mods.remove ?? []), ...(packs.remove ?? [])];
    const rows = [
      ...(plan.neoforge ? [[kinds.neoforge, `NeoForge ${plan.neoforge}`, null]] : []),
      ...added.map((f) => [f.replaces ? kinds.replace : kinds.add, f.file, f.size]),
      ...removed.map((f) => [kinds.remove, f, null]),
      ...(plan.folders ?? []).map((f) => [kinds.folder, f, null]),
      // A setting: its name, then the file it is in.
      ...(plan.settings ?? []).map((s) => [kinds.setting, [s.name, ' ', h('span', { class: 'faint' }, s.file)], null]),
    ];
    // The owner's own mods are no change: they close the list, so it says that they stay.
    const own = (mods.own ?? []).map((f) => [kinds.own, f, null]);
    if (plan.nothing || rows.length === 0) return [head, h('p', { class: 'quiet' }, S.changesNone)];
    rows.push(...own);
    const counts = S.changeFacts;
    const heads = S.changeColumns;
    const size = (mods.bytes ?? 0) + (packs.bytes ?? 0);
    return [head,
      values([
        [counts.added, number(added.length)],
        [counts.removed, number(removed.length)],
        [counts.unchanged, number((mods.keep ?? 0) + (packs.keep ?? 0))],
        [counts.download, size ? bytes(size) : null],
      ]),
      scrollArea(h('div', { class: 'notes changes rows', tabindex: '0' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, heads.change), h('th', { scope: 'col' }, heads.file),
          h('th', { scope: 'col', class: 'num' }, heads.size))),
        h('tbody', null, rows.map(([kind, file, bytesOf]) => h('tr', null,
          h('td', null, kind), h('td', { class: 'mono' }, file), cell(bytesOf ? bytes(bytesOf) : null, { class: 'num' })))))))];
  }

  // ---- the server list ------------------------------------------------------------------------------------------

  function drawListing() {
    if (!editor) editor = makeEditor();
    if (!editor.dirty) editor.set(data.listing.motd);
    editor.update();
  }

  /** The message's two lines, the codes, the preview, and the icon. Made once, so a reload keeps what is being typed. */
  function makeEditor() {
    const lines = [1, 2].map((n) => h('input', {
      class: 'input mono',
      id: `motd-${n}`,
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: String(data.listing.lineMax),
      oninput: () => {
        ed.dirty = true;
        ed.update();
      },
      onfocus: () => {
        active = n - 1;
      },
    }));
    let active = 0;
    const insert = (k) => {
      const input = lines[active];
      const start = input.selectionStart ?? input.value.length;
      input.setRangeText(`§${k}`, start, input.selectionEnd ?? start, 'end');
      input.focus();
      ed.dirty = true;
      ed.update();
    };
    const swatches = h('div', { class: 'motd-codes', role: 'group', 'aria-label': S.codes },
      [...COLOURS].map((k) => h('button', {
        type: 'button', class: `swatch mc-bg-${k}`, title: `${S.colours[k]} (§${k})`, 'aria-label': S.colours[k], onclick: () => insert(k),
      })),
      [...STYLES].map((k) => h('button', {
        type: 'button', class: `swatch style mc-${k}`, title: `${S.styles[k]} (§${k})`, 'aria-label': S.styles[k], onclick: () => insert(k),
      }, `§${k}`)));
    const warnings = h('div', { class: 'motd-warnings' });
    const icon = h('div', { class: 'motd-icon' });
    const preview = h('div', { class: 'motd-text' });
    const token = h('p', { class: 'hint' });
    const result = h('div', { class: 'form-result' });
    // As with the other settings: nothing to save until something changes.
    const save = button(S.save, async () => {
      save.disabled = true;
      try {
        await post('motd', { motd: value() });
        ed.dirty = false;
        await load();
        note(result, S.saved);
      } catch (err) {
        note(result, errorText(err), true);
      } finally {
        ed.update();
      }
    });

    const file = h('input', { type: 'file', accept: 'image/png,.png', class: 'visually-hidden', id: 'icon-file' });
    const iconResult = h('div', { class: 'form-result' });
    const current = h('div', { class: 'icon-current' });
    file.addEventListener('change', async () => {
      const chosen = file.files?.[0];
      file.value = '';
      if (!chosen) return;
      const size = await pngSize(chosen);
      if (!size) return note(iconResult, problemText({ code: 'icon.notPng' }), true);
      if (size.width !== 64 || size.height !== 64) {
        return note(iconResult, problemText({ code: 'icon.size', args: size }), true);
      }
      try {
        await postFile('icon', chosen, 'image/png');
        await load();
        note(iconResult, S.iconSaved);
      } catch (err) {
        note(iconResult, errorText(err), true);
      }
    });

    const value = () => (lines[1].value ? `${lines[0].value}\n${lines[1].value}` : lines[0].value);
    const ed = {
      dirty: false,
      set(motd) {
        const [a = '', b = ''] = motd.split('\n');
        lines[0].value = a;
        lines[1].value = b;
      },
      update() {
        save.disabled = !ed.dirty;
        const max = data.listing.lineWarning;
        fill(warnings, lines.map((input, i) => {
          const count = visible(input.value);
          return count > max ? h('p', { class: 'hint warn-text' }, S.long(i + 1, count, max)) : null;
        }));
        fill(preview, lines.map((input) => h('span', { class: 'motd-line' }, render(input.value))));
        fill(icon, data.listing.icon
          ? h('img', { src: `/api/icon?v=${data.listing.icon}`, width: 64, height: 64, alt: '' })
          : null);
        const name = data.listing.packName ?? 'CosmioCraft';
        const found = value().match(new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\d+\\.\\d+\\.\\d+`));
        fill(token, found ? words(S.token('{0}'), code(found[0])) : words(S.noToken('{0}'), code(`${name} <version>`)));
        fill(current, data.listing.icon
          ? [h('img', { src: `/api/icon?v=${data.listing.icon}`, width: 64, height: 64, alt: S.icon }), h('span', { class: 'quiet' }, S.iconRule)]
          : h('span', { class: 'quiet' }, S.noIcon, ' ', S.iconRule));
      },
    };

    fill(listing.body,
      h('div', { class: 'motd-fields' },
        lines.map((input, i) => h('div', { class: 'field' }, h('label', { class: 'field-label', for: input.id }, S.line(i + 1)), input))),
      swatches,
      warnings,
      h('div', { class: 'motd-preview', 'aria-label': S.preview }, icon, preview),
      token,
      h('div', { class: 'actions motd-save' }, save),
      result,
      h('h3', { class: 'panel-subhead flat' }, S.icon),
      h('div', { class: 'icon-row' }, current, file, h('label', { class: 'button small', for: 'icon-file' }, S.chooseIcon)),
      iconResult);
    listing.querySelector(':scope > .panel-foot')?.remove();
    listing.append(h('p', { class: 'panel-foot' }, S.nextStart));
    return ed;
  }

  // ---- the certificate ------------------------------------------------------------------------------------------

  function drawCertificate() {
    const c = data.certificate;
    if (!c.serving) {
      fill(certificate.tools);
      showEmpty(certificate.body, S.plainHttp);
      return;
    }
    const F = S.facts;
    const names = (c.names ?? []).filter((n) => !LOOPBACK.has(n));
    redraw(certificate.tools, c.authority
      ? linkButton(S.download, '/api/authority', 'compact', { download: 'cosmiocraft-dashboard-authority.crt' }) : null);
    fill(certificate.body,
      c.problem ? h('p', { class: 'error-text' }, S.renewFailed(c.problem)) : null,
      c.ownPending ? h('p', { class: 'warn-text' }, words(S.ownPending('{0}'), code(c.file))) : null,
      values([
        [F.issuer, c.own ? words(S.ownFile('{0}'), code(c.file)) : c.authority?.name],
        [F.valid, c.validUntil ? when(c.validUntil) : null],
        [F.renewal, c.own ? S.ownRenewal : c.renewsAt ? S.renews(when(c.renewsAt)) : null],
        c.names ? [F.names, names.length ? h('span', { class: 'mono' }, names.join(', ')) : null] : null,
        c.authority?.fingerprint ? [F.fingerprint, h('span', { class: 'mono' }, c.authority.fingerprint)] : null,
      ], 'pairs'),
      c.authority ? h('p', { class: 'hint' }, S.device) : null);
  }

  // ---- the history start ----------------------------------------------------------------------------------------

  const historyResult = h('div', { class: 'form-result' });
  const historyDate = dateField({ id: 'history-date', label: S.date, max: () => Date.now() });

  function drawHistory() {
    const start = data.history.start;
    const set = async (value) => {
      try {
        await post('history', { start: value });
        historyDate.value = null;
        note(historyResult, '');
        await load();
      } catch (err) {
        note(historyResult, errorText(err), true);
      }
    };
    const now = button(S.startNow, () => confirmInPlace(now, S.confirmNow, S.hide, () => set('now'), 'primary'));
    fill(history.body,
      values([[S.historyShown, start ? S.historyFrom(when(start)) : S.historyAll]]),
      h('div', { class: 'bar-fields' },
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'history-date' }, S.date), historyDate),
        button(t.common.set, () => (historyDate.value === null ? historyDate.focus() : set(historyDate.value))),
        now,
        start ? button(S.showAll, () => set(0)) : null),
      historyResult,
      h('p', { class: 'hint' }, S.historyScope));
  }

  // ---- the planned restart --------------------------------------------------------------------------------------

  /** The restart planned, or a form to plan one; the maintenance flag, when the server mod is there to read it. */
  const planAt = dateField({ id: 'plan-at', label: S.planAt, time: true, min: () => Date.now(), max: () => Date.now() + WEEK });

  function drawRestart() {
    const r = data.restart;
    const result = h('div', { class: 'form-result' });
    const parts = [];
    if (!r.canRestart) parts.push(h('p', null, t.control.noStartAgain));
    else if (r.begun) parts.push(h('p', { class: 'state-line' }, sq('warn'), S.planBegun));
    else if (r.restartAt) {
      parts.push(h('div', { class: 'bar-fields' },
        values([[S.planAt, when(r.restartAt)], [S.planLeft, duration(r.restartAt - Date.now())]]),
        action(button, S.unplan, () => post('server', { action: 'unplan' }).then(() => ''), { where: result, after: changed })));
    } else {
      const submit = button(S.planButton, async () => {
        const time = planAt.value ?? 0;
        if (time < Date.now() + 60_000) {
          note(result, S.planTime, true);
          planAt.focus();
          return;
        }
        submit.disabled = true;
        try {
          await post('server', {
            action: 'plan', at: time, soon: t.control.notices.restartSoon, cancelled: t.control.notices.restartCancelled,
          });
          note(result, '');
          planAt.value = null;
          await changed();
        } catch (err) {
          note(result, errorText(err), true);
        } finally {
          submit.disabled = false;
        }
      }, 'primary');
      parts.push(h('div', { class: 'bar-fields' },
        h('div', { class: 'field wide' }, h('label', { class: 'field-label', for: 'plan-at' }, S.planAt), planAt), submit));
    }
    parts.push(result);
    if (r.canRestart) parts.push(h('p', { class: 'hint' }, `${S.planWarnings(r.mod, r.warnSeconds)} ${S.planRule}`));
    if (r.mod) {
      const flag = h('input', { type: 'checkbox', checked: Boolean(r.maintenance) });
      flag.addEventListener('change', async () => {
        flag.disabled = true;
        try {
          await post('server', { action: 'maintenance', on: flag.checked });
          await changed();
        } catch (err) {
          flag.checked = !flag.checked;
          note(result, errorText(err), true);
        } finally {
          flag.disabled = false;
        }
      });
      parts.push(h('label', { class: 'choice plan-flag' }, flag, S.maintenance), h('p', { class: 'hint' }, S.maintenanceHint));
    }
    fill(restart.body, parts);
  }

  async function changed() {
    await load();
    ctx.refreshState();
  }

  // ---- the password ---------------------------------------------------------------------------------------------

  /**
   * When the password was last changed, and the form that changes it, opened by the button in the panel's head. The
   * form is made once, so a load keeps what is typed. The dashboard checks the current password as it checks a
   * sign-in, with the same waits, and gives the shortest length it takes.
   */
  const passwordForm = (() => {
    const P = S.passwordFields;
    const field = (id, label, autocomplete) => {
      const input = h('input', { class: 'input', type: 'password', id, autocomplete, required: true });
      return { input, el: h('div', { class: 'field' }, h('label', { class: 'field-label', for: id }, label), input) };
    };
    const current = field('password-current', P.current, 'current-password');
    const next = field('password-new', P.next, 'new-password');
    const again = field('password-again', P.again, 'new-password');
    const facts = h('div');
    const result = h('div', { class: 'form-result' });
    const rule = h('p', { class: 'hint' });
    const submit = h('button', { type: 'submit', class: 'button small' }, S.passwordChange);
    const opener = rowButton(S.passwordOpen, () => show(true));
    for (const f of [current, next, again]) f.input.addEventListener('input', () => note(result, ''));

    /** Opens the form, or closes it and forgets what was typed. */
    function show(open) {
      el.reset();
      el.hidden = !open;
      redraw(password.tools, open ? null : opener);
      if (open) {
        note(result, '');
        unfold(el);
        current.input.focus();
      } else {
        opener.focus();
      }
    }

    async function change(e) {
      e.preventDefault();
      if (!el.reportValidity()) return;
      if (next.input.value !== again.input.value) {
        note(result, S.passwordMismatch, true);
        again.input.select();
        return;
      }
      submit.disabled = true;
      try {
        const done = await post('password', { current: current.input.value, password: next.input.value });
        show(false);
        note(result, S.passwordChanged(done.ended ?? 0));
        await load();
      } catch (err) {
        note(result, errorText(err), true);
        const code = err?.problem?.code ?? '';
        if (code === 'password.wrong') current.input.select();
        else if (code.startsWith('password.')) next.input.select();
      } finally {
        submit.disabled = false;
      }
    }

    const el = h('form', { class: 'password-form', hidden: true, onsubmit: change },
      h('div', { class: 'bar-fields' }, current.el, next.el, again.el),
      rule,
      h('div', { class: 'actions' }, submit, button(t.common.cancel, () => show(false))));
    redraw(password.tools, opener);
    return { el, facts, result, rule };
  })();

  function drawPassword() {
    const f = passwordForm;
    fill(f.facts, values([[S.passwordSet, data.password.changed ? when(data.password.changed) : null]]));
    fill(f.rule, S.passwordRule(data.password.min));
    if (!f.el.isConnected) fill(password.body, f.facts, f.el, f.result);
  }

  // ---- sessions -------------------------------------------------------------------------------------------------

  function drawSessions() {
    const list = data.sessions;
    sessions.count(list.length ? number(list.length) : '');
    const others = list.filter((s) => !s.current).length;
    const end = async (request) => {
      try {
        await post('sessions', request);
        await load();
      } catch (err) {
        note(sessions.body, errorText(err), true);
      }
    };
    const endOthers = rowButton(S.endOthers, () =>
      confirmInPlace(endOthers, S.confirmEndOthers(others), S.end, () => end({ action: 'endOthers' })));
    redraw(sessions.tools, others > 0 ? endOthers : null);
    if (list.length === 0) {
      showEmpty(sessions.body, S.sessionsNone);
      return;
    }
    // An IPv6 address may break after a colon in a narrow table; an IPv4 address stays whole.
    const breakable = (text) => text.split(':').flatMap((part, i, all) => (i < all.length - 1 ? [`${part}:`, h('wbr')] : [part]));
    const row = (s) => h('tr', { class: s.current ? 'open' : null, 'data-key': s.id ?? 'current' },
      h('td', null, s.created ? when(s.created) : h('span', { class: 'faint' }, S.notRecorded)),
      cell(s.lastUsed ? ago(s.lastUsed) : null),
      cell(s.address ? breakable(s.address) : null, { class: 'mono address' }),
      h('td', { class: 'end' }, s.current
        ? h('span', { class: 'faint' }, S.current)
        : rowButton(S.end, () => end({ action: 'end', id: s.id }))));
    redraw(sessions.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, S.columns.started),
        h('th', { scope: 'col' }, S.columns.used),
        h('th', { scope: 'col' }, S.columns.address),
        h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, S.end)))),
      h('tbody', null, list.map(row))));
  }

  const off = ctx.on('logbook', (e) => {
    if (e.kind === 'dashboard') soon();
  });
  await load();
  return () => {
    off();
    soon.cancel();
    clearTimeout(following);
  };
}

/** Whether version a is later than b, number by number; any version is later than an unknown one. */
function newer(a, b) {
  if (!b) return true;
  const parts = (v) => v.split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  }
  return false;
}

/** The characters a line shows: without its formatting codes. */
export function visible(line) {
  return segments(line).reduce((n, s) => n + s.text.length, 0);
}

/**
 * A line split where its formatting changes, as the game reads it: a color code also ends the styles before it,
 * and §r ends both.
 */
export function segments(line) {
  const out = [];
  let colour = null;
  let styles = [];
  let text = '';
  const push = () => {
    if (text) out.push({ text, colour, styles });
    text = '';
  };
  for (let i = 0; i < line.length; i++) {
    const k = line[i] === '§' && i + 1 < line.length ? line[i + 1].toLowerCase() : '';
    if (k && COLOURS.includes(k)) {
      push();
      colour = k;
      styles = [];
      i++;
    } else if (k && 'klmno'.includes(k)) {
      push();
      if (!styles.includes(k)) styles = [...styles, k];
      i++;
    } else if (k === 'r') {
      push();
      colour = null;
      styles = [];
      i++;
    } else {
      text += line[i];
    }
  }
  push();
  return out;
}

function render(line) {
  return segments(line).map((s) => h('span', {
    class: [s.colour !== null ? `mc-${s.colour}` : '', ...s.styles.map((k) => `mc-${k}`)].filter(Boolean).join(' ') || null,
  }, s.styles.includes('k') ? s.text.replace(/\S/g, () => OBFUSCATED[Math.floor(Math.random() * OBFUSCATED.length)]) : s.text));
}

/** A PNG's width and height from its header, or null for a file that isn't a PNG. */
async function pngSize(file) {
  const b = new Uint8Array(await file.slice(0, 24).arrayBuffer());
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || !signature.every((x, i) => b[i] === x)) return null;
  const v = new DataView(b.buffer);
  return { width: v.getUint32(16), height: v.getUint32(20) };
}
