import { UI } from './i18n.js';
import { charsLeft } from './invite.js';
import { answerTo, invalidAnswerIds, invalidQuestionIds, makeReply, REPLY_FIELDS, REPLY_LIMITS } from './rsvp.js';

export function attachCounter(input, limit, { lang, codePoints = false, liveRegion = null }) {
  const copy = UI[lang].editor;
  if (!codePoints) input.maxLength = limit;
  const counter = document.createElement('span');
  counter.className = 'counter';
  counter.id = `${input.id}Count`;
  counter.hidden = true;
  input.after(counter);
  input.setAttribute(
    'aria-describedby',
    [input.getAttribute('aria-describedby'), counter.id].filter(Boolean).join(' '),
  );
  const length = codePoints ? (text) => [...text].length : (text) => text.length;
  let count = 0;
  const refresh = () => {
    if (liveRegion) liveRegion.textContent = '';
    count = length(input.value);
    const left = charsLeft(count, limit);
    counter.hidden = left === null;
    counter.textContent = left === null ? '' : copy.charsLeft(left);
  };
  input.addEventListener('input', () => {
    const before = count;
    refresh();
    if (liveRegion && count >= limit && before < limit) liveRegion.textContent = copy.charsLeft(0);
  });
  refresh();
  return { refresh };
}

function fillNumbers(select, min, max) {
  select.replaceChildren(
    ...Array.from({ length: max - min + 1 }, (_, i) => new Option(String(min + i), String(min + i))),
  );
  return select;
}
function numberSelect(id, min, max) {
  const select = document.createElement('select');
  select.id = id;
  return fillNumbers(select, min, max);
}

export function createMealFields(labels, { prefix, limit, lang }) {
  const copy = UI[lang].menu;
  const element = document.createElement('fieldset');
  element.className = 'meal-counts';
  const legend = document.createElement('legend');
  legend.className = 'field-label';
  legend.textContent = copy.legend;
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.id = `${prefix}-hint`;
  element.setAttribute('aria-describedby', hint.id);
  const single = document.createElement('div');
  single.className = 'row decisions';
  const several = document.createElement('div');
  const assigned = document.createElement('p');
  assigned.className = 'meals-assigned';
  assigned.setAttribute('role', 'status');
  let total = 0;
  const inputs = labels.map(({ id, name }, i) => {
    const choice = document.createElement('label');
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = `${prefix}-one`;
    radio.value = id;
    choice.append(radio, name);
    single.append(choice);
    const label = document.createElement('label');
    label.htmlFor = `${prefix}-${i}`;
    label.textContent = name;
    const input = numberSelect(label.htmlFor, 0, limit);
    const row = document.createElement('div');
    row.className = 'meal-count';
    row.append(label, input);
    several.append(row);
    return { id, input, radio };
  });
  several.append(assigned);
  element.append(legend, hint, single, several);

  function read() {
    return Object.fromEntries(
      inputs.map(({ id, input, radio }) => [id, total === 1 ? Number(radio.checked) : Number(input.value)]),
    );
  }
  function refresh() {
    const chosen = Object.values(read()).reduce((sum, count) => sum + count, 0);

    const text = copy.assigned(chosen, total);
    if (assigned.textContent !== text) assigned.textContent = text;
    assigned.classList.toggle('done', chosen === total);
  }
  function setTotal(people) {
    const next = Number.isInteger(people) && people > 0 ? Math.min(people, limit) : 0;
    if (next === total) return;
    const counts = read();
    total = next;
    const sum = Object.values(counts).reduce((all, count) => all + count, 0);
    for (const { id, input, radio } of inputs) {
      radio.checked = sum === 1 && counts[id] === 1;
      fillNumbers(input, 0, total || limit);
      input.value = String(Math.min(counts[id], total || limit));
    }
    hint.textContent = total === 1 ? copy.hintOne : copy.hint;
    single.hidden = total !== 1;
    several.hidden = total === 1;
    refresh();
  }
  hint.textContent = copy.hint;
  single.hidden = true;
  element.addEventListener('change', refresh);
  return {
    element,
    focusTarget: () => (total === 1 ? inputs[0]?.radio : inputs[0]?.input) ?? null,
    error: () => (total === 1 ? copy.errorOne : copy.error),
    setTotal,
    fill(reply) {
      const counts = inputs.map(({ id }) => reply?.meals?.[id] ?? 0);
      const sum = counts.reduce((all, count) => all + count, 0);
      inputs.forEach(({ input, radio }, i) => {
        input.value = String(Math.min(counts[i], total || limit));
        radio.checked = sum === 1 && counts[i] === 1;
      });
      refresh();
    },
    read,
  };
}

