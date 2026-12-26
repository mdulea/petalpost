// Entry module of my-invitations.html and ro/invitatiile-mele.html. It lists the invitation drafts of the signed-in
// account from GET /api/account/drafts and its published invitations from GET /api/account/invitations under three
// tabs: drafts; upcoming, which includes an invitation without a date; and past, whose event date is before today in
// Europe/Bucharest time. Each one opens in the editor, a published one also in its tracker at manage.html#<id>, and
// each can be duplicated as a new draft or, by its owner, deleted. A signed-out visitor goes to the sign-in page, which
// returns here.
import './icons.js';
import { createClient } from './api-client.js';
import { cardFile, paintCard, saveFile } from './card.js';
import { isPastEvent } from './countdown.js';
import { closeDialog, notify, openDialog } from './dialog.js';
import { renderCard } from './envelope.js';
import { icon } from './glyphs.js';
import { UI, normalizeLang, pagePath } from './i18n.js';
import { makeInviteData } from './invite.js';
import { newId } from './rsvp.js';
import { leaveFor } from './session.js';
import { displayDate, escapeHtml, getTemplate } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const copy = UI[lang].myInvitations;
const client = createClient(fetch, { lang });
const status = document.getElementById('myInvitationsStatus');
const empty = document.getElementById('myInvitationsEmpty');
const list = document.getElementById('myInvitationsList');
const tabs = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-tab]')]);
const lists = { drafts: [], upcoming: [], past: [] };
const EMPTY = { drafts: copy.noDrafts, upcoming: copy.noUpcoming, past: copy.noPast };

// The draft or the published invitation as the card shows it.
function detailsOf(entry) {
  const template = getTemplate(entry.t, lang);
  const invite = makeInviteData(template, entry.d, lang);
  return { template, invite, title: invite.title || copy.untitled };
}

const link = (href, name, text) => `<a class="textLink" href="${href}">${icon(name, 17)}${text}</a>`;
const tool = (act, name, text, label) =>
  `<button type="button" class="tool" data-act="${act}" title="${text}" aria-label="${escapeHtml(label)}">${icon(name)}</button>`;

