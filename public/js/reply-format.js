// Pure DOM-free formatters for sub-event answers, menu-option meal counts, custom question answers, their tracker
// total lines, and the confirmation pass.
// Listed in tests/check-dom-free.js so Node checks import it directly.
import { UI, localeOf, normalizeLang } from './i18n.js';
import { menuLabels, subEventLabels } from './invite.js';
import { answerTo, mealTally } from './rsvp.js';
import { formatWhen } from './templates.js';

// The line of one answer, from answerTo in rsvp.js, to the sub-event called name.
export function answerLine(name, answer, lang) {
  const copy = UI[normalizeLang(lang)].subEventReplies;
  return copy.line(name, answer ? copy.answer(answer) : copy.noAnswer);
}

// The answer lines of reply, one for each sub-event of labels in order.
export const answerLines = (labels, reply, lang) =>
  labels.map(({ id, name }) => answerLine(name, answerTo(reply, id), lang));

// The total lines of each sub-event of labels, from subEventTally or partySubEventTally in the same order.
export function answerTotalLines(labels, tallies, lang) {
  const copy = UI[normalizeLang(lang)].subEventReplies;
  return tallies.map((totals, i) => copy.totals({ name: labels[i].name, ...totals }));
}

// The meal line of reply for the menu options of labels: the count of each option that someone picked, or "not given"
// for an attending reply without meal counts, such as one saved before the host added the menu. A declined reply and
// an invitation without menu options have no line, so the result is null.
export function mealLine(labels, reply, lang) {
  if (!labels.length || !reply?.attending) return null;
  const copy = UI[normalizeLang(lang)].menu;
  if (!reply.meals) return copy.noCounts;
  const picked = labels.map(({ id, name }) => ({ name, count: reply.meals[id] ?? 0 })).filter(({ count }) => count > 0);
  return picked.length ? copy.counts(picked.map(copy.count).join(', ')) : copy.noCounts;
}

// The meal total lines of each menu option of labels over replies, plus a line for attending replies without meal
// counts when there are any. Empty without menu options.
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

// The answer lines of reply to the custom questions of labels, from questionLabels in invite.js, in order. A question
// without an answer, such as one the host added after the reply was saved, has no line.
// A question that ends in punctuation, such as "Which song gets you dancing?", is followed by the answer, and any other
// takes a colon first.
export function questionLines(labels, reply) {
  return labels
    .filter(({ id }) => reply?.questionAnswers?.[id])
    .map(({ id, name }) => `${/[?!:.]$/.test(name) ? name : `${name}:`} ${reply.questionAnswers[id]}`);
}

// The confirmation pass of reply, a saved reply to d, a record from makeInviteData, for the guest called name. It holds
// the invitation's eyebrow, title, date and time, and venue, which are empty when d has none, the guest's name, and the
// reply lines: the answer to each sub-event, or else whether the party attends, then the seats and the meal line of an
// attending reply.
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