function createQuestionFields(labels, { prefix, lang, liveRegion }) {
  const copy = UI[lang].questions;
  const element = document.createElement('div');
  element.className = 'question-answers';
  const inputs = labels.map(({ id, name }, i) => {
    const field = document.createElement('div');
    field.className = 'field';
    const label = document.createElement('label');
    label.htmlFor = `${prefix}-${i}`;
    label.textContent = name;
    const input = document.createElement('input');
    input.className = 'input';
    input.id = label.htmlFor;
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.id = `${input.id}Hint`;
    hint.textContent = copy.hint;
    input.setAttribute('aria-describedby', hint.id);
    field.append(label, input, hint);
    element.append(field);
    const counter = attachCounter(input, REPLY_LIMITS.questionAnswer, { lang, codePoints: true, liveRegion });
    return { id, input, counter };
  });
  const read = () => Object.fromEntries(inputs.map(({ id, input }) => [id, input.value.replaceAll('\t', ' ')]));
  return {
    element,
    inputs: inputs.map(({ input }) => input),
    focusTarget: inputs[0]?.input ?? null,
    invalidTargets() {
      const ids = invalidQuestionIds(
        read(),
        inputs.map(({ id }) => id),
      );
      return inputs.filter(({ id }) => ids.includes(id)).map(({ input }) => ({ element: input, focusTarget: input }));
    },
    fill(reply) {
      for (const { id, input, counter } of inputs) {
        input.value = reply?.questionAnswers?.[id] ?? '';
        counter.refresh();
      }
    },
    read,
  };
}

function createSubEventFields(labels, { prefix, limit, lang }) {
  const copy = UI[lang].subEventReplies;
  const element = document.createElement('div');
  element.className = 'sub-event-answers';
  const rows = labels.map(({ id, name }, i) => {
    const fieldset = document.createElement('fieldset');
    fieldset.className = 'sub-event-answer';
    const legend = document.createElement('legend');
    legend.className = 'field-label';
    legend.textContent = name;
    const choices = document.createElement('div');
    choices.className = 'row decisions';
    const choice = (value, text) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `${prefix}-${i}-attending`;
      input.value = value;
      label.append(input, text);
      choices.append(label);
      return input;
    };
    const yes = choice('yes', copy.yes);
    const no = choice('no', copy.no);
    const sizeLabel = document.createElement('label');
    sizeLabel.htmlFor = `${prefix}-${i}-size`;
    sizeLabel.textContent = copy.people;
    const size = numberSelect(sizeLabel.htmlFor, 1, limit);
    size.name = `${prefix}-${i}-size`;
    fieldset.append(legend, choices, sizeLabel, size);
    return { id, group: fieldset, yes, no, size };
  });
  const groups = rows.map(({ group }) => group);
  element.append(...groups);
  const sync = () => {
    for (const { yes, size } of rows) {
      size.disabled = !yes.checked;
      size.hidden = !yes.checked;
      size.previousElementSibling.hidden = !yes.checked;
    }
  };
  element.addEventListener('change', sync);
  const read = () =>
    Object.fromEntries(
      rows.map(({ id, yes, no, size }) => [
        id,
        { attending: yes.checked || (no.checked ? false : null), partySize: yes.checked ? Number(size.value) : 0 },
      ]),
    );
  return {
    element,
    groups,
    focusTarget: rows[0]?.yes ?? null,
    invalidTargets() {
      const ids = invalidAnswerIds(
        read(),
        rows.map(({ id }) => id),
        limit,
      );
      return rows.filter(({ id }) => ids.includes(id)).map(({ group, yes }) => ({ element: group, focusTarget: yes }));
    },
    sync,
    fill(reply, defaultSize) {
      for (const { id, yes, no, size } of rows) {
        const answer = reply ? answerTo(reply, id) : null;
        yes.checked = answer?.attending === true;
        no.checked = answer?.attending === false;
        size.value = String(answer?.attending ? answer.partySize : defaultSize);
      }
      sync();
    },
    read,
    anyAttending() {
      return rows.some(({ yes }) => yes.checked);
    },
  };
}

