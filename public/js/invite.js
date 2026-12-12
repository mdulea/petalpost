// Invite records, share links and the calendar file. No DOM access, so tests/check-invite.js runs it in Node.

import { eventFields, isValidDate } from './countdown.js';
import { ENVELOPE_STYLE, sealInitials } from './envelope.js';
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
import { ACCENTS, formatWhen, getTemplate, localizeTemplate, TEMPLATES, TEXT_BLOCKS, TEXT_STYLE } from './templates.js';

// Text fields and their length limits; editor.js copies each limit to its input. Date and time have none.
export const FIELD_LIMITS = {
  eyebrow: 60,
  title: 48,
  hosts: 60,
  date: null,
  time: null,
  venue: 60,
  address: 90,
  message: 110,
  rsvp: 40,
};
export const FIELDS = Object.keys(FIELD_LIMITS);
export const UPDATE_NOTICE_LIMIT = 500;
// Validates and normalizes an untrusted updateNotice write: null clears it; otherwise a trimmed string of 1 to
// UPDATE_NOTICE_LIMIT code points with \r\n normalized to \n, well-formed Unicode, and no control characters other
// than \n. Returns {ok, value}.
export function validateUpdateNotice(value) {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false, value: null };
  const text = value.replace(/\r\n?/g, '\n').trim();
  if (!text || [...text].length > UPDATE_NOTICE_LIMIT || !text.isWellFormed() || /(?!\n)\p{Cc}/u.test(text)) {
    return { ok: false, value: null };
  }
  return { ok: true, value: text };
}
// The characters left in a field whose text has the length, once it passes 80% of the limit, or null at or below
// 80%. Text past the limit leaves 0.
export const charsLeft = (length, limit) => (length > limit * 0.8 ? Math.max(0, limit - length) : null);
// The modes of a published invitation. In the open mode any guest with the invitation link replies. In the guest-list
// mode the invitation link shows the invitation without a reply form. The open mode is the default.
export const MODES = ['open', 'guestList'];
// The mode of untrusted invitation data. A d without a mode, such as one stored before invitations had modes, is open.
export const modeOf = (d) => (MODES.includes(d?.mode) ? d.mode : 'open');
// Every name the editor form writes, and every key of a record.
export const EDITABLE = [...FIELDS, 'accent', 'mode'];
// Date and time take the editor input formats, YYYY-MM-DD for a real day and HH:MM, or empty for a cleared input.
const FIELD_FORMATS = {
  date: (v) => v === '' || isValidDate(v),
  time: (v) => /^(([01]\d|2[0-3]):[0-5]\d)?$/.test(v),
};
// A string within its limit and format, for a field of the invitation or of a sub-event.
const fits = (v, limit, format) => typeof v === 'string' && (!limit || v.length <= limit) && (!format || format(v));

