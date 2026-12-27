import { UI } from '../i18n.js';
import { reminderMessage, whatsappUrl } from '../invite.js';
import { renderTotals } from './totals.js';

const opened = new Set();

function markReminderOpened(key) {
  opened.add(key);
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    return;
  }
}

function isReminderOpened(key) {
  try {
    return opened.has(key) || sessionStorage.getItem(key) === '1';
  } catch {
    return opened.has(key);
  }
}

function renderParty(party, { cred }, words) {
  const row = document.createElement('li');
  row.className = 'reply';
  const name = document.createElement('strong');
  name.textContent = party.name;
  row.append(name);
  if (party.revoked) {
    const status = document.createElement('span');
    status.textContent = words.revoked;
    row.append(status);
  } else if (party.links) {
    const link = document.createElement('a');
    link.className = 'textLink';
    link.href = whatsappUrl(reminderMessage(party, party.links.personal));
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = words.remind;
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    const key = `petalpost:reminder:${cred.id}:${party.id}`;
    if (isReminderOpened(key)) status.textContent = words.reminderUsed;
    link.addEventListener('click', () => {
      markReminderOpened(key);
      status.textContent = words.reminderUsed;
    });
    const actions = document.createElement('div');
    actions.className = 'reply-actions';
    actions.append(link, status);
    row.append(actions);
  }
  return row;
}

function show({ parties }, page) {
  const pending = parties.filter((party) => !party.reply);
  const words = UI[page.lang].guestList;
  const rows = pending.map((party) => renderParty(party, page, words));
  renderTotals(document.getElementById('reminderCount'), [[pending.length, words.pendingParties(pending.length)]]);
  document.getElementById('reminderList').replaceChildren(...rows);
}

export const section = { id: 'reminders', modes: ['guestList'], show };
