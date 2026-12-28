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

export function previewReply(d) {
  const text = UI[lang].personal;
  const form = document.createElement('form');
  form.id = 'reply';
  form.noValidate = true;
  const heading = document.createElement('h2');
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
    done.innerHTML = `${icon('check', 28)}<h2>${guest.previewDone}</h2><p>${guest.previewNote}</p>`;
    form.replaceWith(done);
    done.focus({ preventScroll: true });
    done.scrollIntoView({ block: 'center' });
  });
  fields.fill(null, 1);
  return form;
}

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
  const root = modal.querySelector('#guest');
  if (replies) root.querySelector('.guestReply').append(previewReply(d));
  mountGuestCard(root, template, d);
  wireEnvelope(root);
}

export async function mountGuestCard(root, template, d, { onCalendar = undefined } = {}) {
  root.querySelector('[data-act=calendar]')?.addEventListener('click', () => {
    saveFile(new Blob([buildIcs(d, new Date())], { type: 'text/calendar' }), `${slug(d.title)}.ics`);
    onCalendar?.();
  });
  root.querySelector('[data-act=toReply]')?.addEventListener('click', () => {
    const reply = root.querySelector('.guestReply :is(form.reply, #reply, .replyDone):not([hidden])');
    if (!reply) return;
    reply.tabIndex = -1;
    reply.focus({ preventScroll: true });
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    reply.scrollIntoView({ block: 'start', behavior: smooth ? 'smooth' : 'instant' });
  });
  const print = root.querySelector('.guestArt canvas');
  const insert = root.querySelector('.letter canvas');
  if (!(await paintCard(print, template, d, { resolution: 900, lang }))) return;
  insert.width = print.width;
  insert.height = print.height;
  insert.getContext('2d').drawImage(print, 0, 0);
}
