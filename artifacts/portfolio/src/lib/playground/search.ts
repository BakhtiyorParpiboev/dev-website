export function normalizeQuery(query: string) {
  return query.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Ids of words whose name contains the query, ignoring case and extra spaces.
 * Returns null when the query is empty, meaning "no search active".
 */
export function matchWords(words: readonly { id: number; name: string }[], query: string): Set<number> | null {
  const needle = normalizeQuery(query);
  if (!needle) return null;
  return new Set(words.filter((word) => normalizeQuery(word.name).includes(needle)).map((word) => word.id));
}
