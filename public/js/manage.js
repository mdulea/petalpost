// Entry module of manage.html and ro/manage.html, the tracker of one published event. My invitations opens
// manage.html#<id>, and the session of the owning account is the only credential. The management link
// manage.html#<id>.<secret> of an invitation from before accounts claims it for the signed-in account once, and then
// the page continues at manage.html#<id>. A signed-out host goes to the sign-in page, and an unconfirmed one to the
// confirmation page, and both return here. The coordinator gates section initialization behind a loaded invitation,
// owns one serialized action runner, builds each party's links from the personal secret that the API returns, and
// stops all tracker work on any 410 ended response.
import './icons.js';
import { createClient } from './api-client.js';
import { UI, localeOf, normalizeLang, pagePath } from './i18n.js';
import { makeInviteData, modeOf, partyLinks } from './invite.js';
import { mountInvites } from './mount.js';
import { ID_PATTERN, readCredential } from './rsvp.js';
import { leaveFor } from './site-header.js';
import { getTemplate, renderInvite } from './templates.js';
import { createTrackerCoordinator } from './tracker/coordinator.js';
import { SECTIONS } from './tracker/sections.js';
import { initTabs, showTabs } from './tracker/tabs.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = lang === 'ro' ? localeOf('ro') : undefined;
const copy = UI[lang].manage;

const claim = readCredential(location.hash, '');
const cred = claim ? { id: claim.id } : ID_PATTERN.test(location.hash.slice(1)) ? { id: location.hash.slice(1) } : null;
const content = document.getElementById('manageContent');
const statusEl = document.getElementById('manageStatus');
let latestLoad = 0;

// A heading and message for a page that cannot show the event, such as after a failed load or a deletion.
function showOnly(heading, message) {
  document.getElementById('manageHeading').textContent = heading;
  document.title = `${heading} | Petalpost`;
  statusEl.textContent = message;
  content.hidden = true;
}

const coordinator = createTrackerCoordinator({
  load,
  onEnded() {
    showOnly(copy.endedHeading, `${copy.endedHeading}.`);
  },
});

// A 410 from any tracker request ends the view through the client lifecycle hook.
const client = createClient(fetch, {
  lang,
  onEnded: () => coordinator.markEnded(),
});

const setStatus = (text) => {
  if (!coordinator.isEnded()) statusEl.textContent = text;
};

const formatTime = (iso) =>
  new Date(iso).toLocaleString(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(lang === 'ro' ? { hour12: false } : {}),
  });

const page = {
  lang,
  locale,
  copy,
  client,
  cred,
  formatTime,
  setStatus,
  showOnly,
  load,
  runAction: coordinator.run,
  isEnded: coordinator.isEnded,
};

async function showEvent(data, request) {
  const template = getTemplate(data.t, lang);
  const invite = makeInviteData(template, data.d, lang);
  const mode = modeOf(data.d);
  const parties = data.parties?.map((party) => ({
    ...party,
    links: party.secret ? partyLinks(location.origin, cred.id, party) : null,
  }));
  if (request !== latestLoad || coordinator.isEnded()) return;
  const heading = invite.title || copy.defaultHeading;
  document.getElementById('manageHeading').textContent = heading;
  document.title = `${heading} | Petalpost`;
  content.hidden = false;
  mountInvites(document.getElementById('managePreview'), renderInvite(template, invite, { locale }));
  const view = { ...data, parties, invite, mode, loadId: request };
  await Promise.all(
    SECTIONS.map((section) => {
      const el = document.getElementById(section.id);
      el.hidden = !section.modes.includes(view.mode);
      if (!el.hidden) return section.show?.(view, page);
    }),
  );
  showTabs();
}

async function load() {
  if (coordinator.isEnded()) return;
  const request = ++latestLoad;
  statusEl.textContent = copy.loading;
  const result = await client.loadResponses(cred);
  if (coordinator.isEnded() || request !== latestLoad) return;
  if (result.status === 401) {
    leaveFor(pagePath('sign-in', lang));
  } else if (result.ok) {
    await showEvent(result.data, request);
    if (request === latestLoad && !coordinator.isEnded()) statusEl.textContent = '';
  } else if (result.status === 404) {
    showOnly(copy.missingHeading, result.message);
  } else if (content.hidden) {
    showOnly(copy.loadFailedHeading, result.message);
  } else {
    statusEl.textContent = result.message;
  }
}

// Claims the invitation of the management link, then drops the secret from the address. False when the page left
// for an account page or shows why the claim failed.
async function claimInvitation() {
  statusEl.textContent = copy.claiming;
  const result = await client.claimInvitation(claim);
  if (result.ok) {
    history.replaceState(null, '', `#${claim.id}`);
    return true;
  }
  if (result.status === 401) leaveFor(pagePath('sign-in', lang));
  else if (result.status === 403 && result.data?.verify) leaveFor(pagePath('verify-email', lang));
  else if (result.status === 403) showOnly(copy.claimFailedHeading, result.message);
  else if (result.status === 404) showOnly(copy.missingHeading, result.message);
  else if (result.status !== 410) showOnly(copy.loadFailedHeading, result.message);
  return false;
}

// Pasting another link after signing in can change only the fragment of this page.
window.addEventListener('hashchange', () => location.reload());

if (!cred) {
  showOnly(copy.incompleteHeading, copy.incompleteMessage);
} else if (!claim || (await claimInvitation())) {
  initTabs();
  SECTIONS.forEach((section) => section.init?.(page));
  load();
}
