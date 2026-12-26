// The Server page's server list panel: the server's line in players' server lists. Its message in two lines with
// Minecraft's formatting codes and a preview, the versions an update keeps current in it, and its icon.
import { post, postFile } from '../../api.js';
import { h, fill, button, code, words, note, errorText } from '../../ui.js';
import { t, problemText } from '../../i18n.js';

/**
 * Minecraft's formatting codes: the colors, then the styles (k obfuscated, l bold, m strikethrough, n underlined,
 * o italic, r reset).
 */
const COLOURS = '0123456789abcdef';
const STYLES = 'lonmkr';
const OBFUSCATED = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@';

/**
 * The names with a version that an update keeps current in the message, as the updater finds them
 * (MotdVersions.java): the name, then spaces or formatting codes, then the number. Each as the message shows it,
 * without the codes ("CosmioCraft 1.2.3").
 */
export function versionsNamed(message, packName) {
  const out = [];
  for (const name of [packName, 'Minecraft', 'NeoForge']) {
    const re = new RegExp(`${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[ \t]|§[0-9A-Za-z])+(\\d+(?:\\.\\d+){1,3})`, 'g');
    for (const m of message.matchAll(re)) out.push(`${name} ${m[1]}`);
  }
  return out;
}

/** The server list's line in its panel. Returns { draw }, called after every load. */
export function listingView(listing, page) {
  const S = t.server;
  let editor = null;

  function drawListing() {
    if (!editor) editor = makeEditor();
    if (!editor.dirty) editor.set(page.data.listing.motd);
    editor.update();
  }

  /** The message's two lines, the codes, the preview, and the icon. Made once, so a reload keeps what is being typed. */
  function makeEditor() {
    const lines = [1, 2].map((n) => h('input', {
      class: 'input mono',
      id: `motd-${n}`,
      autocomplete: 'off',
      spellcheck: 'false',
      maxlength: String(page.data.listing.lineMax),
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
        await page.load();
        note(result, S.saved);
      } catch (err) {
        note(result, errorText(err), true);
      } finally {
        ed.update();
      }
    });

    // The message a new server of this release starts with, put into the two lines; Save Message writes it.
    const standard = button(S.defaultMessage, () => {
      ed.set(page.data.listing.defaultMotd);
      ed.dirty = true;
      ed.update();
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
        await page.load();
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
        const max = page.data.listing.lineWarning;
        fill(warnings, lines.map((input, i) => {
          const count = visible(input.value);
          return count > max ? h('p', { class: 'hint warn-text' }, S.long(i + 1, count, max)) : null;
        }));
        fill(preview, lines.map((input) => h('span', { class: 'motd-line' }, render(input.value))));
        fill(icon, page.data.listing.icon
          ? h('img', { src: `/api/icon?v=${page.data.listing.icon}`, width: 64, height: 64, alt: '' })
          : null);
        const name = page.data.listing.packName ?? 'CosmioCraft';
        const found = versionsNamed(value(), name);
        const list = (items) => items.flatMap((item, i) => (i ? [', ', code(item)] : [code(item)]));
        fill(token, found.length
          ? words(S.token('{0}'), list(found))
          : words(S.noToken('{0}'), list([name, 'Minecraft', 'NeoForge'].map((n) => `${n} <version>`))));
        standard.hidden = !page.data.listing.defaultMotd;
        standard.disabled = value() === page.data.listing.defaultMotd;
        fill(current, page.data.listing.icon
          ? [h('img', { src: `/api/icon?v=${page.data.listing.icon}`, width: 64, height: 64, alt: S.icon }), h('span', { class: 'quiet' }, S.iconRule)]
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
      h('div', { class: 'actions motd-save' }, save, standard),
      result,
      h('h3', { class: 'panel-subhead flat' }, S.icon),
      h('div', { class: 'icon-row' }, current, file, h('label', { class: 'button small', for: 'icon-file' }, S.chooseIcon)),
      iconResult);
    listing.querySelector(':scope > .panel-foot')?.remove();
    listing.append(h('p', { class: 'panel-foot' }, S.nextStart));
    return ed;
  }

  return { draw: drawListing };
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
