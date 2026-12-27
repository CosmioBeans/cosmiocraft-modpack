// The Server page's dashboard view: the dashboard's HTTPS certificate, where the history the pages show starts, its
// password, and the signed-in sessions.
import { post } from '../../api.js';
import {
  h, fill, redraw, button, rowButton, linkButton, code, words,
  confirmInPlace, note, errorText, showEmpty, values, cell, unfold,
} from '../../ui.js';
import { dateField } from '../../pickers.js';
import { t } from '../../i18n.js';
import { when, ago, number } from '../../format.js';

/** The addresses that mean the server itself on every machine: not worth a place in the certificate's list. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '::1', '0:0:0:0:0:0:0:1']);

/**
 * The dashboard view's four panels. Returns { draw }, called after every load.
 */
export function dashboardView({ certificate, history, password, sessions }, page) {
  const S = t.server;
  // ---- the certificate ------------------------------------------------------------------------------------------

  function drawCertificate() {
    const c = page.data.certificate;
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
    const start = page.data.history.start;
    const set = async (value) => {
      try {
        await post('history', { start: value });
        historyDate.value = null;
        note(historyResult, '');
        await page.load();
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
        await page.load();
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
    fill(f.facts, values([[S.passwordSet, page.data.password.changed ? when(page.data.password.changed) : null]]));
    fill(f.rule, S.passwordRule(page.data.password.min));
    if (!f.el.isConnected) fill(password.body, f.facts, f.el, f.result);
  }

  // ---- sessions -------------------------------------------------------------------------------------------------

  function drawSessions() {
    const list = page.data.sessions;
    sessions.count(list.length ? number(list.length) : '');
    const others = list.filter((s) => !s.current).length;
    const end = async (request) => {
      try {
        await post('sessions', request);
        await page.load();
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
      cell(s.until ? when(s.until) : null),
      cell(s.address ? breakable(s.address) : null, { class: 'mono address' }),
      h('td', { class: 'end' }, s.current
        ? h('span', { class: 'faint' }, S.current)
        : rowButton(S.end, () => end({ action: 'end', id: s.id }))));
    redraw(sessions.body, h('table', { class: 'table' },
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, S.columns.started),
        h('th', { scope: 'col' }, S.columns.used),
        h('th', { scope: 'col' }, S.columns.ends),
        h('th', { scope: 'col' }, S.columns.address),
        h('th', { scope: 'col' }, h('span', { class: 'visually-hidden' }, S.end)))),
      h('tbody', null, list.map(row))));
  }

  return {
    draw: () => {
      drawCertificate();
      drawHistory();
      drawPassword();
      drawSessions();
    },
  };
}
