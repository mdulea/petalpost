// The Overview tab, from desktop screen 13: the stat cards, each counting from its previous value to the new one on a
// spring of stiffness 120 and damping 14, the days left before the event, the RSVP breakdown donut sweeping clockwise
// in 450ms, the newest replies with how long ago each came, and the quick actions. Share sends the invitation link,
// Download PNG saves the card, Edit invitation opens the invitation's draft in the editor, and in a guest list
// Write an update and Send reminders open the Messages tab at those sections. public/js/overview.js holds the rules of
// the stats, the breakdown and the recent replies.
import { cardFile, saveFile } from '../card.js';
import { countdown, eventStart } from '../countdown.js';
import { UI, pagePath } from '../i18n.js';
import { MODES, eventLink } from '../invite.js';
import { animate, countUp } from '../motion.js';
import { dashboardStats, recentReplies, replyBreakdown } from '../overview.js';
import { getTemplate } from '../templates.js';
import { openTab } from './tabs.js';

// The circumference of the donut's circle of radius 44, and the gap between its segments.
const RING = 2 * Math.PI * 44;
const GAP = 1.5;

// The values shown before the current load, from which the totals roll and the donut sweeps.
let shownTotals = [];
let shownBreakdown = '';
// The invitation and its template of the last load, for the PNG file.
let template;
let invite;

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
  button.disabled = true;
  setStatus(words.preparingImage);
  try {
    const file = await cardFile(template, invite, lang);
    saveFile(file, file.name);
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
  const edit = /** @type {HTMLAnchorElement} */ (document.getElementById('quickEdit'));
  edit.href = `${pagePath('editor', page.lang)}?event=${page.cred.id}`;
  /** @type {HTMLAnchorElement} */ (document.getElementById('quickOpen')).href = eventLink(
    location.origin,
    page.cred.id,
    page.lang,
  );
  document.getElementById('quickShare').addEventListener('click', () => shareLink(page));
  document
    .getElementById('quickPng')
    .addEventListener('click', (event) => downloadPng(/** @type {HTMLButtonElement} */ (event.currentTarget), page));
  document.getElementById('quickUpdate').addEventListener('click', () => openMessages('updateText'));
  document.getElementById('quickReminders').addEventListener('click', () => openMessages('h-reminders'));
}

// How long ago an ISO time was, such as 2m ago or 3h ago, in lang.
function ago(iso, lang, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  const format = new Intl.RelativeTimeFormat(lang, { style: 'narrow', numeric: 'always' });
  if (seconds < 3600) return format.format(-Math.max(1, Math.round(seconds / 60)), 'minute');
  if (seconds < 86400) return format.format(-Math.round(seconds / 3600), 'hour');
  return format.format(-Math.round(seconds / 86400), 'day');
}

// One reply of the recent list: a dot in the reply color, the name and the answer, the note in quotes and how long ago
// it came. Guest names and notes are untrusted text, so every value enters the page as textContent.
function recentItem(reply, { lang, formatTime }) {
  const words = UI[lang].overview;
  const item = document.createElement('li');
  item.className = `recent-reply ${reply.attending ? 'is-attending' : 'is-declined'}`;
  const line = document.createElement('p');
  line.className = 'recent-line';
  const name = document.createElement('strong');
  name.textContent = reply.name;
  const answer = document.createElement('span');
  answer.className = 'recent-answer';
  answer.textContent = reply.attending ? `${words.answerYes} (${reply.partySize})` : words.answerNo;
  line.append(name, ' ', answer);
  item.append(line);
  if (reply.note) {
    const note = document.createElement('p');
    note.className = 'recent-note';
    note.textContent = `“${reply.note}”`;
    item.append(note);
  }
  if (reply.updatedAt) {
    const time = document.createElement('time');
    time.className = 'recent-time';
    time.dateTime = reply.updatedAt;
    time.title = formatTime(reply.updatedAt);
    time.textContent = ago(reply.updatedAt, lang);
    item.append(time);
  }
  return item;
}

