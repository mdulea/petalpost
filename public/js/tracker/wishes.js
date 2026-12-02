// The Wishes tab lists private and shared wishes. Hosts can change visibility for the tree or for one wish.
import { UI } from '../i18n.js';
import { MODES } from '../invite.js';
import { renderWishes } from '../wishes.js';

let latestRead = 0;
const panel = () => document.getElementById('panel-wishes');
const controls = () => ({
  toggle: /** @type {HTMLInputElement} */ (document.getElementById('wishVisibility')),
  status: document.getElementById('hostWishStatus'),
  display: /** @type {HTMLElement} */ (document.querySelector('#trackerWishes .wish-display')),
});

function init(page) {
  const { client, cred, runAction } = page;
  const { toggle, display } = controls();
  panel().addEventListener('tracker:tab-open', () => void refresh(page));
  toggle.addEventListener('change', async () => {
    const visible = toggle.checked;
    const result = await runAction({
      controls: [toggle],
      action: async () => {
        const write = await client.setWishesVisible(cred, visible);
        if (write.status !== 410) await refresh(page);
        return write;
      },
      reload: 'none',
      afterUnlock: () => {
        if (display.hidden) toggle.disabled = true;
      },
    });
    if (result?.skipped) toggle.checked = !visible;
  });
}

async function refresh(page) {
  const { client, cred, lang, formatTime, runAction, isEnded } = page;
  const copy = UI[lang].wishes;
  const { toggle, status, display } = controls();
  const request = ++latestRead;
  const result = await client.loadHostWishes(cred);
  if (request !== latestRead || isEnded()) return;
  if (!result.ok) {
    status.textContent = result.message;
    toggle.disabled = true;
    display.hidden = true;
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
        action: async () => {
          const write = await client.setWishHidden(cred, wish.id, !wish.hidden);
          if (write.status !== 410) await refresh(page);
          if (document.activeElement === document.body) {
            /** @type {HTMLElement | null} */ (display.querySelector(`[data-wish-id="${wish.id}"]`))?.focus();
          }
          return write;
        },
        reload: 'none',
      }),
    );
    card.append(button);
  });
}

export const section = {
  id: 'trackerWishes',
  modes: MODES,
  init,
  show: (_view, page) => {
    if (!panel().hidden) return refresh(page);
  },
};
