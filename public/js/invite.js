import { eventFields, isValidDate } from './countdown.js';
import { ENVELOPE_STYLE, envelopeChoice, sealInitials } from './envelope.js';
import { UI, localeOf, normalizeLang } from './i18n.js';
import {
  fromBase64url,
  ID_PATTERN,
  newId,
  personalLink,
  SECRET_PATTERN,
  toBase64url,
  viewLink,
  viewLinkSecret,
} from './rsvp.js';
import { accentHex, formatWhen, getTemplate, localizeTemplate, TEMPLATES, displayDate } from './templates.js';

export const FIELD_LIMITS = {
  eyebrow: 60,
  title: 80,
  hosts: 60,
  date: null,
  time: null,
  venue: 60,
  address: 90,
  message: 110,
  rsvp: 40,
};
export const FIELDS = Object.keys(FIELD_LIMITS);

export const WORDING_FIELDS = ['eyebrow', 'title', 'hosts', 'message', 'rsvp'];
export const UPDATE_NOTICE_LIMIT = 500;

export function validateUpdateNotice(value) {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false, value: null };
  const text = value.replace(/\r\n?/g, '\n').trim();
  if (!text || [...text].length > UPDATE_NOTICE_LIMIT || !text.isWellFormed() || /(?!\n)\p{Cc}/u.test(text)) {
    return { ok: false, value: null };
  }
  return { ok: true, value: text };
}

export const charsLeft = (length, limit) => (length > limit * 0.8 ? Math.max(0, limit - length) : null);

export const MODES = ['open', 'guestList'];

export const modeOf = (d) => (MODES.includes(d?.mode) ? d.mode : 'open');

export const EDITABLE = [...FIELDS, 'accent', 'mode', 'collect', 'deadline'];

export const collectsReplies = (d) => d?.collect !== false;

const isDeadline = (v) => v === '' || isValidDate(v);

const FIELD_FORMATS = {
  date: (v) => v === '' || isValidDate(v),
  time: (v) => /^(([01]\d|2[0-3]):[0-5]\d)?$/.test(v),
};

const fits = (v, limit, format) => typeof v === 'string' && (!limit || v.length <= limit) && (!format || format(v));

export const SUB_EVENT_LIMITS = { name: 40, date: null, time: null, venue: 60 };
export const SUB_EVENT_FIELDS = Object.keys(SUB_EVENT_LIMITS);
export const MAX_SUB_EVENTS = 8;

export const SUB_EVENT_ID = /^[A-Za-z0-9_-]{1,22}$/;
const idOf = (subEvent, index) => subEvent.id ?? String(index + 1);

export const subEventIds = (d) => (d?.subEvents ?? []).map(idOf);

export function partySubEventIds(d, invited = []) {
  const ids = subEventIds(d);
  const chosen = ids.filter((id) => invited.includes(id));
  return chosen.length ? chosen : ids;
}

export function normalizePartySubEvents(d, chosen) {
  const all = subEventIds(d);
  if (
    !all.length ||
    !Array.isArray(chosen) ||
    !chosen.length ||
    new Set(chosen).size !== chosen.length ||
    !chosen.every((id) => all.includes(id))
  ) {
    return null;
  }
  return chosen.length === all.length ? [] : all.filter((id) => chosen.includes(id));
}

export function partyInvite(d, invited = []) {
  if (!d?.subEvents?.length) return d;
  const ids = partySubEventIds(d, invited);
  const subEvents = d.subEvents.map((e, i) => ({ ...e, id: idOf(e, i) })).filter((e) => ids.includes(e.id));
  return { ...d, subEvents };
}

export const subEventLabels = (d, lang = 'en') =>
  (d?.subEvents ?? []).map((e, i) => ({
    id: idOf(e, i),
    name: e.name || UI[normalizeLang(lang)].subEventReplies.untitled(i + 1),
  }));

export const MENU_OPTION_LIMIT = 40;
export const MAX_MENU_OPTIONS = 6;

export const menuOptionIds = (d) => (d?.menu ?? []).map((option) => option.id);

export const menuLabels = (d, lang = 'en') =>
  (d?.menu ?? []).map((option, i) => ({
    id: option.id,
    name: option.name || UI[normalizeLang(lang)].menu.untitled(i + 1),
  }));

export const QUESTION_LIMIT = 100;
export const MAX_QUESTIONS = 3;

