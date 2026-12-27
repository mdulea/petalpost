// Host editor mode of editor.html and ro/editor.html: the tabs of TABS beside the stage, which shows the card, or on
// the Envelope tab the envelope. Share opens share-sheet.js, which publishes through this module. Every change goes
// through invite.js, repaints the stage and is saved by drafts, a draft store of drafts.js, which keeps it in this
// browser or in the signed-in host's account. editor.js loads this module only for a host, so guest visits skip it.
import { createClient, createCounter } from './api-client.js';
import { blockAt } from './card-layout.js';
import { paintCard, paintSamples } from './card.js';
import { closeDialog, notify, openDialog } from './dialog.js';
import { createLimitAlert } from './editor-shared.js';
import {
  ENVELOPE_STYLE,
  PAPER,
  WAX,
  envelopeStyle,
  monogram,
  renderCard,
  renderEnvelope,
  tableStyle,
} from './envelope.js';
import { icon } from './glyphs.js';
import { openGuestPreview } from './guest-preview.js';
import { ENVELOPE_LABELS, UI, accentLabel, pagePath } from './i18n.js';
import {
  FIELD_LIMITS,
  MAX_MENU_OPTIONS,
  MAX_QUESTIONS,
  MAX_REGISTRY_LINKS,
  MAX_SUB_EVENTS,
  MENU_OPTION_LIMIT,
  QUESTION_LIMIT,
  REGISTRY_LIMITS,
  SUB_EVENT_LIMITS,
  WORDING_FIELDS,
  addMenuOption,
  addQuestion,
  addRegistryLink,
  addSubEvent,
  collectsReplies,
  eventLink,
  invalidRegistryLink,
  matchEnvelope,
  moveSubEvent,
  removeMenuOption,
  removeQuestion,
  removeRegistryLink,
  removeSubEvent,
  renameMenuOption,
  resetWording,
  setEnvelope,
  switchTemplate,
  updateInvite,
  updateQuestion,
  updateRegistryLink,
  updateSubEvent,
} from './invite.js';
import { resolvePublishResult } from './publish-recovery.js';
import { attachCounter } from './reply-fields.js';
import { newId, newSecret } from './rsvp.js';
import { SIGNED_IN_KEY, leaveFor, storage } from './session.js';
import { shareChecks } from './share-checks.js';
import { openShareSheet } from './share-sheet.js';
import { ACCENTS, escapeHtml, getTemplate, templatesFor } from './templates.js';

// The tabs in order. Share opens from the header and from the end of the last tab.
const TABS = ['text', 'design', 'details', 'rsvp', 'envelope'];
const HISTORY_LIMIT = 60;
// The tab that holds the field of each block of the card, for a press on the card.
const BLOCK_FIELDS = {
  ...Object.fromEntries(WORDING_FIELDS.map((f) => [f, ['text', f]])),
  ...Object.fromEntries(['date', 'venue', 'address'].map((f) => [f, ['details', f]])),
};

// The lists that the host adds to: the most items, and the functions that add, change and remove one.
const LISTS = {
  subEvents: { max: MAX_SUB_EVENTS, add: addSubEvent, remove: removeSubEvent },
  registry: { max: MAX_REGISTRY_LINKS, add: addRegistryLink, remove: removeRegistryLink },
  menu: { max: MAX_MENU_OPTIONS, add: addMenuOption, remove: removeMenuOption },
  questions: { max: MAX_QUESTIONS, add: addQuestion, remove: removeQuestion },
};

