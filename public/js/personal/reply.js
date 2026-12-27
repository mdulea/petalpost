// A personal-link reply stays on the same page for save, edit and withdrawal. Uses the unified reply-fields module
// and locks on mid-session deadline closing through the explicit page.onDeadlineClosed / page.closeDeadline seam.
// renderReply returns the reply form, the confirmation that takes its place after a save, and the confirmation pass
// panel of the saved reply.
import { openPanel } from '../editor-shared.js';
import { icon } from '../glyphs.js';
import { UI } from '../i18n.js';
import { menuLabels, questionLabels, subEventLabels } from '../invite.js';
import { createPass } from '../pass.js';
import { replyDraft, tabStorage } from '../reply-draft.js';
import { createReplyFields } from '../reply-fields.js';
import { PARTY_LIMITS } from '../rsvp.js';

export function renderReply(
  party,
  { client, eventId, credential, copy, guestCopy, lang, unavailable, onDeadlineClosed, closeDeadline },
) {
  const form = document.createElement('form');
  form.className = 'reply';
  form.id = 'personalReply';
  form.autocomplete = 'off';
  form.noValidate = true;

  const heading = document.createElement('h3');
  heading.textContent = copy.heading;
  const fields = document.createElement('fieldset');
  const replyFields = createReplyFields({
    lang,
    limit: PARTY_LIMITS.seats,
    subEvents: subEventLabels(party.d, lang),
    menu: menuLabels(party.d, lang),
    questions: questionLabels(party.d, lang),
    prefix: 'personal',
    answerPrefix: 'personalAnswer',
    mealPrefix: 'personalMeals',
    ids: { attending: 'personalAttending', seats: 'personalSeats', note: 'personalNote' },
    copy: {
      attending: copy.attending,
      yes: copy.yes,
      no: copy.no,
      seats: copy.seats,
      note: copy.note,
    },
  });
  const actions = document.createElement('div');
  actions.className = 'reply-actions';
  const submit = document.createElement('button');
  submit.className = 'btn';
  submit.type = 'submit';
  submit.textContent = copy.send;
  const withdraw = document.createElement('button');
  withdraw.className = 'textLink danger';
  withdraw.type = 'button';
  withdraw.hidden = true;
  withdraw.textContent = copy.withdraw;
  actions.append(submit, withdraw);
  fields.append(replyFields.fragment, actions);

  const status = document.createElement('p');
  status.id = 'personalReplyStatus';
  status.className = 'status';
  status.setAttribute('role', 'status');
  form.append(heading, fields, status);
  // The confirmation takes the form's place after each save, and its button brings the form back.
  const done = document.createElement('div');
  done.className = 'replyDone';
  done.id = 'personalDone';
  done.tabIndex = -1;
  done.hidden = true;
  done.innerHTML = `${icon('check', 28)}<h3 class="outcome"></h3><p></p>`;
  done.querySelector('h3').textContent = copy.thanks;
  done.querySelector('p').textContent = copy.saved;
  const change = document.createElement('button');
  change.className = 'textLink';
  change.type = 'button';
  change.textContent = copy.changeReply;
  change.addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    heading.focus({ preventScroll: true });
  });
  heading.tabIndex = -1;
  done.append(change);
  // The pass sits after the form, so a guest downloads it after the deadline locks the form.
  const pass = createPass(lang);
  replyFields.bind(form);

  const cred = { ...credential, version: undefined };
  const draft = replyDraft(tabStorage(), `${eventId}:${credential.id}`);
  const keepDraft = () => draft.save(replyFields.read(), cred.version);
  form.addEventListener('input', keepDraft);
  form.addEventListener('change', keepDraft);
  let closed = Boolean(party.deadlineClosed);

  function lockClosed(message) {
    closed = true;
    fields.disabled = true;
    submit.hidden = true;
    withdraw.hidden = true;
    change.hidden = true;
    if (message) status.textContent = message;
  }

  // The pass is for a party that comes, so it follows each save, load and withdrawal, as does the shortcut under the
  // card, which leads to the form or to the sent reply.
  const shortcut = document.querySelector('#guest [data-act="toReply"]');
  function showPass(reply) {
    const card = UI[lang].guestCard;
    if (shortcut) shortcut.lastChild.textContent = reply ? card.yourReply : card.toReply;
    done.querySelector('h3').textContent = reply && !reply.attending ? copy.thanksDeclined : copy.thanks;
    if (reply?.attending) pass.show(party.d, reply, party.name);
    else pass.hide();
  }

  function fill(reply) {
    cred.version = reply?.version;
    replyFields.fill(reply, party.defaultSeats);
    withdraw.hidden = closed || !reply;
    showPass(reply);
  }

  function finish(result, success) {
    if (result.status === 409) fill(result.data.reply);
    if (result.status === 404 || result.status === 410) {
      unavailable(result.message, result.status === 410 ? guestCopy.endedHeading : guestCopy.loadFailedHeading);
      return;
    }
    if (result.status === 403) {
      closeDeadline(result.message);
      return;
    }
    fields.disabled = false;
    status.textContent = result.ok ? success : result.message;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (fields.disabled) return;
    const { reply, errorMessage, focusTarget } = replyFields.validate(party.name);
    if (!reply) {
      status.textContent = errorMessage;
      focusTarget?.focus();
      return;
    }
    fields.disabled = true;
    status.textContent = guestCopy.sendingReply;
    const first = cred.version === undefined;
    const result = await client.savePartyReply(eventId, cred, reply);
    if (result.ok) {
      draft.clear();
      cred.version = result.data.version;
      withdraw.hidden = false;
      showPass(reply);
    }
    finish(result, first ? guestCopy.replySent : guestCopy.replyUpdated);
    if (result.ok) {
      form.hidden = true;
      openPanel(done);
    }
  });

  withdraw.addEventListener('click', async () => {
    if (fields.disabled || !window.confirm(guestCopy.withdrawConfirm)) return;
    fields.disabled = true;
    status.textContent = guestCopy.withdrawingReply;
    const result = await client.withdrawPartyReply(eventId, cred);
    if (result.ok) {
      draft.clear();
      fill(null);
    }
    finish(result, copy.withdrawn);
  });

  fill(party.reply);
  const kept = closed ? null : draft.load(cred.version);
  if (kept) {
    replyFields.fill(kept, party.defaultSeats);
    status.textContent = guestCopy.draftKept;
  }
  onDeadlineClosed(lockClosed);
  const page = document.createDocumentFragment();
  page.append(form, done, pass.element);
  return page;
}