// A sub-event is one part of the event, such as the civil ceremony, with its own name, date, time and venue. Date
// and time take the formats of the invitation's date and time. A record without sub-events has no subEvents key, so
// it keeps the shape of a record from before sub-events existed.
export const SUB_EVENT_LIMITS = { name: 40, date: null, time: null, venue: 60 };
export const SUB_EVENT_FIELDS = Object.keys(SUB_EVENT_LIMITS);
export const MAX_SUB_EVENTS = 8;
// A sub-event id keys the reply answers to that sub-event, so it stays with the sub-event through edits and moves.
// The editor gives a new sub-event a random id from newId. A sub-event stored before sub-events had ids has none,
// and its id is its position in the list, counted from 1. A random id is 22 characters, so it never equals a position.
export const SUB_EVENT_ID = /^[A-Za-z0-9_-]{1,22}$/;
const idOf = (subEvent, index) => subEvent.id ?? String(index + 1);
// The ids of the sub-events of d, a published d as readPublished returns it or as the database stores it, in order.
export const subEventIds = (d) => (d?.subEvents ?? []).map(idOf);
// The ids of the sub-events of d that a party is invited to, in d's order. invited is the party's stored list of
// sub-event ids. The empty list, which is the default, invites the party to every sub-event, including one the host
// adds later. A list that names none of d's sub-events, such as after the host removed them, also invites the party
// to every sub-event.
export function partySubEventIds(d, invited = []) {
  const ids = subEventIds(d);
  const chosen = ids.filter((id) => invited.includes(id));
  return chosen.length ? chosen : ids;
}
// Validates and normalizes an untrusted party sub-event subset write against d: chosen must be a non-empty list of
// distinct ids belonging to d. Returns [] when all sub-events are chosen (so later sub-events join automatically), the
// subset in d's order otherwise, or null when invalid.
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
// d as the personal link and the view link of a party show it: only the sub-events of partySubEventIds, each with its
// id. A d without sub-events is unchanged.
export function partyInvite(d, invited = []) {
  if (!d?.subEvents?.length) return d;
  const ids = partySubEventIds(d, invited);
  const subEvents = d.subEvents.map((e, i) => ({ ...e, id: idOf(e, i) })).filter((e) => ids.includes(e.id));
  return { ...d, subEvents };
}
// The {id, name} of each sub-event of d for the reply answers, where a sub-event without a name is part n.
export const subEventLabels = (d, lang = 'en') =>
  (d?.subEvents ?? []).map((e, i) => ({
    id: idOf(e, i),
    name: e.name || UI[normalizeLang(lang)].subEventReplies.untitled(i + 1),
  }));

// A menu option is one meal the host offers, such as standard, vegetarian or child. A reply gives a count for each
// option, keyed by its id. The editor gives a new option a random id from newId, and the id stays with the option
// through edits. A record without menu options has no menu key, so it keeps the shape of a record from before menus.
export const MENU_OPTION_LIMIT = 40;
export const MAX_MENU_OPTIONS = 6;
// The ids of the menu options of d, a published d as readPublished returns it or as the database stores it, in order.
export const menuOptionIds = (d) => (d?.menu ?? []).map((option) => option.id);
// The {id, name} of each menu option of d for the meal counts, where an option without a name is option n.
export const menuLabels = (d, lang = 'en') =>
  (d?.menu ?? []).map((option, i) => ({
    id: option.id,
    name: option.name || UI[normalizeLang(lang)].menu.untitled(i + 1),
  }));

// A custom question is one question of the host's own, such as a song request, of at most QUESTION_LIMIT characters.
// A guest may answer it in a reply, keyed by its id. The editor gives a new question a random id from newId, and the
// id stays with the question through edits. A record without questions has no questions key, so it keeps the shape of
// a record from before custom questions.
export const QUESTION_LIMIT = 100;
export const MAX_QUESTIONS = 3;
// The ids of the custom questions of d, a published d as readPublished returns it or as the database stores it.
export const questionIds = (d) => (d?.questions ?? []).map((question) => question.id);
// The {id, name} of each custom question of d for the answers, where a question without text is question n.
export const questionLabels = (d, lang = 'en') =>
  (d?.questions ?? []).map((question, i) => ({
    id: question.id,
    name: question.text || UI[normalizeLang(lang)].questions.untitled(i + 1),
  }));

