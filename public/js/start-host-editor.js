import { createClient } from './api-client.js';
import { notify } from './dialog.js';
import { accountDrafts, browserDrafts, moveBrowserDrafts, openAccountDraft } from './drafts.js';
import { initHostEditor } from './host-editor.js';
import { UI } from './i18n.js';
import { SIGNED_IN_KEY } from './session.js';

async function accountEditor(storage, lang) {
  if (storage?.getItem(SIGNED_IN_KEY) !== '1') return null;
  const main = document.getElementById('main');
  main.inert = true;
  try {
    return await loadAccountEditor(storage, lang);
  } finally {
    main.inert = false;
  }
}

async function loadAccountEditor(storage, lang) {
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

export async function startHostEditor({ state, storage, lang, share }) {
  const account = await accountEditor(storage, lang);
  if (account) initHostEditor({ ...account, share, lang });
  else initHostEditor({ state, share, drafts: browserDrafts(storage, lang), lang });

  await import('./language-banner.js');
}
