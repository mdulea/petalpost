// Guests can leave a wish on a published invitation independently of the reply form.
import { UI } from './i18n.js';
import { SECRET_PATTERN, WISH_LIMITS, newId, newSecret } from './rsvp.js';
import { renderWishes } from './wishes.js';

// Stores a random quota token for this invitation. A read-write transaction serializes first use across tabs.
async function browserToken(eventId) {
  const db = await /** @type {Promise<IDBDatabase>} */ (
    new Promise((resolve, reject) => {
      const request = indexedDB.open('petalpost.wishes', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('invitations');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    })
  );
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('invitations', 'readwrite');
      const invitations = transaction.objectStore('invitations');
      const request = invitations.get(eventId);
      let token;
      request.onsuccess = () => {
        const saved = request.result;
        if (typeof saved === 'string' && SECRET_PATTERN.test(saved)) {
          token = saved;
        } else {
          token = newSecret();
          invitations.put(token, eventId);
        }
      };
      transaction.onabort = () => reject(transaction.error);
      transaction.oncomplete = () => resolve(token);
    });
  } finally {
    db.close();
  }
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