// A registry link points guests to one of the host's gift registries or wish lists. It has a title, an address and an
// optional note, each cut to its limit, and the order is the host's. An invitation draft keeps any address text, so the
// host can type it, and a published invitation holds only https addresses. A record without registry links has no
// registry key, so it keeps the shape of a record from before registry links.
export const REGISTRY_LIMITS = { title: 60, url: 500, note: 140 };
export const REGISTRY_FIELDS = Object.keys(REGISTRY_LIMITS);
export const MAX_REGISTRY_LINKS = 10;
// Whether url is an absolute https address with a host and without spaces.
export const isHttpsUrl = (url) =>
  typeof url === 'string' && /^https:\/\/[^\s/?#]+\S*$/i.test(url) && URL.canParse(url);
// The registry links of d that guests see: those with an https address, in order. A share link from before
// publishing goes through makeInviteData only, so this check also keeps another scheme off the guest page.
export const guestRegistry = (d) => (d?.registry ?? []).filter((link) => isHttpsUrl(link.url));

// Untrusted source becomes a registry link: each field a string cut to its limit, or empty.
const makeRegistryLink = (source) =>
  Object.fromEntries(
    REGISTRY_FIELDS.map((f) => [f, typeof source?.[f] === 'string' ? source[f].slice(0, REGISTRY_LIMITS[f]) : '']),
  );

// Untrusted source becomes a list of at most max {id, [key]} items. An item keeps a valid id that no earlier item has,
// and else gets a new one. The text of key is cut to limit. Menu options and custom questions use it.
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

// Whether untrusted source, where missing counts as the empty list, is a list of at most max objects of exactly a
// SUB_EVENT_ID id, which no other item has, and a key text of at most limit characters.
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

// The valid properties of an untrusted block style, or null when none is valid. A size is a number of TEXT_STYLE.size
// or its text, as a select sends it.
function makeBlockStyle(source) {
  if (!source || typeof source !== 'object') return null;
  const style = {};
  if (TEXT_STYLE.font.includes(source.font)) style.font = source.font;
  const size = typeof source.size === 'string' ? Number(source.size) : source.size;
  if (TEXT_STYLE.size.includes(size)) style.size = size;
  if (TEXT_STYLE.color.includes(source.color)) style.color = source.color;
  return Object.keys(style).length ? style : null;
}

// The valid properties of an untrusted envelope style, with valid initials trimmed, or null when none is valid.
function makeEnvelope(source) {
  if (!source || typeof source !== 'object') return null;
  const envelope = Object.fromEntries(
    Object.keys(ENVELOPE_STYLE)
      .filter((p) => ENVELOPE_STYLE[p].includes(source[p]))
      .map((p) => [p, source[p]]),
  );
  const initials = sealInitials(source.initials);
  if (initials) envelope.initials = initials;
  return Object.keys(envelope).length ? envelope : null;
}

// Untrusted source at index becomes a sub-event: a valid id kept or else its position, each valid field cut to its
// limit, and an empty string for any other field.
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

// The only constructor for invite data: template sample text, then valid fields from source, cut to their limits.
export function makeInviteData(template, source, lang = 'en') {
  const s = { ...source };
  const d = { ...localizeTemplate(template, lang).defaults };
  FIELDS.forEach((f) => {
    if (typeof s[f] !== 'string' || (FIELD_FORMATS[f] && !FIELD_FORMATS[f](s[f]))) return;
    d[f] = FIELD_LIMITS[f] ? s[f].slice(0, FIELD_LIMITS[f]) : s[f];
  });
  d.accent = ACCENTS.some((a) => a.hex === s.accent) ? s.accent : null;
  d.mode = modeOf(s);
  const subEvents = Array.isArray(s.subEvents) ? s.subEvents.slice(0, MAX_SUB_EVENTS).map(makeSubEvent) : [];
  // A repeated id gets a new one, so each id names one sub-event.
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
  // A record whose blocks all keep the template's look has no styles key, so it keeps the shape of a record from
  // before styles existed.
  const styles = {};
  for (const block of TEXT_BLOCKS) {
    const style = makeBlockStyle(s.styles?.[block]);
    if (style) styles[block] = style;
  }
  if (Object.keys(styles).length) d.styles = styles;
  // Likewise a record that keeps the template's envelope style has no envelope key.
  const envelope = makeEnvelope(s.envelope);
  if (envelope) d.envelope = envelope;
  return d;
}

// Editor input for one field, through the same rules as makeInviteData. Returns false for an unknown name.
export function updateInvite(state, name, value, lang = 'en') {
  if (!EDITABLE.includes(name)) return false;
  state.d = makeInviteData(getTemplate(state.t, lang), { ...state.d, [name]: value }, lang);
  return true;
}

// Editor input for one style property of a text block, through the same rules as makeInviteData. An empty value
// gives the property back to the template. Returns false for an unknown block or property.
export function setTextStyle(state, block, property, value, lang = 'en') {
  if (!TEXT_BLOCKS.includes(block) || !Object.hasOwn(TEXT_STYLE, property)) return false;
  const style = { ...state.d.styles?.[block], [property]: value };
  state.d = makeInviteData(
    getTemplate(state.t, lang),
    { ...state.d, styles: { ...state.d.styles, [block]: style } },
    lang,
  );
  return true;
}

// Editor input for one envelope style property or the seal initials, through the same rules as makeInviteData. An
// empty value gives the property back to the template and clears the initials. Returns false for an unknown property.
export function setEnvelope(state, property, value, lang = 'en') {
  if (!Object.hasOwn(ENVELOPE_STYLE, property) && property !== 'initials') return false;
  state.d = makeInviteData(
    getTemplate(state.t, lang),
    { ...state.d, envelope: { ...state.d.envelope, [property]: value } },
    lang,
  );
  return true;
}

// The editor actions on the sub-events, each through makeInviteData. index counts from 0. Each returns false and
// changes nothing for an index or name outside the list, a move past either end, or an add at MAX_SUB_EVENTS.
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

// offset -1 moves the sub-event one place earlier, and 1 one place later.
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

// The editor actions on the menu options, each through makeInviteData. index counts from 0. Each returns false and
// changes nothing for an index outside the list or an add at MAX_MENU_OPTIONS.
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

// The editor actions on the custom questions, each through makeInviteData. index counts from 0. Each returns false
// and changes nothing for an index outside the list or an add at MAX_QUESTIONS.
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

// The editor actions on the registry links, each through makeInviteData. index counts from 0. Each returns false and
// changes nothing for an index or field outside the list or an add at MAX_REGISTRY_LINKS.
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

// The index of the first registry link of d without an https address, which publishing refuses, or -1.
export const invalidRegistryLink = (d) => (d.registry ?? []).findIndex((link) => !isHttpsUrl(link.url));

// Text goes back to the template sample, the accent, the text style and the envelope style to the template's; the mode
// stays.
// Sub-events, menu options, custom questions and registry links are text, so a reset removes them.
export function resetInvite(state, lang = 'en') {
  state.d = makeInviteData(getTemplate(state.t, lang), { mode: state.d.mode }, lang);
}

// Fields still holding the old template's sample text take the new template's text; edited and cleared fields stay.
export function switchTemplate(state, id, lang = 'en') {
  const from = getTemplate(state.t, lang);
  const to = getTemplate(id, lang);
  const kept = { ...state.d };
  FIELDS.forEach((f) => {
    if (kept[f] === from.defaults[f]) delete kept[f];
  });
  state.d = makeInviteData(to, kept, lang);
  state.t = to.id;
}

// Untrusted {t, d} from a share link or the stored draft becomes a record, or null.
function restoreInvite(value, lang = 'en') {
  if (!value || typeof value !== 'object') return null;
  const template = getTemplate(value.t, lang);
  return { t: template.id, d: makeInviteData(template, value.d, lang) };
}

// Untrusted {t, d} for a published event becomes {t, d}, or null. Unlike makeInviteData it repairs nothing:
// t names a template, d has exactly the text fields, the accent and an optional mode, each text within its limit and
// format, the accent is null or one of ACCENTS, and the mode is one of MODES. A d without a mode, which a page loaded
// before invitations had modes sends, gets the open mode. d may also hold subEvents: up to MAX_SUB_EVENTS objects
// with exactly the sub-event fields, each within its limit and format, and an optional SUB_EVENT_ID id. A sub-event
// without an id, which a page loaded before sub-events had ids sends, gets its position as its id, and two sub-events
// with one id are refused. An empty list leaves the key out of the result, and a page loaded before sub-events
// existed sends none. d may also hold menu: up to MAX_MENU_OPTIONS objects of exactly a SUB_EVENT_ID id, which no
// other option has, and a name of at most MENU_OPTION_LIMIT characters. An empty menu leaves the key out of the
// result, and a page loaded before menus existed sends none. d may also hold questions: up to MAX_QUESTIONS objects of
// exactly a SUB_EVENT_ID id, which no other question has, and a text of at most QUESTION_LIMIT characters, with the
// same rule for an empty list. d may also hold registry: up to MAX_REGISTRY_LINKS objects of exactly the registry
// fields, each a string within its limit, with the same rule for an empty list. Each address is an https address, and
// with draft, which the server's draft store passes, any text. d may also hold styles: an object keyed by blocks of
// TEXT_BLOCKS, each a non-empty object of TEXT_STYLE properties with values from their lists. Empty styles leave the
// key out of the result, and a page loaded before styles existed sends none. d may also hold envelope: a non-empty
// object of ENVELOPE_STYLE properties with values from their lists, and a page loaded before envelopes existed sends
// none. The envelope may also hold initials: 1 to SEAL_INITIALS_LIMIT characters of trimmed text without control
// characters.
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
    (Object.hasOwn(s, 'envelope') ? 1 : 0);
  if (Object.keys(s).length !== keys || (hasMode && !MODES.includes(s.mode))) return null;
  const valid = FIELDS.every((f) => fits(s[f], FIELD_LIMITS[f], FIELD_FORMATS[f]));
  if (!valid || !(s.accent === null || ACCENTS.some((a) => a.hex === s.accent))) return null;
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
  const validStyle = (style) =>
    style &&
    typeof style === 'object' &&
    Object.keys(style).length > 0 &&
    Object.entries(style).every(([k, v]) => Object.hasOwn(TEXT_STYLE, k) && TEXT_STYLE[k].includes(v));
  const validStyles =
    styles &&
    typeof styles === 'object' &&
    !Array.isArray(styles) &&
    Object.entries(styles).every(([block, style]) => TEXT_BLOCKS.includes(block) && validStyle(style));
  if (!validStyles) return null;
  const hasEnvelope = Object.hasOwn(s, 'envelope');
  // makeEnvelope keeps only valid properties, so an envelope is valid when it keeps every one of them unchanged.
  const envelope = makeEnvelope(s.envelope);
  const validEnvelope =
    envelope &&
    !Array.isArray(s.envelope) &&
    Object.keys(envelope).length === Object.keys(s.envelope).length &&
    envelope.initials === s.envelope.initials;
  if (hasEnvelope && !validEnvelope) return null;
  const d = {};
  [...FIELDS, 'accent'].forEach((f) => {
    d[f] = s[f];
  });
  d.mode = modeOf(s);
  if (subEvents.length) {
    d.subEvents = subEvents.map((e, i) => ({
      id: ids[i],
      ...Object.fromEntries(SUB_EVENT_FIELDS.map((f) => [f, e[f]])),
    }));
  }
  if (s.menu?.length) d.menu = s.menu.map(({ id, name }) => ({ id, name }));
  if (s.questions?.length) d.questions = s.questions.map(({ id, text }) => ({ id, text }));
  if (registry.length) d.registry = registry.map(({ title, url, note }) => ({ title, url, note }));
  if (Object.keys(styles).length) {
    d.styles = Object.fromEntries(Object.entries(styles).map(([block, style]) => [block, { ...style }]));
  }
  if (hasEnvelope) d.envelope = { ...envelope };
  return { t: value.t, d };
}

