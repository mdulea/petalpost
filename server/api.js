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

const NO_MAILER = {
  send: async () => {
    throw new Error('no mailer');
  },
};

const requestMessages = (request) => MESSAGES[normalizeLang(request.headers.get('accept-language') ?? 'en')];

const READS = ['GET', 'HEAD'];

function sameOrigin(request) {
  if (READS.includes(request.method)) return true;
  const url = new URL(request.url);
  return [url.origin, `https://${url.host}`].includes(request.headers.get('origin'));
}

export function createApi(
  db,
  {
    dailyEvents = DAILY_EVENTS,
    signUpsPerDay = SIGN_UPS_PER_DAY,
    mailer = undefined,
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
      return await action({
        db,
        request,
        ids,
        dailyEvents,
        signUpsPerDay,
        mailer: mailer ?? NO_MAILER,
        now,
        siteOrigin,
      });
    } catch (error) {
      if (error instanceof Refusal) return json(error.status, { error: messages[error.code], ...error.extra });
      console.error('rsvp storage error', error?.code ?? 'unknown');
      return json(503, { error: messages.storage });
    }
  };
}
