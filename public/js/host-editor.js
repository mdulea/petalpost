// Host editor mode of editor.html and ro/editor.html: the tabs of TABS beside the stage, which shows the card, on the
// Envelope tab the envelope, and at Share both. Every change goes through invite.js, repaints the stage and is saved
// by drafts, a draft store of drafts.js, which keeps it in this browser or in the signed-in host's account. editor.js
// loads this module only for a host, so guest visits skip it.
import { createClient, createCounter } from './api-client.js';
import { blockAt } from './card-layout.js';
import { cardFile, paintCard, paintSamples, saveFile } from './card.js';
import { closeDialog, notify, openDialog } from './dialog.js';
import { canShareLink, copyLink, createLimitAlert, shareLinkNative } from './editor-shared.js';
import {
  ENVELOPE_STYLE,
  PAPER,
  WAX,
  envelopeStyle,
  monogram,
  renderCard,
  renderEnvelope,
  renderSuite,
  tableStyle,
} from './envelope.js';
import { icon } from './glyphs.js';
import { openGuestPreview } from './guest-preview.js';
import { ENVELOPE_LABELS, UI, accentLabel, localeOf, pagePath } from './i18n.js';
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
  eventPreviewMeta,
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
  whatsappLink,
} from './invite.js';
import { downloadKeepsake } from './keepsake.js';
import { resolvePublishResult } from './publish-recovery.js';
import { attachCounter } from './reply-fields.js';
import { newId, newSecret } from './rsvp.js';
import { leaveFor } from './session.js';
import { ACCENTS, displayDate, escapeHtml, getTemplate, templatesFor } from './templates.js';

// The tabs in order. The last one, Share, opens from the header and from the end of the Envelope tab.
const TABS = ['text', 'design', 'details', 'rsvp', 'envelope', 'share'];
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

