// The World page's job panel: a restore or a new world under way, step by step, its result, and for a new world on
// trial the choice to keep it or to try another seed.
import { post } from '../../api.js';
import { h, redraw, sq, button, rowButton, action, values } from '../../ui.js';
import { t, problemText } from '../../i18n.js';
import { mono, place } from './parts.js';

const STEP_MARK = { done: 'good', doing: 'warn', failed: 'bad', skipped: 'hollow' };

/**
 * The job in its panel, which shows beside whichever view is open. Returns { draw } and reopen, which shows the
 * panel again for a job that starts after an earlier one was closed.
 */
export function jobView(job, page) {
  const W = t.world;
  /** The finished job closed on the page, by when it started. */
  let closedJob = null;
  const trialSeed = h('input', { class: 'input mono', id: 'trial-seed', autocomplete: 'off', spellcheck: 'false', maxlength: '64' });

  function drawJob() {
    const j = page.data.job;
    // The result of a job that went well is news for ten minutes; a failed one stays until it is closed.
    const old = Boolean(j) && j.state === 'done' && Date.now() - j.ended > 600_000;
    const shown = Boolean(j) && j.started !== closedJob && !old;
    job.hidden = !shown;
    if (!shown) return;
    job.querySelector('.panel-title').textContent = W.jobs[j.kind] ?? j.kind;
    redraw(job.tools, j.state === 'done' || j.state === 'failed'
      ? rowButton(W.close, () => {
        closedJob = j.started;
        drawJob();
      })
      : null);
    const result = h('div', { class: 'form-result' });
    if (j.state === 'done') {
      redraw(job.body, h('p', { class: 'job-done', role: 'status' }, W.jobDone[j.kind]), values([
        [W.seed, mono(page.data.world.seed)],
        [W.jobBackup, j.backup && mono(j.backup)],
        [W.jobAside, j.aside && mono(j.aside)],
      ]));
      return;
    }
    redraw(job.body,
      h('ol', { class: 'job-steps' }, j.steps.map((s) => h('li', null,
        sq(STEP_MARK[s.state], W.stepStates[s.state]),
        h('span', null, W.steps[s.step] ?? s.step),
        stepDetail(s)))),
      j.error ? h('p', { class: 'message error-text', role: 'alert' }, problemText(j.error)) : null,
      j.kind === 'newWorld' && j.state === 'waiting' ? trial(j, result) : null,
      result);
  }

  function stepDetail(s) {
    const d = s.detail ?? {};
    const small = (text) => h('span', { class: 'step-detail' }, text);
    if (s.state === 'skipped') return small(W.skipped[d.why] ?? '');
    if (d.file) return small(mono(d.file));
    if (s.step === 'swap' && d.aside) return small(W.setAside(d.aside));
    if (s.step === 'aside' && d.folder) return small(mono(d.folder));
    if ((s.step === 'properties' || s.step === 'identity') && d.seed) return small(mono(d.seed));
    if (s.step === 'spawn' && d.x != null) return small(place(d));
    return null;
  }

  /** A new world, up and running: keep it, or try another seed. */
  function trial(j, result) {
    const reason = page.data.online > 0 ? problemText({ code: 'world.online', args: { count: page.data.online } }) : null;
    const another = action(button, W.tryAnother, async () => {
      await post('world', { action: 'retry', seed: trialSeed.value.trim() });
      trialSeed.value = '';
      await page.load();
    }, { where: result });
    another.disabled = Boolean(reason);
    return h('div', { class: 'trial' },
      values([[W.folder, mono(j.levelName)], [W.seed, mono(j.seed)]]),
      h('div', { class: 'bar-fields' },
        action(button, W.keepWorld, async () => {
          await post('world', { action: 'keepNew' });
          await page.load();
        }, { kind: 'primary', where: result }),
        h('div', { class: 'field' }, h('label', { class: 'field-label', for: 'trial-seed' }, W.anotherSeed), trialSeed),
        another),
      reason ? h('p', { class: 'quiet' }, reason) : null,
      h('p', { class: 'hint' }, W.trialNote));
  }

  return {
    draw: drawJob,
    reopen: () => {
      closedJob = null;
    },
  };
}
