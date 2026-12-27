// Entrypoint for editor.html and ro/editor.html. Inspects whether the page opened in host-editor mode or guest-view
// mode and initializes only the matching module so guest visits skip host setup.
// A host whose browser holds SIGNED_IN_KEY edits the account's draft that the address names, or a new invitation,
// and every change goes to the account; any other host edits the draft in this browser's storage. A browser that
// became signed in without the sign-in page, such as through the email confirmation page, still holds its drafts, so
// the editor moves them to the account first.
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

// Reading localStorage throws when the browser blocks storage; null storage then keeps nothing.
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

// The state and draft store of a signed-in host, or null when the browser is signed out. The editor stays inert until
// the draft loads, so a change typed meanwhile is not lost under the loaded draft.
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
  // The account pages return a host who was about to share with #share, which the account's draft address drops.
  const share = location.hash === '#share';
  if (share) history.replaceState(null, '', `${location.pathname}${location.search}`);
  const account = await accountEditor();
  if (account) initHostEditor({ ...account, share, lang });
  else initHostEditor({ state, share, drafts: browserDrafts(storage, lang), lang });
  // After the editor drew itself, because the banner goes above its top bar.
  await import('./language-banner.js');
}