// The invitation link of a published event opens the guest view at /e/<id> (or /ro/e/<id>), serving dynamic link
// metadata.
export const eventLink = (origin, id, lang = 'en') => `${origin}${normalizeLang(lang) === 'ro' ? '/ro' : ''}/e/${id}`;

// Builds the party's current links in its language from party.secret, its personal secret. Derives the preview
// lazily.
export function partyLinks(origin, eventId, party) {
  const base = eventLink(origin, eventId, party.lang);
  return {
    personal: personalLink(base, party.id, party.secret),
    preview: async () => viewLink(base, party.id, await viewLinkSecret(party.secret, party.id)),
  };
}

// Link preview and native share metadata built from an invite's title, date, time and venue. details is the date and
// venue line, empty when the invite has neither; description falls back to generic copy then.
// locale fixes date and time formatting on the server so link previews stay consistent across regions.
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

// A WhatsApp link that prefills text.
export const whatsappUrl = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`;

// A WhatsApp link that opens a message with the invite's title, its date and venue line, and url, each on its own
// line and with empty lines left out. url is the invitation link from eventLink, never the management link.
export function whatsappLink(data, locale, url) {
  const { title, details } = eventPreviewMeta(data, locale);
  return whatsappUrl([title, details, url].filter(Boolean).join('\n'));
}

// The message a host sends a party with its personal link, in the party's language: the party's greeting, the
// invite's title and date and venue line in that language's locale, and the personal link, with empty lines left out.
export function personalMessage(party, data, url) {
  const code = normalizeLang(party.lang);
  const name = typeof party.name === 'string' ? party.name.trim() : '';
  const greeting = name ? UI[code].personal.greeting(name) : '';
  const { title, details } = eventPreviewMeta(data, localeOf(code));
  return [greeting, title, details, url].filter(Boolean).join('\n');
}

// A reminder in the party's language that asks it to reply through its personal link.
export function reminderMessage(party, url) {
  const { greeting, reminder } = UI[normalizeLang(party.lang)].personal;
  return [greeting(party.name), reminder, url].join('\n');
}

// The WhatsApp text for the latest update, with the party's greeting and personal link.
export function updateMessage(party, update, url) {
  const copy = UI[normalizeLang(party.lang)].personal;
  return [copy.greeting(party.name), copy.updateHeading, update, url].join('\n');
}

// The single contact address of the site, for users and authorities. scripts/pages.js puts it in every footer.
export const CONTACT = 'contact@petalpost.ro';

// A mailto link that reports a published invitation under DSA Art. 16(2): the exact address of the content, the
// reason it is illegal, the reporter's name and email address, and a statement of good faith. url is the invitation
// link from eventLink, never the page address, which can carry a guest's private edit secret after the #.
export function reportLink(url, lang = 'en') {
  const copy = UI[normalizeLang(lang)].report;
  return `mailto:${CONTACT}?subject=${encodeURIComponent(copy.subject)}&body=${encodeURIComponent(copy.body(url))}`;
}

// Editor URLs: ?t= opens a template for the owner, ?view=1 opens the guest view. openInvite parses both.
export const editorUrl = (id, lang = 'en') =>
  `${normalizeLang(lang) === 'ro' ? '/ro/editor.html' : 'editor.html'}?t=${encodeURIComponent(id)}`;

// The template preview page of a template, where a host picks it for the editor.
export const templatePreviewUrl = (id, lang = 'en') =>
  `${normalizeLang(lang) === 'ro' ? '/ro/model.html' : '/template.html'}?t=${encodeURIComponent(id)}`;

// Share links open the guest view.
export function shareLink(base, record) {
  return `${base}?view=1#d=${encodeState({ t: record.t, d: record.d })}`;
}

