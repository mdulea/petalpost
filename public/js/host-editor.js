// Host editor mode for editor.html and ro/editor.html. Initialized only when the page is opened by a host, so guest
// visits skip editor form setup. The editor runs in the steps of STEPS: Design for the card text, its text style and
// the accent, Details for the date and the place, RSVP for the sub-events, the menu and the custom questions,
// Envelope for the envelope style, and Review for the previews, the mode and publishing. The live preview follows every
// control in every step, and on the RSVP step a guest preview of the reply form follows the sub-events, the menu and
// the questions. drafts is a draft store of drafts.js, which keeps every change in this browser or in the signed-in
// host's account.
import { createClient, createCounter } from './api-client.js';
import {
  RISE,
  canShareLink,
  copyLink,
  createLimitAlert,
  createStatus,
  renderInviteCard,
  setOutcome,
  shareLinkNative,
  showOutcome,
} from './editor-shared.js';
import {
  ENVELOPE_STYLE,
  PAPER,
  WAX,
  envelopeStyle,
  renderEnvelope,
  renderEnvelopeArt,
  renderLinerSwatch,
  renderSeal,
  sealInitial,
} from './envelope.js';
import { ENVELOPE_LABELS, UI, accentLabel, localeOf, pagePath } from './i18n.js';
import {
  EDITABLE,
  FIELDS,
  FIELD_LIMITS,
  MAX_MENU_OPTIONS,
  MAX_QUESTIONS,
  MAX_REGISTRY_LINKS,
  MAX_SUB_EVENTS,
  MENU_OPTION_LIMIT,
  QUESTION_LIMIT,
  REGISTRY_FIELDS,
  REGISTRY_LIMITS,
  SUB_EVENT_LIMITS,
  addMenuOption,
  addQuestion,
  addRegistryLink,
  addSubEvent,
  eventLink,
  eventPreviewMeta,
  invalidRegistryLink,
  mapLink,
  menuLabels,
  moveSubEvent,
  questionLabels,
  removeMenuOption,
  removeQuestion,
  removeRegistryLink,
  removeSubEvent,
  renameMenuOption,
  resetInvite,
  setEnvelope,
  setTextStyle,
  shareLink,
  slug,
  subEventLabels,
  updateInvite,
  updateQuestion,
  updateRegistryLink,
  updateSubEvent,
  whatsappLink,
} from './invite.js';
import { animate } from './motion.js';
import { mountInvites } from './mount.js';
import { resolvePublishResult } from './publish-recovery.js';
import { attachCounter, createReplyFields } from './reply-fields.js';
import { REPLY_LIMITS, editorPage, newId, newSecret } from './rsvp.js';
import { leaveFor } from './site-header.js';
import { ACCENTS, TEXT_BLOCKS, formatWhen, getTemplate, renderInvite } from './templates.js';

const SUB_EVENT_INPUTS = { name: 'text', date: 'date', time: 'time', venue: 'text' };
const REGISTRY_INPUTS = { title: 'text', url: 'url', note: 'text' };

