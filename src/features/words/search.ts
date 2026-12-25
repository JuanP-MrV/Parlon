import type { WordEntry } from './words.schema';

export function normalizeSearchText(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function wordMatchesQuery(entry: WordEntry, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (normalizedQuery.length === 0) {
    return true;
  }
  const fields = [entry.es, entry.en ?? '', entry.fr ?? '', entry.de ?? ''];
  return fields.some(field => normalizeSearchText(field).includes(normalizedQuery));
}

export function filterWords(words: WordEntry[], query: string): WordEntry[] {
  return words.filter(word => wordMatchesQuery(word, query));
}
