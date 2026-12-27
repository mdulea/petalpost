import { guestListCsv, guestListCsvName, repliesCsv, repliesCsvName } from '../csv.js';
import {
  normalizePartySearch,
  recentParties,
  PARTY_FILTERS,
  partyReplyKind,
  partyMatches,
  partySubEventTally,
  validPartyName,
} from '../guest-list.js';
import { UI } from '../i18n.js';
import { menuLabels, personalMessage, questionLabels, subEventLabels, whatsappUrl } from '../invite.js';
import { staggerInto } from '../motion.js';
import { createMealFields, createReplyFields } from '../reply-fields.js';
import { appendReminder } from './reminders.js';
import { tablePicker } from './seating.js';
import { orderedReplies, replyTotals } from '../overview.js';
import { mealLine, questionLines } from '../reply-format.js';
import { PARTY_LIMITS, partyStatus } from '../rsvp.js';
import { applyBatchResult, prepareBatch } from './batch-parties.js';
import { downloadCsv } from './download.js';
import { closeEntry, initImport } from './guest-import.js';
import { answerList, answerTotals, mealTotals } from './reply-summary.js';
import { renderTotals } from './totals.js';

let loadedReplies = [];
let matching = (count) => String(count);
let loadedParties = [];
let loadedLabels = [];
let loadedMenu = [];
let loadedQuestions = [];
let rows = [];
let refreshImport = () => {};

function textSpan(text) {
  const span = document.createElement('span');
  span.textContent = text;
  return span;
}

const setStatus = (message) => {
  document.getElementById('partyStatus').textContent = message;
};

function filterRows(slide = false) {
  const search = document.getElementById('partySearch');
  const status = document.querySelector('#partyFilter input:checked');
  const subEvent = document.getElementById('partySubEvent');
  const query = normalizePartySearch(search.value);
  const tops = new Map(
    slide ? rows.filter(({ row }) => !row.hidden).map(({ row }) => [row, row.getBoundingClientRect().top]) : [],
  );
  for (const { party, row } of rows) row.hidden = !partyMatches(party, query, status.value, subEvent.value);
  for (const filter of PARTY_FILTERS) {
    const count = loadedParties.filter((party) => partyMatches(party, query, filter, subEvent.value)).length;
    document.querySelector(`#partyFilter [data-count="${filter}"]`).textContent = String(count);
  }
  const shown = rows.filter(({ row }) => !row.hidden).map(({ row }) => row);
  document.getElementById('matched').textContent = rows.length ? matching(shown.length) : '';
  document.getElementById('noParties').hidden = rows.length > 0;
  document.getElementById('noMatchingParties').hidden = rows.length === 0 || shown.length > 0;
  if (slide) staggerInto(shown, tops);
}

