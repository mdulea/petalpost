import './icons.js';
import { createClient } from './api-client.js';
import { notify } from './dialog.js';
import { accountDrafts, browserDrafts, moveBrowserDrafts, openAccountDraft } from './drafts.js';
import { initGuestView } from './guest-view.js';
import { initHostEditor } from './host-editor.js';
import { UI, localeOf, normalizeLang } from './i18n.js';
import { openInvite, storedInvite } from './invite.js';
import { SIGNED_IN_KEY } from './session.js';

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

async function accountEditor() {
  if (storage?.getItem(SIGNED_IN_KEY) !== '1') return null;
  const main = document.getElementById('main');
  main.inert = true;
  try {
    return await loadAccountEditor();
  } finally {
    main.inert = false;
  }
}

async function loadAccountEditor() {
  const client = createClient(fetch, { lang });
  await moveBrowserDrafts(client, storage);
  const opened = await openAccountDraft(client, location.search, lang);
  if (!opened) return null;
  const setAddress = (search) => history.replaceState(null, '', `${location.pathname}${search}`);
  const drafts = accountDrafts(client, {
    onAddress: setAddress,
    onFailed: (message) => {
      document.getElementById('status').textContent = UI[lang].studio.notSaved;
      notify(message);
    },
  });
  setAddress(drafts.returnAddress(opened.state));
  return { ...opened, drafts };
}

if (state.guest) initGuestView({ state, lang, locale });
else {
  const share = location.hash === '#share';
  if (share) history.replaceState(null, '', `${location.pathname}${location.search}`);
  const account = await accountEditor();
  if (account) initHostEditor({ ...account, share, lang });
  else initHostEditor({ state, share, drafts: browserDrafts(storage, lang), lang });

  await import('./language-banner.js');
}
