// DOM-free search rule of the Help page. help.js shows each question whose text matches the query.
// Listed in tests/check-dom-free.js.

// text in lower case without diacritics, so "confirmari" finds "Confirmări" and "ş" finds "ș".
const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Whether text holds every word of query, in any order, ignoring case and diacritics. An empty query matches.
export function matchesSearch(text, query) {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