function init(page) {
  const { client, cred, lang, load, runAction } = page;
  const form = document.getElementById('addParty');
  document.getElementById('refreshParties').addEventListener('click', load);
  for (const id of ['partySearch', 'partyFilter', 'partySubEvent']) {
    document.getElementById(id).addEventListener(id === 'partySearch' ? 'input' : 'change', () => filterRows(true));
  }
  document.getElementById('downloadGuestList').addEventListener('click', () => {
    downloadCsv(
      guestListCsv(loadedParties, lang, loadedLabels, loadedMenu, loadedQuestions),
      guestListCsvName(lang, new Date()),
    );
  });

  const words = UI[lang].guestList;
  matching = words.matching;
  document.getElementById('personalHint').textContent = UI[lang].share.guestListNote;
  document.getElementById('pendingStatus').addEventListener('click', () => filterRows());
  document.getElementById('partySort').addEventListener('change', sortRows);
  document.getElementById('partyRepliesCsv').addEventListener('click', () => {
    downloadCsv(
      repliesCsv(loadedReplies, lang, loadedLabels, loadedMenu, loadedQuestions),
      repliesCsvName(lang, new Date()),
    );
  });
  refreshImport = initImport(page, setStatus, () => loadedParties);
  const namesInput = document.getElementById('partyName');
  const seats = document.getElementById('defaultSeats');
  const language = document.getElementById('partyLang');
  seats.max = String(PARTY_LIMITS.seats);

  let retry = null;
  let batchState = { locked: false, reset: false, remainingText: '' };

  function syncBatchForm() {
    namesInput.readOnly = seats.readOnly = batchState.locked;
    language.disabled = batchState.locked;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const prepared = prepareBatch(retry, {
      text: namesInput.value,
      defaultSeats: seats.valueAsNumber,
      lang: language.value,
      existingCount: loadedParties.length,
    });
    if (!prepared.ok) {
      setStatus(
        prepared.error === 'invalidName' ? words.invalidName(PARTY_LIMITS.name) : words.limit(PARTY_LIMITS.count),
      );
      return;
    }
    const { batch } = prepared;
    await runAction({
      controls: form.elements,
      setStatus,
      action: async () => {
        const result = await client.addParties(cred, batch.entries, batch.defaultSeats, batch.lang);
        const next = applyBatchResult(batch, result);
        retry = next.retry;
        batchState = next;
        if (next.reset) {
          form.reset();
          closeEntry();
          return result;
        }
        namesInput.value = next.remainingText;
        const message = [result.message, next.partial ? words.partial : '', next.retryable ? words.retryPaste : '']
          .filter(Boolean)
          .join(' ');
        return { ...result, message };
      },
      afterUnlock: syncBatchForm,
    });
  });
}

function button(label, click) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'textLink';
  element.textContent = label;
  element.addEventListener('click', () => click(element));
  return element;
}

function subEventChoice(labels, checked, { legend, submit, lang, runAction }, save) {
  const copy = UI[lang].subEventReplies;
  const form = document.createElement('form');
  form.noValidate = true;
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'sub-event-answer';
  const title = document.createElement('legend');
  title.className = 'field-label';
  title.textContent = legend;
  const choices = document.createElement('div');
  choices.className = 'row decisions';
  const boxes = labels.map(({ id, name }) => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = id;
    box.checked = checked.includes(id);
    label.append(box, name);
    choices.append(label);
    return box;
  });
  const submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'textLink';
  submitBtn.textContent = submit;
  fieldset.append(title, choices, submitBtn);
  form.append(fieldset);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const ids = boxes.filter((box) => box.checked).map((box) => box.value);
    if (!ids.length) return setStatus(copy.chooseOne);
    return runAction({ controls: form.elements, setStatus, action: () => save(ids) });
  });
  return form;
}

function seatEditor(party, { client, cred, lang, runAction }, menu, words) {
  const form = document.createElement('form');
  form.noValidate = true;
  const row = document.createElement('div');
  row.className = 'copy-row';
  const input = document.createElement('input');
  input.className = 'input';
  input.type = 'number';
  input.name = 'partySize';
  input.min = '0';
  input.max = String(PARTY_LIMITS.seats);
  input.value = String(party.reply?.partySize ?? party.defaultSeats);
  input.setAttribute('aria-label', `${words.seatsLabel} · ${party.name}`);
  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'textLink';
  save.textContent = words.saveSeats;
  row.append(input, save);
  const meals = menu.length
    ? createMealFields(menu, { prefix: `seatMeals-${party.id}`, limit: PARTY_LIMITS.seats, lang })
    : null;
  const sync = () => {
    if (!meals) return;
    meals.setTotal(input.valueAsNumber);
    meals.element.disabled = !(input.valueAsNumber > 0);
  };
  if (meals) {
    form.append(meals.element);
    input.addEventListener('input', sync);
    sync();
    meals.fill(party.reply);
  }
  form.append(row);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    return runAction({
      controls: form.elements,
      setStatus,
      action: async () => {
        const result = await client.setPartySeats(cred, party.id, {
          partySize: input.valueAsNumber,
          meals: meals?.read(),
          version: party.reply?.version,
        });
        return result.ok ? { ...result, message: words.seatsSaved } : result;
      },
      afterUnlock: sync,
    });
  });
  return form;
}

