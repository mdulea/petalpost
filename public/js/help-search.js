const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function matchesSearch(text, query) {
  const haystack = fold(text);
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}
