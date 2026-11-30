// The sections of the tracker, the host's page for one published invitation, in page order. A section is
// {id, modes, init?, show?}. id names its <section> element in manage.html and ro/manage.html, and modes lists the
// invitation modes that show it; manage.js hides it in the other modes. Each section sits in one tab panel of the page,
// and tabs.js hides a tab whose sections are all hidden. init(page) binds its controls once, and show(view, page)
// fills it after each load. view is the management read {t, d, version, responses, totals} with the invitation data as
// invite, its mode as mode, and each active party's {personal, preview} links on party.links when the API returned its
// personal secret. page is {lang, locale, copy, client, cred, formatTime, setStatus, showOnly, load, runAction,
// isEnded}, where cred is {id} and runAction serializes tracker writes under one lock. A new section adds its module,
// one entry here and its element in both pages.
// tests/check-site.js fails when an entry and the elements disagree.
import { section as countdowns } from './countdowns.js';
import { section as rsvpDeadline } from './deadline.js';
import { section as deleteInvitation } from './delete.js';
import { section as guestList } from './guest-list.js';
import { section as invitationLink } from './invitation-link.js';
import { section as overview } from './overview.js';
import { section as reminders } from './reminders.js';
import { section as replies } from './replies.js';
import { section as seating } from './seating.js';
import { section as switchMode } from './switch-mode.js';
import { section as partyUpdate } from './update.js';

/**
 * @type {{id: string, modes: string[], init?: (page: any) => void,
 *   show?: (view: any, page: any) => void | Promise<void>}[]}
 */
export const SECTIONS = [
  overview,
  countdowns,
  replies,
  guestList,
  seating,
  partyUpdate,
  reminders,
  invitationLink,
  switchMode,
  rsvpDeadline,
  deleteInvitation,
];
