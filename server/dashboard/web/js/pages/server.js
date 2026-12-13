// Server: the server's line in players' server lists (its message and icon), a restart planned for a set time and the
// maintenance flag, the dashboard's HTTPS certificate, where the history the pages show starts, and the signed-in
// sessions. The page fits the window: the server list has its own column, and the sessions take the height left in
// theirs; both scroll inside their frames when the window is short.
import { get, post, postFile } from '../api.js';
import {
  h, fill, button, link, code, words, action, confirmInPlace, pageHead, panel, note, errorText, showEmpty, loader, coalesce,
} from '../ui.js';
import { t, problemText } from '../i18n.js';
import { when, ago, number, duration } from '../format.js';

/** Minecraft's formatting codes: the colours, then the styles (k obfuscated, l bold, m strikethrough, n underlined, o italic, r reset). */
const COLOURS = '0123456789abcdef';
const STYLES = 'lonmkr';
const OBFUSCATED = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@';

export async function show(main, ctx) {
  const S = t.server;
  const head = pageHead(S.title);
  const listing = panel(S.listing, { size: 'grow' });
  const restart = panel(S.plan);
  const history = panel(S.history);
  const certificate = panel(S.certificate, { size: 'medium', flush: true });
  const sessions = panel(S.sessions, { size: 'grow', flush: true });
  const status = h('div', { class: 'page-status' });
  fill(main, h('div', { class: 'page fit server-page' }, head.el, status,
    h('div', { class: 'columns' },
      h('div', { class: 'column' }, listing),
      h('div', { class: 'column' }, restart, history, certificate, sessions))));

  let data = null;
  let editor = null;

  const load = loader({
    source: () => get('server'),
    draw: (d) => {
      data = d;
      drawListing();
      drawRestart();
      drawCertificate();
      drawHistory();
      drawSessions();
    },
    panels: [listing, restart, history, certificate, sessions],
    status,
  });
  const soon = coalesce(load, 700);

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
    const save = action(button, S.save, async () => {
      await post('motd', { motd: value() });
      ed.dirty = false;
      await load();
      return S.saved;
    }, { kind: 'primary', where: result });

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
      showEmpty(certificate.body, S.plainHttp);
      return;
    }
    const F = S.facts;
    const rows = [];
    rows.push([F.inUse, c.own ? words(S.ownFile('{0}'), code(c.file)) : S.byAuthority]);
    if (c.names) rows.push([F.names, h('span', { class: 'mono' }, c.names.join(', '))]);
    if (c.validUntil) rows.push([F.valid, when(c.validUntil)]);
    rows.push([F.renewal, c.own ? S.ownRenewal : c.renewsAt ? S.renews(when(c.renewsAt)) : '']);
    if (c.authority) {
      rows.push([F.authority, c.authority.name]);
      if (c.authority.fingerprint) rows.push([F.fingerprint, h('span', { class: 'mono' }, c.authority.fingerprint)]);
    }
    fill(certificate.body,
      c.problem ? h('p', { class: 'panel-empty failed' }, h('span', { class: 'error-text' }, S.renewFailed(c.problem))) : null,
      h('dl', { class: 'facts' }, rows.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
      h('div', { class: 'cert-notes' },
        c.ownPending ? h('p', null, words(S.ownPending('{0}'), code(c.file))) : null,
        c.authority ? h('p', null, h('a', { href: '/api/authority', download: 'cosmiocraft-dashboard-authority.crt' }, S.download)) : null,
        c.authority ? h('p', { class: 'quiet' }, S.device) : null,
        h('p', { class: 'quiet' }, S.hsts)));
  }

  // ---- the history start ----------------------------------------------------------------------------------------

  function drawHistory() {
    const start = data.history.start;
    const result = h('div', { class: 'form-result' });
    const set = async (value) => {
      try {
        await post('history', { start: value });
        await load();
      } catch (err) {
        note(result, errorText(err), true);
      }
    };
    const now = button(S.startNow, () => confirmInPlace(now, S.confirmNow, S.hide, () => set('now'), 'primary'));
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const date = h('input', {
      type: 'date', class: 'input small', id: 'history-date',
      max: `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
    });
    const setDate = button(S.set, () => {
      if (!date.value) return date.focus();
      return set(new Date(`${date.value}T00:00`).getTime());
    });
    fill(history.body,
      h('p', null, start ? S.historyFrom(when(start)) : S.historyAll),
      h('div', { class: 'history-form' },
        now,
        h('div', { class: 'history-date' }, h('label', { class: 'field-label', for: 'history-date' }, S.date), date, setDate),
        start ? link(S.showAll, () => set(0)) : null),
      result,
      h('p', { class: 'hint' }, S.historyScope));
  }

  // ---- the planned restart --------------------------------------------------------------------------------------

  /** The restart planned, or a form to plan one; the maintenance flag, when the server mod is there to read it. */
  function drawRestart() {
    const r = data.restart;
    const result = h('div', { class: 'form-result' });
    const parts = [];
    if (!r.canRestart) parts.push(h('p', null, t.control.noStartAgain));
    else if (r.begun) parts.push(h('p', null, S.planBegun));
    else if (r.restartAt) {
      parts.push(h('div', { class: 'history-form plan-now' },
        h('p', null, S.planned(when(r.restartAt), duration(r.restartAt - Date.now()))),
        action(button, S.unplan, () => post('server', { action: 'unplan' }).then(() => ''), { where: result, after: changed })));
    } else {
      parts.push(h('p', null, S.planNone));
      const at = h('input', { type: 'datetime-local', class: 'input small when', id: 'plan-at', step: '60' });
      const submit = button(S.planButton, async () => {
        const time = at.value ? new Date(at.value).getTime() : NaN;
        if (!(time >= Date.now() + 60_000)) {
          note(result, S.planTime, true);
          at.focus();
          return;
        }
        submit.disabled = true;
        try {
          await post('server', {
            action: 'plan', at: time, soon: t.control.notices.restartSoon, cancelled: t.control.notices.restartCancelled,
          });
          note(result, '');
          await changed();
        } catch (err) {
          note(result, errorText(err), true);
        } finally {
          submit.disabled = false;
        }
      }, 'primary');
      parts.push(h('div', { class: 'history-form' },
        h('div', { class: 'history-date' }, h('label', { class: 'field-label', for: 'plan-at' }, S.planAt), at, submit)));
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
    const endOthers = button(S.endOthers, () =>
      confirmInPlace(endOthers, S.confirmEndOthers(others), S.end, () => end({ action: 'endOthers' })));
    fill(sessions.tools, others > 0 ? endOthers : null);
    if (list.length === 0) {
      showEmpty(sessions.body, S.sessionsNone);
      return;
    }
    // An IPv6 address may break after a colon in a narrow table; an IPv4 address stays whole.
    const breakable = (text) => text.split(':').flatMap((part, i, all) => (i < all.length - 1 ? [`${part}:`, h('wbr')] : [part]));
    const row = (s) => h('tr', { class: s.current ? 'open' : null },
      h('td', null, s.created ? when(s.created) : h('span', { class: 'faint' }, S.notRecorded)),
      h('td', null, s.lastUsed ? ago(s.lastUsed) : ''),
      h('td', { class: 'mono address' }, breakable(s.address ?? '')),
      h('td', { class: 'end' }, s.current
        ? h('span', { class: 'faint' }, S.current)
        : link(S.end, () => end({ action: 'end', id: s.id }))));
    fill(sessions.body, h('table', { class: 'table' },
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
  };
}

/** The characters a line shows: without its formatting codes. */
export function visible(line) {
  return segments(line).reduce((n, s) => n + s.text.length, 0);
}

/**
 * A line split where its formatting changes, as the game reads it: a colour code also ends the styles before it,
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