export const questionIds = (d) => (d?.questions ?? []).map((question) => question.id);

export const questionLabels = (d, lang = 'en') =>
  (d?.questions ?? []).map((question, i) => ({
    id: question.id,
    name: question.text || UI[normalizeLang(lang)].questions.untitled(i + 1),
  }));

export const REGISTRY_LIMITS = { title: 60, url: 500, note: 140 };
export const REGISTRY_FIELDS = Object.keys(REGISTRY_LIMITS);
export const MAX_REGISTRY_LINKS = 10;

export const isHttpsUrl = (url) =>
  typeof url === 'string' && /^https:\/\/[^\s/?#]+\S*$/i.test(url) && URL.canParse(url);

export const guestRegistry = (d) => (d?.registry ?? []).filter((link) => isHttpsUrl(link.url));

const makeRegistryLink = (source) =>
  Object.fromEntries(
    REGISTRY_FIELDS.map((f) => [f, typeof source?.[f] === 'string' ? source[f].slice(0, REGISTRY_LIMITS[f]) : '']),
  );

function makeIdList(source, max, key, limit) {
  const list = Array.isArray(source) ? source.slice(0, max) : [];
  const ids = new Set();
  return list.map((item) => {
    const o = item && typeof item === 'object' ? item : {};
    const id = typeof o.id === 'string' && SUB_EVENT_ID.test(o.id) && !ids.has(o.id) ? o.id : newId();
    ids.add(id);
    return { id, [key]: typeof o[key] === 'string' ? o[key].slice(0, limit) : '' };
  });
}

function validIdList(source, max, key, limit) {
  const list = source ?? [];
  const valid = (o) =>
    o &&
    typeof o === 'object' &&
    Object.keys(o).length === 2 &&
    typeof o.id === 'string' &&
    SUB_EVENT_ID.test(o.id) &&
    fits(o[key], limit);
  return (
    Array.isArray(list) &&
    list.length <= max &&
    list.every(valid) &&
    new Set(list.map((o) => o.id)).size === list.length
  );
}

function makeEnvelope(source) {
  if (!source || typeof source !== 'object') return null;
  const envelope = {};
  for (const property of Object.keys(ENVELOPE_STYLE)) {
    const choice = envelopeChoice(property, source[property]);
    if (choice) envelope[property] = choice;
  }
  const initials = sealInitials(source.initials);
  if (initials) envelope.initials = initials;
  return Object.keys(envelope).length ? envelope : null;
}

function makeSubEvent(source, index) {
  const s = source && typeof source === 'object' ? source : {};
  return {
    id: typeof s.id === 'string' && SUB_EVENT_ID.test(s.id) ? s.id : String(index + 1),
    ...Object.fromEntries(
      SUB_EVENT_FIELDS.map((f) => [
        f,
        fits(s[f], null, FIELD_FORMATS[f]) ? s[f].slice(0, SUB_EVENT_LIMITS[f] ?? undefined) : '',
      ]),
    ),
  };
}

export function makeInviteData(template, source, lang = 'en') {
  const s = { ...source };
  const d = { ...localizeTemplate(template, lang).defaults };
  FIELDS.forEach((f) => {
    if (typeof s[f] !== 'string' || (FIELD_FORMATS[f] && !FIELD_FORMATS[f](s[f]))) return;
    d[f] = FIELD_LIMITS[f] ? s[f].slice(0, FIELD_LIMITS[f]) : s[f];
  });
  d.accent = accentHex(s.accent);
  d.mode = modeOf(s);
  if (s.collect === false) d.collect = false;
  if (isDeadline(s.deadline)) d.deadline = s.deadline;
  const subEvents = Array.isArray(s.subEvents) ? s.subEvents.slice(0, MAX_SUB_EVENTS).map(makeSubEvent) : [];

  const seen = new Set();
  for (const e of subEvents) {
    if (seen.has(e.id)) e.id = newId();
    seen.add(e.id);
  }
  if (subEvents.length) d.subEvents = subEvents;
  const menu = makeIdList(s.menu, MAX_MENU_OPTIONS, 'name', MENU_OPTION_LIMIT);
  if (menu.length) d.menu = menu;
  const questions = makeIdList(s.questions, MAX_QUESTIONS, 'text', QUESTION_LIMIT);
  if (questions.length) d.questions = questions;
  const registry = Array.isArray(s.registry) ? s.registry.slice(0, MAX_REGISTRY_LINKS).map(makeRegistryLink) : [];
  if (registry.length) d.registry = registry;

  const envelope = makeEnvelope(s.envelope);
  if (envelope) d.envelope = envelope;
  return d;
}

export function updateInvite(state, name, value, lang = 'en') {
  if (!EDITABLE.includes(name)) return false;
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, [name]: value }, lang);
  return true;
}

