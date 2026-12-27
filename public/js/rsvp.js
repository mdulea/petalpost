const isRomanian = (lang) => typeof lang === 'string' && lang.toLowerCase().startsWith('ro');

export const REPLY_LIMITS = { name: 80, partySize: 10, questionAnswer: 100, note: 300 };
export const PARTY_LIMITS = { name: REPLY_LIMITS.name, seats: 20, count: 300 };
export const API_BODY_LIMIT = 8 * 1024;

export const ID_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const WISH_LIMITS = { name: 80, text: 280, perBrowser: 3 };

export const REPLY_FIELDS = ['name', 'attending', 'partySize', 'answers', 'meals', 'questionAnswers', 'note'];

const invalidPartySize = (attending, partySize, limit) =>
  !Number.isInteger(partySize) ||
  (attending === true && (partySize < 1 || partySize > limit)) ||
  (attending === false && partySize !== 0);

const validAnswer = (answer, limit) =>
  Boolean(answer) &&
  typeof answer === 'object' &&
  Object.keys(answer).length === 2 &&
  typeof answer.attending === 'boolean' &&
  !invalidPartySize(answer.attending, answer.partySize, limit);

export const invalidAnswerIds = (answers, ids, limit) =>
  ids.filter((id) => !Object.hasOwn(answers, id) || !validAnswer(answers[id], limit));

const validAnswers = (answers, ids, limit) =>
  Boolean(answers) &&
  typeof answers === 'object' &&
  !Array.isArray(answers) &&
  Object.keys(answers).length === ids.length &&
  invalidAnswerIds(answers, ids, limit).length === 0;

const validMeals = (meals, ids, people) =>
  Boolean(meals) &&
  typeof meals === 'object' &&
  !Array.isArray(meals) &&
  Object.keys(meals).length === ids.length &&
  ids.every((id) => Object.hasOwn(meals, id) && Number.isInteger(meals[id]) && meals[id] >= 0) &&
  ids.reduce((sum, id) => sum + meals[id], 0) === people;

const validQuestionAnswer = (value) => {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  return [...text].length <= REPLY_LIMITS.questionAnswer && !/\p{Cc}/u.test(text);
};

export const invalidQuestionIds = (questionAnswers, ids) =>
  ids.filter((id) => Object.hasOwn(questionAnswers, id) && !validQuestionAnswer(questionAnswers[id]));

function makeQuestionAnswers(questionAnswers, ids) {
  if (questionAnswers === undefined || questionAnswers === null) return {};
  if (typeof questionAnswers !== 'object' || Array.isArray(questionAnswers)) return null;
  if (invalidQuestionIds(questionAnswers, ids).length) return null;
  return Object.fromEntries(
    ids
      .filter((id) => Object.hasOwn(questionAnswers, id))
      .map((id) => [id, questionAnswers[id].trim()])
      .filter(([, text]) => text),
  );
}

export function makeReply(
  source,
  { partySizeLimit = REPLY_LIMITS.partySize, subEventIds = [], menuIds = [], questionIds = [] } = {},
) {
  const {
    name,
    attending,
    partySize,
    answers,
    meals,
    questionAnswers,
    note = '',
  } = source && typeof source === 'object' ? source : {};
  const trimmed = typeof name === 'string' ? name.trim() : '';
  const length = [...trimmed].length;
  const noteText = typeof note === 'string' ? note.replace(/\r\n?/g, '\n').trim() : '';
  const bySubEvent = subEventIds.length > 0;
  const isInvalid = {
    name: length < 1 || length > REPLY_LIMITS.name || /\p{Cc}/u.test(trimmed),
    attending: !bySubEvent && typeof attending !== 'boolean',
    partySize: !bySubEvent && invalidPartySize(attending, partySize, partySizeLimit),
    answers: bySubEvent && !validAnswers(answers, subEventIds, partySizeLimit),
    meals: false,
    questionAnswers: false,
    note: typeof note !== 'string' || [...noteText].length > REPLY_LIMITS.note || /(?!\n)\p{Cc}/u.test(noteText),
  };
  const answersById =
    bySubEvent && !isInvalid.answers
      ? Object.fromEntries(
          subEventIds.map((id) => [id, { attending: answers[id].attending, partySize: answers[id].partySize }]),
        )
      : null;
  const peopleCovered = answersById ? Math.max(...subEventIds.map((id) => answersById[id].partySize)) : partySize;
  const hasMeals = menuIds.length > 0 && !isInvalid.attending && !isInvalid.partySize && peopleCovered > 0;
  isInvalid.meals = hasMeals && !isInvalid.answers && !validMeals(meals, menuIds, peopleCovered);
  const questionAnswerTexts = questionIds.length ? makeQuestionAnswers(questionAnswers, questionIds) : {};
  isInvalid.questionAnswers = questionAnswerTexts === null;
  const invalid = REPLY_FIELDS.filter((field) => isInvalid[field]);
  if (invalid.length) return { reply: null, invalid };
  return {
    reply: {
      name: trimmed,
      attending: peopleCovered > 0,
      partySize: peopleCovered,
      ...(answersById ? { answers: answersById } : {}),
      ...(hasMeals ? { meals: Object.fromEntries(menuIds.map((id) => [id, meals[id]])) } : {}),
      ...(Object.keys(questionAnswerTexts).length ? { questionAnswers: questionAnswerTexts } : {}),
      note: noteText,
    },
    invalid,
  };
}

