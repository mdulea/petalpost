import { UI } from '../i18n.js';
import { animate } from '../motion.js';
import { newId } from '../rsvp.js';
import { invalidTableFields, isSeatingPublished, makeTable, TABLE_LIMITS } from '../seating.js';

const setStatus = (message) => {
  document.getElementById('seatingStatus').textContent = message;
};

function field(labelText, control) {
  const container = document.createElement('div');
  container.className = 'field';
  const label = document.createElement('label');
  label.textContent = labelText;
  label.htmlFor = control.id;
  control.className = 'input';
  container.append(label, control);
  return container;
}

function validatedField(labelText, control, errorText) {
  const container = field(labelText, control);
  const error = document.createElement('p');
  error.className = 'field-error';
  error.id = `${control.id}-error`;
  error.setAttribute('role', 'alert');
  error.hidden = true;
  container.append(error);
  return {
    container,
    control,
    showError(invalid) {
      error.hidden = !invalid;
      error.textContent = invalid ? errorText : '';
      if (invalid) {
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', error.id);
      } else {
        control.removeAttribute('aria-invalid');
        control.removeAttribute('aria-describedby');
      }
    },
  };
}

function submitButton(text, primary = false) {
  const button = document.createElement('button');
  button.type = 'submit';
  button.className = `btn small${primary ? '' : ' outline'}`;
  button.textContent = text;
  return button;
}

const NEW_CAPACITY = 8;

function tableForm({ client, cred, lang, runAction }, table) {
  const words = UI[lang].seating;
  const form = document.createElement('form');
  form.noValidate = true;
  const name = document.createElement('input');
  name.id = `table-name-${table?.id ?? 'new'}`;
  name.required = true;
  name.value = table?.name ?? '';
  const capacity = document.createElement('input');
  capacity.id = `table-capacity-${table?.id ?? 'new'}`;
  capacity.type = 'number';
  capacity.min = '1';
  capacity.max = String(TABLE_LIMITS.capacity);
  capacity.required = true;
  capacity.defaultValue = String(table?.capacity ?? NEW_CAPACITY);
  const save = submitButton(table ? words.save : words.add, !table);
  const actions = document.createElement('div');
  actions.className = 'reply-actions';
  actions.append(save);
  const remove = submitButton(words.remove);
  remove.formNoValidate = true;
  if (table) actions.append(remove);
  form.setAttribute('aria-label', table?.name ?? words.add);
  const fields = {
    name: validatedField(words.name, name, words.invalidName(TABLE_LIMITS.name)),
    capacity: validatedField(words.capacity, capacity, words.invalidCapacity),
  };
  form.append(fields.name.container, fields.capacity.container, actions);

  function showErrors(invalid) {
    fields.name.showError(invalid.includes('name'));
    fields.capacity.showError(invalid.includes('capacity'));
    if (invalid.length) fields[invalid[0]].control.focus();
  }

  let pendingId = table?.id ?? newId();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const deleting = event.submitter === remove;
    if (deleting && !window.confirm(words.removeConfirm)) return;
    const entered = { name: name.value.replaceAll('\t', ' '), capacity: capacity.valueAsNumber };
    const invalid = deleting ? [] : invalidTableFields(entered);
    showErrors(invalid);
    if (invalid.length) {
      setStatus('');
      return;
    }
    await runAction({
      controls: form.elements,
      setStatus,
      action: () =>
        deleting
          ? client.removeTable(cred, pendingId, table.version)
          : client.saveTable(cred, pendingId, { ...makeTable(entered), version: table?.version }),
      reload: 'change',
      onResult: (result) => {
        if (result.ok && !table) {
          pendingId = newId();
          form.reset();
        }
      },
      afterUnlock: () => {
        (document.getElementById(name.id) ?? document.getElementById('table-name-new'))?.focus();
      },
    });
  });
  return form;
}

const PARTY_TYPE = 'application/x-petalpost-party';
const LANDING = [{ transform: 'scale(1.02)' }, { transform: 'none' }];

async function assign(page, controls, partyId, tableId, afterUnlock, report = setStatus) {
  const result = await page.runAction({
    controls,
    setStatus: report,
    action: () => page.client.assignParty(page.cred, partyId, tableId),
    reload: 'change',
    afterUnlock,
  });
  return Boolean(result?.ok);
}

function partyHandle(element, party) {
  element.draggable = true;
  element.classList.add('drag-handle');
  element.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData(PARTY_TYPE, party.id);
    event.dataTransfer.effectAllowed = 'move';
  });
}

export function tablePicker(party, tables, page, { prefix = 'party', report = setStatus } = {}) {
  const words = UI[page.lang].seating;
  const select = document.createElement('select');
  select.id = `${prefix}-table-${party.id}`;
  select.setAttribute('aria-label', `${words.picker} · ${party.name}`);
  select.add(new Option(words.unassigned, ''));
  for (const table of tables) select.add(new Option(table.name, table.id));
  select.value = tables.some((table) => table.id === party.tableId) ? party.tableId : '';
  select.addEventListener('change', () =>
    assign(
      page,
      [select],
      party.id,
      select.value || null,
      () => {
        document.getElementById(select.id)?.focus();
      },
      report,
    ),
  );
  const container = field(words.picker, select);

  container.firstElementChild.className = 'visually-hidden';
  return container;
}