export function setEnvelope(state, property, value, lang = 'en') {
  if (!Object.hasOwn(ENVELOPE_STYLE, property) && property !== 'initials') return false;
  state.d = makeInviteData(
    getTemplate(state.t, lang),
    { ...state.d, envelope: { ...state.d.envelope, [property]: value } },
    lang,
  );
  return true;
}

const subEventsOf = (state) => state.d.subEvents ?? [];
function setSubEvents(state, subEvents, lang) {
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, subEvents }, lang);
}

export function addSubEvent(state, lang = 'en') {
  const list = subEventsOf(state);
  if (list.length >= MAX_SUB_EVENTS) return false;
  setSubEvents(state, [...list, { id: newId() }], lang);
  return true;
}

export function updateSubEvent(state, index, name, value, lang = 'en') {
  const list = subEventsOf(state);
  if (!list[index] || !SUB_EVENT_FIELDS.includes(name)) return false;
  setSubEvents(state, list.with(index, { ...list[index], [name]: value }), lang);
  return true;
}

export function moveSubEvent(state, index, offset, lang = 'en') {
  const list = subEventsOf(state);
  const to = index + offset;
  if (!list[index] || !list[to]) return false;
  setSubEvents(state, list.with(index, list[to]).with(to, list[index]), lang);
  return true;
}

export function removeSubEvent(state, index, lang = 'en') {
  const list = subEventsOf(state);
  if (!list[index]) return false;
  setSubEvents(
    state,
    list.filter((_, i) => i !== index),
    lang,
  );
  return true;
}

const menuOf = (state) => state.d.menu ?? [];
function setMenu(state, menu, lang) {
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, menu }, lang);
}

export function addMenuOption(state, lang = 'en') {
  const list = menuOf(state);
  if (list.length >= MAX_MENU_OPTIONS) return false;
  setMenu(state, [...list, { id: newId(), name: '' }], lang);
  return true;
}

export function renameMenuOption(state, index, name, lang = 'en') {
  const list = menuOf(state);
  if (!list[index]) return false;
  setMenu(state, list.with(index, { ...list[index], name }), lang);
  return true;
}

export function removeMenuOption(state, index, lang = 'en') {
  const list = menuOf(state);
  if (!list[index]) return false;
  setMenu(
    state,
    list.filter((_, i) => i !== index),
    lang,
  );
  return true;
}

const questionsOf = (state) => state.d.questions ?? [];
function setQuestions(state, questions, lang) {
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, questions }, lang);
}

export function addQuestion(state, lang = 'en') {
  const list = questionsOf(state);
  if (list.length >= MAX_QUESTIONS) return false;
  setQuestions(state, [...list, { id: newId(), text: '' }], lang);
  return true;
}

export function updateQuestion(state, index, text, lang = 'en') {
  const list = questionsOf(state);
  if (!list[index]) return false;
  setQuestions(state, list.with(index, { ...list[index], text }), lang);
  return true;
}

export function removeQuestion(state, index, lang = 'en') {
  const list = questionsOf(state);
  if (!list[index]) return false;
  setQuestions(
    state,
    list.filter((_, i) => i !== index),
    lang,
  );
  return true;
}

const registryOf = (state) => state.d.registry ?? [];
function setRegistry(state, registry, lang) {
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, registry }, lang);
}

export function addRegistryLink(state, lang = 'en') {
  const list = registryOf(state);
  if (list.length >= MAX_REGISTRY_LINKS) return false;
  setRegistry(state, [...list, {}], lang);
  return true;
}

export function updateRegistryLink(state, index, field, value, lang = 'en') {
  const list = registryOf(state);
  if (!list[index] || !REGISTRY_FIELDS.includes(field)) return false;
  setRegistry(state, list.with(index, { ...list[index], [field]: value }), lang);
  return true;
}

