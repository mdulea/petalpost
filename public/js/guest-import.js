// DOM-free rules of the guest-list CSV import. The tracker reads the file in the browser, and nothing leaves it until
// the host confirms the import. Listed in tests/check-dom-free.js.
import { validPartyName } from './guest-list.js';
import { newId, PARTY_LIMITS } from './rsvp.js';

const SEPARATORS = [',', ';', '\t'];

// The separator that the first line of text uses most outside quotes, or the comma.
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

// The rows of the CSV text, each a list of its cells, per RFC 4180: a quoted cell may hold the separator, line breaks
// and doubled quotes. The separator is the comma, the semicolon or the tab, whichever the first line uses most. A
// leading byte order mark is skipped and rows end in CRLF or LF. A blank line is a row of one empty cell, so the row
// numbers match the spreadsheet's while no cell holds a line break, and a final line break starts no row.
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

// The header words of each import field, in English and Romanian, with the diacritics removed.
const HEADERS = {
  name: /name|nume|guest|invitat|party|grup|famil/,
  seats: /seat|loc|people|persoan|count|numar/,
  lang: /lang|limb/,
};
const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase();

// The column index of each import field in the header row: {name, seats, lang}, each -1 when no header names it. The
// name falls back to the first column, which a column of names alone needs.
export function guessColumns(header) {
  const cells = header.map(plain);
  const find = (field) => cells.findIndex((cell) => HEADERS[field].test(cell));
  const seats = find('seats');
  const lang = find('lang');
  const name = cells.findIndex((cell, i) => i !== seats && i !== lang && HEADERS.name.test(cell));
  return { name: name === -1 ? 0 : name, seats, lang };
}

// The language codes, by plain cell words in English and Romanian.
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

/**
 * Checks the rows of a parsed CSV file for import. columns maps the import fields to column indexes as guessColumns
 * does, with -1 for an unmapped field. With header, the first row holds column names and is skipped. Rows whose cells
 * are all blank are skipped. Each other row becomes {row, name, seats, lang} or {row, name, error}, where row is its
 * number counted from 1, and error is 'name', 'seats' or 'lang'. An empty or unmapped seats cell gives 1 seat, and an
 * empty or unmapped language cell gives lang. ready lists the rows without an error, and overLimit says whether they
 * take the guest list of existingCount parties past PARTY_LIMITS.count.
 */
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

// The addParties batches of the ready rows of importRows: one {entries, defaultSeats, lang} for each pair of seats
// and language, in the order the file first uses them, with the parties in file order. Each entry {name, id} has a
// new id from makeId, so a retry of a batch with the same ids adds no party twice.
export function importBatches(ready, makeId = newId) {
  const batches = new Map();
  for (const { name, seats, lang } of ready) {
    const key = `${seats} ${lang}`;
    if (!batches.has(key)) batches.set(key, { entries: [], defaultSeats: seats, lang });
    batches.get(key).entries.push({ name, id: makeId() });
  }
  return [...batches.values()];
}