const opened = new Set();

function disclosure(key, label, ...content) {
  const details = document.createElement('details');
  details.className = 'disclosure';
  details.open = opened.has(key);
  details.addEventListener('toggle', () => (details.open ? opened.add(key) : opened.delete(key)));
  const summary = document.createElement('summary');
  summary.className = 'textLink';
  summary.textContent = label;
  details.append(summary, ...content);
  return details;
}

function seatForm(table, waiting, page) {
  const words = UI[page.lang].seating;
  const form = document.createElement('form');
  form.noValidate = true;
  form.setAttribute('aria-label', `${words.seat} · ${table.name}`);
  const boxes = waiting.map((party) => {
    const label = document.createElement('label');
    label.className = 'check-line';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = party.id;
    label.append(box, `${party.name} · ${partyAnswer(party, page.lang)}`);
    form.append(label);
    return box;
  });
  form.append(submitButton(words.seatChosen));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const ids = boxes.filter((box) => box.checked).map((box) => box.value);
    if (!ids.length) return setStatus(words.chooseParty);
    return page.runAction({
      controls: form.elements,
      setStatus,

      action: async () => {
        let result;
        for (const id of ids) {
          result = await page.client.assignParty(page.cred, id, table.id);
          if (!result.ok) break;
        }
        return result;
      },
    });
  });
  return form;
}

let shownTables = null;

let published = false;

function init(page) {
  document.getElementById('addTable').append(tableForm(page));
  document.getElementById('printSeating').addEventListener('click', () => window.print());
  const { client, cred, runAction } = page;
  const button = document.getElementById('publishSeating');
  button.addEventListener('click', () =>
    runAction({
      controls: [button],
      setStatus,
      action: () => client.setSeatingPublished(cred, !published),
      reload: 'ok',
    }),
  );
}

function partyAnswer(party, lang) {
  const words = UI[lang].seating;
  return party.reply
    ? party.reply.attending
      ? words.partySeats(party.reply.partySize)
      : words.declined
    : UI[lang].guestList.noReply;
}

function show({ d, tables, parties }, page) {
  const words = UI[page.lang].seating;
  published = isSeatingPublished(d);
  document.getElementById('seatingSummary').textContent = published ? words.published : words.unpublished;
  document.getElementById('publishSeating').textContent = published ? words.unpublish : words.publish;
  const waiting = parties.filter((party) => !party.tableId && party.reply?.attending !== false);
  const rows = tables.map((table) => {
    const row = document.createElement('li');
    row.className = 'reply';
    const name = document.createElement('h3');
    name.textContent = table.name;
    const seats = document.createElement('p');
    seats.textContent = words.seats(table.filled, table.free);
    const seated = document.createElement('ul');
    seated.className = 'seated-parties';
    for (const party of parties.filter((party) => party.tableId === table.id)) {
      const item = document.createElement('li');
      item.textContent = `${party.name} · ${partyAnswer(party, page.lang)}`;
      seated.append(item);
    }
    row.append(name, seats, seated);
    if (table.over) {
      const over = document.createElement('strong');
      over.textContent = words.over(table.over);
      row.append(over);
    }
    if (waiting.length) row.append(disclosure(`seat-${table.id}`, words.seat, seatForm(table, waiting, page)));
    row.append(disclosure(`edit-${table.id}`, words.edit, tableForm(page, table)));
    dropTarget(row, table, page);
    return row;
  });
  document.getElementById('seatingTables').replaceChildren(...rows);

  const add = document.getElementById('addTable');
  if (tables.length !== shownTables) add.open = tables.length === 0;
  shownTables = tables.length;

  let note = words.firstTable;
  if (!parties.length) note = document.getElementById('noParties').textContent;
  else if (tables.length) note = words.unassignedCount(parties.filter((party) => !party.tableId).length);
  document.getElementById('seatingUnassigned').textContent = note;
  document.getElementById('seatingParties').replaceChildren(
    ...parties.map((party) => {
      const row = document.createElement('li');
      row.className = 'reply';
      const name = document.createElement('strong');
      name.textContent = party.name;
      if (tables.length) partyHandle(name, party);
      const answer = document.createElement('span');
      answer.textContent = partyAnswer(party, page.lang);
      row.append(name, answer, ...(tables.length ? [tablePicker(party, tables, page)] : []));
      return row;
    }),
  );
}

function dropTarget(row, table, page) {
  row.dataset.tableId = table.id;
  const carriesParty = (event) => event.dataTransfer.types.includes(PARTY_TYPE);
  row.addEventListener('dragover', (event) => {
    if (!carriesParty(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    row.classList.add('drop-target');
  });
  row.addEventListener('dragleave', (event) => {
    if (!row.contains(event.relatedTarget)) row.classList.remove('drop-target');
  });
  row.addEventListener('drop', async (event) => {
    if (!carriesParty(event)) return;
    event.preventDefault();
    row.classList.remove('drop-target');
    if (!(await assign(page, [], event.dataTransfer.getData(PARTY_TYPE), table.id))) return;
    const landed = document.querySelector(`#seatingTables > [data-table-id="${table.id}"]`);
    if (landed) animate([landed], LANDING, { duration: 240, easing: 'ease-out' });
  });
}

export const section = { id: 'seatingPlan', modes: ['guestList'], init, show };