export function removeRegistryLink(state, index, lang = 'en') {
  const list = registryOf(state);
  if (!list[index]) return false;
  setRegistry(
    state,
    list.filter((_, i) => i !== index),
    lang,
  );
  return true;
}

export const invalidRegistryLink = (d) => (d.registry ?? []).findIndex((link) => !isHttpsUrl(link.url));

export function resetWording(state, lang = 'en') {
  const { defaults } = getTemplate(state.t, lang);
  const text = Object.fromEntries(WORDING_FIELDS.map((f) => [f, defaults[f]]));
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, ...text }, lang);
}

export function matchEnvelope(state, lang = 'en') {
  const { initials } = state.d.envelope ?? {};
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, envelope: { initials } }, lang);
}

export function switchTemplate(state, id, lang = 'en') {
  const from = getTemplate(state.t, lang);
  const to = getTemplate(id, lang);
  const kept = { ...state.d };
  FIELDS.forEach((f) => {
    if (kept[f] === from.defaults[f]) delete kept[f];
  });
  state.d = makeInviteData(to, { ...kept, accent: null }, lang);
  state.t = to.id;
}

function restoreInvite(value, lang = 'en') {
  if (!value || typeof value !== 'object') return null;
  const template = getTemplate(value.t, lang);
  return { t: template.id, d: makeInviteData(template, value.d, lang) };
}

export function readPublished(value, { draft = false } = {}) {
  if (!value || typeof value !== 'object' || !TEMPLATES.some((t) => t.id === value.t)) return null;
  const s = value.d;
  if (!s || typeof s !== 'object') return null;
  const hasMode = Object.hasOwn(s, 'mode');
  const keys =
    FIELDS.length +
    1 +
    (hasMode ? 1 : 0) +
    (Object.hasOwn(s, 'subEvents') ? 1 : 0) +
    (Object.hasOwn(s, 'menu') ? 1 : 0) +
    (Object.hasOwn(s, 'questions') ? 1 : 0) +
    (Object.hasOwn(s, 'registry') ? 1 : 0) +
    (Object.hasOwn(s, 'styles') ? 1 : 0) +
    (Object.hasOwn(s, 'envelope') ? 1 : 0) +
    (Object.hasOwn(s, 'collect') ? 1 : 0) +
    (Object.hasOwn(s, 'deadline') ? 1 : 0);
  if (Object.keys(s).length !== keys || (hasMode && !MODES.includes(s.mode))) return null;
  const valid = FIELDS.every((f) => fits(s[f], FIELD_LIMITS[f], FIELD_FORMATS[f]));
  if (!valid || !(s.accent === null || accentHex(s.accent))) return null;
  if (Object.hasOwn(s, 'collect') && typeof s.collect !== 'boolean') return null;
  if (Object.hasOwn(s, 'deadline') && !isDeadline(s.deadline)) return null;
  const subEvents = s.subEvents ?? [];
  const validSubEvent = (e) =>
    e &&
    typeof e === 'object' &&
    Object.keys(e).length === SUB_EVENT_FIELDS.length + (Object.hasOwn(e, 'id') ? 1 : 0) &&
    (!Object.hasOwn(e, 'id') || (typeof e.id === 'string' && SUB_EVENT_ID.test(e.id))) &&
    SUB_EVENT_FIELDS.every((f) => fits(e[f], SUB_EVENT_LIMITS[f], FIELD_FORMATS[f]));
  if (!Array.isArray(subEvents) || subEvents.length > MAX_SUB_EVENTS || !subEvents.every(validSubEvent)) return null;
  const ids = subEvents.map(idOf);
  if (new Set(ids).size !== ids.length) return null;
  if (!validIdList(s.menu, MAX_MENU_OPTIONS, 'name', MENU_OPTION_LIMIT)) return null;
  if (!validIdList(s.questions, MAX_QUESTIONS, 'text', QUESTION_LIMIT)) return null;
  const registry = s.registry ?? [];
  const validLink = (link) =>
    link &&
    typeof link === 'object' &&
    Object.keys(link).length === REGISTRY_FIELDS.length &&
    REGISTRY_FIELDS.every((f) => fits(link[f], REGISTRY_LIMITS[f])) &&
    (draft || isHttpsUrl(link.url));
  if (!Array.isArray(registry) || registry.length > MAX_REGISTRY_LINKS || !registry.every(validLink)) return null;

  const styles = s.styles ?? {};
  if (typeof styles !== 'object' || Array.isArray(styles)) return null;
  const hasEnvelope = Object.hasOwn(s, 'envelope');

  const envelope = makeEnvelope(s.envelope);
  const validEnvelope =
    envelope &&
    !Array.isArray(s.envelope) &&
    Object.keys(envelope).length === Object.keys(s.envelope).length &&
    envelope.initials === s.envelope.initials;
  if (hasEnvelope && !validEnvelope) return null;
  const d = {};
  FIELDS.forEach((f) => {
    d[f] = s[f];
  });
  d.accent = accentHex(s.accent);
  d.mode = modeOf(s);
  if (s.collect === false) d.collect = false;
  if (Object.hasOwn(s, 'deadline')) d.deadline = s.deadline;
  if (subEvents.length) {
    d.subEvents = subEvents.map((e, i) => ({
      id: ids[i],
      ...Object.fromEntries(SUB_EVENT_FIELDS.map((f) => [f, e[f]])),
    }));
  }
  if (s.menu?.length) d.menu = s.menu.map(({ id, name }) => ({ id, name }));
  if (s.questions?.length) d.questions = s.questions.map(({ id, text }) => ({ id, text }));
  if (registry.length) d.registry = registry.map(({ title, url, note }) => ({ title, url, note }));
  if (hasEnvelope) d.envelope = { ...envelope };
  return { t: value.t, d };
}

