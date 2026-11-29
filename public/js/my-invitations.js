// Entry module of my-invitations.html and ro/invitatiile-mele.html. It lists the published invitations of the
// signed-in account from GET /api/account/invitations as feed cards under two tabs: upcoming, which includes an
// invitation without a date, and past, whose event date is before today in Europe/Bucharest time. Each card opens
// the invitation's tracker at manage.html#<id>, which the account's session opens in any browser. A signed-out
// visitor goes to the sign-in page, which returns here.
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
const status = document.getElementById('myInvitationsStatus');
const list = document.getElementById('myInvitationsList');
const tabs = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('[data-tab]')]);
const lists = { upcoming: [], past: [] };

// Titles come from published invitations, so every value enters the page as textContent.
function card({ id, t, d }) {
  const template = getTemplate(t, lang);
  const invite = makeInviteData(template, d, lang);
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
  link.href = `${pagePath('manage', lang)}#${id}`;
  link.textContent = invite.title || copy.untitled;
  heading.append(link);
  const details = document.createElement('p');
  details.className = 'feed-occasion';
  details.textContent = [categoryLabel(template.category, lang), invite.date ? formatDate(invite.date, locale) : '']
    .filter(Boolean)
    .join(' · ');
  li.append(mat, heading, details);
  return li;
}

function show(tab) {
  for (const button of tabs) button.setAttribute('aria-pressed', String(button.dataset.tab === tab));
  list.replaceChildren(...lists[tab].map(card));
  status.textContent = lists[tab].length ? '' : tab === 'upcoming' ? copy.noUpcoming : copy.noPast;
}

for (const button of tabs) button.addEventListener('click', () => show(button.dataset.tab));

status.textContent = copy.loading;
const result = await createClient(fetch, { lang }).loadInvitations();
if (result.status === 401) {
  leaveFor(pagePath('sign-in', lang));
} else if (!result.ok) {
  status.textContent = result.message;
} else {
  const now = new Date();
  for (const invitation of result.data.invitations) {
    lists[isPastEvent(invitation.d, now) ? 'past' : 'upcoming'].push(invitation);
  }
  for (const button of tabs) button.querySelector('[data-count]').textContent = `(${lists[button.dataset.tab].length})`;
  show('upcoming');
}