function buildHostReplyForm(party, { client, cred, lang, runAction }, labels, menu, questions, words) {
  const form = document.createElement('form');
  form.hidden = true;
  form.autocomplete = 'off';
  form.noValidate = true;
  const replyFields = createReplyFields({
    lang,
    limit: PARTY_LIMITS.seats,
    subEvents: labels,
    menu,
    questions,
    prefix: `host-${party.id}`,
    answerPrefix: `hostAnswer-${party.id}`,
    mealPrefix: `hostMeals-${party.id}`,
    ids: {
      yes: `hostYes-${party.id}`,
      no: `hostNo-${party.id}`,
      seats: `hostSeats-${party.id}`,
      note: `hostNote-${party.id}`,
    },
    copy: {
      attending: words.attending,
      yes: words.yes,
      no: words.no,
      seats: words.seats,
      note: words.note,
    },
  });
  const actions = document.createElement('div');
  actions.className = 'reply-actions';
  const submit = document.createElement('button');
  submit.className = 'btn small';
  submit.type = 'submit';
  submit.textContent = words.saveReply;
  const cancel = document.createElement('button');
  cancel.className = 'textLink';
  cancel.type = 'button';
  cancel.textContent = words.cancel;
  actions.append(submit, cancel);
  form.append(replyFields.fragment, actions);
  replyFields.bind(form);
  replyFields.fill(party.reply, party.defaultSeats);

  cancel.addEventListener('click', () => {
    form.hidden = true;
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const { reply, errorMessage, focusTarget } = replyFields.validate(party.name);
    if (!reply) {
      setStatus(errorMessage);
      focusTarget?.focus();
      return;
    }
    return runAction({
      controls: form.elements,
      setStatus,
      action: async () => {
        const result = await client.saveHostPartyReply(cred, party.id, {
          ...reply,
          version: party.reply?.version,
        });
        return result.ok ? { ...result, message: words.replySaved } : result;
      },
      afterUnlock: replyFields.sync,
    });
  });
  return form;
}

function whatsappButton(message, party, words) {
  const whatsapp = document.createElement('a');
  whatsapp.className = party.reply ? 'textLink' : 'btn small outline';
  whatsapp.href = whatsappUrl(message);
  whatsapp.target = '_blank';
  whatsapp.rel = 'noopener noreferrer';
  whatsapp.textContent = words.whatsapp;
  return whatsapp;
}

function personalLinkControls(party, message, words, linkControls) {
  const { personal: link, preview: derivePreview } = party.links;
  const copyMessage = button(words.copy, async () => {
    try {
      await navigator.clipboard.writeText(message);
      setStatus(words.copied);
    } catch {
      window.prompt(words.copyPrompt, message);
    }
  });
  const input = document.createElement('input');
  input.className = 'input';
  input.readOnly = true;
  input.value = link;
  linkControls.push(input, copyMessage);
  input.setAttribute('aria-label', `${words.link} · ${party.name}`);
  const controls = document.createElement('div');
  controls.className = 'copy-row';
  const preview = document.createElement('a');
  preview.className = 'textLink';
  preview.href = '#';
  preview.target = '_blank';
  preview.rel = 'noopener';
  preview.textContent = words.preview;

  let pendingPreview = null;
  const ensurePreviewHref = () => {
    if (!pendingPreview) {
      pendingPreview = derivePreview().then((url) => {
        preview.href = url;
        preview.dataset.ready = '1';
        return url;
      });
    }
    return pendingPreview;
  };
  for (const eventName of ['pointerenter', 'focus', 'contextmenu', 'auxclick']) {
    preview.addEventListener(eventName, () => {
      void ensurePreviewHref();
    });
  }
  preview.addEventListener('click', async (event) => {
    if (preview.dataset.ready === '1') return;
    event.preventDefault();
    const url = await ensurePreviewHref();
    window.open(url, '_blank', 'noopener');
  });
  controls.append(input, copyMessage, preview);
  return controls;
}