// The stored draft keeps the whole record and its draftId, when it has one; openInvite reads it back.
export function draftOf(record) {
  const { t, d } = record;
  return JSON.stringify(record.draftId ? { id: record.draftId, t, d } : { t, d });
}

// The owner's stored event identity {id, secret, version} from its JSON text, or null. version is null until
// the first publish succeeds, so a retry after a lost confirmation reuses the id and secret. secret is null for an
// invitation that the signed-in host's session manages.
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

// Load order: an /e/<id> path always opens the guest view for that published event; otherwise a share link
// wins; otherwise the stored draft or a new invite, switched to the ?t= template. Inputs are the raw
// pathname, search, hash and storage strings; guest is true for /e/<id> or ?view=1. The state of a stored draft with an
// id has it as draftId.
// sample is true for a client-only sample guest view (?view=1&sample=1 without a #d= hash), which renders the
// requested or default template and ignores any e parameter and stored owner draft or event identity.
// event is the public id of a published event for /e/<id> or a legacy ?view=1&e=<id> link, which the page loads;
// until then the state holds a new invite that the page must not show. publishedEvent is the owner's stored event
// identity, or null; a guest view gets null and never writes it.
// broken is true for a guest view without a readable link, such as one a messaging app cut short. It opens a new
// invite that the page must not show, and never the stored draft, which belongs to this browser's owner.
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

