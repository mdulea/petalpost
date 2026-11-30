// The tracker section of a guest-list invitation's latest update. Uses validateUpdateNotice from invite.js, runs writes
// through page.runAction, and renders the WhatsApp queue synchronously from party.links for the audience the host
// picks.
import { AUDIENCES, audienceParties } from '../audiences.js';
import { UI } from '../i18n.js';
import { UPDATE_NOTICE_LIMIT, updateMessage, validateUpdateNotice, whatsappUrl } from '../invite.js';

// The update of the last load. A reload keeps text the host has typed since then.
let saved = '';
// The parties, update and language of the last load, so that picking an audience re-renders the queue without a load.
let lastLoad = null;

const text = () => /** @type {HTMLTextAreaElement} */ (document.getElementById('updateText'));
const pickedAudience = () =>
  /** @type {HTMLInputElement} */ (document.querySelector('#audiences input[name="audience"]:checked')).value;
const setStatus = (message) => {
  document.getElementById('updateStatus').textContent = message;
};

function init({ client, cred, lang, runAction }) {
  const words = UI[lang].partyUpdate;
  const form = /** @type {HTMLFormElement} */ (document.getElementById('updateForm'));
  const save = (updateNotice, done) =>
    runAction({
      controls: form.elements,
      setStatus,
      action: () => client.saveUpdate(cred, updateNotice),
      reload: 'ok',
      afterReload: () => setStatus(done),
    });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const checked = validateUpdateNotice(text().value);
    if (!checked.ok || checked.value === null) {
      setStatus(words.invalid(UPDATE_NOTICE_LIMIT));
      return;
    }
    return save(checked.value, words.saved);
  });
  document.getElementById('removeUpdate').addEventListener('click', () => {
    if (window.confirm(words.removeConfirm)) return save(null, words.removed);
  });
  document.getElementById('audiences').addEventListener('change', () => {
    if (lastLoad) renderQueue();
  });
}

function queueItem(party, updateNotice, words) {
  const row = document.createElement('li');
  row.className = 'reply';
  const name = document.createElement('strong');
  name.textContent = party.name;
  const language = document.createElement('span');
  language.textContent = words.language[party.lang];
  const whatsapp = document.createElement('a');
  whatsapp.className = 'btn btn-ghost btn-small';
  whatsapp.href = whatsappUrl(updateMessage(party, updateNotice, party.links.personal));
  whatsapp.target = '_blank';
  whatsapp.rel = 'noopener noreferrer';
  whatsapp.textContent = words.whatsapp;
  whatsapp.setAttribute('aria-label', `${words.whatsapp} · ${party.name}`);
  row.append(name, language, whatsapp);
  return row;
}

// Lists the parties of the picked audience with a WhatsApp link each, or nothing without a saved update.
function renderQueue() {
  const { parties, updateNotice, lang } = lastLoad;
  const words = UI[lang].guestList;
  const items = updateNotice
    ? audienceParties(parties, pickedAudience()).map((party) => queueItem(party, updateNotice, words))
    : [];
  document.getElementById('updateQueue').replaceChildren(...items);
  document.getElementById('noAudienceParties').hidden = !updateNotice || items.length > 0;
}

function show({ parties, updateNotice = '' }, { lang }) {
  if (text().value === saved) text().value = updateNotice;
  saved = updateNotice;
  lastLoad = { parties, updateNotice, lang };
  document.getElementById('removeUpdate').hidden = !updateNotice;
  document.getElementById('audiences').hidden = !updateNotice;
  for (const audience of AUDIENCES) {
    document.querySelector(`[data-audience-count="${audience}"]`).textContent =
      `(${audienceParties(parties, audience).length})`;
  }
  renderQueue();
}

export const section = { id: 'partyUpdate', modes: ['guestList'], init, show };
