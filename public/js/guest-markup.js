// The markup of an invitation as a guest sees it: the sealed envelope, then the card beside the event details. The
// guest page, the previews and the downloaded invitation share it. No DOM access, so the Node checks import it.
import { PETALS, SPRIG, renderCard, renderEnvelope } from './envelope.js';
import { icon } from './glyphs.js';
import { UI, normalizeLang } from './i18n.js';
import { calendarEntries, guestRegistry, mapLink } from './invite.js';
import { displayDate, escapeHtml } from './templates.js';

const link = (href, text) =>
  `<a class="textLink" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;

// party is the name on a personal link, or empty. replies says whether a reply form or a note about replies follows,
// which the caller puts into the .guestReply element. Without it the details become a centered event program. calendar
// is the markup of the calendar action, by default a button with data-act="calendar".
/**
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ lang?: string, party?: string, replies?: boolean, canReply?: boolean, calendar?: string }} [options]
 */
export function guestMarkup(
  template,
  d,
  { lang = 'en', party = '', replies = true, canReply = replies, calendar } = {},
) {
  const code = normalizeLang(lang);
  const copy = UI[code].guestCard;
  const title = escapeHtml(d.title.trim() || UI[code].myInvitations.untitled);
  const dated = calendarEntries(d).length > 0;
  const map = mapLink(d);
  const place = [d.venue, d.address].filter(Boolean).join(', ');
  const parts = (d.subEvents ?? [])
    .map((part, i) => {
      const name = escapeHtml(part.name || UI[code].subEventReplies.untitled(i + 1));
      const facts = [displayDate(part, code), part.venue].filter(Boolean).join(' · ');
      // A part that holds only a name takes one line, without the space of the missing facts.
      return facts ? `<h3>${name}</h3><p>${escapeHtml(facts)}</p>` : `<h3 class="partName">${name}</h3>`;
    })
    .join('');
  const gifts = guestRegistry(d)
    .map(
      (gift) =>
        `<p>${link(gift.url, escapeHtml(gift.title || new URL(gift.url).hostname))} ${escapeHtml(gift.note)}</p>`,
    )
    .join('');
  const actions = [
    dated ? (calendar ?? `<button type="button" class="textLink" data-act="calendar">${copy.calendar}</button>`) : '',
    map ? link(map, copy.directions) : '',
  ].join('');
  return `
    <div class="welcome">
      ${PETALS}
      <div class="welcomeTitle">
        <p class="salutation">${party ? copy.salutation(escapeHtml(party)) : copy.invited}</p>
        <h1>${title}</h1>
        ${d.date ? `<p class="saveDate">${escapeHtml(displayDate({ date: d.date }, code))}</p>` : ''}
      </div>
      <button type="button" class="openEnvelope" data-act="unseal" aria-label="${copy.open}">${renderEnvelope(template, d, { filled: true })}</button>
      <button type="button" class="btn" data-act="unseal">${icon('open')}${copy.open}</button>
      <button type="button" class="skipOpening" data-act="skipOpening" hidden>${copy.skip}</button>
    </div>
    <div class="guestBody" hidden>
      <div class="guestArt"><div class="guestCard">
        ${renderCard(template, d.title)}
        <div class="guestButtons"><button type="button" class="textLink" data-act="seal">${icon('mail', 18)}${copy.envelope}</button>
        ${canReply ? `<button type="button" class="textLink" data-act="toReply">${icon('down', 17)}${copy.toReply}</button>` : ''}</div>
      </div></div>
      <div class="guestDetails${replies ? '' : ' eventOnly'}">
        ${replies ? '' : `<div class="eventHeading">${SPRIG}${escapeHtml(d.eyebrow)}</div>`}
        <h2 tabindex="-1" aria-level="1">${title}</h2>
        ${!replies && d.hosts ? `<p class="hosts">${escapeHtml(d.hosts)}</p>` : ''}
        ${d.message ? `<p>${escapeHtml(d.message)}</p>` : ''}
        ${d.date || d.time ? `<p class="meta">${icon('calendar')}${escapeHtml(displayDate(d, code))}</p>` : ''}
        ${place ? `<p class="meta">${icon('pin')}<span>${escapeHtml(place)}</span></p>` : ''}
        ${actions ? `<div class="row">${actions}</div>` : ''}
        ${parts}
        ${gifts ? `<div role="group" aria-label="${copy.registry}">${gifts}</div>` : ''}
        ${!replies && d.rsvp ? `<p class="replyNote">${escapeHtml(d.rsvp)}</p>` : ''}
        <div class="guestReply"></div>
      </div>
    </div>`;
}
