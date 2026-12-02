// Guests can leave a wish on a published invitation independently of the reply form.
import { UI } from './i18n.js';
import { SECRET_PATTERN, WISH_LIMITS, newId, newSecret } from './rsvp.js';
import { renderWishes } from './wishes.js';

// Stores a random quota token for this invitation in the browser's own storage.
async function browserToken(eventId) {
  const key = `petalpost.wishes.${eventId}`;
  const readOrCreate = () => {
    const saved = localStorage.getItem(key);
    if (saved && SECRET_PATTERN.test(saved)) return saved;
    const token = newSecret();
    localStorage.setItem(key, token);
    return token;
  };
  return navigator.locks ? navigator.locks.request(key, readOrCreate) : readOrCreate();
}

// Shows the form on active invitations, and the tree only when the server shares it.
export function showGuestWishes({ client, eventId, lang, locale }) {
  const copy = UI[lang].wishes;
  const panel = document.getElementById('guestWishes');
  const form = /** @type {HTMLFormElement} */ (document.getElementById('wishForm'));
  const name = /** @type {HTMLInputElement} */ (document.getElementById('wishName'));
  const text = /** @type {HTMLTextAreaElement} */ (document.getElementById('wishText'));
  const submit = /** @type {HTMLButtonElement} */ (form.querySelector('button'));
  const status = document.getElementById('guestWishStatus');
  const display = /** @type {HTMLElement} */ (panel.querySelector('.wish-display'));
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  let pending = newId();
  name.maxLength = WISH_LIMITS.name;
  text.maxLength = WISH_LIMITS.text;
  panel.hidden = false;

  async function load() {
    const result = await client.loadWishes(eventId);
    display.hidden = true;
    if (!result.ok) {
      // The form can still retry after a transient read failure.
      if (!status.textContent) status.textContent = result.message;
      return;
    }
    if (result.data.visible) {
      renderWishes(display, result.data.wishes, copy.empty, (iso) => date.format(new Date(iso)));
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    status.textContent = '';
    try {
      let browser;
      try {
        browser = await browserToken(eventId);
      } catch {
        status.textContent = copy.storage;
        return;
      }
      const result = await client.leaveWish(eventId, pending, { name: name.value, text: text.value, browser });
      if (result.ok || result.status === 409) pending = newId();
      status.textContent = result.ok ? copy.sent : result.message;
      if (result.ok) {
        form.reset();
        await load();
      }
    } finally {
      submit.disabled = false;
    }
  });
  void load();
}
