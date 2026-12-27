const DEFAULT_TIME = '12:00';
const RSVP_TIMEZONE = 'Europe/Bucharest';

const HOUR = 60 * 60 * 1000;
const BUCHAREST_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: RSVP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const BUCHAREST_TIME = new Intl.DateTimeFormat('en-US', {
  timeZone: RSVP_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
});

const DEADLINE_NUDGE_DAYS = 7;
const DELETION_NUDGE_DAYS = 3;

export const isValidDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Boolean(new Date(`${value}T00:00Z`).toJSON()?.startsWith(value));

export function bucharestDate(now = new Date()) {
  const parts = Object.fromEntries(BUCHAREST_DATE.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function isDeadlinePassed(deadline, now = new Date()) {
  const end = deadlineEnd(deadline);
  return Boolean(end && now.getTime() >= end.getTime());
}

export function eventFields(data) {
  if (!data.date) return null;
  const [y, mo, day] = data.date.split('-').map(Number);
  const [h, m] = (data.time || DEFAULT_TIME).split(':').map(Number);
  return [y, mo - 1, day, h, m];
}

export function eventStart(data) {
  const fields = eventFields(data);
  if (!fields) return null;
  const [year, month, day, hour, minute] = fields;
  return new Date(year, month, day, hour, minute);
}

const calendarDays = (start, now) =>
  Math.round(
    (Date.UTC(start.getFullYear(), start.getMonth(), start.getDate()) -
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) /
      (24 * HOUR),
  );

export function countdown(start, now) {
  if (!start) return null;
  const left = start.getTime() - now.getTime();
  if (left <= 0) return null;
  const days = calendarDays(start, now);
  if (days === 0 || left < 24 * HOUR) return { unit: 'hours', count: Math.ceil(left / HOUR) };
  return { unit: 'days', count: days };
}

function bucharestOffset(instant) {
  const parts = Object.fromEntries(
    BUCHAREST_TIME.formatToParts(instant).map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - instant;
}

function bucharestTime(date, days, hour, minute) {
  const [y, mo, d] = date.split('-').map(Number);
  const wall = Date.UTC(y, mo - 1, d + days, hour, minute);
  return new Date(wall - bucharestOffset(wall - bucharestOffset(wall)));
}

export const deadlineEnd = (deadline) => (isValidDate(deadline) ? bucharestTime(deadline, 1, 0, 0) : null);

export function deadlineCountdown(deadline, now = new Date()) {
  const end = deadlineEnd(deadline);
  if (!end) return null;
  const left = end.getTime() - now.getTime();
  if (left <= 0) return null;
  const days = calendarDays(new Date(end.getTime() - 1), now);
  if (days <= 0 || left < 24 * HOUR) return { unit: 'hours', count: Math.ceil(left / HOUR) };
  return { unit: 'days', count: days };
}

export const deletionStart = (date) => (isValidDate(date) ? bucharestTime(date, 1, 23, 59) : null);

const inLastDays = (left, days) => left.unit === 'hours' || left.count <= days;

export const eventDate = (data) =>
  (data.subEvents ?? [])
    .map((s) => s.date)
    .filter(Boolean)
    .sort()
    .at(-1) || data.date;

export function isPastEvent(data, now = new Date()) {
  const date = eventDate(data);
  return isValidDate(date) && date < bucharestDate(now);
}

export function trackerDue(d, pending, now) {
  const deadlineLeft = deadlineCountdown(d.deadline, now);
  const start = deletionStart(eventDate(d));
  const deletionLeft = countdown(start, now);
  return {
    deadline: deadlineLeft && {
      left: deadlineLeft,
      nudge: pending > 0 && inLastDays(deadlineLeft, DEADLINE_NUDGE_DAYS),
    },
    deletion: start && { left: deletionLeft, nudge: !deletionLeft || inLastDays(deletionLeft, DELETION_NUDGE_DAYS) },
  };
}
