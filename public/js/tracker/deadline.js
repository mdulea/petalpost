import { isDeadlinePassed } from '../countdown.js';
import { UI } from '../i18n.js';
import { MODES } from '../invite.js';
import { formatDate } from '../templates.js';

function init({ client, cred, lang, runAction }) {
  const form = document.getElementById('deadlineForm');
  const clear = document.getElementById('clearDeadline');
  const status = document.getElementById('deadlineStatus');
  const input = document.getElementById('deadlineDate');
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

let loaded = null;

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
  if (deadline !== loaded) document.getElementById('deadlineDate').value = deadline;
  loaded = deadline;
  document.getElementById('clearDeadline').hidden = !deadline;
}

export const section = { id: 'rsvpDeadline', modes: MODES, init, show };
