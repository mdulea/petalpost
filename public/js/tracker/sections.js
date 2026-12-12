// Tracker sections in page order. Each id names a section in both tracker pages. modes controls visibility,
// and ownerOnly hides the section from a co-host. init(page) binds controls once. show(view, page) renders
// the section after each tracker read. Tabs hide panels with no visible sections. check-site.js checks the
// correspondence between this list and the tracker pages.
import { section as coHosts } from './co-hosts.js';
import { section as countdowns } from './countdowns.js';
import { section as rsvpDeadline } from './deadline.js';
import { section as deleteInvitation } from './delete.js';
import { section as endInvitation } from './end.js';
import { section as guestList } from './guest-list.js';
import { section as invitationLink } from './invitation-link.js';
import { section as overview } from './overview.js';
import { section as reminders } from './reminders.js';
import { section as replies } from './replies.js';
import { section as seating } from './seating.js';
import { section as switchMode } from './switch-mode.js';
import { section as partyUpdate } from './update.js';
import { section as wishes } from './wishes.js';

/**
 * @type {{id: string, modes: string[], ownerOnly?: boolean, init?: (page: any) => void,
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
  wishes,
  switchMode,
  rsvpDeadline,
  coHosts,
  endInvitation,
  deleteInvitation,
];
