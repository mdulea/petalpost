// The owner's Settings card lists co-hosts and pending invites. A new link remains in this page only.
import { UI, pagePath } from '../i18n.js';
import { MODES } from '../invite.js';

export const CO_HOST_LINK_PREFIX = 'co-host=';

const get = (id) => document.getElementById(id);
const share = () => get('coHostShare');
const link = () => /** @type {HTMLInputElement} */ (get('coHostLink'));
const setStatus = (text) => {
  get('coHostStatus').textContent = text;
};

function init({ client, cred, lang, runAction }) {
  const words = UI[lang].coHosts;
  const create = /** @type {HTMLButtonElement} */ (get('createCoHostInvite'));
  create.addEventListener('click', () =>
    runAction({
      controls: [create],
      setStatus,
      action: () => client.createCoHostInvite(cred),
      reload: 'ok',
      onResult(result) {
        if (!result.ok) return;
        const { id, token } = result.data;
        const url = new URL(pagePath('manage', lang), location.origin);
        url.hash = CO_HOST_LINK_PREFIX + cred.id + '.' + token;
        share().dataset.inviteId = id;
        share().hidden = false;
        link().value = url.href;
      },
    }),
  );

  get('copyCoHostLink').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link().value);
      setStatus(words.copied);
    } catch {
      link().select();
      setStatus(words.copyManually);
    }
  });
}

function row(text, buttonText, action, accessibleName = buttonText) {
  const item = document.createElement('li');
  const label = document.createElement('span');
  label.textContent = text;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn btn-ghost btn-small';
  button.textContent = buttonText;
  button.setAttribute('aria-label', accessibleName);
  button.addEventListener('click', () => action(button));
  item.append(label, button);
  return item;
}

async function show(_view, { client, cred, lang, formatTime, runAction }) {
  const result = await client.listCoHosts(cred);
  if (!result.ok) return setStatus(result.message);

  const words = UI[lang].coHosts;
  const { members, invites } = result.data;
  const mutate = (button, action) => runAction({ controls: [button], setStatus, action, reload: 'ok' });
  get('coHostMembers').replaceChildren(
    ...members.map(({ id, email }) =>
      row(
        email,
        words.remove,
        (button) => mutate(button, () => client.removeCoHost(cred, id)),
        words.removeMember(email),
      ),
    ),
  );
  get('coHostInvites').replaceChildren(
    ...invites.map(({ id, expiresAt }) =>
      row(words.pending(formatTime(expiresAt)), words.revoke, (button) =>
        mutate(button, () => client.revokeCoHostInvite(cred, id)),
      ),
    ),
  );
  get('coHostMembers').hidden = !members.length;
  get('coHostInvites').hidden = !invites.length;
  if (!invites.some(({ id }) => id === share().dataset.inviteId)) {
    share().hidden = true;
    link().value = '';
  }
}

export const section = { id: 'coHosts', modes: MODES, ownerOnly: true, init, show };