// Storage keeps the owner's draft and published event identity for a reload. storage has the localStorage
// shape; a blocked or full storage throws, and the reads and writes below treat that as no value or a refused write.
// Romanian drafts stay under a separate namespace so switching locales never loads English sample text as a draft.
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

// The stored draft and event identity strings, as openInvite takes them.
export const storedInvite = (storage, lang = 'en') => ({
  draft: readStorage(storage, storageKey('draft', lang)),
  publishedEvent: readStorage(storage, storageKey('event', lang)),
});

// The stored event identity alone, or null. A publish reads it again, because another tab may have stored one
// since this page opened.
export const storedPublishedEvent = (storage, lang = 'en') =>
  readPublishedEvent(readStorage(storage, storageKey('event', lang)));

// Removes the stored draft and event identity, once the signed-in host's account holds them.
export function clearStoredInvite(storage, lang = 'en') {
  writeStorage(storage, storageKey('draft', lang), null);
  writeStorage(storage, storageKey('event', lang), null);
}

// The guest view never writes: a share link opens on the owner's origin and would overwrite the owner's draft.
export function saveDraft(state, storage, lang = 'en') {
  if (!state.guest) writeStorage(storage, storageKey('draft', lang), draftOf(state));
}

// Writes state.publishedEvent, or removes the stored identity when it is null. The guest view never writes.
// Returns false when storage refused the write.
export function savePublishedEvent(state, storage, lang = 'en') {
  if (state.guest) return false;
  return writeStorage(storage, storageKey('event', lang), state.publishedEvent && JSON.stringify(state.publishedEvent));
}