// share opens the Share sheet at once, for a host who comes back from the account pages to send the invitation.
export function initHostEditor({ state, drafts, notice = null, share = false, lang }) {
  const editorCopy = UI[lang].editor;
  const copy = UI[lang].studio;
  const guestPreview = UI[lang].gallery.preview;
  const client = createClient(fetch, { lang });
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);
  const template = () => getTemplate(state.t, lang);
  const isLive = () => Boolean(state.publishedEvent && state.publishedEvent.version !== null);

  let tab = 'text';
  let showLiner = false;
  // Whether guests see an earlier version of a published invitation. A draft in this browser does not record it, so it
  // counts as changed after a reload.
  let changed = isLive() && (!drafts.tracksChanges || Boolean(state.draftId));

  const button = (act, html, css = '', value = '', label = '') =>
    `<button type="button" data-act="${act}"${css && ` class="${css}"`}${value !== '' ? ` data-value="${value}"` : ''}${label && ` aria-label="${label}"`}>${html}</button>`;
  const tool = (act, name, label, value = '') =>
    `<button type="button" class="tool" data-act="${act}"${value !== '' ? ` data-value="${value}"` : ''} title="${label}" aria-label="${label}">${icon(name)}</button>`;

  const main = document.getElementById('main');
  main.className = 'studio';
  main.innerHTML = `<h1 class="visually-hidden">${copy.heading}</h1>
    <div class="studioHead"><a class="tool" href="${pagePath('my-invitations', lang)}" title="${copy.back}" aria-label="${copy.back}">${icon('back')}</a>
      <a class="brand" href="${pagePath('home', lang)}"><img alt="" src="/art/mark.svg" width="43" height="43">Petalpost</a>
      <span class="status" id="status" role="status"></span>
      ${tool('undo', 'undo', copy.undo)}${tool('redo', 'redo', copy.redo)}${tool('preview', 'eye', guestPreview)}
      ${button('share', icon('share', 18) + copy.share, 'btn small')}</div>
    <div class="workspace">
      <section class="stage" aria-label="${copy.stage}">
        <div class="stagePaper"></div>
        <div class="stageTools">${button('preview', icon('eye', 18) + guestPreview)}
          ${tool('enlarge', 'full', copy.enlarge)}</div>
      </section>
      <section class="panel" aria-label="${copy.heading}">
        <nav class="tabs" aria-label="${copy.steps}">${TABS.map((name) => button('tab', copy.tabs[name], '', name)).join('')}</nav>
        <form class="controls" id="form" novalidate></form><div class="panelFoot"></div>
      </section>
    </div>`;
  const form = /** @type {HTMLFormElement} */ (main.querySelector('.controls'));
  const stage = /** @type {HTMLElement} */ (main.querySelector('.stage'));
  const holder = /** @type {HTMLElement} */ (main.querySelector('.stagePaper'));
  const foot = main.querySelector('.panelFoot');
  const status = document.getElementById('status');
  const undoButton = /** @type {HTMLButtonElement} */ (main.querySelector('[data-act="undo"]'));
  const redoButton = /** @type {HTMLButtonElement} */ (main.querySelector('[data-act="redo"]'));
  const limitAlert = createLimitAlert();

  // Saving
  /** @type {ReturnType<typeof setTimeout>} */
  let saveTimer;
  const showSaved = () => {
    status.innerHTML = icon('check', 16) + editorCopy.saved;
  };
  function save() {
    clearTimeout(saveTimer);
    status.textContent = editorCopy.saving;
    saveTimer = setTimeout(() => {
      drafts.save(state);
      showSaved();
    }, 250);
  }

  // Undo and redo step through the design and the content. Changes to one field within 850ms are one step.
  const past = [];
  const future = [];
  let lastKey = '';
  let lastTime = 0;
  const snapshot = () => JSON.stringify({ t: state.t, d: state.d });
  // Runs apply, which changes state through invite.js, and records, shows and saves the result. key names the field
  // for a typed change, and is empty for a change that is its own step.
  function change(apply, key = '') {
    const before = snapshot();
    apply();
    if (snapshot() === before) return;
    const now = Date.now();
    if (!key || key !== lastKey || now - lastTime > 850) {
      past.push(before);
      if (past.length > HISTORY_LIMIT) past.shift();
    }
    future.length = 0;
    lastKey = key;
    lastTime = now;
    changed = isLive();
    showStage();
    save();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(snapshot());
    Object.assign(state, JSON.parse(from.pop()));
    lastKey = '';
    changed = isLive();
    showTab(tab, { keep: true });
    save();
  }

  // The fields. data-key names what a field changes: a field of the invitation, or <list>.<index>.<field>.
  function field(key, id, label, value, { type = 'text', limit = null, attrs = '' } = {}) {
    const args = `id="${id}" name="${id}" data-key="${key}"${limit ? ` maxlength="${limit}"` : ''} ${attrs}`;
    const text = escapeHtml(value ?? '');
    return `<label class="field">${label}${
      type === 'area'
        ? `<textarea rows="3" ${args}>${text}</textarea>`
        : `<input type="${type}" value="${text}" ${args}>`
    }</label>`;
  }
  const inviteField = (name, type = 'text') =>
    field(name, name, copy.fields[name], state.d[name], { type, limit: FIELD_LIMITS[name] });
  const toggle = (key, label, checked, disabled = false) =>
    `<label class="toggle"><input type="checkbox" id="${key}" data-key="${key}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}>${label}</label>`;
  const swatch = (key, value, color, label, pressed) =>
    `<button type="button" class="swatch" data-act="swatch" data-value="${key}:${value}" aria-pressed="${pressed}" title="${label}" aria-label="${label}" style="--color:${color}"></button>`;
  // The buttons name themselves to a screen reader, and the picked one's name shows beside the label.
  const swatches = (label, picked, items) =>
    `<div class="field" role="group" aria-label="${label}"><span class="swatchLabel">${label}<strong>${picked}</strong></span><div class="swatches">${items.join('')}</div></div>`;
  const select = (property, label, value) =>
    `<label class="field">${label}<select id="envelope-${property}" data-key="envelope.${property}">${ENVELOPE_STYLE[
      property
    ]
      .map(
        (option) =>
          `<option value="${option}"${option === value ? ' selected' : ''}>${ENVELOPE_LABELS[lang][property][option]}</option>`,
      )
      .join('')}</select></label>`;

  // One of LISTS under its heading. item gives the fields of an item and its index.
  function list(name, item) {
    const items = state.d[name] ?? [];
    const words = copy.lists[name];
    return `<div class="group" id="${name}"><h3>${words.heading}</h3>
      ${items.map((entry, i) => `<div class="sub" role="group" aria-label="${words.item} ${i + 1}">${item(entry, i, tool('remove', 'trash', `${copy.remove}: ${words.item} ${i + 1}`, `${name}.${i}`))}</div>`).join('')}
      ${items.length < LISTS[name].max ? button('add', icon('plus', 17) + words.add, 'textLink', name) : ''}</div>`;
  }

  const panels = {
    text: () => `<h2>${copy.wording}</h2>
      ${WORDING_FIELDS.map((f) => inviteField(f, f === 'message' ? 'area' : 'text')).join('')}
      <div class="row"><a class="textLink" href="${pagePath('wording', lang)}" target="_blank" rel="noopener">${copy.ideas}</a>
      ${button('reset', copy.reset, 'textLink')}</div>`,

    design: () => {
      const { accent } = state.d;
      const original = getTemplate(state.t, lang).colors.accent;
      return `<h2>${copy.design}</h2>
        <div class="row templateName"><span id="templateName">${escapeHtml(template().name)}</span>${button('change', copy.change, 'textLink')}</div>
        ${swatches(copy.accent, accent ? accentLabel(accent, lang) : copy.original, [
          swatch('accent', '', original, copy.original, !accent),
          ...ACCENTS.map(({ hex }) => swatch('accent', hex, hex, accentLabel(hex, lang), accent === hex)),
        ])}`;
    },

    details: () => `<h2>${copy.when}</h2>
      <div class="row">${inviteField('date', 'date')}${inviteField('time', 'time')}</div>
      ${inviteField('venue')}${inviteField('address')}
      ${list('subEvents', (entry, i, remove) => {
        const part = (f, type = 'text') =>
          field(`subEvents.${i}.${f}`, `sub${i}-${f}`, copy.lists.subEvents[f], entry[f], {
            type,
            limit: SUB_EVENT_LIMITS[f],
          });
        const last = state.d.subEvents.length - 1;
        const moves = [
          i > 0
            ? button('move', copy.up, 'textLink', `${i}:-1`, `${copy.up}: ${copy.lists.subEvents.item} ${i + 1}`)
            : '',
          i < last
            ? button('move', copy.down, 'textLink', `${i}:1`, `${copy.down}: ${copy.lists.subEvents.item} ${i + 1}`)
            : '',
        ].join('');
        return `<div class="row">${part('name')}${remove}</div>
          <div class="row">${part('date', 'date')}${part('time', 'time')}</div>${part('venue')}
          ${moves ? `<div class="row moves">${moves}</div>` : ''}`;
      })}
      ${list('registry', (entry, i, remove) => {
        const part = (f, type, attrs = '') =>
          field(`registry.${i}.${f}`, `registry${i}-${f}`, copy.lists.registry[f], entry[f], {
            type,
            limit: REGISTRY_LIMITS[f],
            attrs,
          });
        return `<div class="row">${part('title', 'text')}${remove}</div>
          ${part('url', 'url', 'placeholder="https://"')}${part('note', 'text')}`;
      })}`,

    rsvp: () => {
      const { d } = state;
      const guestList = d.mode === 'guestList';
      const live = isLive();
      const single = (name, key, limit) => (entry, i, remove) =>
        `<div class="row">${field(`${name}.${i}`, `${key}${i}`, `${copy.lists[name].item} ${i + 1}`, entry.name ?? entry.text, { limit })}${remove}</div>`;
      return `<h2>${copy.replies}</h2>
        ${toggle('collect', copy.collect, collectsReplies(d))}
        ${
          collectsReplies(d)
            ? `${toggle('restricted', copy.restricted, guestList, live)}
              <p id="modeHint">${guestList ? copy.restrictedHint : copy.openHint}${live ? ` ${copy.modeLive}` : ''}</p>
              ${field('deadline', 'deadline', copy.deadline, d.deadline, { type: 'date' })}
              ${list('menu', single('menu', 'menu', MENU_OPTION_LIMIT))}
              ${list('questions', single('questions', 'question', QUESTION_LIMIT))}`
            : ''
        }`;
    },

    envelope: () => {
      const style = envelopeStyle(template(), state.d);
      const labels = ENVELOPE_LABELS[lang];
      const colors = (property, palette) =>
        Object.keys(palette).map((value) =>
          swatch(property, value, palette[value], labels[property][value], style[property] === value),
        );
      return `<h2>${copy.envelope}</h2>
        <div class="row">${button('preview', icon('play', 18) + copy.opening, 'textLink')}${button('match', copy.match, 'textLink')}</div>
        ${swatches(copy.paper, labels.color[style.color], colors('color', PAPER))}
        ${button('liner', linerLabel(), 'textLink')}
        ${select('liner', copy.lining, style.liner)}
        ${swatches(copy.seal, labels.seal[style.seal], colors('seal', WAX))}
        ${select('emblem', copy.emblem, style.emblem)}
        ${
          style.emblem === 'initial'
            ? field('envelope.initials', 'sealInitials', copy.initials, state.d.envelope?.initials, {
                limit: 3,
                attrs: `placeholder="${escapeHtml(monogram(state.d.title) ?? '')}"`,
              })
            : ''
        }`;
    },
  };

  const linerLabel = () => icon('open', 18) + (showLiner ? copy.closeFlap : copy.seeLining);

  // keep leaves the panel's scroll position, for a change within the open tab.
  function showTab(name, { keep = false } = {}) {
    const offset = keep ? form.scrollTop : 0;
    tab = name;
    main.dataset.tab = name;
    form.innerHTML = `${panels[name]()}<p class="studioHelp"><a class="textLink" href="${pagePath('help', lang)}" target="_blank" rel="noopener">${copy.help}</a></p>`;
    form.scrollTop = offset;
    for (const other of /** @type {NodeListOf<HTMLElement>} */ (main.querySelectorAll('.tabs button'))) {
      other.setAttribute('aria-pressed', String(other.dataset.value === name));
    }
    for (const input of /** @type {NodeListOf<HTMLInputElement>} */ (
      form.querySelectorAll('input[maxlength], textarea[maxlength]')
    )) {
      attachCounter(input, input.maxLength, { lang, liveRegion: limitAlert });
    }
    foot.innerHTML =
      name === TABS.at(-1)
        ? button('share', icon('share') + copy.share, 'btn')
        : button('tab', copy.next, 'btn', TABS[TABS.indexOf(name) + 1]);
    showStage();
  }

  // The stage
  let blocks = [];
  function showStage() {
    stage.style.cssText = tableStyle(template());
    holder.classList.toggle('showEnv', tab === 'envelope');
    holder.classList.toggle('showLiner', tab === 'envelope' && showLiner);
    if (tab === 'envelope') {
      holder.innerHTML = button('preview', renderEnvelope(template(), state.d), 'trySeal', '', guestPreview);
    } else {
      if (!holder.querySelector(':scope > canvas')) holder.innerHTML = renderCard(template(), state.d.title);
      paintCard(holder.querySelector('canvas'), template(), state.d, { resolution: 900, lang }).then(
        (placed) => {
          if (placed) blocks = placed;
        },
        () => notify(editorCopy.downloadFailed),
      );
    }
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
  }
  // A press on a text of the card moves to its field.
  holder.addEventListener('click', (e) => {
    const target = /** @type {Element} */ (e.target);
    if (target.tagName !== 'CANVAS') return;
    const box = target.getBoundingClientRect();
    const place = BLOCK_FIELDS[blockAt(blocks, ((e.clientY - box.top) / box.height) * 1200)];
    if (!place) return;
    if (tab !== place[0]) showTab(place[0]);
    document.getElementById(place[1]).focus();
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  // Safari scrolls a focused field only until its caret shows, which leaves the field's lower edge under the panel's
  // foot. A field already in full view does not move.
  form.addEventListener('focusin', (e) => {
    const field = /** @type {HTMLElement} */ (e.target);
    if (field.matches('input:not([type="checkbox"]), textarea')) field.scrollIntoView({ block: 'nearest' });
  });
  form.addEventListener('input', (e) => {
    const input = /** @type {HTMLInputElement} */ (e.target);
    const { key } = input.dataset;
    if (!key) return;
    const [group, index, name] = key.split('.');
    const { value } = input;
    if (group === 'collect') change(() => updateInvite(state, 'collect', input.checked, lang));
    else if (group === 'restricted') {
      change(() => updateInvite(state, 'mode', input.checked ? 'guestList' : 'open', lang));
    } else if (group === 'envelope') {
      if (index === 'liner') showLiner = true;
      if (index === 'emblem') showLiner = false;
      change(() => setEnvelope(state, index, value, lang), key);
    } else if (group === 'subEvents') change(() => updateSubEvent(state, Number(index), name, value, lang), key);
    else if (group === 'registry') change(() => updateRegistryLink(state, Number(index), name, value, lang), key);
    else if (group === 'menu') change(() => renameMenuOption(state, Number(index), value, lang), key);
    else if (group === 'questions') change(() => updateQuestion(state, Number(index), value, lang), key);
    else change(() => updateInvite(state, group, value, lang), key);
    if (input.type === 'checkbox' || input.tagName === 'SELECT') {
      showTab(tab, { keep: true });
      document.getElementById(input.id).focus({ preventScroll: true });
    }
  });

  // Publishing
  const signedInBefore = () => storage()?.getItem(SIGNED_IN_KEY) === '1';
  function rememberEvent(cred) {
    state.publishedEvent = cred;
    return drafts.keepEvent(state);
  }
  // Opens the tab and field that keeps the invitation from publishing.
  function askFor(name, id, message = '') {
    closeDialog();
    showTab(name);
    document.getElementById(id).focus();
    if (message) notify(message);
    return { ok: false, message: '' };
  }
  // Publishes the current invitation for the Share sheet, and resolves {ok, message} to show in it.
  async function publish() {
    if (state.d.mode === 'guestList' && !state.d.date) return askFor('details', 'date', editorCopy.guestListDate);
    const invalidLink = invalidRegistryLink(state.d);
    if (invalidLink !== -1) return askFor('details', `registry${invalidLink}-url`, UI[lang].registry.invalid);
    state.publishedEvent ??= drafts.storedEvent();
    if (!state.publishedEvent) rememberEvent({ id: newId(), secret: newSecret(), version: null });
    const cred = state.publishedEvent;
    clearTimeout(saveTimer);
    drafts.save(state);
    showSaved();
    let message = '';
    let published = false;
    const sent = snapshot();
    await drafts.publish(state, async (draftId) => {
      const result = await client.publish(cred, state, draftId);
      published = result.ok;
      message = applyPublishResult(cred, result);
      return result;
    });
    changed = isLive() && !(published && snapshot() === sent);
    // The Share sheet shows the message, unless the host closed it meanwhile.
    if (message && !document.querySelector('.shareSheet[open]')) notify(message);
    return { ok: published, message };
  }

  // field names a check of share-checks.js: a field of the invitation, or subEvents.<index>.date.
  function editCheck(field) {
    const [list, index, part] = field.split('.');
    if (list === 'subEvents') askFor('details', `sub${index}-${part}`);
    else askFor(BLOCK_FIELDS[field][0], field);
  }
  const openShare = () =>
    openShareSheet({
      lang,
      invitation: () => ({ template: template(), d: state.d }),
      live: () =>
        isLive()
          ? {
              url: eventLink(location.origin, state.publishedEvent.id, lang),
              tracker: `${pagePath('manage', lang)}#${state.publishedEvent.id}`,
            }
          : null,
      changed: () => changed,
      checks: () => shareChecks(state.d, template().defaults, new Date()),
      edit: editCheck,
      publish,
      needsAccount: !drafts.tracksChanges,
      countAction,
    });

  // Applies the result to the state and gives the message to show.
  function applyPublishResult(cred, result) {
    const next = resolvePublishResult(cred, result);
    if (next.action === 'remember') {
      const kept = rememberEvent(next.nextCred);
      const outcome =
        next.outcome &&
        (next.outcome === 'published' ? editorCopy.publishedHeading : editorCopy.changesPublishedHeading);
      return [outcome, next.message, kept ? '' : editorCopy.storageRefused].filter(Boolean).join('. ');
    }
    if (next.statusKind === 'signIn' || next.statusKind === 'verify') {
      // The draft stays where the store keeps it, and the account pages return to it after sign-in or confirmation.
      // A browser that never signed in most likely belongs to a new host.
      const page = next.statusKind === 'verify' ? 'verify-email' : signedInBefore() ? 'sign-in' : 'sign-up';
      leaveFor(pagePath(page, lang), `${location.pathname}${drafts.returnAddress(state)}#share`);
      return '';
    }
    if (next.action === 'forget') {
      rememberEvent(null);
      return next.statusKind === 'deleted' ? editorCopy.deletedOnServer : next.message;
    }
    return next.message;
  }

  function pickDesign() {
    const modal = openDialog(
      `<h2>${copy.change}</h2><p>${copy.changeHint}</p>
      <div class="gallery">${templatesFor(lang)
        .map((item) =>
          button('switch', renderCard(item, item.name, { sample: true }) + escapeHtml(item.name), 'pick', item.id),
        )
        .join('')}</div>`,
      'picker',
      copy.change,
    );
    paintSamples(modal);
    modal.querySelector('.gallery').addEventListener('click', (e) => {
      const picked = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest('[data-act="switch"]'));
      if (!picked) return;
      change(() => switchTemplate(state, picked.dataset.value, lang));
      closeDialog();
      showTab(tab);
    });
  }

  const actions = {
    tab: (value) => {
      showTab(value);
      /** @type {HTMLElement} */ (main.querySelector(`.tabs [data-value="${value}"]`))?.focus({ preventScroll: true });
    },
    share: openShare,
    undo: () => travel(past, future),
    redo: () => travel(future, past),
    preview: () => openGuestPreview(template(), state.d),
    enlarge: () => {
      const modal = openDialog(
        tab === 'envelope' ? renderEnvelope(template(), state.d) : renderCard(template(), state.d.title),
        'fullCard',
        copy.enlarge,
      );
      const canvas = /** @type {HTMLCanvasElement} */ (modal.querySelector('canvas'));
      if (canvas && tab !== 'envelope') paintCard(canvas, template(), state.d, { resolution: 1200, lang });
    },
    reset: () => {
      change(() => resetWording(state, lang));
      showTab(tab, { keep: true });
      notify(editorCopy.resetDone);
    },
    match: () => {
      change(() => matchEnvelope(state, lang));
      showTab(tab, { keep: true });
    },
    liner: (_, pressed) => {
      showLiner = !showLiner;
      // The envelope and the pressed button stay in the page, so the flap moves and the focus stays.
      holder.classList.toggle('showLiner', showLiner);
      pressed.innerHTML = linerLabel();
    },
    swatch: (value) => {
      const [key, color] = value.split(':');
      if (key === 'seal') showLiner = false;
      change(() =>
        key === 'accent' ? updateInvite(state, 'accent', color || null, lang) : setEnvelope(state, key, color, lang),
      );
      showTab(tab, { keep: true });
      /** @type {HTMLElement} */ (form.querySelector(`[data-value="${value}"]`)).focus({ preventScroll: true });
    },
    add: (name) => {
      change(() => LISTS[name].add(state, lang));
      showTab(tab, { keep: true });
      /** @type {HTMLElement} */ (form.querySelector(`#${name} .sub:last-of-type input`)).focus();
    },
    remove: (value) => {
      const [name, index] = value.split('.');
      change(() => LISTS[name].remove(state, Number(index), lang));
      showTab(tab, { keep: true });
      const left = form.querySelectorAll(`#${name} .sub`);
      const next = left[Number(index)] ?? left[Number(index) - 1];
      /** @type {HTMLElement} */ (
        next?.querySelector('input') ?? form.querySelector(`[data-act="add"][data-value="${name}"]`)
      ).focus();
    },
    move: (value) => {
      const [index, offset] = value.split(':').map(Number);
      change(() => moveSubEvent(state, index, offset, lang));
      showTab(tab, { keep: true });
      const moved = form.querySelectorAll('#subEvents .sub')[index + offset];
      /** @type {HTMLElement} */ (
        moved.querySelector(`[data-value="${index + offset}:${offset}"]`) ?? moved.querySelector('[data-act="move"]')
      ).focus();
    },
    change: pickDesign,
  };
  main.addEventListener('click', (e) => {
    const pressed = /** @type {HTMLButtonElement} */ (/** @type {Element} */ (e.target).closest('[data-act]'));
    if (pressed) actions[pressed.dataset.act]?.(pressed.dataset.value, pressed);
  });

  showSaved();
  showTab('text');
  if (notice) notify(notice);
  else if (share) openShare();
}