function moreActions(party, words, expanded) {
  const more = document.createElement('details');
  more.className = 'party-more';
  more.open = expanded;
  const summary = document.createElement('summary');
  summary.className = 'textLink';
  const whose = document.createElement('span');
  whose.className = 'visually-hidden';
  whose.textContent = `: ${party.name}`;
  summary.append(words.more, whose);
  more.append(summary);
  return more;
}

function renderParty(party, page, invite, words, tables, expanded) {
  const { client, cred, lang, formatTime, runAction } = page;
  const allLabels = subEventLabels(invite, lang);
  const labels = allLabels.filter(({ id }) => party.subEvents.includes(id));
  const menu = menuLabels(invite, lang);
  const questions = questionLabels(invite, lang);
  const row = document.createElement('li');
  row.className = 'reply party';
  const name = document.createElement('strong');
  name.textContent = party.name;
  const language = document.createElement('span');
  language.textContent = words.language[party.lang];
  const seats = document.createElement('span');
  seats.textContent = words.defaultSeats(party.defaultSeats);
  const reply = document.createElement('span');
  reply.className = `status-pill is-${partyReplyKind(party)}`;
  reply.textContent = party.reply
    ? words.answer(party.reply.attending, party.reply.partySize)
    : words[partyStatus(party)];
  const summary = document.createElement('div');
  summary.className = 'party-summary';
  summary.append(name, reply, seats);
  const more = moreActions(party, words, expanded);
  more.append(language);
  const table = tables.find((table) => table.id === party.tableId);
  if (table) summary.append(textSpan(table.name));
  if (tables.length) more.append(tablePicker(party, tables, page, { prefix: 'guest', report: setStatus }));
  if (party.reply?.updatedAt) more.append(textSpan(formatTime(party.reply.updatedAt)));
  if (labels.length) {
    const chips = document.createElement('ul');
    chips.className = 'party-chips';
    chips.setAttribute('aria-label', `${UI[lang].subEventReplies.invitedTo} · ${party.name}`);
    for (const label of labels) {
      const chip = document.createElement('li');
      chip.textContent = label.name;
      chips.append(chip);
    }
    more.append(chips);
  }
  row.append(summary);
  if (party.reply?.attending && party.reply.partySize > party.defaultSeats) {
    const over = document.createElement('span');
    over.className = 'over-seats';
    over.textContent = words.overBy(party.reply.partySize - party.defaultSeats);
    more.append(over);
  }
  if (party.reply && labels.length) more.append(answerList(labels, party.reply, lang));
  const meals = mealLine(menu, party.reply, lang);
  if (meals) {
    const line = document.createElement('span');
    line.textContent = meals;
    more.append(line);
  }
  more.append(...questionLines(questions, party.reply).map(textSpan));
  if (party.firstOpenedAt) {
    const opened = document.createElement('span');
    opened.textContent = `${words.firstOpened(formatTime(party.firstOpenedAt))} · ${words.lastOpened(formatTime(party.lastOpenedAt))}`;
    row.append(opened);
  }
  if (party.reply?.note) {
    const note = document.createElement('p');
    note.textContent = party.reply.note;
    more.append(note);
  }
  if (party.revoked) {
    const revoked = document.createElement('span');
    revoked.textContent = words.revoked;
    row.append(revoked);
  }
  const main = document.createElement('div');
  main.className = 'party-main';
  const message = party.links && !party.revoked ? personalMessage(party, invite, party.links.personal) : null;
  if (message) more.append(whatsappButton(message, party, words));
  appendReminder(main, party, page, words);
  main.append(more);
  row.append(main);
  if (labels.length) {
    const copy = UI[lang].subEventReplies;
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = copy.seatsBySubEvent;
    const choice = subEventChoice(
      allLabels,
      party.subEvents,
      { legend: `${copy.invitedTo} · ${party.name}`, submit: copy.saveInvited, lang, runAction },
      async (ids) => {
        const result = await client.setPartySubEvents(cred, [party.id], ids);
        return result.ok ? { ...result, message: copy.invitedSaved } : result;
      },
    );
    more.append(choice, hint);
  } else {
    more.append(seatEditor(party, page, menu, words));
  }
  const editForm = buildHostReplyForm(party, page, labels, menu, questions, words);
  const actions = document.createElement('div');
  actions.className = 'reply-actions';

  const risky = document.createElement('div');
  risky.className = 'reply-actions risky';
  more.append(actions, editForm, risky);
  const linkControls = [];
  const linkAction = (action, { label, confirm, done }) => {
    const element = button(label, () => {
      if (!window.confirm(confirm)) return;
      return runAction({
        controls: linkControls,
        setStatus,
        action: async () => {
          const result = await client.changePartyLink(cred, party.id, action, party.linkGeneration);
          return result.ok ? { ...result, message: done } : result;
        },
      });
    });
    element.classList.add('danger');
    linkControls.push(element);
    risky.append(element);
  };
  if (message) {
    more.querySelector('summary').after(personalLinkControls(party, message, words, linkControls));
    linkAction('revoke', { label: words.revoke, confirm: words.revokeConfirm, done: words.revoked });
  }
  linkAction('regenerate', { label: words.regenerate, confirm: words.regenerateConfirm, done: words.regenerated });
  const remove = button(words.delete, (element) => {
    if (window.confirm(words.confirmDelete(party.name))) {
      return runAction({ controls: [element], setStatus, action: () => client.deleteParty(cred, party.id) });
    }
  });
  remove.classList.add('danger');
  risky.append(remove);
  actions.append(
    button(words.editReply, () => {
      editForm.hidden = !editForm.hidden;
    }),
    button(words.rename, (element) => {
      const value = window.prompt(words.renamePrompt, party.name)?.trim();
      if (value === undefined || value === party.name) return;
      if (!validPartyName(value)) {
        setStatus(words.renameInvalid(PARTY_LIMITS.name));
        return;
      }
      return runAction({ controls: [element], setStatus, action: () => client.renameParty(cred, party.id, value) });
    }),
  );
  return { party, row, more };
}

