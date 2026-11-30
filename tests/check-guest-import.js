// Fails when the guest-list CSV import breaks. Checks: parsing with the comma, the semicolon and the tab, a byte
// order mark, quoted cells with doubled quotes and line breaks, CRLF and LF rows, and blank rows kept; the name, seats
// and language columns guessed from English or Romanian headers; row checks with spreadsheet row numbers, an error for
// each bad name, seats or language cell, 1 seat and the page language for unmapped columns, and the 300-party limit;
// batches grouped by seats and language with a new id for each party.
// Run: pnpm exec node tests/check-guest-import.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guessColumns, importBatches, importRows, parseCsv } from '../public/js/guest-import.js';
import { PARTY_LIMITS } from '../public/js/rsvp.js';

test('parseCsv reads comma rows with quotes, a byte order mark and CRLF', () => {
  assert.deepEqual(parseCsv('\ufeffName,Seats\r\n"Popescu, Ana",2\r\n"Ion ""Nelu""",1\r\n'), [
    ['Name', 'Seats'],
    ['Popescu, Ana', '2'],
    ['Ion "Nelu"', '1'],
  ]);
});

test('parseCsv picks the semicolon or the tab that the first row uses', () => {
  assert.deepEqual(parseCsv('Nume;Locuri\nAna, Ion;3\n'), [
    ['Nume', 'Locuri'],
    ['Ana, Ion', '3'],
  ]);
  assert.deepEqual(parseCsv('Name\tSeats\nAna\t2'), [
    ['Name', 'Seats'],
    ['Ana', '2'],
  ]);
});

test('parseCsv keeps a line break inside quotes and blank rows, without a row after the last line break', () => {
  assert.deepEqual(parseCsv('Name,Note\n\n"Ana","two\nlines"\n,\nIon,\n'), [
    ['Name', 'Note'],
    [''],
    ['Ana', 'two\nlines'],
    ['', ''],
    ['Ion', ''],
  ]);
});

test('guessColumns finds the name, seats and language columns by English or Romanian header', () => {
  assert.deepEqual(guessColumns(['Email', 'Guest name', 'Seats', 'Language']), { name: 1, seats: 2, lang: 3 });
  assert.deepEqual(guessColumns(['Limba', 'Locuri', 'Nume']), { name: 2, seats: 1, lang: 0 });
});

test('guessColumns falls back to the first column for the name and to none for the rest', () => {
  assert.deepEqual(guessColumns(['Ana', '2']), { name: 0, seats: -1, lang: -1 });
});

const sheet = [
  ['Name', 'Seats', 'Language'],
  [' Ana ', '2', 'RO'],
  ['', ''],
  ['Ion', 'two', 'en'],
  ['Maria', '', 'Engleză'],
  ['', '3', 'en'],
  ['Dan', '21', 'English'],
  ['Eva', '1', 'fr'],
  ['Radu', '20', 'română'],
];
const columns = { name: 0, seats: 1, lang: 2 };

test('importRows checks each row and numbers it as the spreadsheet does, skipping blank rows', () => {
  const { rows, ready, overLimit } = importRows(sheet, columns, { header: true, lang: 'en', existingCount: 0 });
  assert.deepEqual(rows, [
    { row: 2, name: 'Ana', seats: 2, lang: 'ro' },
    { row: 4, name: 'Ion', error: 'seats' },
    { row: 5, name: 'Maria', seats: 1, lang: 'en' },
    { row: 6, name: '', error: 'name' },
    { row: 7, name: 'Dan', error: 'seats' },
    { row: 8, name: 'Eva', error: 'lang' },
    { row: 9, name: 'Radu', seats: 20, lang: 'ro' },
  ]);
  assert.deepEqual(
    ready.map(({ name }) => name),
    ['Ana', 'Maria', 'Radu'],
  );
  assert.equal(overLimit, false);
});

test('importRows reads the first row as a party without a header, with 1 seat and the page language unmapped', () => {
  const { ready } = importRows([['Ana'], ['Ion']], { name: 0, seats: -1, lang: -1 }, { header: false, lang: 'ro' });
  assert.deepEqual(ready, [
    { row: 1, name: 'Ana', seats: 1, lang: 'ro' },
    { row: 2, name: 'Ion', seats: 1, lang: 'ro' },
  ]);
});

test('importRows refuses a name over the length limit and flags parties past the 300-party guest list', () => {
  const long = [['x'.repeat(PARTY_LIMITS.name + 1)]];
  assert.equal(importRows(long, { name: 0, seats: -1, lang: -1 }, { header: false, lang: 'en' }).rows[0].error, 'name');
  const two = [['Ana'], ['Ion']];
  const options = { header: false, lang: 'en', existingCount: 298 };
  assert.equal(importRows(two, { name: 0, seats: -1, lang: -1 }, options).overLimit, false);
  assert.equal(importRows(two, { name: 0, seats: -1, lang: -1 }, { ...options, existingCount: 299 }).overLimit, true);
});

test('importRows refuses a language cell that names an object property', () => {
  const records = [['Ana', 'toString']];
  assert.equal(
    importRows(records, { name: 0, seats: -1, lang: 1 }, { header: false, lang: 'en' }).rows[0].error,
    'lang',
  );
});

test('importBatches groups the ready rows by seats and language in file order, with an id for each party', () => {
  let n = 0;
  const makeId = () => `id${++n}`;
  const ready = [
    { row: 2, name: 'Ana', seats: 2, lang: 'ro' },
    { row: 3, name: 'Ion', seats: 1, lang: 'en' },
    { row: 4, name: 'Eva', seats: 2, lang: 'ro' },
  ];
  assert.deepEqual(importBatches(ready, makeId), [
    {
      entries: [
        { name: 'Ana', id: 'id1' },
        { name: 'Eva', id: 'id3' },
      ],
      defaultSeats: 2,
      lang: 'ro',
    },
    { entries: [{ name: 'Ion', id: 'id2' }], defaultSeats: 1, lang: 'en' },
  ]);
});