export const eventLink = (origin, id, lang = 'en') => `${origin}${normalizeLang(lang) === 'ro' ? '/ro' : ''}/e/${id}`;

export function partyLinks(origin, eventId, party) {
  const base = eventLink(origin, eventId, party.lang);
  return {
    personal: personalLink(base, party.id, party.secret),
    preview: async () => viewLink(base, party.id, await viewLinkSecret(party.secret, party.id)),
  };
}

export function eventPreviewMeta(data, locale = 'en-US') {
  const isRo = typeof locale === 'string' && locale.toLowerCase().startsWith('ro');
  const title = (data.title || '').trim() || (isRo ? 'Ești invitat' : 'You are invited');
  const when = formatWhen(data.date, data.time, locale);
  const where = (data.venue || '').trim() || (data.address || '').trim();
  const details = [when, where].filter(Boolean).join(' · ');
  return {
    title,
    pageTitle: `${title} | Petalpost`,
    details,
    description:
      details ||
      (isRo
        ? 'Ești invitat. Deschide invitația pentru a vedea detaliile și a confirma participarea.'
        : 'You are invited. Open the invitation to see the details and reply.'),
  };
}

export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function whatsappLink(data, locale, url) {
  const { title, details } = eventPreviewMeta(data, locale);
  const code = locale?.toLowerCase().startsWith('ro') ? 'ro' : 'en';
  const replies = collectsReplies(data) && modeOf(data) === 'open';
  return whatsappUrl([title, details, inviteLine(data, code, replies), url].filter(Boolean).join('\n'));
}

function inviteLine(data, code, replies) {
  const { openInvitation, openAndReply } = UI[code].personal;
  if (!replies) return openInvitation;
  return openAndReply(data.deadline ? displayDate({ date: data.deadline }, code) : '');
}

export function personalMessage(party, data, url) {
  const code = normalizeLang(party.lang);
  const name = typeof party.name === 'string' ? party.name.trim() : '';
  const greeting = name ? UI[code].personal.greeting(name) : '';
  const { title, details } = eventPreviewMeta(data, localeOf(code));
  const ask = inviteLine(data, code, collectsReplies(data));
  return [greeting, UI[code].personal.inviteTo, title, details, ask, url].filter(Boolean).join('\n');
}

export function reminderMessage(party, url) {
  const { greeting, reminder } = UI[normalizeLang(party.lang)].personal;
  return [greeting(party.name), reminder, url].join('\n');
}

export function updateMessage(party, update, url) {
  const copy = UI[normalizeLang(party.lang)].personal;
  return [copy.greeting(party.name), copy.updateHeading, update, url].join('\n');
}

export const CONTACT = 'contact@petalpost.ro';

export function reportLink(url, lang = 'en') {
  const copy = UI[normalizeLang(lang)].report;
  return `mailto:${CONTACT}?subject=${encodeURIComponent(copy.subject)}&body=${encodeURIComponent(copy.body(url))}`;
}

