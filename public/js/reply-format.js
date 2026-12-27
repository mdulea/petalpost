import { UI, localeOf, normalizeLang } from './i18n.js';
import { menuLabels, subEventLabels } from './invite.js';
import { answerTo, mealTally } from './rsvp.js';
import { formatWhen } from './templates.js';

export function answerLine(name, answer, lang) {
  const copy = UI[normalizeLang(lang)].subEventReplies;
  return copy.line(name, answer ? copy.answer(answer) : copy.noAnswer);
}

export const answerLines = (labels, reply, lang) =>
  labels.map(({ id, name }) => answerLine(name, answerTo(reply, id), lang));

export function answerTotalLines(labels, tallies, lang) {
  const copy = UI[normalizeLang(lang)].subEventReplies;
  return tallies.map((totals, i) => copy.totals({ name: labels[i].name, ...totals }));
}

export function mealLine(labels, reply, lang) {
  if (!labels.length || !reply?.attending) return null;
  const copy = UI[normalizeLang(lang)].menu;
  if (!reply.meals) return copy.noCounts;
  const picked = labels.map(({ id, name }) => ({ name, count: reply.meals[id] ?? 0 })).filter(({ count }) => count > 0);
  return picked.length ? copy.counts(picked.map(copy.count).join(', ')) : copy.noCounts;
}

export function mealTotalLines(labels, replies, lang) {
  if (!labels.length) return [];
  const copy = UI[normalizeLang(lang)].menu;
  const { options, missing } = mealTally(
    labels.map(({ id }) => id),
    replies,
  );
  const lines = options.map(({ count }, i) => copy.totals({ name: labels[i].name, count }));
  if (missing) lines.push(copy.missing(missing));
  return lines;
}

export function questionLines(labels, reply) {
  return labels
    .filter(({ id }) => reply?.questionAnswers?.[id])
    .map(({ id, name }) => `${/[?!:.]$/.test(name) ? name : `${name}:`} ${reply.questionAnswers[id]}`);
}

export function passSummary(d, reply, name, lang) {
  const copy = UI[normalizeLang(lang)].pass;
  const subEvents = subEventLabels(d, lang);
  const lines = subEvents.length
    ? answerLines(subEvents, reply, lang)
    : [reply.attending ? copy.attending : copy.declined];
  if (reply.attending) lines.push(copy.seats(reply.partySize));
  const meals = mealLine(menuLabels(d, lang), reply, lang);
  if (meals) lines.push(meals);
  return {
    eyebrow: d.eyebrow,
    title: d.title,
    when: formatWhen(d.date, d.time, localeOf(lang)),
    where: d.venue,
    name,
    lines,
  };
}