function unattachedRow(reply, available, labels, menu, questions, { client, cred, copy, lang, runAction }, words) {
  const row = document.createElement('li');
  row.className = 'reply';
  const name = document.createElement('strong');
  name.textContent = reply.name;
  const answer = document.createElement('span');
  answer.textContent = reply.attending ? copy.yesCount(reply.partySize) : copy.no;
  row.append(name, answer);
  if (labels.length) row.append(answerList(labels, reply, lang));
  const meals = mealLine(menu, reply, lang);
  if (meals) {
    const line = document.createElement('span');
    line.textContent = meals;
    row.append(line);
  }
  row.append(...questionLines(questions, reply).map(textSpan));
  if (reply.note) {
    const note = document.createElement('p');
    note.textContent = reply.note;
    row.append(note);
  }
  if (!available.length) {
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = words.noPartyToAttach;
    row.append(hint);
    return row;
  }
  const select = document.createElement('select');
  select.className = 'input';
  select.setAttribute('aria-label', `${words.attachTo} · ${reply.name}`);
  for (const party of available) {
    const option = document.createElement('option');
    option.value = party.id;
    option.textContent = party.name;
    select.append(option);
  }
  const attach = button(words.attach, () =>
    runAction({
      controls: [select, attach],
      setStatus,
      action: async () => {
        const result = await client.attachReply(cred, reply.id, select.value);
        return result.ok ? { ...result, message: words.attached } : result;
      },
    }),
  );
  const controls = document.createElement('div');
  controls.className = 'copy-row';
  controls.append(select, attach);
  row.append(controls);
  return row;
}