export function tally(responses) {
  const yes = responses.filter((r) => r.attending);
  return {
    responses: responses.length,
    yes: yes.length,
    no: responses.length - yes.length,
    attending: yes.reduce((sum, r) => sum + r.partySize, 0),
  };
}

export function mealTally(ids, replies) {
  const attending = replies.filter((reply) => reply.attending);
  return {
    options: ids.map((id) => ({ id, count: attending.reduce((sum, reply) => sum + (reply.meals?.[id] ?? 0), 0) })),
    missing: attending.filter((reply) => !reply.meals).length,
  };
}

export function partyReply(reply, ids) {
  if (!reply?.answers) return reply;
  const { answers, ...rest } = reply;
  const kept = ids.filter((id) => Object.hasOwn(answers, id)).map((id) => [id, answers[id]]);
  if (!kept.length) {
    const { meals, ...declined } = rest;
    return { ...declined, attending: false, partySize: 0 };
  }
  const partySize = Math.max(...kept.map(([, answer]) => answer.partySize));
  return { ...rest, attending: partySize > 0, partySize, answers: Object.fromEntries(kept) };
}

export const answerTo = (reply, id) => (reply.answers && Object.hasOwn(reply.answers, id) ? reply.answers[id] : null);

export const subEventTally = (ids, replies) =>
  ids.map((id) => {
    const answers = replies.map((reply) => answerTo(reply, id));
    const yes = answers.filter((a) => a?.attending);
    return {
      id,
      yes: yes.length,
      no: answers.filter((a) => a && !a.attending).length,
      attending: yes.reduce((sum, a) => sum + a.partySize, 0),
      unanswered: answers.filter((a) => !a).length,
    };
  });

export const editorPage = (origin, lang = 'en') =>
  isRomanian(lang) ? `${origin}/ro/editor.html` : `${origin}/editor.html`;

export const responseLink = (origin, eventId, responseId, secret, lang = 'en') =>
  `${origin}${isRomanian(lang) ? '/ro' : ''}/e/${eventId}#r=${responseId}.${secret}`;

export const personalLink = (url, id, secret) => `${url}#p=${id}.${secret}`;

export const partyStatus = (party) => (party.reply ? 'replied' : party.firstOpenedAt ? 'opened' : 'notOpened');

const encoder = new TextEncoder();

export const importPartySigningKey = (parentSecret) =>
  crypto.subtle.importKey('raw', encoder.encode(parentSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

export async function signPartySecret(key, partyId, purpose, generation = null) {
  const original = `petalpost:${purpose}:${partyId}`;
  const message = generation === null ? original : `${original}:${generation}`;
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return toBase64url(signature);
}

export async function partyLinkSecret(parentSecret, partyId, purpose, generation = null) {
  const key = await importPartySigningKey(parentSecret);
  return signPartySecret(key, partyId, purpose, generation);
}

export function readCredential(hash, prefix) {
  if (!hash.startsWith(`#${prefix}`)) return null;
  const [id, secret, ...rest] = hash.slice(prefix.length + 1).split('.');
  if (rest.length || !ID_PATTERN.test(id) || !SECRET_PATTERN.test(secret ?? '')) return null;
  return { id, secret };
}

export const partyLinkPrefix = (hash) => hash.match(/^#([pv]=)/)?.[1];

export const viewLinkSecret = (personalSecret, id) => partyLinkSecret(personalSecret, id, 'view');
export const viewLink = (url, id, secret) => `${url}#v=${id}.${secret}`;

export function toBase64url(bytes) {
  let binary = '';
  for (const b of new Uint8Array(bytes)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const fromBase64url = (text) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const randomToken = (size) => toBase64url(globalThis.crypto.getRandomValues(new Uint8Array(size)));

export const newId = () => randomToken(16);
export const newSecret = () => randomToken(32);

export const BEACON_ACTIONS = [
  'png_download',
  'png_share',
  'invitation_link_copy',
  'invitation_link_share',
  'calendar_add',
];