function buildGeneratedControls({
  prefix,
  ids = undefined,
  limit,
  copy,
  hasSubEvents,
  answersElement,
  mealsElement,
  questionsElement,
}) {
  const fragment = document.createDocumentFragment();
  let attendingField = null;
  let yes = null;
  let no = null;
  let partySizeInput = null;

  if (hasSubEvents) {
    fragment.append(answersElement);
  } else {
    attendingField = document.createElement('div');
    attendingField.className = 'field';
    attendingField.setAttribute('role', 'radiogroup');
    const attendingId = ids?.attending ?? `${prefix}Attending`;
    attendingField.setAttribute('aria-labelledby', attendingId);
    const label = document.createElement('span');
    label.className = 'visually-hidden';
    label.id = attendingId;
    label.textContent = copy.attending;
    const choices = document.createElement('div');
    choices.className = 'row decisions';
    const makeChoice = (value, text, id, checked) => {
      const choiceLabel = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'attending';
      input.value = value;
      if (id) input.id = id;
      input.checked = checked;
      choiceLabel.append(input, text);
      choices.append(choiceLabel);
      return input;
    };
    yes = makeChoice('yes', copy.yes, ids?.yes, false);
    no = makeChoice('no', copy.no, ids?.no, false);
    attendingField.append(label, choices);

    const seatsField = document.createElement('div');
    seatsField.className = 'field';
    const seatsId = ids?.seats ?? `${prefix}Seats`;
    const seatsLabel = document.createElement('label');
    seatsLabel.htmlFor = seatsId;
    seatsLabel.textContent = copy.seats;
    partySizeInput = numberSelect(seatsId, 1, limit);
    partySizeInput.name = 'partySize';
    seatsField.append(seatsLabel, partySizeInput);
    fragment.append(attendingField, seatsField);
  }

  if (mealsElement) fragment.append(mealsElement);
  if (questionsElement) fragment.append(questionsElement);

  const noteField = document.createElement('div');
  noteField.className = 'field';
  const noteId = ids?.note ?? `${prefix}Note`;
  const noteLabel = document.createElement('label');
  noteLabel.htmlFor = noteId;
  noteLabel.textContent = copy.note;
  const noteInput = document.createElement('textarea');
  noteInput.className = 'input';
  noteInput.name = 'note';
  noteInput.id = noteId;
  noteField.append(noteLabel, noteInput);
  if (copy.noteHint) {
    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.id = `${noteId}Hint`;
    hint.textContent = copy.noteHint;
    noteInput.setAttribute('aria-describedby', hint.id);
    noteField.append(hint);
  }
  fragment.append(noteField);

  return { fragment, attendingField, yes, no, partySizeInput, noteInput };
}

