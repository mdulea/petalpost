import { bucharestDate } from './countdown.js';

const FACTS = ['title', 'date', 'venue', 'address'];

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
