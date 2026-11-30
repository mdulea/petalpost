// Entry module of my-invitations.html and ro/invitatiile-mele.html. It lists the invitation drafts of the signed-in
// account from GET /api/account/drafts and its published invitations from GET /api/account/invitations as feed cards
// under three tabs: drafts; upcoming, which includes an invitation without a date; and past, whose event date is
// before today in Europe/Bucharest time. A draft card opens the draft in the editor at editor.html?draft=<id>, and its
// delete button deletes the draft after the host confirms. An invitation card opens the invitation's tracker at
// manage.html#<id>, which the account's session opens in any browser. A signed-out visitor goes to the sign-in page,
// which returns here.
import './icons.js';
import { createClient } from './api-client.js';
import { isPastEvent } from './countdown.js';
import { UI, categoryLabel, localeOf, normalizeLang, pagePath } from './i18n.js';
import { makeInviteData } from './invite.js';
import { mountInvites } from './mount.js';
import { leaveFor } from './site-header.js';
import { formatDate, getTemplate, renderInvite } from './templates.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = localeOf(lang);
const copy = UI[lang].myInvitations;
const client = createClient(fetch, { lang });
const status = document.getElementById('myInvitationsStatus');
const list = document.getElementById('myInvitationsList');
const tabs = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-tab]')]);
const lists = { drafts: [], upcoming: [], past: [] };
const EMPTY = { drafts: copy.noDrafts, upcoming: copy.noUpcoming, past: copy.noPast };

// The delete button of a draft card.
function deleteButton({ id, eventId }, title) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-ghost btn-small draft-delete';
  button.setAttribute('aria-label', copy.deleteDraft(title));
  button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg>';
  button.addEventListener('click', async () => {
    if (!window.confirm(eventId ? copy.deleteChangesConfirm : copy.deleteDraftConfirm)) return;
    button.disabled = true;
    const result = await client.deleteDraft(id);
    button.disabled = false;
    if (!result.ok) {
      status.textContent = result.message;
      return;
    }
    lists.drafts = lists.drafts.filter((draft) => draft.id !== id);
    showCounts();
    show('drafts');
    status.textContent = copy.draftDeleted;
  });
  return button;
}

// Titles come from drafts and published invitations, so every value enters the page as textContent.
function card(entry, tab) {
  const { id, t, d } = entry;
  const template = getTemplate(t, lang);
  const invite = makeInviteData(template, d, lang);
  const title = invite.title || copy.untitled;
  const li = document.createElement('li');
  li.className = 'feed-card';
  const mat = document.createElement('div');
  mat.className = 'feed-mat';
  const envelope = document.createElement('span');
  envelope.className = 'feed-envelope';
  envelope.setAttribute('aria-hidden', 'true');
  const art = document.createElement('div');
  art.className = 'feed-art';
  mat.append(envelope, art);
  mountInvites(art, renderInvite(template, invite, { decorative: true, locale }));
  const heading = document.createElement('h2');
  heading.className = 'feed-name';
  const link = document.createElement('a');
  link.className = 'feed-link';
  link.href = tab === 'drafts' ? `${pagePath('editor', lang)}?draft=${id}` : `${pagePath('manage', lang)}#${id}`;
  link.textContent = title;
  heading.append(link);
  const details = document.createElement('p');
  details.className = 'feed-occasion';
  const kind = tab === 'drafts' ? (entry.eventId ? copy.changes : copy.draft) : '';
  details.textContent = [
    categoryLabel(template.category, lang),
    invite.date ? formatDate(invite.date, locale) : '',
    kind,
  ]
    .filter(Boolean)
    .join(' · ');
  li.append(mat, heading, details);
  if (tab === 'drafts') li.append(deleteButton(entry, title));
  return li;
}

function show(tab) {
  for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
  list.replaceChildren(...lists[tab].map((entry) => card(entry, tab)));
  status.textContent = lists[tab].length ? '' : EMPTY[tab];
}

function showCounts() {
  for (const button of tabs) button.querySelector('[data-count]').textContent = `(${lists[button.dataset.tab].length})`;
}

for (const button of tabs) button.addEventListener('click', () => show(button.dataset.tab));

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
  showCounts();
  show('upcoming');
}
