import { normalizeLang } from '../../public/js/i18n.js';
import { BEACON_ACTIONS } from '../../public/js/rsvp.js';
import { addCount, json, readBody, Refusal } from './shared.js';

export const routes = [{ pattern: /^\/api\/stats$/, methods: { POST: countBeacon } }];

async function countBeacon({ db, request }) {
  const { action, lang } = await readBody(request);
  if (!BEACON_ACTIONS.includes(action) || normalizeLang(lang) !== lang) throw new Refusal(400, 'body');
  await addCount(db, action, lang);
  return json(204, null);
}