// The days left before the event, or the hours on its day, as a stat card without a rolling count.
function daysCard(view, lang) {
  const words = UI[lang].overview;
  const left = countdown(eventStart(view.invite), new Date());
  if (!view.invite.date) return { count: null, title: words.noDate, sub: '', kind: 'days' };
  if (!left) return { count: 0, title: words.daysLeft(0), sub: words.eventPassed, kind: 'days' };
  const title = left.unit === 'hours' ? words.hoursLeft(left.count) : words.daysLeft(left.count);
  return { count: left.count, title, sub: words.untilEvent, kind: 'days' };
}

function showTotals(view, lang, animated) {
  const stats = [...dashboardStats(view, lang), daysCard(view, lang)];
  const counts = stats.map(() => document.createElement('strong'));
  const items = stats.map(({ title, sub, kind }, index) => {
    const item = document.createElement('li');
    item.className = `overview-total is-${kind}`;
    const text = document.createElement('span');
    text.className = 'stat-text';
    const heading = document.createElement('span');
    heading.className = 'stat-title';
    heading.textContent = title;
    const small = document.createElement('span');
    small.className = 'stat-sub';
    small.textContent = sub;
    text.append(heading, ' ', small);
    item.append(counts[index], ' ', text);
    return item;
  });
  document.getElementById('overviewTotals').replaceChildren(...items);
  stats.forEach(({ count }, index) => {
    if (count === null) {
      counts[index].textContent = '–';
      return;
    }
    const from = !animated ? count : shownTotals.length === stats.length ? (shownTotals[index] ?? 0) : 0;
    countUp(counts[index], from, count);
  });
  shownTotals = stats.map(({ count }) => count);
}

// The donut draws a segment for each answer with a count, clockwise from the top with small gaps, and its legend.
function showBreakdown(view, lang, animated) {
  const { total, label, segments } = replyBreakdown(view, lang);
  const drawn = segments.filter((segment) => segment.count > 0);
  let start = 0;
  const circles = drawn.map(({ kind, count }) => {
    const length = (RING * count) / total;
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('class', `ring-segment is-${kind}`);
    for (const [name, value] of [
      ['cx', '60'],
      ['cy', '60'],
      ['r', '44'],
    ])
      circle.setAttribute(name, value);
    const visible = Math.max(0, length - (drawn.length > 1 ? GAP : 0));
    circle.style.strokeDasharray = `${visible} ${RING}`;
    circle.style.strokeDashoffset = String(-start);
    start += length;
    return { circle, visible };
  });
  document.getElementById('ringSegments').replaceChildren(...circles.map(({ circle }) => circle));
  document.getElementById('ringPercent').textContent = String(total);
  document.getElementById('ringLabel').textContent = label;
  const legend = segments.map(({ kind, label: text }) => {
    const item = document.createElement('li');
    item.className = `is-${kind}`;
    item.textContent = text;
    return item;
  });
  document.getElementById('breakdownLegend').replaceChildren(...legend);
  const key = JSON.stringify(segments.map(({ count }) => count));
  if (animated && key !== shownBreakdown) {
    const timing = { duration: 450, easing: 'ease-out' };
    for (const { circle, visible } of circles) {
      animate([circle], [{ strokeDasharray: `0 ${RING}` }, { strokeDasharray: `${visible} ${RING}` }], timing);
    }
    animate([document.getElementById('ringCenter')], [{ opacity: 0 }, { opacity: 1 }], timing);
  }
  shownBreakdown = key;
}

function show(view, page) {
  template = getTemplate(view.t, page.lang);
  invite = view.invite;
  // A load behind another tab, such as after a write there, shows the new values without motion.
  const animated = !document.getElementById('panel-overview').hidden;
  showTotals(view, page.lang, animated);
  showBreakdown(view, page.lang, animated);
  const recent = recentReplies(view);
  document.getElementById('recentReplies').replaceChildren(...recent.map((reply) => recentItem(reply, page)));
  document.getElementById('noRecentReplies').hidden = recent.length > 0;
  const guestList = view.mode === 'guestList';
  document.getElementById('quickUpdate').hidden = !guestList;
  document.getElementById('quickReminders').hidden = !guestList;
}

export const section = { id: 'overview', modes: MODES, init, show };
