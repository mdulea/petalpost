// The route list of server/api.js. Each route module exports routes: {pattern, methods} entries, where pattern
// matches the whole path and captures the ids, and methods maps an HTTP method to its action. A new module adds
// one entry here.
import { routes as account } from './account.js';
import { routes as accountSettings } from './account-settings.js';
import { routes as coHosts } from './co-hosts.js';
import { routes as drafts } from './drafts.js';
import { routes as events } from './events.js';
import { routes as parties } from './parties.js';
import { routes as replies } from './replies.js';
import { routes as retention } from './retention.js';
import { routes as seating } from './seating.js';
import { routes as stats } from './stats.js';
import { routes as wishes } from './wishes.js';

export const ROUTES = [
  account,
  accountSettings,
  coHosts,
  drafts,
  events,
  parties,
  replies,
  retention,
  seating,
  stats,
  wishes,
].flat();