function sortRows() {
  const byParty = new Map(rows.map(({ party, row }) => [party, row]));
  const parties =
    document.getElementById('partySort').value === 'recent' ? recentParties(loadedParties) : loadedParties;
  document.getElementById('partyList').replaceChildren(...parties.map((party) => byParty.get(party)));
}

function show(view, page) {
  const { parties, invite, responses } = view;
  const focused = rows.find(({ row }) => row.contains(document.activeElement))?.party.id;
  const entry = document.getElementById('entry');
  if (!parties.length) entry.open = true;
  document.getElementById('guestList').classList.toggle('empty-list', !parties.length);
  loadedReplies = orderedReplies(view);
  loadedParties = parties;
  const labels = subEventLabels(invite, page.lang);
  loadedLabels = labels;
  const menu = menuLabels(invite, page.lang);
  loadedMenu = menu;
  const questions = questionLabels(invite, page.lang);
  loadedQuestions = questions;
  const words = UI[page.lang].guestList;
  const expanded = new Set(rows.filter(({ more }) => more.open).map(({ party }) => party.id));
  rows = parties.map((party) => renderParty(party, page, invite, words, view.tables ?? [], expanded.has(party.id)));
  renderBulkChoice(labels, page);
  renderSubEventPicker(labels);
  refreshImport();
  renderTotals(document.getElementById('partyTotals'), replyTotals(view, page.lang));

  const tallies = partySubEventTally(
    labels.map(({ id }) => id),
    parties,
    responses,
  );
  document
    .getElementById('partyTotals')
    .append(...answerTotals(labels, tallies, page.lang), ...mealTotals(menu, loadedReplies, page.lang));
  const available = parties.filter((party) => !party.reply);
  document.getElementById('unattachedReplies').hidden = responses.length === 0;
  document
    .getElementById('unattachedList')
    .replaceChildren(
      ...responses.map((reply) => unattachedRow(reply, available, labels, menu, questions, page, words)),
    );
  sortRows();
  filterRows();
  if (focused) {
    const current = rows.find(({ party, row }) => party.id === focused && !row.hidden);
    const target =
      current?.row.querySelector('.party-more > summary') ??
      document.getElementById(parties.length ? 'partySearch' : 'entrySummary');
    target.focus({ preventScroll: true });
  }
}

function renderSubEventPicker(labels) {
  const picker = document.getElementById('partySubEvent');
  const chosen = picker.value;
  const [every] = picker.options;
  picker.replaceChildren(every, ...labels.map(({ id, name }) => new Option(name, id)));
  picker.value = labels.some(({ id }) => id === chosen) ? chosen : 'all';
  document.getElementById('partySubEventField').hidden = !labels.length;
}

function renderBulkChoice(labels, { client, cred, lang, runAction }) {
  const container = document.getElementById('bulkSubEvents');
  document.getElementById('bulkActions').hidden = container.hidden = !labels.length || !rows.length;
  if (container.hidden) return container.replaceChildren();
  const copy = UI[lang].subEventReplies;
  const all = labels.map(({ id }) => id);
  container.replaceChildren(
    subEventChoice(labels, all, { legend: copy.bulkInvitedTo, submit: copy.bulkSave, lang, runAction }, async (ids) => {
      const shown = rows.filter(({ row }) => !row.hidden).map(({ party }) => party.id);
      if (!shown.length) return { message: copy.bulkNone };
      const result = await client.setPartySubEvents(cred, shown, ids);
      return result.ok ? { ...result, message: copy.bulkSaved(shown.length) } : result;
    }),
  );
}

export const section = { id: 'guestList', modes: ['guestList'], init, show };
