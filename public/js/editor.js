import './icons.js';
import { initGuestView } from './guest-view.js';
import { localeOf, normalizeLang } from './i18n.js';
import { openInvite, storedInvite } from './invite.js';

const lang = normalizeLang(document.documentElement.lang);
const locale = lang === 'ro' ? localeOf('ro') : undefined;

let storage;
try {
  storage = localStorage;
} catch {
  storage = null;
}

const state = openInvite({
  pathname: location.pathname,
  search: location.search,
  hash: location.hash,
  ...storedInvite(storage, lang),
  lang,
});

if (state.guest) initGuestView({ state, lang, locale });
else {
  const share = location.hash === '#share';
  if (share) history.replaceState(null, '', `${location.pathname}${location.search}`);
  const { startHostEditor } = await import('./start-host-editor.js');
  await startHostEditor({ state, storage, lang, share });
}