export function initHostEditor({ state, drafts, notice = null, lang }) {
  const editorCopy = UI[lang].editor;
  const copy = UI[lang].studio;
  const guestPreview = UI[lang].gallery.preview;
  const client = createClient(fetch, { lang });
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);
  const template = () => getTemplate(state.t, lang);
  const isLive = () => Boolean(state.publishedEvent && state.publishedEvent.version !== null);

  let tab = 'text';
  let showLiner = false;
  let publishMessage = notice ?? '';
  let publishing = false;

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
      ${button('share', icon('open', 18) + copy.tabs.share, 'btn small')}</div>
    <div class="workspace">
      <section class="stage" aria-label="${copy.stage}">
        <div class="stagePaper"></div>
        <div class="stageTools">${button('preview', icon('eye', 18) + guestPreview)}
          ${button('png', icon('download', 18) + copy.png, '', '', copy.png)}
          ${tool('enlarge', 'full', copy.enlarge)}</div>
      </section>
      <section class="panel" aria-label="${copy.heading}">
        <nav class="tabs" aria-label="${copy.steps}">${TABS.slice(0, 5)
          .map((name) => button('tab', copy.tabs[name], '', name))
          .join('')}</nav>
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
    showStage();
    save();
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push(snapshot());
    Object.assign(state, JSON.parse(from.pop()));
    lastKey = '';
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
  const swatches = (label, items) =>
    `<div class="field" role="group" aria-label="${label}">${label}<div class="swatches">${items.join('')}</div></div>`;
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
        ${swatches(copy.accent, [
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
        ${swatches(copy.paper, colors('color', PAPER))}
        ${button('liner', linerLabel(), 'textLink')}
        ${select('liner', copy.lining, style.liner)}
        ${swatches(copy.seal, colors('seal', WAX))}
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

    share: () => {
      const { d } = state;
      const live = isLive();
      const url = live ? eventLink(location.origin, state.publishedEvent.id, lang) : '';
      return `<h2>${copy.review}</h2>
        <div class="summary"><h3>${escapeHtml(d.title.trim() || UI[lang].myInvitations.untitled)}</h3>
          <p>${escapeHtml(displayDate(d, lang))}<br>${escapeHtml([d.venue, d.address].filter(Boolean).join(', '))}</p></div>
        ${button('preview', icon('eye') + guestPreview, 'btn outline')}
        ${button('png', icon('download') + copy.png, 'btn outline')}
        ${canShareFile ? button('sharePng', icon('share') + copy.sharePng, 'btn outline') : ''}
        ${button('keepsake', icon('open') + copy.keepsake, 'btn outline')}
        <p class="fileNote">${copy.keepsakeNote}</p>
        <div class="group" id="published" tabindex="-1"><h3>${copy.link}</h3>
          <p id="publishStatus" role="status">${escapeHtml(publishMessage)}</p>
          ${
            live
              ? `<div class="row links">${button('copyLink', icon('copy', 17) + copy.copyLink, 'textLink')}
                ${canShareLink ? button('shareLink', icon('share', 17) + copy.shareLink, 'textLink') : ''}
                <a class="textLink" id="whatsappEventLink" href="${escapeHtml(whatsappLink(d, localeOf(lang), url))}" target="_blank" rel="noopener">WhatsApp</a>
                <a class="textLink" id="eventLink" href="${escapeHtml(url)}" target="_blank" rel="noopener">${copy.openLink}</a></div>
                <a class="btn outline" id="trackerLink" href="${pagePath('manage', lang)}#${state.publishedEvent.id}">${copy.tracker}</a>`
              : `<p>${copy.linkHint}</p>`
          }</div>`;
    },
  };

  const linerLabel = () => icon('open', 18) + (showLiner ? copy.closeFlap : copy.seeLining);

  // keep leaves the panel's scroll position, for a change within the open tab.
  function showTab(name, { keep = false } = {}) {
    const offset = keep ? form.scrollTop : 0;
    tab = name;
    main.dataset.tab = name;
    form.innerHTML = panels[name]();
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
      name === 'share'
        ? `<button type="button" class="btn" data-act="publish" id="publish"${publishing ? ' disabled' : ''}>${icon('link')}${isLive() ? editorCopy.publishChanges : editorCopy.publish}</button>`
        : button('tab', name === 'envelope' ? copy.review : copy.next, 'btn', TABS[TABS.indexOf(name) + 1]);
    showStage();
  }

  // The stage
  let blocks = [];
  function showStage() {
    stage.style.cssText = tableStyle(template());
    holder.classList.toggle('showEnv', tab === 'envelope');
    holder.classList.toggle('withPost', tab === 'share');
    holder.classList.toggle('showLiner', tab === 'envelope' && showLiner);
    if (tab === 'envelope') {
      holder.innerHTML = button('preview', renderEnvelope(template(), state.d), 'trySeal', '', guestPreview);
    } else {
      if (tab === 'share') holder.innerHTML = renderSuite(template(), state.d, { lang });
      else if (!holder.querySelector(':scope > canvas')) holder.innerHTML = renderCard(template(), state.d.title);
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
    if (target.tagName !== 'CANVAS' || tab === 'share') return;
    const box = target.getBoundingClientRect();
    const place = BLOCK_FIELDS[blockAt(blocks, ((e.clientY - box.top) / box.height) * 1200)];
    if (!place) return;
    if (tab !== place[0]) showTab(place[0]);
    document.getElementById(place[1]).focus();
  });

  form.addEventListener('submit', (e) => e.preventDefault());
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

  // Files
  const canShareFile = (() => {
    if (!canShareLink || typeof navigator.canShare !== 'function') return false;
    try {
      return navigator.canShare({ files: [new File([], 'invite.png', { type: 'image/png' })] });
    } catch {
      return false;
    }
  })();
  const savePng = (file) => {
    saveFile(file, file.name);
    countAction('png_download');
    notify(editorCopy.downloaded);
  };
  // Runs a download with its button disabled, and says so when it fails.
  async function withButton(pressed, run) {
    pressed.disabled = true;
    try {
      await run();
    } catch {
      notify(editorCopy.downloadFailed);
    } finally {
      pressed.disabled = false;
    }
  }
  async function sharePng() {
    const file = await cardFile(template(), state.d, lang);
    try {
      await navigator.share({ files: [file], title: eventPreviewMeta(state.d, localeOf(lang)).title });
      countAction('png_share');
      notify(editorCopy.inviteShared);
    } catch (error) {
      if (error?.name !== 'AbortError') savePng(file);
    }
  }

  // Publishing
  function say(message) {
    publishMessage = message;
    if (tab === 'share') showTab('share', { keep: true });
    if (message) notify(message);
  }
  function rememberEvent(cred) {
    state.publishedEvent = cred;
    return drafts.keepEvent(state);
  }
  // Opens the tab and field that keeps the invitation from publishing.
  function askFor(name, id, message) {
    showTab(name);
    document.getElementById(id).focus();
    notify(message);
  }
  async function publish() {
    if (state.d.mode === 'guestList' && !state.d.date) return askFor('details', 'date', editorCopy.guestListDate);
    const invalidLink = invalidRegistryLink(state.d);
    if (invalidLink !== -1) return askFor('details', `registry${invalidLink}-url`, UI[lang].registry.invalid);
    state.publishedEvent ??= drafts.storedEvent();
    if (!state.publishedEvent) rememberEvent({ id: newId(), secret: newSecret(), version: null });
    const cred = state.publishedEvent;
    publishing = true;
    publishMessage = editorCopy.publishing;
    showTab('share', { keep: true });
    clearTimeout(saveTimer);
    drafts.save(state);
    showSaved();
    let message = '';
    let published = false;
    await drafts.publish(state, async (draftId) => {
      const result = await client.publish(cred, state, draftId);
      published = result.ok;
      message = applyPublishResult(cred, result);
      return result;
    });
    publishing = false;
    say(message);
    // The panel is new after a publish, so the focus goes to the links, or back to the button when it failed.
    if (tab === 'share') document.getElementById(published ? 'published' : 'publish')?.focus();
  }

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
      leaveFor(
        pagePath(next.statusKind === 'signIn' ? 'sign-in' : 'verify-email', lang),
        `${location.pathname}${drafts.returnAddress(state)}`,
      );
      return '';
    }
    if (next.action === 'forget') {
      rememberEvent(null);
      return next.statusKind === 'deleted' ? editorCopy.deletedOnServer : next.message;
    }
    return next.message;
  }

  const linkCopied = () => {
    countAction('invitation_link_copy');
    notify(editorCopy.eventLinkCopied);
  };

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
    share: () => showTab('share'),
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
    png: (_, pressed) => withButton(pressed, async () => savePng(await cardFile(template(), state.d, lang))),
    sharePng: (_, pressed) => withButton(pressed, sharePng),
    keepsake: (_, pressed) =>
      withButton(pressed, async () => {
        notify(copy.keepsakePreparing);
        await downloadKeepsake(template(), state.d, lang);
        notify(copy.keepsakeDone);
      }),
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
    publish,
    copyLink: () => copyLink(form.querySelector('#eventLink').getAttribute('href'), editorCopy.copyPrompt, linkCopied),
    shareLink: () =>
      shareLinkNative(
        state,
        lang,
        editorCopy.copyPrompt,
        form.querySelector('#eventLink').getAttribute('href'),
        () => {
          countAction('invitation_link_share');
          notify(editorCopy.eventLinkShared);
        },
        linkCopied,
      ),
  };
  main.addEventListener('click', (e) => {
    const pressed = /** @type {HTMLButtonElement} */ (/** @type {Element} */ (e.target).closest('[data-act]'));
    if (pressed) actions[pressed.dataset.act]?.(pressed.dataset.value, pressed);
  });

  showSaved();
  showTab('text');
  if (notice) notify(notice);
}
