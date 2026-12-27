import { guessColumns, importBatches, importRows, parseCsv } from '../guest-import.js';
import { UI } from '../i18n.js';
import { PARTY_LIMITS } from '../rsvp.js';

const MAX_BYTES = 1024 * 1024;

const byId = (id) => document.getElementById(id);

export function closeEntry() {
  const entry = document.getElementById('entry');
  entry.open = false;
  byId('entrySummary').focus({ preventScroll: true });
}

function bindTabs() {
  const list = byId('addGuestsTabs');
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const open = (target) => {
    for (const tab of tabs) {
      const selected = tab === target;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      byId(tab.getAttribute('aria-controls')).hidden = !selected;
    }
    return target;
  };
  list.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const tab = event.target.closest('[role="tab"]');
    if (tab) open(tab);
  });
  list.addEventListener('keydown', (event) => {
    const at = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    const next = {
      ArrowRight: tabs[(at + 1) % tabs.length],
      ArrowLeft: tabs[(at - 1 + tabs.length) % tabs.length],
      Home: tabs[0],
      End: tabs[tabs.length - 1],
    }[event.key];
    if (!next) return;
    event.preventDefault();
    open(next).focus();
  });
}

export function initImport({ client, cred, lang, runAction }, setStatus, parties) {
  bindTabs();
  const words = UI[lang].guestImport;
  const languages = UI[lang].guestList.language;
  const file = document.getElementById('importFile');
  const drop = byId('importDrop');
  const preview = byId('importPreview');
  const header = document.getElementById('importHeader');
  const fields = {
    name: document.getElementById('importName'),
    seats: document.getElementById('importSeats'),
    lang: document.getElementById('importLang'),
  };
  const submit = document.getElementById('importSubmit');
  const cancel = byId('importCancel');

  let records = [];
  let batches = [];

  const columns = () => ({
    name: Number(fields.name.value),
    seats: Number(fields.seats.value),
    lang: Number(fields.lang.value),
  });

  function fillPickers(chosen) {
    const width = Math.max(...records.map((cells) => cells.length));
    const names = Array.from({ length: width }, (_, i) =>
      header.checked && records[0][i]?.trim() ? records[0][i].trim() : words.column(i + 1),
    );
    for (const [field, picker] of Object.entries(fields)) {
      const options = names.map((name, i) => new Option(name, String(i)));
      if (field !== 'name') options.unshift(new Option(words.notInFile, '-1'));
      picker.replaceChildren(...options);
      picker.value = String(chosen[field]);
    }
  }

  function check() {
    const ids = new Set(batches.flatMap((batch) => batch.entries.map((entry) => entry.id)));
    const existingCount = parties().filter((party) => !ids.has(party.id)).length;
    return importRows(records, columns(), { header: header.checked, lang, existingCount });
  }

  function render(result) {
    const body = byId('importRows');
    body.replaceChildren(
      ...result.rows.map(({ row, name, seats, lang: code, error }) => {
        const line = document.createElement('tr');
        const cell = (text) => {
          const td = document.createElement('td');
          td.textContent = text;
          line.append(td);
          return td;
        };
        cell(String(row));
        cell(name);
        if (error) {
          line.className = 'is-error';
          const message = words.errors[error];
          cell(typeof message === 'function' ? message(PARTY_LIMITS[error]) : message).colSpan = 2;
        } else {
          cell(String(seats));
          cell(languages[code]);
        }
        return line;
      }),
    );
    const skipped = result.rows.length - result.ready.length;
    byId('importSummary').textContent = [
      words.ready(result.ready.length),
      skipped ? words.skipped(skipped) : '',
      result.overLimit ? UI[lang].guestList.limit(PARTY_LIMITS.count) : '',
    ]
      .filter(Boolean)
      .join(' ');
    submit.textContent = words.submit(result.ready.length);
    submit.disabled = !result.ready.length || result.overLimit;
  }

  function update() {
    batches = [];
    const result = check();
    batches = importBatches(result.ready);
    render(result);
  }

  function clear() {
    records = [];
    batches = [];
    file.value = '';
    preview.hidden = true;
  }

  async function read(chosen) {
    if (!chosen) return;
    setStatus('');
    if (chosen.size > MAX_BYTES) return setStatus(words.tooBig);
    let text;
    try {
      text = await chosen.text();
    } catch {
      return setStatus(words.unreadable);
    }
    const parsed = parseCsv(text);
    if (!parsed.some((cells) => cells.some((cell) => cell.trim()))) {
      clear();
      return setStatus(words.empty);
    }
    records = parsed;
    fillPickers(guessColumns(records[0]));
    preview.hidden = false;
    update();
  }

  file.addEventListener('change', () => read(file.files[0]));
  drop.addEventListener('dragover', (event) => {
    event.preventDefault();
    drop.classList.add('is-over');
  });
  drop.addEventListener('dragleave', () => drop.classList.remove('is-over'));
  drop.addEventListener('drop', (event) => {
    event.preventDefault();
    drop.classList.remove('is-over');
    return read(event.dataTransfer.files[0]);
  });
  header.addEventListener('change', () => {
    fillPickers(columns());
    update();
  });
  for (const picker of Object.values(fields)) picker.addEventListener('change', update);
  cancel.addEventListener('click', clear);

  submit.addEventListener('click', () =>
    runAction({
      controls: [submit, cancel, file, header, ...Object.values(fields)],
      setStatus,
      action: async () => {
        let added = 0;
        for (const batch of batches) {
          const result = await client.addParties(cred, batch.entries, batch.defaultSeats, batch.lang);
          added += result.added ?? 0;
          if (!result.ok) {
            const retryable = result.status === 0 || result.status >= 500;
            return { ...result, message: [result.message, retryable ? words.retry : ''].filter(Boolean).join(' ') };
          }
        }
        clear();
        closeEntry();
        return { ok: true, message: words.added(added) };
      },
    }),
  );

  return () => {
    if (records.length) render(check());
  };
}
