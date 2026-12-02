// The Wishes tab lists private and shared wishes. Hosts can change visibility for the tree or for one wish.
import { UI } from '../i18n.js';
import { MODES } from '../invite.js';
import { renderWishes } from '../wishes.js';

const controls = () => ({
  toggle: /** @type {HTMLInputElement} */ (document.getElementById('wishVisibility')),
  status: document.getElementById('hostWishStatus'),
  display: /** @type {HTMLElement} */ (document.querySelector('#trackerWishes .wish-display')),
});

function init({ client, cred, lang, runAction }) {
  const copy = UI[lang].wishes;
  const { toggle, status } = controls();
  toggle.addEventListener('change', async () => {
    const visible = toggle.checked;
    const result = await runAction({
      controls: [toggle],
      action: () => client.setWishesVisible(cred, visible),
      setStatus: (text) => (status.textContent = text),
      reload: 'none',
    });
    if (!result?.ok) toggle.checked = !visible;
    else status.textContent = visible ? copy.shared : copy.private;
  });
}

async function show(_view, { client, cred, lang, formatTime, runAction }) {
  const copy = UI[lang].wishes;
  const { toggle, status, display } = controls();
  const result = await client.loadHostWishes(cred);
  if (!result.ok) {
    status.textContent = result.message;
    return;
  }
  toggle.checked = result.data.visible;
  toggle.disabled = false;
  status.textContent = result.data.visible ? copy.shared : copy.private;
  renderWishes(display, result.data.wishes, copy.empty, formatTime, (card, wish) => {
    const button = document.createElement('button');
    button.className = 'btn btn-ghost btn-small';
    button.type = 'button';
    button.textContent = wish.hidden ? copy.show : copy.hide;
    button.setAttribute('aria-label', wish.hidden ? copy.showFrom(wish.name) : copy.hideFrom(wish.name));
    button.dataset.wishId = wish.id;
    button.addEventListener('click', () =>
      runAction({
        controls: [button],
        setStatus: (text) => (status.textContent = text),
        action: () => client.setWishHidden(cred, wish.id, !wish.hidden),
        reload: 'ok',
        afterReload: () => {
          if (document.activeElement === document.body) {
            /** @type {HTMLElement | null} */ (display.querySelector(`[data-wish-id="${wish.id}"]`))?.focus();
          }
        },
      }),
    );
    card.append(button);
  });
}

export const section = { id: 'trackerWishes', modes: MODES, init, show };
