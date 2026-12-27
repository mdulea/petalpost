import { UI, normalizeLang } from './i18n.js';
import { answerTo, mealTally, subEventTally } from './rsvp.js';

const BOM = String.fromCharCode(0xfeff);

const pad = (n) => String(n).padStart(2, '0');

const day = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateTime = (iso) => {
  const date = new Date(iso);
  return `${day(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function cell(value, separator) {
  const text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /["\r\n]/.test(text) || text.includes(separator) ? `"${text.replaceAll('"', '""')}"` : text;
}

function answerColumns(labels, lang) {
  const copy = UI[normalizeLang(lang)].subEventReplies;
  return labels.flatMap(({ name }) => [copy.csvAnswer(name), copy.csvPeople(name)]);
}
const answerCells = (labels, reply, copy, invited = null) =>
  labels.flatMap(({ id }) => {
    if (invited && !invited.includes(id)) return [copy.notInvited, ''];
    const answer = reply && answerTo(reply, id);
    return answer ? [answer.attending ? copy.yes : copy.no, String(answer.partySize)] : ['', ''];
  });

const mealColumns = (menu, lang) => menu.map(({ name }) => UI[normalizeLang(lang)].menu.csvCount(name));
const mealCells = (menu, reply) => menu.map(({ id }) => (reply?.meals ? String(reply.meals[id] ?? 0) : ''));

const questionColumns = (questions) => questions.map(({ name }) => name);
const questionCells = (questions, reply) => questions.map(({ id }) => reply?.questionAnswers?.[id] ?? '');

function totalsRow(labels, menu, replies, lang, width, index) {
  if (!labels.length && !menu.length) return [];
  const row = Array(width).fill('');
  row[0] = UI[normalizeLang(lang)].subEventReplies.csvTotal;
  const totals = subEventTally(
    labels.map(({ id }) => id),
    replies,
  );
  totals.forEach(({ yes, attending }, i) => {
    row[index + 2 * i] = String(yes);
    row[index + 2 * i + 1] = String(attending);
  });
  const meals = mealTally(
    menu.map(({ id }) => id),
    replies,
  );
  meals.options.forEach(({ count }, i) => {
    row[index + 2 * labels.length + i] = String(count);
  });
  return [row];
}

function csv(rows, separator) {
  const lines = rows.map((row) => row.map((value) => cell(value, separator)).join(separator));
  return `${BOM}${lines.join('\r\n')}\r\n`;
}

export function repliesCsv(responses, lang, labels = [], menu = [], questions = []) {
  const copy = UI[normalizeLang(lang)].csv;
  const rows = responses.map((r) => [
    r.name,
    r.attending ? copy.yes : copy.no,
    String(r.partySize),
    ...answerCells(labels, r, copy),
    ...mealCells(menu, r),
    ...questionCells(questions, r),
    r.note,
    dateTime(r.createdAt),
    r.updatedAt === r.createdAt ? '' : dateTime(r.updatedAt),
  ]);
  const [name, attending, partySize, ...rest] = copy.columns;
  const header = [
    name,
    attending,
    partySize,
    ...answerColumns(labels, lang),
    ...mealColumns(menu, lang),
    ...questionColumns(questions),
    ...rest,
  ];
  const totals = totalsRow(labels, menu, responses, lang, header.length, 3);
  return csv([header, ...rows, ...totals], copy.separator);
}

export const repliesCsvName = (lang, now) => `${UI[normalizeLang(lang)].csv.file}-${day(now)}.csv`;

export function guestListCsv(parties, lang, labels = [], menu = [], questions = []) {
  const { csv: copy, guestList } = UI[normalizeLang(lang)];
  const rows = parties.map(({ name, defaultSeats, reply, subEvents }) => [
    name,
    reply ? guestList.replied : guestList.noReply,
    String(reply?.partySize ?? defaultSeats),
    reply ? (reply.attending ? copy.yes : copy.no) : '',
    ...answerCells(labels, reply, copy, subEvents),
    ...mealCells(menu, reply),
    ...questionCells(questions, reply),
    reply?.note ?? '',
  ]);
  const columns = guestList.csvColumns;
  const header = [
    ...columns.slice(0, -1),
    ...answerColumns(labels, lang),
    ...mealColumns(menu, lang),
    ...questionColumns(questions),
    columns.at(-1),
  ];
  const replies = parties.map(({ reply }) => reply).filter(Boolean);
  const totals = totalsRow(labels, menu, replies, lang, header.length, columns.length - 1);
  return csv([header, ...rows, ...totals], copy.separator);
}

export const guestListCsvName = (lang, now) => `${UI[normalizeLang(lang)].guestList.csvFile}-${day(now)}.csv`;