function card(entry, tab) {
  const { template, invite, title } = detailsOf(entry);
  const draft = tab === 'drafts';
  const editor = `${pagePath('editor', lang)}?${draft ? 'draft' : 'event'}=${entry.id}`;
  const kind = draft ? (entry.eventId ? copy.changes : copy.draft) : entry.isOwner ? copy.published : copy.coHosted;
  const removeLabel = draft ? copy.deleteDraft(title) : copy.deleteInvitation(title);
  const li = document.createElement('li');
  li.className = 'project';
  li.dataset.id = entry.id;
  li.innerHTML = `<a href="${editor}" tabindex="-1" aria-hidden="true">${renderCard(template, title)}</a>
    <div class="projectInfo"><p class="kicker">${kind}</p>
      <h3><a href="${draft ? editor : `${pagePath('manage', lang)}#${entry.id}`}">${escapeHtml(title)}</a></h3>
      <p>${escapeHtml(displayDate(invite, lang, { short: true }))}</p>
      <div class="row">${link(editor, 'edit', copy.edit)}${
        draft
          ? `<button type="button" class="textLink" data-act="download">${icon('download', 17)}${copy.download}</button>`
          : link(`${pagePath('manage', lang)}#${entry.id}`, 'list', copy.guests)
      }</div></div>
    <div>${tool('duplicate', 'copy', copy.duplicate, `${copy.duplicate}: ${title}`)}${
      draft || entry.isOwner ? tool('delete', 'trash', copy.remove, removeLabel) : ''
    }</div>`;
  paintCard(li.querySelector('canvas'), template, invite, { resolution: 360, lang }).catch(() => {});
  return li;
}

function show(tab) {
  for (const button of tabs) {
    button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
    button.querySelector('[data-count]').textContent = `(${lists[button.dataset.tab].length})`;
  }
  list.replaceChildren(...lists[tab].map((entry) => card(entry, tab)));
  status.textContent = '';
  empty.hidden = lists[tab].length > 0;
  const first = Object.values(lists).every((entries) => !entries.length);
  empty.innerHTML = `${icon('mail', 42)}${first ? `<h2>${copy.emptyHeading}</h2>` : ''}<p>${EMPTY[tab]}</p>
    <a class="btn" href="${pagePath('templates', lang)}">${copy.browse}</a>`;
}

function openTab() {
  return tabs.find((button) => button.getAttribute('aria-pressed') === 'true').dataset.tab;
}

// Asks before it deletes the draft or the invitation.
function confirmDelete(entry, tab) {
  const draft = tab === 'drafts';
  const text = draft
    ? entry.eventId
      ? copy.deleteChangesConfirm
      : copy.deleteDraftConfirm
    : copy.deleteInvitationConfirm;
  const modal = openDialog(
    `<h2>${copy.deleteHeading}</h2><p>${text}</p>
    <button type="button" class="btn" id="confirmDelete">${copy.remove}</button>
    <button type="button" class="btn outline" data-act="close">${copy.cancel}</button>`,
    '',
    copy.deleteHeading,
  );
  const button = /** @type {HTMLButtonElement} */ (modal.querySelector('#confirmDelete'));
  button.addEventListener('click', async () => {
    button.disabled = true;
    const result = draft ? await client.deleteDraft(entry.id) : await client.deleteEvent({ id: entry.id });
    closeDialog();
    if (!result.ok) {
      status.textContent = result.message;
      return;
    }
    lists[tab] = lists[tab].filter((other) => other.id !== entry.id);
    // The account's draft of changes to a deleted invitation goes with it.
    if (!draft) lists.drafts = lists.drafts.filter((other) => other.eventId !== entry.id);
    show(tab);
    notify(draft ? copy.draftDeleted : copy.invitationDeleted);
  });
}

async function duplicate(entry) {
  const { template, invite } = detailsOf(entry);
  const id = newId();
  const record = { t: template.id, d: invite };
  const result = await client.saveDraft(id, record);
  if (!result.ok) {
    status.textContent = result.message;
    return;
  }
  lists.drafts.unshift({ id, ...record, eventId: null, updatedAt: result.data.updatedAt });
  show('drafts');
  notify(copy.duplicated);
}

for (const button of tabs) button.addEventListener('click', () => show(button.dataset.tab));
list.addEventListener('click', async (e) => {
  const button = /** @type {HTMLButtonElement} */ (/** @type {Element} */ (e.target).closest('[data-act]'));
  if (!button) return;
  const tab = openTab();
  const { id } = /** @type {HTMLElement} */ (button.closest('.project')).dataset;
  const entry = lists[tab].find((other) => other.id === id);
  if (button.dataset.act === 'delete') {
    confirmDelete(entry, tab);
    return;
  }
  button.disabled = true;
  try {
    if (button.dataset.act === 'duplicate') await duplicate(entry);
    else {
      const { template, invite } = detailsOf(entry);
      const file = await cardFile(template, invite, lang);
      saveFile(file, file.name);
    }
  } catch {
    notify(UI[lang].editor.downloadFailed);
  } finally {
    button.disabled = false;
  }
});

status.textContent = copy.loading;
const [invitations, drafts] = await Promise.all([client.loadInvitations(), client.loadDrafts()]);
const failed = [invitations, drafts].find((result) => !result.ok);
if (failed?.status === 401) {
  leaveFor(pagePath('sign-in', lang));
} else if (failed) {
  status.textContent = failed.message;
} else {
  const now = new Date();
  for (const invitation of invitations.data.invitations) {
    lists[isPastEvent(invitation.d, now) ? 'past' : 'upcoming'].push(invitation);
  }
  lists.drafts = drafts.data.drafts;
  show('upcoming');
}
