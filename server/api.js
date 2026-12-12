// The RSVP API: createApi(db) returns a handler from a Fetch API Request to a Response for every /api path.
// It owns routing, id checks and error mapping; the route modules in server/routes/ own the endpoints, and each
// module's header comment lists its endpoints and their contract. db has the Database shape of server/postgres.js.
// Bodies are JSON, every response has cache-control: no-store, and every error body is {error: message} with a
// message the page can show. Secrets arrive as Authorization: Bearer <secret>; the database keeps only their
// sha256 hex hashes, and no response or log line contains a secret, hash or SQL. Accept-Language picks only the
// error message language. Every request other than GET and HEAD whose Origin header is not the request's own origin,
// or its https form, gets a 403 before routing, so another site cannot make a browser write. mailer is the email
// sender of server/mail.js.
import { apiMessages, normalizeLang } from '../public/js/i18n.js';
import { UPDATE_NOTICE_LIMIT } from '../public/js/invite.js';
import { ID_PATTERN, PARTY_LIMITS, REPLY_LIMITS, WISH_LIMITS } from '../public/js/rsvp.js';
import { DAILY_EVENTS } from './invitations.js';
import { EVENT_RESPONSES } from './parties.js';
import { PASSWORD_LIMITS } from './passwords.js';
import { SIGN_UPS_PER_DAY } from './routes/account.js';
import { DRAFTS_LIMIT } from './routes/drafts.js';
import { ROUTES } from './routes/index.js';
import { json, Refusal } from './routes/shared.js';

const LIMITS = {
  wishes: WISH_LIMITS,
  replyNameLimit: REPLY_LIMITS.name,
  partySizeLimit: REPLY_LIMITS.partySize,
  replyNoteLimit: REPLY_LIMITS.note,
  replyAnswerLimit: REPLY_LIMITS.questionAnswer,
  dailyEvents: DAILY_EVENTS,
  eventResponses: EVENT_RESPONSES,
  partyNameLimit: PARTY_LIMITS.name,
  partySeatsLimit: PARTY_LIMITS.seats,
  eventParties: PARTY_LIMITS.count,
  updateNoticeLimit: UPDATE_NOTICE_LIMIT,
  passwordMin: PASSWORD_LIMITS.min,
  passwordMax: PASSWORD_LIMITS.max,
  signUpsPerDay: SIGN_UPS_PER_DAY,
  draftsLimit: DRAFTS_LIMIT,
};
const MESSAGES = {
  en: apiMessages('en', LIMITS),
  ro: apiMessages('ro', LIMITS),
};

/** @type {{send: (message: {to: string, subject: string, text: string}) => Promise<void>}} */
const NO_MAILER = {
  send: async () => {
    throw new Error('no mailer');
  },
};

const requestMessages = (request) => MESSAGES[normalizeLang(request.headers.get('accept-language') ?? 'en')];

const READS = ['GET', 'HEAD'];

// Whether the request reads, or writes from a page of its own origin.
function sameOrigin(request) {
  if (READS.includes(request.method)) return true;
  const url = new URL(request.url);
  return [url.origin, `https://${url.host}`].includes(request.headers.get('origin'));
}

// Each action gets {db, request, ids, dailyEvents, signUpsPerDay, mailer, now, siteOrigin}, where ids are the path
// captures, and returns the Response. Without a mailer, every email fails to send. siteOrigin is the origin that
// emails sent outside a page request link to, such as the inactivity warning; null takes the request's origin.
export function createApi(
  db,
  {
    dailyEvents = DAILY_EVENTS,
    signUpsPerDay = SIGN_UPS_PER_DAY,
    mailer = NO_MAILER,
    now = () => new Date(),
    siteOrigin = null,
  } = {},
) {
  return async function handle(request) {
    const { pathname } = new URL(request.url);
    const messages = requestMessages(request);
    try {
      if (!sameOrigin(request)) throw new Refusal(403, 'origin');
      const route = ROUTES.find((r) => r.pattern.test(pathname));
      if (!route) throw new Refusal(404, 'path');
      const action = route.methods[request.method];
      if (!action) throw new Refusal(405, 'method');
      const ids = pathname.match(route.pattern).slice(1);
      if (!ids.every((id) => ID_PATTERN.test(id))) throw new Refusal(400, 'id');
      return await action({ db, request, ids, dailyEvents, signUpsPerDay, mailer, now, siteOrigin });
    } catch (error) {
      if (error instanceof Refusal) return json(error.status, { error: messages[error.code], ...error.extra });
      console.error('rsvp storage error', error?.code ?? 'unknown');
      return json(503, { error: messages.storage });
    }
  };
}