// The text fields that "Copy wording to editor" on a guide fills.
export const WORDING_FIELDS = ['eyebrow', 'title', 'hosts', 'message', 'rsvp'];

// Puts wording, an object of WORDING_FIELDS texts, over the text of the stored draft of lang, or of a new invite of
// template id when the browser has no draft. The draft keeps its template, date, venue, address, colors and styles.
// The draft keeps its id, or gets one. Returns the editor path that opens the result: the editor path with
// ?draft=<id> when storage takes the draft, which a signed-in editor opens after it moves the draft to the account
// under that id, and else the editor path with the draft after #d=, which the editor opens as the host's invite.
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

// Share links store {t, d} as URL-safe base64 JSON in the hash.
const encodeState = (value) => toBase64url(new TextEncoder().encode(JSON.stringify(value)));

function decodeState(text) {
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64url(text)));
  } catch {
    return null;
  }
}

// Guest view: Google Maps directions to the address, or null without an address.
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

// RFC 5545 section 3.1: a line longer than 75 octets continues on the next line after one space.
// Breaks fall between code points, so a multi-byte character stays whole.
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

// A calendar app shows an alarm one day and two hours before each entry.
const ALARMS = ['-P1D', '-PT2H'];

// data: a record from makeInviteData. The calendar entries are one for each sub-event with a date, or one for the
// invitation when no sub-event has a date. A sub-event entry joins the invitation title and the sub-event name, and
// takes the invitation's venue and address when it has no venue. Each entry lasts three hours in floating local time:
// start and end are UTC dates whose clock holds the local time, so no time zone shifts it. Empty without a date.
export function calendarEntries(data) {
  const place = [data.venue, data.address].filter(Boolean).join(', ');
  // A sub-event entry's UID ends in its place in the list, so two sub-events on one day get different UIDs.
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
      const start = new Date(Date.UTC(...eventFields(e)));
      return { ...e, start, end: new Date(start.getTime() + 3 * 60 * 60 * 1000) };
    });
}

// The calendar description: the hosts, the message and the reply line, one per line.
const calendarDetails = (data) => [data.hosts, data.message, data.rsvp].filter(Boolean).join('\n');

// A floating date as 20261212T140000.
const compactTime = (date) =>
  date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, '');

// A Google Calendar link that opens a new event filled with one entry of calendarEntries(data).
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

// An Outlook.com link that opens a new event filled with one entry of calendarEntries(data).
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

// data: a record from makeInviteData. The file has the entries of calendarEntries(data), each with ALARMS.
// now sets DTSTAMP. Returns null when no entry has a date.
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