export function createReplyFields({
  lang,
  limit,
  subEvents = [],
  menu = [],
  questions = [],
  prefix,
  answerPrefix = `${prefix}Answer`,
  mealPrefix = `${prefix}Meals`,
  ids = undefined,
  copy = null,
  existing = null,
  inlineErrors = false,
  liveRegion = null,
}) {
  const subEventIds = subEvents.map(({ id }) => id);
  const menuIds = menu.map(({ id }) => id);
  const questionIds = questions.map(({ id }) => id);
  const answers = subEvents.length ? createSubEventFields(subEvents, { prefix: answerPrefix, limit, lang }) : null;
  const meals = menu.length ? createMealFields(menu, { prefix: mealPrefix, limit, lang }) : null;
  const questionFields = questions.length
    ? createQuestionFields(questions, { prefix: `${prefix}Question`, lang, liveRegion })
    : null;

  let form = existing?.form ?? null;
  let nameInput = existing?.nameInput ?? null;
  let attendingField = existing?.attendingField ?? null;
  let partySizeInput = existing?.partySizeInput ?? null;
  let noteInput = existing?.noteInput ?? null;
  let yesRadio = null;
  let noRadio = null;
  let answersField = null;
  let mealsField = null;
  let questionsField = null;
  let fragment = null;

  if (existing) {
    fillNumbers(partySizeInput, 1, limit);
    answersField = document.createElement('div');
    answersField.className = 'field';
    answersField.hidden = !answers;
    noteInput.closest('.field').before(answersField);
    if (answers) {
      answersField.prepend(answers.element);
      attendingField.hidden = true;
      partySizeInput.closest('.field').hidden = true;
    }
    mealsField = document.createElement('div');
    mealsField.className = 'field';
    mealsField.hidden = !meals;
    noteInput.closest('.field').before(mealsField);
    if (meals) mealsField.prepend(meals.element);
    questionsField = document.createElement('div');
    questionsField.className = 'field';
    questionsField.hidden = !questionFields;
    noteInput.closest('.field').before(questionsField);
    if (questionFields) questionsField.prepend(questionFields.element);
  } else {
    const built = buildGeneratedControls({
      prefix,
      ids,
      limit,
      copy,
      hasSubEvents: Boolean(answers),
      answersElement: answers?.element,
      mealsElement: meals?.element,
      questionsElement: questionFields?.element,
    });
    fragment = built.fragment;
    attendingField = built.attendingField;
    yesRadio = built.yes;
    noRadio = built.no;
    partySizeInput = built.partySizeInput;
    noteInput = built.noteInput;
  }

  const fieldCounters = [];
  if (nameInput) fieldCounters.push(attachCounter(nameInput, REPLY_LIMITS.name, { lang, liveRegion }));
  fieldCounters.push(attachCounter(noteInput, REPLY_LIMITS.note, { lang, codePoints: true, liveRegion }));
  const refreshCounters = () => {
    for (const c of fieldCounters) c.refresh();
  };

  const errors = {
    ...UI[lang].guest.replyErrors({ ...REPLY_LIMITS, partySize: limit }),
    answers: UI[lang].subEventReplies.error(limit),
    questionAnswers: UI[lang].questions.error(REPLY_LIMITS.questionAnswer),
  };

  const errorFor = (name) => (name === 'meals' ? meals.error() : errors[name]);

  function attendingChecked() {
    if (answers) return answers.anyAttending();
    if (yesRadio && noRadio) return yesRadio.checked ? true : noRadio.checked ? false : null;
    const checked = form?.querySelector('input[name="attending"]:checked');
    return checked ? checked.value === 'yes' : null;
  }

  function people() {
    if (!attendingChecked()) return 0;
    if (answers) return Math.max(...Object.values(answers.read()).map(({ partySize }) => partySize));
    return Number(partySizeInput.value);
  }

  function sync() {
    const attending = Boolean(attendingChecked());
    if (partySizeInput) {
      partySizeInput.disabled = !attending;
      partySizeInput.closest('.field').hidden = !attending || Boolean(answers);
    }
    answers?.sync();
    if (meals) {
      meals.setTotal(people());
      meals.element.disabled = !attending;
      meals.element.hidden = !attending;
    }
  }

  function focusFor(fieldName) {
    if (fieldName === 'name') return nameInput;
    if (fieldName === 'attending') return yesRadio ?? form?.querySelector('input[name="attending"]') ?? null;
    if (fieldName === 'partySize') return partySizeInput;
    if (fieldName === 'answers') return answers?.focusTarget ?? null;
    if (fieldName === 'meals') return meals?.focusTarget() ?? null;
    if (fieldName === 'questionAnswers') return questionFields?.focusTarget ?? null;
    if (fieldName === 'note') return noteInput;
    return null;
  }

  const errorSlots = [];
  if (inlineErrors && existing) {
    const control = (name, element) => ({
      container: element.closest('.field'),
      elements: [element],
      invalidTargets: () => [{ element, focusTarget: focusFor(name) }],
    });
    const slotsByName = {
      name: control('name', nameInput),
      attending: control('attending', attendingField),
      partySize: control('partySize', partySizeInput),
      ...(answers
        ? { answers: { container: answersField, elements: answers.groups, invalidTargets: answers.invalidTargets } }
        : {}),
      ...(meals ? { meals: control('meals', meals.element) } : {}),
      ...(questionFields
        ? {
            questionAnswers: {
              container: questionsField,
              elements: questionFields.inputs,
              invalidTargets: questionFields.invalidTargets,
            },
          }
        : {}),
      note: control('note', noteInput),
    };
    for (const name of REPLY_FIELDS.filter((field) => slotsByName[field])) {
      const { container, elements, invalidTargets } = slotsByName[name];
      const message = document.createElement('p');
      message.className = 'field-error';
      message.id = `${name}Error`;
      message.hidden = true;
      container.append(message);
      errorSlots.push({
        name,
        message,
        invalidTargets,
        descriptions: elements.map((element) => ({ element, describedBy: element.getAttribute('aria-describedby') })),
      });
    }
  }

  function showErrors(invalid) {
    let firstInvalid = null;
    for (const { name, message, invalidTargets, descriptions } of errorSlots) {
      const targets = invalid.includes(name) ? invalidTargets() : [];
      firstInvalid ??= targets[0]?.focusTarget;
      message.hidden = !targets.length;
      message.textContent = targets.length ? errorFor(name) : '';
      for (const { element, describedBy } of descriptions) {
        const isInvalid = targets.some((target) => target.element === element);
        if (isInvalid) element.setAttribute('aria-invalid', 'true');
        else element.removeAttribute('aria-invalid');
        const ariaIds = [describedBy, isInvalid ? message.id : null].filter(Boolean);
        if (ariaIds.length) element.setAttribute('aria-describedby', ariaIds.join(' '));
        else element.removeAttribute('aria-describedby');
      }
    }
    firstInvalid?.focus();
  }

  function read(nameOverride) {
    const attending = attendingChecked();
    const note = noteInput.value.replaceAll('\t', ' ');
    return {
      ...(nameInput ? { name: nameInput.value } : nameOverride !== undefined ? { name: nameOverride } : {}),
      attending,
      partySize: !answers && attending ? Number(partySizeInput.value) : 0,
      ...(answers ? { answers: answers.read() } : {}),
      ...(meals ? { meals: meals.read() } : {}),
      ...(questionFields ? { questionAnswers: questionFields.read() } : {}),
      note,
    };
  }

  function validate(nameOverride) {
    const raw = read(nameOverride);
    const { reply, invalid } = makeReply(raw, { partySizeLimit: limit, subEventIds, menuIds, questionIds });
    const first = invalid[0] ?? null;
    return {
      reply,
      invalid,
      errorMessage: first ? errorFor(first) : null,
      focusTarget: first ? focusFor(first) : null,
    };
  }

  function fill(reply, defaultSize = 1) {
    if (nameInput && reply?.name !== undefined) nameInput.value = reply.name;
    if (answers) {
      answers.fill(reply, defaultSize);
    } else {
      const attending = reply?.attending ?? null;
      if (yesRadio && noRadio) {
        yesRadio.checked = attending === true;
        noRadio.checked = attending === false;
      } else if (form) {
        for (const radio of form.querySelectorAll('input[name="attending"]')) {
          radio.checked = attending !== null && radio.value === (attending ? 'yes' : 'no');
        }
      }
      if (partySizeInput) partySizeInput.value = String(reply?.attending ? reply.partySize : defaultSize);
    }
    questionFields?.fill(reply);
    noteInput.value = reply?.note ?? '';
    sync();

    meals?.fill(reply);
    refreshCounters();
  }

  function bind(targetForm) {
    form = targetForm;
    targetForm.addEventListener('change', sync);
  }

  if (existing?.form) bind(existing.form);

  return {
    fragment,
    bind,
    sync,
    fill,
    read,
    validate,
    showErrors,
    refreshCounters,
    focusName: () => nameInput?.focus(),
  };
}