// Decodes a data URL in memory so building a PNG File never triggers fetch against the connect-src CSP.
function dataUrlToFile(dataUrl, filename) {
  const [header, encoded] = dataUrl.split(',');
  const type = header.match(/data:([^;]+)/)?.[1] ?? 'image/png';
  const binary = atob(encoded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new File([bytes], filename, { type });
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  link.click();
}

// The editor steps in order. Each names the data-step-panel that holds its controls.
const STEPS = ['design', 'details', 'rsvp', 'envelope', 'review'];

// A new envelope layer fades in over 200ms above the old one. A new seal drops from above, presses into the wax past
// its size and settles over 450ms.
const ENVELOPE_FADE = [{ opacity: 0 }, { opacity: 1 }];
const SEAL_PRESS = [
  { opacity: 0, transform: 'translateY(-30%) scale(1.3)' },
  { opacity: 1, transform: 'scale(0.9)', offset: 0.55 },
  { opacity: 1, transform: 'none' },
];

// The color swatches of the envelope and the seal, and the emblem choices, which show the emblem on a gold seal.
const SWATCH_COLORS = { color: PAPER, seal: WAX };
const emblemArt = (emblem, title) => renderSeal({ seal: 'gold', emblem }, sealInitial(title));

export function initHostEditor({ state, drafts, notice = null, lang, locale }) {
  const editorCopy = UI[lang].editor;

  const form = /** @type {HTMLFormElement} */ (document.getElementById('form'));
  const previewCard = document.getElementById('previewCard');
  const setStatus = createStatus(document.getElementById('status'));
  const pageBase = editorPage(location.origin, lang);
  const shareUrl = () => shareLink(pageBase, state);
  const client = createClient(fetch, { lang });
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);

  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => drafts.save(state), 250);
  }

  const main = document.getElementById('main');
  const phonePreview = document.getElementById('phonePreview');
  const directions = document.getElementById('directions');
  const directionsLink = /** @type {HTMLAnchorElement} */ (document.getElementById('directionsLink'));
  const summary = document.getElementById('summary');
  const rsvpPreview = document.getElementById('rsvpPreview');

  // The guest preview of the reply form, which a guest of the open mode answers without the name field. It is rebuilt
  // from the draft with every control disabled.
  function renderReplyPreview() {
    const copy = UI[lang].personal;
    const fields = createReplyFields({
      lang,
      limit: REPLY_LIMITS.partySize,
      subEvents: subEventLabels(state.d, lang),
      menu: menuLabels(state.d, lang),
      questions: questionLabels(state.d, lang),
      prefix: 'preview',
      copy: {
        attending: copy.attending,
        yes: copy.yes,
        no: copy.no,
        seats: copy.seats,
        note: copy.note,
        noteHint: copy.noteHint,
      },
    });
    const heading = document.createElement('h2');
    heading.textContent = copy.heading;
    const fieldset = document.createElement('fieldset');
    fieldset.disabled = true;
    const send = document.createElement('button');
    send.className = 'btn btn-primary';
    send.type = 'button';
    send.textContent = copy.send;
    fieldset.append(fields.fragment, send);
    document.getElementById('rsvpPreviewForm').replaceChildren(heading, fieldset);
    fields.fill(null, 1);
  }

  // Envelope style choices: one radio group for each property of ENVELOPE_STYLE. The colors are swatches, and the
  // liners and emblems show a sample beside their label.
  for (const group of /** @type {NodeListOf<HTMLElement>} */ (form.querySelectorAll('[data-envelope-choices]'))) {
    const property = group.dataset.envelopeChoices;
    group.innerHTML = ENVELOPE_STYLE[property]
      .map((value) => {
        const label = ENVELOPE_LABELS[lang][property][value];
        const input = `<input type="radio" name="envelope-${property}" value="${value}" data-envelope="${property}"`;
        if (SWATCH_COLORS[property]) {
          return `<label class="swatch" style="background:${SWATCH_COLORS[property][value]}" title="${label}">
            ${input} aria-label="${label}"></label>`;
        }
        const art = property === 'liner' ? renderLinerSwatch(value) : emblemArt(value, state.d.title);
        return `<label class="envelope-option">${input}><span class="envelope-option-art"
          data-envelope-art="${value}">${art}</span>${label}</label>`;
      })
      .join('');
  }

  // The envelope preview. A new envelope color or liner cross-fades the envelope, and a new seal color or emblem
  // presses the seal. drawn holds the envelope style and the initial on screen.
  const envelopePreview = document.getElementById('envelopePreview');
  const envelopeStage = document.getElementById('envelopeStage');
  const initialChoice = form.querySelector('[data-envelope-art="initial"]');
  let drawn = null;

  function drawEnvelope() {
    const style = envelopeStyle(getTemplate(state.t, lang), state.d);
    const initial = sealInitial(state.d.title);
    const labels = ENVELOPE_LABELS[lang];
    envelopePreview.setAttribute(
      'aria-label',
      editorCopy.envelopePreview(Object.fromEntries(Object.keys(ENVELOPE_STYLE).map((p) => [p, labels[p][style[p]]]))),
    );
    if (!drawn) {
      envelopePreview.innerHTML = renderEnvelope(style, initial);
      drawn = { style, initial };
      return;
    }
    const seal = envelopePreview.querySelector('.envelope-seal');
    if (style.color !== drawn.style.color || style.liner !== drawn.style.liner) {
      seal.insertAdjacentHTML('beforebegin', renderEnvelopeArt(style));
      const layer = seal.previousElementSibling;
      animate([layer], ENVELOPE_FADE, { duration: 200, easing: 'ease-out' }).then(() => {
        while (layer.previousElementSibling) layer.previousElementSibling.remove();
      });
    }
    const sealChanged = style.seal !== drawn.style.seal || style.emblem !== drawn.style.emblem;
    if (sealChanged || initial !== drawn.initial) seal.innerHTML = renderSeal(style, initial);
    if (initial !== drawn.initial) initialChoice.innerHTML = emblemArt('initial', state.d.title);
    if (sealChanged) animate([seal], SEAL_PRESS, { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    drawn = { style, initial };
  }

  function render() {
    renderInviteCard(previewCard, state, lang, locale);
    drawEnvelope();
    // The phone preview is drawn only on the Review step, where it shows, so its text fits its own size.
    if (!phonePreview.hidden) {
      mountInvites(document.getElementById('phoneCard'), renderInvite(getTemplate(state.t, lang), state.d, { locale }));
    }
    if (!rsvpPreview.hidden) renderReplyPreview();
    /** @type {HTMLAnchorElement} */ (document.getElementById('previewGuest')).href = shareUrl();
    document.getElementById('templateName').textContent = getTemplate(state.t, lang).name;
    const directionsUrl = mapLink(state.d);
    directions.hidden = !directionsUrl;
    directionsLink.href = directionsUrl ?? '#';
    const none = summary.dataset.none;
    document.getElementById('summaryTitle').textContent = state.d.title || none;
    document.getElementById('summaryWhen').textContent = formatWhen(state.d.date, state.d.time, locale) || none;
    document.getElementById('summaryWhere').textContent =
      [state.d.venue, state.d.address].filter(Boolean).join(', ') || none;
  }

  function commit() {
    render();
    save();
  }

  // A template or accent change settles the preview from opacity 0.6 to 1 over 180ms. A text edit does not animate.
  function settlePreview() {
    animate([previewCard], [{ opacity: 0.6 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  }

  const limitAlert = createLimitAlert();
  const counters = FIELDS.filter((f) => FIELD_LIMITS[f]).map((f) =>
    attachCounter(form.elements[f], FIELD_LIMITS[f], { lang, liveRegion: limitAlert }),
  );
  const showCounts = () => {
    for (const c of counters) c.refresh();
  };

  // Sub-event list controls.
  const subEventList = document.getElementById('subEvents');
  const addSubEventButton = /** @type {HTMLButtonElement} */ (document.getElementById('addSubEvent'));

  function fillSubEvents() {
    const list = state.d.subEvents ?? [];
    subEventList.innerHTML = list
      .map((_, i) => {
        const text = UI[lang].subEvents.part(i + 1);
        const input = (f) => `<div class="field">
            <label for="sub${i}-${f}">${text[f]}</label>
            <input class="input" type="${SUB_EVENT_INPUTS[f]}" id="sub${i}-${f}" data-index="${i}" data-field="${f}" />
          </div>`;
        const button = (action, disabled) =>
          `<button class="btn btn-ghost btn-small" type="button" data-index="${i}" data-action="${action}"
            aria-label="${text[`${action}Label`]}"${disabled ? ' disabled' : ''}>${text[action]}</button>`;
        return `<li class="sub-event"><fieldset>
          <legend>${text.legend}</legend>
          ${input('name')}
          <div class="field-row">${input('date')}${input('time')}</div>
          ${input('venue')}
          <div class="sub-event-tools">
            ${button('up', i === 0)}${button('down', i === list.length - 1)}${button('remove', false)}
          </div>
        </fieldset></li>`;
      })
      .join('');
    subEventList.querySelectorAll('input').forEach((/** @type {HTMLInputElement} */ el) => {
      const limit = SUB_EVENT_LIMITS[el.dataset.field];
      if (limit) el.maxLength = limit;
      el.value = list[Number(el.dataset.index)][el.dataset.field];
    });
    addSubEventButton.disabled = list.length >= MAX_SUB_EVENTS;
  }

  addSubEventButton.addEventListener('click', () => {
    if (!addSubEvent(state, lang)) return;
    fillSubEvents();
    commit();
    /** @type {HTMLElement} */ (subEventList.querySelector('li:last-child input')).focus();
  });

  subEventList.addEventListener('click', (e) => {
    const button = /** @type {HTMLButtonElement} */ (/** @type {Element} */ (e.target).closest('button[data-action]'));
    if (!button) return;
    const index = Number(button.dataset.index);
    const { action } = button.dataset;
    const offset = action === 'up' ? -1 : 1;
    const changed = action === 'remove' ? removeSubEvent(state, index, lang) : moveSubEvent(state, index, offset, lang);
    if (!changed) return;
    fillSubEvents();
    commit();
    const items = subEventList.children;
    if (action === 'remove') {
      const next = items[index] ?? items[index - 1];
      /** @type {HTMLElement} */ (next?.querySelector('input') ?? addSubEventButton).focus();
      return;
    }
    const moved = items[index + offset];
    const same = /** @type {HTMLButtonElement} */ (moved.querySelector(`[data-action="${action}"]`));
    /** @type {HTMLElement} */ (same.disabled ? moved.querySelector('[data-action]:not(:disabled)') : same).focus();
  });

  // Menu option list controls.
  const menuList = document.getElementById('menuOptions');
  const addMenuOptionButton = /** @type {HTMLButtonElement} */ (document.getElementById('addMenuOption'));

  function fillMenu() {
    const list = state.d.menu ?? [];
    menuList.innerHTML = list
      .map((_, i) => {
        const text = UI[lang].menu.option(i + 1);
        return `<li class="field">
          <label for="menu${i}">${text.name}</label>
          <div class="copy-row">
            <input class="input" id="menu${i}" data-menu-index="${i}" maxlength="${MENU_OPTION_LIMIT}" />
            <button class="btn btn-ghost btn-small" type="button" data-menu-index="${i}"
              aria-label="${text.removeLabel}">${text.remove}</button>
          </div>
        </li>`;
      })
      .join('');
    menuList.querySelectorAll('input').forEach((/** @type {HTMLInputElement} */ el) => {
      el.value = list[Number(el.dataset.menuIndex)].name;
    });
    addMenuOptionButton.disabled = list.length >= MAX_MENU_OPTIONS;
  }

  addMenuOptionButton.addEventListener('click', () => {
    if (!addMenuOption(state, lang)) return;
    fillMenu();
    commit();
    /** @type {HTMLElement} */ (menuList.querySelector('li:last-child input')).focus();
  });

  menuList.addEventListener('click', (e) => {
    const button = /** @type {HTMLButtonElement} */ (
      /** @type {Element} */ (e.target).closest('button[data-menu-index]')
    );
    if (!button) return;
    const index = Number(button.dataset.menuIndex);
    if (!removeMenuOption(state, index, lang)) return;
    fillMenu();
    commit();
    const next = menuList.children[index] ?? menuList.children[index - 1];
    /** @type {HTMLElement} */ (next?.querySelector('input') ?? addMenuOptionButton).focus();
  });

  // Custom question list controls.
  const questionList = document.getElementById('questions');
  const addQuestionButton = /** @type {HTMLButtonElement} */ (document.getElementById('addQuestion'));

  function fillQuestions() {
    const list = state.d.questions ?? [];
    questionList.innerHTML = list
      .map((_, i) => {
        const text = UI[lang].questions.question(i + 1);
        return `<li class="field">
          <label for="question${i}">${text.name}</label>
          <div class="copy-row">
            <input class="input" id="question${i}" data-question-index="${i}" maxlength="${QUESTION_LIMIT}" />
            <button class="btn btn-ghost btn-small" type="button" data-question-index="${i}"
              aria-label="${text.removeLabel}">${text.remove}</button>
          </div>
        </li>`;
      })
      .join('');
    questionList.querySelectorAll('input').forEach((/** @type {HTMLInputElement} */ el) => {
      el.value = list[Number(el.dataset.questionIndex)].text;
    });
    addQuestionButton.disabled = list.length >= MAX_QUESTIONS;
  }

  addQuestionButton.addEventListener('click', () => {
    if (!addQuestion(state, lang)) return;
    fillQuestions();
    commit();
    /** @type {HTMLElement} */ (questionList.querySelector('li:last-child input')).focus();
  });

  questionList.addEventListener('click', (e) => {
    const button = /** @type {HTMLButtonElement} */ (
      /** @type {Element} */ (e.target).closest('button[data-question-index]')
    );
    if (!button) return;
    const index = Number(button.dataset.questionIndex);
    if (!removeQuestion(state, index, lang)) return;
    fillQuestions();
    commit();
    const next = questionList.children[index] ?? questionList.children[index - 1];
    /** @type {HTMLElement} */ (next?.querySelector('input') ?? addQuestionButton).focus();
  });

  // Registry link controls: the title, address and note of each link, in the Details step.
  const registryList = document.getElementById('registryLinks');
  const addRegistryLinkButton = /** @type {HTMLButtonElement} */ (document.getElementById('addRegistryLink'));

  function fillRegistry() {
    const copy = UI[lang].registry;
    const list = state.d.registry ?? [];
    registryList.innerHTML = list
      .map((_, i) => {
        const text = copy.link(i + 1);
        const fields = REGISTRY_FIELDS.map(
          (f) => `<div class="field">
            <label for="registry${i}-${f}">${copy[f]}</label>
            <input class="input" type="${REGISTRY_INPUTS[f]}" id="registry${i}-${f}" data-registry-index="${i}"
              data-registry-field="${f}" maxlength="${REGISTRY_LIMITS[f]}"${f === 'url' ? ' placeholder="https://"' : ''} />
          </div>`,
        ).join('');
        return `<li class="sub-event">
          <fieldset>
            <legend>${text.name}</legend>
            ${fields}
            <button class="btn btn-ghost btn-small" type="button" data-registry-index="${i}"
              aria-label="${text.removeLabel}">${text.remove}</button>
          </fieldset>
        </li>`;
      })
      .join('');
    registryList.querySelectorAll('input').forEach((/** @type {HTMLInputElement} */ el) => {
      el.value = list[Number(el.dataset.registryIndex)][el.dataset.registryField];
    });
    addRegistryLinkButton.disabled = list.length >= MAX_REGISTRY_LINKS;
  }

  addRegistryLinkButton.addEventListener('click', () => {
    if (!addRegistryLink(state, lang)) return;
    fillRegistry();
    commit();
    /** @type {HTMLElement} */ (registryList.querySelector('li:last-child input')).focus();
  });

  registryList.addEventListener('click', (e) => {
    const button = /** @type {HTMLButtonElement} */ (
      /** @type {Element} */ (e.target).closest('button[data-registry-index]')
    );
    if (!button) return;
    const index = Number(button.dataset.registryIndex);
    if (!removeRegistryLink(state, index, lang)) return;
    fillRegistry();
    commit();
    const next = registryList.children[index] ?? registryList.children[index - 1];
    /** @type {HTMLElement} */ (next?.querySelector('input') ?? addRegistryLinkButton).focus();
  });

  // Text style controls: the block select and the font, size and color selects of the chosen block.
  const styleBlock = /** @type {HTMLSelectElement} */ (document.getElementById('styleBlock'));
  const styleSelects = /** @type {HTMLSelectElement[]} */ ([...form.querySelectorAll('select[data-style]')]);

  function fillStyle() {
    const style = state.d.styles?.[styleBlock.value] ?? {};
    for (const select of styleSelects) select.value = String(style[select.dataset.style] ?? '');
  }

  // Focusing the field of a text block picks that block in the Text style panel.
  form.addEventListener('focusin', (e) => {
    const block = /** @type {HTMLInputElement} */ (e.target).name;
    if (!TEXT_BLOCKS.includes(block) || styleBlock.value === block) return;
    styleBlock.value = block;
    fillStyle();
  });

  function fillEnvelope() {
    const style = envelopeStyle(getTemplate(state.t, lang), state.d);
    form.querySelectorAll('input[data-envelope]').forEach((/** @type {HTMLInputElement} */ input) => {
      input.checked = style[input.dataset.envelope] === input.value;
    });
  }

  function fillForm() {
    EDITABLE.forEach((f) => {
      form.elements[f].value = state.d[f] ?? '';
    });
    fillSubEvents();
    fillMenu();
    fillQuestions();
    fillRegistry();
    fillStyle();
    fillEnvelope();
    showCounts();
  }

  // Accent swatches.
  document.getElementById('swatches').innerHTML =
    `<label class="swatch swatch-default" title="${editorCopy.defaultSwatch}"><input type="radio" name="accent" value="" aria-label="${editorCopy.defaultSwatch}"></label>` +
    ACCENTS.map((a) => {
      const label = accentLabel(a.hex, lang);
      return `
      <label class="swatch" style="background:${a.hex}" title="${label}">
        <input type="radio" name="accent" value="${a.hex}" aria-label="${label}">
      </label>`;
    }).join('');

  form.addEventListener('input', (e) => {
    const { name, value, dataset } = /** @type {HTMLInputElement} */ (e.target);
    if (dataset.field) {
      if (updateSubEvent(state, Number(dataset.index), dataset.field, value, lang)) commit();
      return;
    }
    if (dataset.menuIndex) {
      if (renameMenuOption(state, Number(dataset.menuIndex), value, lang)) commit();
      return;
    }
    if (dataset.questionIndex) {
      if (updateQuestion(state, Number(dataset.questionIndex), value, lang)) commit();
      return;
    }
    if (dataset.registryField) {
      if (updateRegistryLink(state, Number(dataset.registryIndex), dataset.registryField, value, lang)) commit();
      return;
    }
    if (e.target === styleBlock) {
      fillStyle();
      return;
    }
    if (dataset.envelope) {
      if (setEnvelope(state, dataset.envelope, value, lang)) commit();
      return;
    }
    if (dataset.style) {
      if (setTextStyle(state, styleBlock.value, dataset.style, value, lang)) commit();
      settlePreview();
      return;
    }
    if (!updateInvite(state, name, value, lang)) return;
    commit();
    if (name === 'accent') settlePreview();
  });

  // Steps. The step buttons and Back and Continue show one step's panels. The new panel rises in like a confirmation
  // panel and takes focus, so a screen reader starts reading the step.
  const stepButtons = /** @type {HTMLButtonElement[]} */ ([...document.querySelectorAll('#steps .editor-step')]);
  const stepPanels = /** @type {HTMLElement[]} */ ([...form.querySelectorAll('[data-step-panel]')]);
  const stepBack = /** @type {HTMLButtonElement} */ (document.getElementById('stepBack'));
  const stepNext = /** @type {HTMLButtonElement} */ (document.getElementById('stepNext'));

  function showStep(step, { focus = true } = {}) {
    const index = STEPS.indexOf(step);
    main.dataset.step = step;
    for (const button of stepButtons) {
      if (button.dataset.step === step) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    for (const panel of stepPanels) panel.hidden = panel.dataset.stepPanel !== step;
    stepBack.hidden = index === 0;
    stepNext.hidden = index === STEPS.length - 1;
    phonePreview.hidden = step !== 'review';
    envelopeStage.hidden = step !== 'envelope';
    rsvpPreview.hidden = step !== 'rsvp';
    render();
    if (!focus) return;
    const panel = stepPanels.find((p) => p.dataset.stepPanel === step);
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest' });
    animate([panel], RISE, { duration: 250, easing: 'ease-out' });
  }

  for (const button of stepButtons) button.addEventListener('click', () => showStep(button.dataset.step));
  stepBack.addEventListener('click', () => showStep(STEPS[STEPS.indexOf(main.dataset.step) - 1]));
  stepNext.addEventListener('click', () => showStep(STEPS[STEPS.indexOf(main.dataset.step) + 1]));

  // On narrow layouts keep focused controls clear of the floating Preview button.
  const jumpPreview = document.querySelector('.jump-preview');
  form.addEventListener('focusin', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const cover = jumpPreview.getBoundingClientRect();
        const rect = (target.closest('label') ?? target).getBoundingClientRect();
        const overlaps = rect.left < cover.right && cover.left < rect.right && rect.bottom > cover.top;
        if (cover.height && overlaps) scrollBy({ top: rect.bottom - cover.top + 16, behavior: 'instant' });
      });
    });
  });

  document.getElementById('reset').addEventListener('click', () => {
    if (!window.confirm(editorCopy.resetConfirm)) return;
    resetInvite(state, lang);
    fillForm();
    commit();
    setStatus(editorCopy.resetDone);
  });

  const canShareFile = (() => {
    if (!canShareLink || typeof navigator.canShare !== 'function') return false;
    try {
      return navigator.canShare({ files: [new File([], 'invite.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  })();

  async function renderPng() {
    await document.fonts.ready;
    const card = /** @type {HTMLElement} */ (previewCard.querySelector('.invite'));
    return htmlToImage.toPng(card, { pixelRatio: 1500 / card.offsetWidth });
  }

  document.getElementById('downloadPng').addEventListener('click', async (e) => {
    const button = /** @type {HTMLButtonElement} */ (e.currentTarget);
    if (typeof htmlToImage !== 'object') {
      setStatus(editorCopy.imageToolLoading);
      return;
    }
    button.disabled = true;
    setStatus(editorCopy.preparingImage, { keep: true });
    try {
      downloadDataUrl(await renderPng(), `${slug(state.d.title)}.png`);
      countAction('png_download');
      setStatus(editorCopy.downloaded);
    } catch {
      setStatus(editorCopy.downloadFailed);
    } finally {
      button.disabled = false;
    }
  });

  const sharePngButton = /** @type {HTMLButtonElement} */ (document.getElementById('sharePng'));
  sharePngButton.hidden = !canShareFile;
  sharePngButton.addEventListener('click', async () => {
    if (typeof htmlToImage !== 'object') {
      setStatus(editorCopy.imageToolLoading);
      return;
    }
    sharePngButton.disabled = true;
    setStatus(editorCopy.preparingImage, { keep: true });
    let dataUrl;
    try {
      dataUrl = await renderPng();
    } catch {
      setStatus(editorCopy.downloadFailed);
      sharePngButton.disabled = false;
      return;
    }
    const filename = `${slug(state.d.title)}.png`;
    try {
      const file = dataUrlToFile(dataUrl, filename);
      await navigator.share({ files: [file], title: eventPreviewMeta(state.d, localeOf(lang)).title });
      countAction('png_share');
      setStatus(editorCopy.inviteShared);
    } catch (error) {
      if (error?.name === 'AbortError') {
        setStatus('');
      } else {
        downloadDataUrl(dataUrl, filename);
        countAction('png_download');
        setStatus(editorCopy.downloaded);
      }
    } finally {
      sharePngButton.disabled = false;
    }
  });

  // Publishing and recovery.
  const publishButton = /** @type {HTMLButtonElement} */ (document.getElementById('publish'));
  const publishStatus = document.getElementById('publishStatus');
  const eventLinkInput = /** @type {HTMLInputElement} */ (document.getElementById('eventLink'));
  const whatsappEventLink = /** @type {HTMLAnchorElement} */ (document.getElementById('whatsappEventLink'));
  const trackerLink = /** @type {HTMLAnchorElement} */ (document.getElementById('trackerLink'));
  const publishedPanel = document.getElementById('published');

  function showPublished() {
    const cred = state.publishedEvent;
    const live = Boolean(cred && cred.version !== null);
    form.querySelectorAll('input[name="mode"]').forEach((/** @type {HTMLInputElement} */ input) => {
      input.disabled = live;
    });
    publishedPanel.hidden = !live;
    if (!live) setOutcome(publishedPanel, null);
    publishButton.lastChild.textContent = live ? editorCopy.publishChanges : editorCopy.publish;
    eventLinkInput.value = live ? eventLink(location.origin, cred.id, lang) : '';
    whatsappEventLink.href = live ? whatsappLink(state.d, localeOf(lang), eventLinkInput.value) : '#';
    trackerLink.href = live ? `${location.origin}${pagePath('manage', lang)}#${cred.id}` : '#';
  }

  function rememberEvent(cred) {
    state.publishedEvent = cred;
    const kept = drafts.keepEvent(state);
    showPublished();
    return kept;
  }

  publishButton.addEventListener('click', async () => {
    if (state.d.mode === 'guestList' && !state.d.date) {
      // The Details step hides the publish status, so the status under the preview repeats the message.
      publishStatus.textContent = editorCopy.guestListDate;
      setStatus(editorCopy.guestListDate, { keep: true });
      showStep('details', { focus: false });
      document.getElementById('date').focus();
      return;
    }
    const invalidLink = invalidRegistryLink(state.d);
    if (invalidLink !== -1) {
      publishStatus.textContent = UI[lang].registry.invalid;
      setStatus(UI[lang].registry.invalid, { keep: true });
      showStep('details', { focus: false });
      document.getElementById(`registry${invalidLink}-url`).focus();
      return;
    }
    state.publishedEvent ??= drafts.storedEvent();
    if (!state.publishedEvent) rememberEvent({ id: newId(), secret: newSecret(), version: null });
    const cred = state.publishedEvent;
    publishButton.disabled = true;
    publishStatus.textContent = editorCopy.publishing;
    setOutcome(publishedPanel, null);
    clearTimeout(saveTimer);
    drafts.save(state);
    await drafts.publish(state, async (draftId) => {
      let result = await client.publish(cred, state, draftId);
      // An invitation published before accounts has no owner, and its secret is its management secret, so the editor
      // claims it for the signed-in account and publishes again.
      if (result.status === 403 && !result.data?.verify && cred.version !== null && cred.secret) {
        const claimed = await client.claimInvitation(cred);
        result = claimed.ok ? await client.publish(cred, state, draftId) : claimed;
      }
      showPublishResult(cred, result);
      return result;
    });
    publishButton.disabled = false;
  });

  function showPublishResult(cred, result) {
    const transition = resolvePublishResult(cred, result);
    if (transition.action === 'remember') {
      const kept = rememberEvent(transition.nextCred);
      publishStatus.textContent = [transition.message, kept ? '' : editorCopy.storageRefused].join(' ').trim();
      if (transition.outcome) {
        showOutcome(
          publishedPanel,
          transition.outcome === 'published' ? editorCopy.publishedHeading : editorCopy.changesPublishedHeading,
        );
      }
    } else if (transition.statusKind === 'signIn' || transition.statusKind === 'verify') {
      // The draft stays where the store keeps it, and the account pages return to it after sign-in or confirmation.
      leaveFor(
        pagePath(transition.statusKind === 'signIn' ? 'sign-in' : 'verify-email', lang),
        `${location.pathname}${drafts.returnAddress(state)}`,
      );
    } else if (transition.action === 'forget') {
      rememberEvent(null);
      publishStatus.textContent = transition.statusKind === 'deleted' ? editorCopy.deletedOnServer : transition.message;
    } else {
      publishStatus.textContent = transition.message;
    }
  }

  document.getElementById('copyEventLink').addEventListener('click', () =>
    copyLink(eventLinkInput.value, editorCopy.copyPrompt, () => {
      countAction('invitation_link_copy');
      publishStatus.textContent = editorCopy.eventLinkCopied;
    }),
  );
  const shareEventLinkButton = /** @type {HTMLButtonElement} */ (document.getElementById('shareEventLink'));
  shareEventLinkButton.hidden = !canShareLink;
  shareEventLinkButton.addEventListener('click', () =>
    shareLinkNative(
      state,
      lang,
      editorCopy.copyPrompt,
      eventLinkInput.value,
      () => {
        countAction('invitation_link_share');
        publishStatus.textContent = editorCopy.eventLinkShared;
      },
      () => {
        countAction('invitation_link_copy');
        publishStatus.textContent = editorCopy.eventLinkCopied;
      },
    ),
  );

  showPublished();
  fillForm();
  showStep(STEPS[0], { focus: false });
  if (notice) setStatus(notice, { keep: true });
}
