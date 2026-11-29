// The Vercel Function for every /api, /e and /ro/e path; vercel.json rewrites all three here. Account emails go
// through Brevo with BREVO_API_KEY, MAIL_FROM and MAIL_REPLY_TO from the environment.
import { createApi } from '../server/api.js';
import { createEventPage } from '../server/event-page.js';
import { createBrevoSender } from '../server/mail.js';
import { connect } from '../server/postgres.js';

const db = connect(process.env.DATABASE_URL);
// Vercel sets VERCEL_PROJECT_PRODUCTION_URL to the production domain, so the daily retention run links the site and
// not the deployment's own host.
const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const api = createApi(db, {
  mailer: createBrevoSender(process.env),
  siteOrigin: production ? `https://${production}` : null,
});
const eventPage = createEventPage(db);
const isEventPage = (pathname) => pathname.startsWith('/e/') || pathname.startsWith('/ro/e/');
const handle = (request) => (isEventPage(new URL(request.url).pathname) ? eventPage(request) : api(request));

export { handle as GET, handle as HEAD, handle as POST, handle as PUT, handle as DELETE };
