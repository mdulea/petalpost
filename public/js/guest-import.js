import { validPartyName } from './guest-list.js';
import { newId, PARTY_LIMITS } from './rsvp.js';

const SEPARATORS = [',', ';', '\t'];

function separatorOf(text) {
  const counts = new Map(SEPARATORS.map((separator) => [separator, 0]));
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && counts.has(char)) counts.set(char, counts.get(char) + 1);
  }
  return SEPARATORS.reduce((best, separator) => (counts.get(separator) > counts.get(best) ? separator : best));
}

export function parseCsv(text) {
  const source = text.replace(/^\ufeff/, '');
  const separator = separatorOf(source);
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (source[i + 1] === '"') cell += source[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === separator) endCell();
    else if (char === '\n') endRow();
    else if (char === '\r') {
      if (source[i + 1] === '\n') i++;
      endRow();
    } else cell += char;
  }
  if (cell || row.length) endRow();
  return rows;
}

const HEADERS = {
  name: /name|nume|guest|invitat|party|grup|famil/,
  seats: /seat|loc|people|persoan|count|numar/,
  lang: /lang|limb/,
};
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

export function guessColumns(header) {
  const cells = header.map(plain);
  const find = (field) => cells.findIndex((cell) => HEADERS[field].test(cell));
  const seats = find('seats');
  const lang = find('lang');
  const name = cells.findIndex((cell, i) => i !== seats && i !== lang && HEADERS.name.test(cell));
  return { name: name === -1 ? 0 : name, seats, lang };
}

const LANGS = new Map(
  Object.entries({
    en: 'en',
    eng: 'en',
    english: 'en',
    engleza: 'en',
    ro: 'ro',
    rom: 'ro',
    romanian: 'ro',
    romana: 'ro',
    romaneste: 'ro',
  }),
);

export function importRows(records, columns, { header, lang, existingCount = 0 }) {
  const rows = [];
  records.forEach((cells, index) => {
    if ((header && index === 0) || cells.every((cell) => !cell.trim())) return;
    const cellOf = (field) => (columns[field] === -1 ? '' : (cells[columns[field]] ?? '').trim());
    const row = index + 1;
    const name = cellOf('name');
    if (!validPartyName(name)) return rows.push({ row, name, error: 'name' });
    const seatsCell = cellOf('seats');
    const seats = seatsCell ? (/^\d+$/.test(seatsCell) ? Number(seatsCell) : 0) : 1;
    if (seats < 1 || seats > PARTY_LIMITS.seats) return rows.push({ row, name, error: 'seats' });
    const langCell = cellOf('lang');
    const code = langCell ? LANGS.get(plain(langCell)) : lang;
    if (!code) return rows.push({ row, name, error: 'lang' });
    rows.push({ row, name, seats, lang: code });
  });
  const ready = rows.filter((row) => !row.error);
  return { rows, ready, overLimit: existingCount + ready.length > PARTY_LIMITS.count };
}

export function importBatches(ready, makeId = newId) {
  const batches = new Map();
  for (const { name, seats, lang } of ready) {
    const key = `${seats} ${lang}`;
    if (!batches.has(key)) batches.set(key, { entries: [], defaultSeats: seats, lang });
    batches.get(key).entries.push({ name, id: makeId() });
  }
  return [...batches.values()];
}