export const editorUrl = (id, lang = 'en') =>
  `${normalizeLang(lang) === 'ro' ? '/ro/editor.html' : 'editor.html'}?t=${encodeURIComponent(id)}`;

export const templatePreviewUrl = (id, lang = 'en') =>
  `${normalizeLang(lang) === 'ro' ? '/ro/model.html' : '/template.html'}?t=${encodeURIComponent(id)}`;

export function shareLink(base, record) {
  return `${base}?view=1#d=${encodeState({ t: record.t, d: record.d })}`;
}

export function draftOf(record) {
  const { t, d } = record;
  return JSON.stringify(record.draftId ? { id: record.draftId, t, d } : { t, d });
}

function readPublishedEvent(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object') return null;
  const { id, secret, version } = value;
  const validVersion = version === null || (Number.isInteger(version) && version > 0);
  if (!ID_PATTERN.test(id) || !(secret === null || SECRET_PATTERN.test(secret)) || !validVersion) return null;
  return { id, secret, version };
}

export function openInvite({
  pathname = '',
  search = '',
  hash = '',
  draft = null,
  publishedEvent = null,
  lang = 'en',
}) {
  const code = normalizeLang(lang);
  const params = new URLSearchParams(search);
  const requested = params.get('t');
  if (pathname.startsWith('/e/') || pathname.startsWith('/ro/e/')) {
    const match = pathname.match(/^(?:\/ro)?\/e\/([^/]+)$/);
    const event = match && ID_PATTERN.test(match[1]) ? match[1] : null;
    return {
      ...restoreInvite({ t: requested }, code),
      guest: true,
      sample: false,
      broken: !event,
      event,
      publishedEvent: null,
    };
  }
  const guest = params.get('view') === '1';
  const owned = guest ? null : readPublishedEvent(publishedEvent);
  const hasShareHash = hash.startsWith('#d=');
  const shared = hasShareHash ? restoreInvite(decodeState(hash.slice(3)), code) : null;
  if (shared) return { ...shared, guest, sample: false, broken: false, event: null, publishedEvent: owned };
  if (guest) {
    if (hasShareHash) {
      return {
        ...restoreInvite({ t: requested }, code),
        guest,
        sample: false,
        broken: true,
        event: null,
        publishedEvent: null,
      };
    }
    if (params.get('sample') === '1') {
      return {
        ...restoreInvite({ t: requested }, code),
        guest,
        sample: true,
        broken: false,
        event: null,
        publishedEvent: null,
      };
    }
    const event = ID_PATTERN.test(params.get('e') ?? '') ? params.get('e') : null;
    return {
      ...restoreInvite({ t: requested }, code),
      guest,
      sample: false,
      broken: !event,
      event,
      publishedEvent: null,
    };
  }
  let saved;
  try {
    saved = JSON.parse(draft);
  } catch {
    saved = null;
  }
  const draftId = ID_PATTERN.test(saved?.id) ? saved.id : null;
  const state = {
    ...(restoreInvite(saved, code) || restoreInvite({ t: requested }, code)),
    ...(draftId ? { draftId } : {}),
    guest,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: owned,
  };
  if (requested && requested !== state.t) switchTemplate(state, requested, code);
  return state;
}

const storageKey = (name, lang = 'en') => (normalizeLang(lang) === 'ro' ? `petalpost:ro:${name}` : `petalpost:${name}`);

