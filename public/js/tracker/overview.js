import { createCounter } from '../api-client.js';
import { countdown, eventStart } from '../countdown.js';
import { copyLink } from '../editor-shared.js';
import { UI, localeOf, pagePath } from '../i18n.js';
import { MODES, eventLink, whatsappLink } from '../invite.js';
import { animate, countUp } from '../motion.js';
import { dashboardStats, recentReplies, replyBreakdown } from '../overview.js';
import { getTemplate } from '../templates.js';

const RING = 2 * Math.PI * 44;
const GAP = 1.5;

let shownTotals = [];
let shownBreakdown = '';

let template;
let invite;

function init({ cred, lang }) {
  const url = eventLink(location.origin, cred.id, lang);
  const { share, editor } = UI[lang];
  document.getElementById('homePreview').href = url;
  document.getElementById('homePreview').textContent = share.openLink;
  document.getElementById('homeWhatsapp').textContent = share.whatsapp;
  document.getElementById('homeCopy').textContent = share.copyLink;
  document.getElementById('shareEligibility').textContent = share.openNote;
  document.getElementById('homeCopy').addEventListener('click', () =>
    copyLink(url, editor.copyPrompt, () => {
      countAction('invitation_link_copy');
      document.getElementById('manageStatus').textContent = editor.eventLinkCopied;
    }),
  );
  const edit = document.getElementById('quickEdit');
  edit.href = `${pagePath('editor', lang)}?event=${cred.id}`;
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);
  document.getElementById('quickShare').addEventListener('click', async () => {
    const { openShareSheet } = await import('../share-sheet.js');
    openShareSheet({
      lang,
      invitation: () => ({ template, d: invite }),
      live: () => ({ url: eventLink(location.origin, cred.id, lang) }),
      countAction,
    });
  });
}

function ago(iso, lang, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (seconds < 60) return new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(0, 'second');

  const format = new Intl.RelativeTimeFormat(lang, { style: 'short', numeric: 'always' });
  if (seconds < 3600) return format.format(-Math.max(1, Math.round(seconds / 60)), 'minute');
  if (seconds < 86400) return format.format(-Math.round(seconds / 3600), 'hour');
  return format.format(-Math.round(seconds / 86400), 'day');
}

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
    text.append(heading, ...(sub ? [' ', small] : []));
    item.append(counts[index], ' ', text);
    return item;
  });
  document.getElementById('overviewTotals').replaceChildren(items[0]);
  document.getElementById('otherStats').replaceChildren(...items.slice(1));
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

function showBreakdown({ total, label, segments }, animated) {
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

  const { lang } = page;
  const listed = view.mode === 'guestList';
  const breakdown = replyBreakdown(view, lang);
  const { total, segments } = breakdown;
  const tab = document.getElementById('tab-guests');
  tab.dataset.guests ??= tab.textContent.trim();
  tab.textContent = listed ? tab.dataset.guests : document.getElementById('h-replies').textContent;
  document.getElementById('overview').hidden = !total && !view.responses.length;
  document.getElementById('openSharing').hidden = listed;
  document.getElementById('homeWhatsapp').href = whatsappLink(
    invite,
    localeOf(lang),
    eventLink(location.origin, page.cred.id, lang),
  );
  document.getElementById('partyTotals').hidden = !listed;
  document.getElementById('totals').hidden = listed;
  const counts = document.getElementById('partyCounts');
  if (listed && view.parties.length) {
    const words = UI[lang].guestList;
    const [yes, no, pending] = segments.map((segment) => segment.count);
    const filter = document.createElement('button');
    filter.type = 'button';
    filter.className = 'textLink';
    filter.id = 'pendingFilter';
    filter.textContent = pending + ' ' + words.pendingParties(pending);
    filter.addEventListener('click', () => {
      document.getElementById('partySearch').value = '';
      document.getElementById('partySubEvent').value = 'all';
      const radio = document.getElementById('pendingStatus');
      radio.click();
      radio.focus();
      document.getElementById('partyFilter').scrollIntoView({ block: 'center' });
    });
    counts.replaceChildren(words.coming(yes), ' · ', filter, ' · ', no + ' ' + words.declinedParties(no));
  } else counts.textContent = listed ? '' : segments.map((segment) => segment.label).join(' · ');
  const animated = !document.getElementById('panel-guests').hidden;
  showTotals(view, page.lang, animated);
  showBreakdown(breakdown, animated);
  const recent = recentReplies(view);
  document.getElementById('recentReplies').replaceChildren(...recent.map((reply) => recentItem(reply, page)));
  document.getElementById('noRecentReplies').hidden = recent.length > 0;
}

export const section = { id: 'overview', modes: MODES, init, show };
