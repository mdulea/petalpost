// What a host should look at before an invitation goes out: sample text of the template that nobody changed, and
// dates that have passed and sub-events without a date or a place. DOM-free, so tests/check-share.js runs it in Node.
import { bucharestDate } from './countdown.js';

// The facts a guest acts on. Other sample text, such as the opening line, is wording that a host may keep.
const FACTS = ['title', 'date', 'venue', 'address'];

/**
 * The points to check in d, in the order of the editor's fields: {field, kind, value}, with kind 'sample', 'past' or
 * 'missing'. field is a
 * field of the invitation, or subEvents.<index>.date. defaults is the template's sample text in the page language.
 * @param {Record<string, any>} d
 * @param {Record<string, any>} defaults
 * @param {Date} now
 */
export function shareChecks(d, defaults, now) {
  const today = bucharestDate(now);
  const past = (date) => Boolean(date) && date < today;
  const checks = [];
  for (const field of FACTS) {
    const value = (d[field] ?? '').trim();
    if (field === 'date' && past(value)) checks.push({ field, kind: 'past', value });
    else if (value && value === (defaults[field] ?? '').trim()) checks.push({ field, kind: 'sample', value });
  }
  (d.subEvents ?? []).forEach(({ name, date, time, venue }, i) => {
    if (name && !date && !time && !venue) checks.push({ field: `subEvents.${i}.date`, kind: 'missing', value: name });
    if (past(date)) checks.push({ field: `subEvents.${i}.date`, kind: 'past', value: date });
  });
  return checks;
}
