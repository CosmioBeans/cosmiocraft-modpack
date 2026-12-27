// The Server page's note for players who join: a line the owner writes, which each player gets once, in chat, a few
// seconds after their next join. The dashboard sends it over RCON; a new text is shown to every player again.
import { post } from '../../api.js';
import { h, fill, button, action, values } from '../../ui.js';
import { t } from '../../i18n.js';
import { when, number } from '../../format.js';

/** The note in its panel. Returns { draw }, called after every load. */
export function joinNoteView(panel, page) {
  const S = t.server;
  const field = h('input', { class: 'input', type: 'text', id: 'join-note', autocomplete: 'off', 'aria-describedby': 'join-note-hint' });
  /** The note the field was last filled with: a reload of the page leaves what is being typed. */
  let filled = null;

  function draw() {
    const note = page.data.joinNote;
    field.maxLength = note.most;
    if (filled !== note.text) {
      field.value = note.text;
      filled = note.text;
    }
    const result = h('div', { class: 'form-result' });
    const send = (text) => post('note', { text }).then(() => {
      // The answer's page has the note as the dashboard keeps it, with its spaces set right.
      filled = null;
      return '';
    });
    const save = action(button, S.noteSave, () => send(field.value), { kind: 'primary', where: result, after: page.changed });
    const remove = note.text ? action(button, S.noteRemove, () => send(''), { where: result, after: page.changed }) : null;
    fill(panel.body,
      h('div', { class: 'bar-fields' },
        h('div', { class: 'field note-field' }, h('label', { class: 'field-label', for: 'join-note' }, S.noteText), field),
        save, remove),
      result,
      note.text ? values([[S.noteSince, when(note.since)], [S.noteShown, t.common.players(note.shown)]]) : null,
      h('p', { class: 'hint', id: 'join-note-hint' }, note.rcon ? S.noteHint : `${S.noteHint} ${S.noteRcon}`));
  }

  return { draw };
}
