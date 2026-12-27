import { createApi } from '../server/api.js';
import { createEventPage } from '../server/event-page.js';
import { createBrevoSender } from '../server/mail.js';
import { connect } from '../server/postgres.js';

const db = connect(process.env.DATABASE_URL);

const production = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const api = createApi(db, {
  mailer: createBrevoSender(process.env),
  siteOrigin: production ? `https://${production}` : null,
});
const eventPage = createEventPage(db);
const isEventPage = (pathname) => pathname.startsWith('/e/') || pathname.startsWith('/ro/e/');
const handle = (request) => (isEventPage(new URL(request.url).pathname) ? eventPage(request) : api(request));

export default { fetch: handle };
