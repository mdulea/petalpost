// The Overview tab's summary section: the reply totals, each counting from its previous value to the new one on a
// spring of stiffness 120 and damping 14, the progress ring filling to its share in 450ms, the newest replies and the
// quick actions. Share sends the invitation link, Download PNG saves the preview
// card, and in a guest list Write an update and Send reminders open the Messages tab at those sections.
// public/js/overview.js holds the rules of the totals, the ring and the recent replies.
import { UI } from '../i18n.js';
import { MODES, eventLink, slug } from '../invite.js';
import { animate, countUp } from '../motion.js';
import { recentReplies, replyProgress, replyTotals } from '../overview.js';
import { openTab } from './tabs.js';

// The circumference of the ring's circle of radius 52.
const RING = 2 * Math.PI * 52;

// The values shown before the current load, from which the totals roll and the ring sweeps.
let shownTotals = [];
let shownFraction = 0;
// The invitation title of the last load, which names the PNG file.
let title = '';

async function shareLink({ copy, cred, lang, setStatus }) {
  const url = eventLink(location.origin, cred.id, lang);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ url });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    setStatus(copy.eventLinkCopied);
  } catch {
    window.prompt(copy.copyPrompt, url);
  }
}

async function downloadPng(button, { lang, setStatus }) {
  const words = UI[lang].editor;
  if (typeof htmlToImage !== 'object') {
    setStatus(words.imageToolLoading);
    return;
  }
  button.disabled = true;
  setStatus(words.preparingImage);
  try {
    await document.fonts.ready;
    const card = /** @type {HTMLElement} */ (document.querySelector('#managePreview .invite'));
    const link = document.createElement('a');
    link.download = `${slug(title)}.png`;
    link.href = await htmlToImage.toPng(card, { pixelRatio: 1500 / card.offsetWidth });
    link.click();
    setStatus(words.downloaded);
  } catch {
    setStatus(words.downloadFailed);
  } finally {
    button.disabled = false;
  }
}

// Opens the Messages tab and moves the focus to the element with the id.
function openMessages(id) {
  openTab('messages');
  const target = document.getElementById(id);
  target.scrollIntoView({ block: 'start' });
  target.focus({ preventScroll: true });
}

function init(page) {
  document.getElementById('quickShare').addEventListener('click', () => shareLink(page));
  document
    .getElementById('quickPng')
    .addEventListener('click', (event) => downloadPng(/** @type {HTMLButtonElement} */ (event.currentTarget), page));
  document.getElementById('quickUpdate').addEventListener('click', () => openMessages('updateText'));
  document.getElementById('quickReminders').addEventListener('click', () => openMessages('h-reminders'));
}

// One reply of the recent list. Guest names and notes are untrusted text, so every value enters the page as
// textContent.
function recentItem(reply, { copy, formatTime }) {
  const item = document.createElement('li');
  item.className = `reply recent-reply ${reply.attending ? 'is-attending' : 'is-declined'}`;
  const name = document.createElement('strong');
  name.textContent = reply.name;
  const answer = document.createElement('span');
  answer.textContent = reply.attending ? copy.yesCount(reply.partySize) : copy.no;
  item.append(name, answer);
  if (reply.note) {
    const note = document.createElement('p');
    note.textContent = reply.note;
    item.append(note);
  }
  if (reply.updatedAt) {
    const time = document.createElement('span');
    time.textContent = formatTime(reply.updatedAt);
    item.append(time);
  }
  return item;
}

function showTotals(view, lang, animated) {
  const totals = replyTotals(view, lang);
  const counts = totals.map(() => document.createElement('strong'));
  const items = totals.map(([, label, kind], index) => {
    const item = document.createElement('li');
    item.className = `overview-total is-${kind}`;
    const text = document.createElement('span');
    text.textContent = label;
    item.append(counts[index], ' ', text);
    return item;
  });
  document.getElementById('overviewTotals').replaceChildren(...items);
  totals.forEach(([n], index) => {
    const from = !animated ? n : shownTotals.length === totals.length ? shownTotals[index] : 0;
    countUp(counts[index], from, n);
  });
  shownTotals = totals.map(([n]) => n);
}

function showRing(view, lang, animated) {
  const { fraction, label } = replyProgress(view, lang);
  const fill = document.getElementById('ringFill');
  const offset = (share) => RING * (1 - share);
  fill.style.strokeDasharray = String(RING);
  fill.style.strokeDashoffset = String(offset(fraction));
  document.getElementById('ringPercent').textContent = `${Math.round(fraction * 100)}%`;
  document.getElementById('ringLabel').textContent = label;
  if (animated && fraction !== shownFraction) {
    const timing = { duration: 450, easing: 'ease-out' };
    animate([fill], [{ strokeDashoffset: offset(shownFraction) }, { strokeDashoffset: offset(fraction) }], timing);
    animate([document.getElementById('ringCenter')], [{ opacity: 0 }, { opacity: 1 }], timing);
  }
  shownFraction = fraction;
}

function show(view, page) {
  title = view.invite.title;
  // A load behind another tab, such as after a write there, shows the new values without motion.
  const animated = !document.getElementById('panel-overview').hidden;
  showTotals(view, page.lang, animated);
  showRing(view, page.lang, animated);
  const recent = recentReplies(view);
  document.getElementById('recentReplies').replaceChildren(...recent.map((reply) => recentItem(reply, page)));
  document.getElementById('noRecentReplies').hidden = recent.length > 0;
  const guestList = view.mode === 'guestList';
  document.getElementById('quickUpdate').hidden = !guestList;
  document.getElementById('quickReminders').hidden = !guestList;
}

export const section = { id: 'overview', modes: MODES, init, show };
