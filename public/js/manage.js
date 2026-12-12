// Tracker for manage.html and ro/manage.html. The owner and co-hosts open #<id> with their account session.
// A co-host invite lets a confirmed account accept access. A legacy management link lets the signed-in account
// claim an invitation once. The tracker serializes mutations and stops after the API reports a 410.
import './icons.js';
import { createClient } from './api-client.js';
import { UI, localeOf, normalizeLang, pagePath } from './i18n.js';
import { makeInviteData, modeOf, partyLinks } from './invite.js';
import { mountInvites } from './mount.js';
import { ID_PATTERN, readCredential } from './rsvp.js';
import { leaveFor } from './site-header.js';
import { getTemplate, renderInvite } from './templates.js';
import { CO_HOST_LINK_PREFIX } from './tracker/co-hosts.js';
import { createTrackerCoordinator } from './tracker/coordinator.js';
import { SECTIONS } from './tracker/sections.js';
import { initTabs, showTabs } from './tracker/tabs.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = lang === 'ro' ? localeOf('ro') : undefined;
const copy = UI[lang].manage;

const claim = readCredential(location.hash, '');
const coHostInvite = readCredential(location.hash, CO_HOST_LINK_PREFIX);
const id = coHostInvite?.id ?? claim?.id ?? location.hash.slice(1);
const cred = ID_PATTERN.test(id) ? { id } : null;
const content = document.getElementById('manageContent');
const statusEl = document.getElementById('manageStatus');
const settingsNav = document.getElementById('settingsNav');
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
      el.hidden = !section.modes.includes(view.mode) || (section.ownerOnly && !view.isOwner);
      if (!el.hidden) return section.show?.(view, page);
    }),
  );
  for (const button of settingsNav.querySelectorAll('button')) {
    button.hidden = document.getElementById(button.getAttribute('aria-controls')).hidden;
  }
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

// Shows the signed-in account before it consumes a co-host invite.
async function showCoHostInvite() {
  const words = UI[lang].coHosts;
  showOnly(words.acceptHeading, copy.loading);
  const account = await client.loadAccount();
  if (account.status === 401) return leaveFor(pagePath('sign-in', lang));
  if (!account.ok) return setStatus(account.message);
  if (!account.data.verified) return leaveFor(pagePath('verify-email', lang));
  const actions = document.getElementById('coHostAcceptance');
  const button = /** @type {HTMLButtonElement} */ (document.getElementById('acceptCoHostInvite'));
  setStatus(words.acceptAs(account.data.email));
  actions.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    const result = await client.acceptCoHostInvite(coHostInvite.id, coHostInvite.secret);
    if (result.status === 401) return leaveFor(pagePath('sign-in', lang));
    if (result.data?.verify) return leaveFor(pagePath('verify-email', lang));
    if (!result.ok) {
      setStatus(result.message);
      button.disabled = result.status === 404 || result.status === 409;
      return;
    }
    history.replaceState(null, '', '#' + coHostInvite.id);
    actions.hidden = true;
    startTracker();
  });
}

// The desktop Settings navigation jumps to the same cards displayed in a single column on mobile.
function initSettingsNav() {
  for (const section of document.querySelectorAll('#panel-settings section')) {
    const heading = document.getElementById(section.getAttribute('aria-labelledby'));
    heading.tabIndex = -1;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = heading.textContent.trim();
    button.setAttribute('aria-controls', section.id);
    button.addEventListener('click', () => {
      heading.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    });
    settingsNav.append(button);
  }
}

function startTracker() {
  initTabs();
  initSettingsNav();
  SECTIONS.forEach((section) => section.init?.(page));
  return load();
}

// Pasting another link after signing in can change only the fragment of this page.
window.addEventListener('hashchange', () => location.reload());

if (!cred) {
  showOnly(copy.incompleteHeading, copy.incompleteMessage);
} else if (coHostInvite) {
  await showCoHostInvite();
} else if (!claim || (await claimInvitation())) {
  await startTracker();
}