function readStorage(storage, key) {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(storage, key, value) {
  try {
    if (value == null) storage.removeItem(key);
    else storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export const storedInvite = (storage, lang = 'en') => ({
  draft: readStorage(storage, storageKey('draft', lang)),
  publishedEvent: readStorage(storage, storageKey('event', lang)),
});

export const storedPublishedEvent = (storage, lang = 'en') =>
  readPublishedEvent(readStorage(storage, storageKey('event', lang)));

export function clearStoredInvite(storage, lang = 'en') {
  writeStorage(storage, storageKey('draft', lang), null);
  writeStorage(storage, storageKey('event', lang), null);
}

export function saveDraft(state, storage, lang = 'en') {
  if (!state.guest) writeStorage(storage, storageKey('draft', lang), draftOf(state));
}

export function savePublishedEvent(state, storage, lang = 'en') {
  if (state.guest) return false;
  return writeStorage(storage, storageKey('event', lang), state.publishedEvent && JSON.stringify(state.publishedEvent));
}

export function copyWording(storage, wording, id, lang = 'en') {
  const code = normalizeLang(lang);
  let saved;
  try {
    saved = JSON.parse(readStorage(storage, storageKey('draft', code)));
  } catch {
    saved = null;
  }
  const record = restoreInvite(saved, code) || restoreInvite({ t: id }, code);
  const text = Object.fromEntries(
    WORDING_FIELDS.filter((f) => typeof wording[f] === 'string').map((f) => [f, wording[f]]),
  );
  record.d = makeInviteData(getTemplate(record.t, code), { ...record.d, ...text }, code);
  const page = code === 'ro' ? '/ro/editor.html' : '/editor.html';
  const draftId = ID_PATTERN.test(saved?.id) ? saved.id : newId();
  return writeStorage(storage, storageKey('draft', code), draftOf({ ...record, draftId }))
    ? `${page}?draft=${draftId}`
    : `${page}#d=${encodeState(record)}`;
}

const encodeState = (value) => toBase64url(new TextEncoder().encode(JSON.stringify(value)));

function decodeState(text) {
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64url(text)));
  } catch {
    return null;
  }
}

export const mapLink = (data) =>
  data.address ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(data.address)}` : null;

export const slug = (text) =>
  (text || 'invite')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'invite';

function icsEscape(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
}

function foldIcs(line) {
  let folded = '';
  let size = 0;
  for (const ch of line) {
    const octets = new TextEncoder().encode(ch).length;
    if (size + octets > 75) {
      folded += '\r\n ';
      size = 1;
    }
    folded += ch;
    size += octets;
  }
  return folded;
}

const ALARMS = ['-P1D', '-PT2H'];

export function calendarEntries(data) {
  const place = [data.venue, data.address].filter(Boolean).join(', ');

  const subEvents = (data.subEvents ?? []).map((s, i) => ({
    name: s.name,
    date: s.date,
    time: s.time,
    summary: [data.title, s.name].filter(Boolean).join(': '),
    location: s.venue || place,
    uidEnd: `-${i + 1}`,
  }));
  const invitation = { name: '', date: data.date, time: data.time, summary: data.title, location: place, uidEnd: '' };
  const dated = subEvents.filter((e) => e.date);
  return (dated.length ? dated : [invitation])
    .filter((e) => e.date)
    .map((e) => {
      const [year, month, day, hour, minute] = eventFields(e);
      const start = new Date(Date.UTC(year, month, day, hour, minute));
      return { ...e, start, end: new Date(start.getTime() + 3 * 60 * 60 * 1000) };
    });
}

const calendarDetails = (data) => [data.hosts, data.message, data.rsvp].filter(Boolean).join('\n');

const compactTime = (date) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, '');

export function googleCalendarLink(data, entry) {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: entry.summary,
    dates: `${compactTime(entry.start)}/${compactTime(entry.end)}`,
    details: calendarDetails(data),
    location: entry.location,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function outlookCalendarLink(data, entry) {
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    subject: entry.summary,
    startdt: entry.start.toISOString().slice(0, 19),
    enddt: entry.end.toISOString().slice(0, 19),
    body: calendarDetails(data),
    location: entry.location,
  });
  return `https://outlook.live.com/calendar/0/action/compose?${params}`;
}

export function buildIcs(data, now) {
  const entries = calendarEntries(data);
  if (!entries.length) return null;
  const stamp = `${compactTime(now)}Z`;
  const description = icsEscape(calendarDetails(data));
  const events = entries.flatMap((e) => [
    'BEGIN:VEVENT',
    `UID:${e.date.replace(/-/g, '')}-${slug(data.title)}${e.uidEnd}@petalpost`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${compactTime(e.start)}`,
    `DTEND:${compactTime(e.end)}`,
    `SUMMARY:${icsEscape(e.summary)}`,
    `LOCATION:${icsEscape(e.location)}`,
    `DESCRIPTION:${description}`,
    ...ALARMS.flatMap((trigger) => [
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `TRIGGER:${trigger}`,
      `DESCRIPTION:${icsEscape(e.summary)}`,
      'END:VALARM',
    ]),
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Petalpost//Invite//EN', ...events, 'END:VCALENDAR']
    .map(foldIcs)
    .join('\r\n');
}
