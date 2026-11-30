// Shows the current reply mode and changes it when the host confirms.
import { UI } from '../i18n.js';
import { MODES } from '../invite.js';

function init({ lang, client, cred, runAction }) {
  const buttons = [modeButton('guestList'), modeButton('open')];
  const status = document.getElementById('switchModeStatus');
  const words = UI[lang].guestList;
  for (const [button, mode, confirmation] of [
    [buttons[0], 'guestList', words.switchConfirm],
    [buttons[1], 'open', words.switchToOpenConfirm],
  ]) {
    button.addEventListener('click', () => {
      if (!window.confirm(confirmation)) return;
      return runAction({
        controls: buttons,
        setStatus: (text) => {
          status.textContent = text;
        },
        action: () => client.switchMode(cred, mode),
        reload: 'ok',
      });
    });
  }
}

const modeButton = (mode) =>
  /** @type {HTMLButtonElement} */ (document.getElementById(mode === 'open' ? 'switchToOpen' : 'switchToGuestList'));

function show({ mode }, { lang }) {
  const guestList = mode === 'guestList';
  modeButton('guestList').hidden = guestList;
  modeButton('open').hidden = !guestList;
  const words = UI[lang].guestList;
  document.getElementById('modeSummary').textContent = guestList ? words.guestListCurrent : words.openCurrent;
}

export const section = { id: 'switchMode', modes: MODES, init, show };
