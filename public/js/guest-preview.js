// The guest preview dialog: a sample from a gallery or the host's draft, from its sealed envelope to a reply form that
// records nothing. It runs only in the browser.
import { paintCard, saveFile } from './card.js';
import { openDialog } from './dialog.js';
import { tableStyle } from './envelope.js';
import { icon } from './glyphs.js';
import { guestMarkup } from './guest-markup.js';
import { UI, normalizeLang } from './i18n.js';
import { buildIcs, editorUrl, menuLabels, questionLabels, slug, subEventLabels } from './invite.js';
import { wireEnvelope } from './opening.js';
import { createReplyFields } from './reply-fields.js';
import { REPLY_LIMITS } from './rsvp.js';
import { displayDate } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].gallery;
const guest = UI[lang].guestCard;

// The reply form as a guest gets it. Sending it checks the answers and shows what a guest sees next.
export function previewReply(d) {
  const text = UI[lang].personal;
  const form = document.createElement('form');
  form.id = 'reply';
  form.noValidate = true;
  const heading = document.createElement('h3');
  heading.textContent = guest.heading;
  const fields = createReplyFields({
    lang,
    limit: REPLY_LIMITS.partySize,
    subEvents: subEventLabels(d, lang),
    menu: menuLabels(d, lang),
    questions: questionLabels(d, lang),
    prefix: 'preview',
    copy: text,
  });
  // A guest of the open mode gives a name, and a personal link knows it.
  const name = document.createElement('label');
  name.className = 'field';
  name.textContent = guest.name;
  const nameInput = document.createElement('input');
  nameInput.name = 'name';
  nameInput.autocomplete = 'off';
  nameInput.maxLength = REPLY_LIMITS.name;
  name.append(nameInput);
  const status = document.createElement('p');
  status.className = 'error';
  status.setAttribute('role', 'alert');
  const send = document.createElement('button');
  send.className = 'btn';
  send.textContent = guest.tryReply;
  form.append(heading);
  if (d.deadline) {
    const by = document.createElement('p');
    by.textContent = guest.replyBy(displayDate({ date: d.deadline }, lang));
    form.append(by);
  }
  if (d.mode !== 'guestList') form.append(name);
  form.append(fields.fragment, status, send);
  fields.bind(form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const { reply, errorMessage, focusTarget } = fields.validate(
      d.mode === 'guestList' ? guest.sampleParty : nameInput.value,
    );
    if (!reply) {
      status.textContent = errorMessage;
      (focusTarget ?? nameInput).focus();
      return;
    }
    const done = document.createElement('div');
    done.className = 'replyDone';
    done.tabIndex = -1;
    done.innerHTML = `${icon('check', 28)}<h3>${guest.previewDone}</h3><p>${guest.previewNote}</p>`;
    form.replaceWith(done);
    done.focus({ preventScroll: true });
    done.scrollIntoView({ block: 'center' });
  });
  fields.fill(null, 1);
  return form;
}

// Opens the preview of the record d on template. sample marks a gallery design, whose banner starts an invitation
// with it, and any other preview goes back to the editor.
/**
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ sample?: boolean }} [options]
 */
export function openGuestPreview(template, d, { sample = false } = {}) {
  const banner = `<div class="guestBanner"><span>${sample ? copy.sample : copy.preview}</span>
    ${
      sample
        ? `<a class="btn small" href="${editorUrl(template.id, lang)}">${copy.use}</a>`
        : `<button type="button" class="textLink" data-act="close">${guest.back}</button>`
    }</div>`;
  const replies = d.collect !== false;
  const party = d.mode === 'guestList' ? guest.sampleParty : '';
  const modal = openDialog(
    `<div id="guest" style="${tableStyle(template)}">${banner}${guestMarkup(template, d, { lang, party, replies })}</div>`,
    'guestModal',
    sample ? copy.sample : copy.preview,
  );
  const root = /** @type {HTMLElement} */ (modal.querySelector('#guest'));
  if (replies) root.querySelector('.guestReply').append(previewReply(d));
  mountGuestCard(root, template, d);
  wireEnvelope(root);
}

// Paints the card and its copy in the envelope, and wires the buttons of guestMarkup that act on the page itself.
// onCalendar runs after the calendar file is saved.
/**
 * @param {HTMLElement} root
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ onCalendar?: () => void }} [options]
 */
export async function mountGuestCard(root, template, d, { onCalendar } = {}) {
  root.querySelector('[data-act=calendar]')?.addEventListener('click', () => {
    saveFile(new Blob([buildIcs(d, new Date())], { type: 'text/calendar' }), `${slug(d.title)}.ics`);
    onCalendar?.();
  });
  root.querySelector('[data-act=toReply]')?.addEventListener('click', () => {
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelector('.guestReply').scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
  });
  const print = /** @type {HTMLCanvasElement} */ (root.querySelector('.guestArt canvas'));
  const insert = /** @type {HTMLCanvasElement} */ (root.querySelector('.letter canvas'));
  if (!(await paintCard(print, template, d, { resolution: 900, lang }))) return;
  insert.width = print.width;
  insert.height = print.height;
  insert.getContext('2d').drawImage(print, 0, 0);
}
