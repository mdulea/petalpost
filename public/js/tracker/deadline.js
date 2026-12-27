// Sets, changes and clears the optional RSVP deadline of an invitation in the tracker.
import { isDeadlinePassed } from '../countdown.js';
import { UI } from '../i18n.js';
import { MODES } from '../invite.js';
import { formatDate } from '../templates.js';

function init({ client, cred, lang, runAction }) {
  const form = /** @type {HTMLFormElement} */ (document.getElementById('deadlineForm'));
  const clear = /** @type {HTMLButtonElement} */ (document.getElementById('clearDeadline'));
  const status = document.getElementById('deadlineStatus');
  const input = /** @type {HTMLInputElement} */ (document.getElementById('deadlineDate'));
  const words = UI[lang].deadline;

  const save = (value) =>
    runAction({
      controls: form.elements,
      setStatus: (text) => {
        status.textContent = text;
      },
      action: async () => {
        const result = await client.setDeadline(cred, value);
        return result.ok ? { ...result, message: result.data.deadline ? words.saved : words.cleared } : result;
      },
      reload: 'ok',
    });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    save(input.value || null);
  });
  clear.addEventListener('click', () => save(null));
}

// The deadline that the field last took from a loaded invitation.
let loaded = null;

// A reload that brings no new deadline, such as after the mode switch, leaves a date the host is typing.
function show({ d }, { lang, locale }) {
  const words = UI[lang].deadline;
  const summary = document.getElementById('deadlineSummary');
  const deadline = d?.deadline ?? '';
  if (!deadline) {
    summary.textContent = words.none;
  } else {
    const formatted = formatDate(deadline, locale);
    summary.textContent = isDeadlinePassed(deadline) ? words.closed(formatted) : words.open(formatted);
  }
  if (deadline !== loaded) /** @type {HTMLInputElement} */ (document.getElementById('deadlineDate')).value = deadline;
  loaded = deadline;
  document.getElementById('clearDeadline').hidden = !deadline;
}

export const section = { id: 'rsvpDeadline', modes: MODES, init, show };
