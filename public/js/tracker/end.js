import { UI } from '../i18n.js';
import { MODES } from '../invite.js';

const endButton = () => document.getElementById('endEvent');

function init({ client, cred, lang, runAction }) {
  const button = endButton();
  button.addEventListener('click', () => {
    if (!window.confirm(UI[lang].endInvitation.confirm)) return;
    return runAction({
      controls: [button],
      setStatus: (text) => {
        document.getElementById('endInvitationStatus').textContent = text;
      },
      action: () => client.endEvent(cred),
      reload: 'ok',
    });
  });
}

function show({ ended }, { lang }) {
  document.getElementById('endInvitationHint').textContent = ended
    ? UI[lang].endInvitation.ended
    : UI[lang].endInvitation.description;
  endButton().hidden = ended;
}

export const section = { id: 'endInvitation', modes: MODES, init, show };
