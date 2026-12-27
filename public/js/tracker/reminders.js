import { reminderMessage, whatsappUrl } from '../invite.js';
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

export function appendReminder(row, party, { cred }, words) {
  if (party.reply || party.revoked || !party.links) return;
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
