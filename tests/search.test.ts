import { describe, expect, it } from 'vitest';
import type { WordEntry } from '../src/features/words/words.schema';
import { filterWords, normalizeSearchText, wordMatchesQuery } from '../src/features/words/search';

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'w1',
    es: 'hola',
    en: 'Hello',
    fr: 'Bonjour',
    de: 'Hallo',
    box: 1,
    dueAt: '2026-12-31',
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('normalizeSearchText', () => {
  it('strips diacritics and lowercases', () => {
    expect(normalizeSearchText('ÁrBOl')).toBe('arbol');
  });

  it('lowercases multi word text', () => {
    expect(normalizeSearchText('Guten Morgen')).toBe('guten morgen');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeSearchText('  Guten Morgen  ')).toBe('guten morgen');
  });
});

describe('wordMatchesQuery', () => {
  it('matches by ES substring', () => {
    expect(wordMatchesQuery(makeEntry({ es: 'hola' }), 'hol')).toBe(true);
    expect(wordMatchesQuery(makeEntry({ es: 'hola' }), 'xyz')).toBe(false);
  });

  it('matches by EN substring', () => {
    expect(wordMatchesQuery(makeEntry({ en: 'Hello' }), 'hell')).toBe(true);
    expect(wordMatchesQuery(makeEntry({ en: 'Good morning' }), 'morning')).toBe(true);
    expect(wordMatchesQuery(makeEntry({ en: 'Hello' }), 'xyz')).toBe(false);
  });

  it('matches by FR substring', () => {
    expect(wordMatchesQuery(makeEntry({ fr: 'Bonjour' }), 'bonj')).toBe(true);
  });

  it('matches by DE substring case-insensitively', () => {
    expect(wordMatchesQuery(makeEntry({ de: 'Guten Morgen' }), 'guten')).toBe(true);
  });

  it('matches safely when en is null', () => {
    const entry = makeEntry({ es: 'hola', en: null, fr: 'Bonjour', de: 'Hallo' });
    expect(wordMatchesQuery(entry, 'hol')).toBe(true);
    expect(wordMatchesQuery(entry, 'hell')).toBe(false);
  });

  it('matches safely when fr is null', () => {
    const entry = makeEntry({ es: 'hola', en: 'Hello', fr: null, de: 'Hallo' });
    expect(wordMatchesQuery(entry, 'hol')).toBe(true);
    expect(wordMatchesQuery(entry, 'bonj')).toBe(false);
  });

  it('matches safely when de is null', () => {
    const entry = makeEntry({ es: 'hola', en: 'Hello', fr: 'Bonjour', de: null });
    expect(wordMatchesQuery(entry, 'bonj')).toBe(true);
    expect(wordMatchesQuery(entry, 'hall')).toBe(false);
  });

  it('matches every entry for an empty or whitespace query', () => {
    const entry = makeEntry();
    expect(wordMatchesQuery(entry, '')).toBe(true);
    expect(wordMatchesQuery(entry, '   ')).toBe(true);
  });
});

describe('filterWords', () => {
  const words: WordEntry[] = [
    makeEntry({ id: 'w1', es: 'sol', en: 'Sun', fr: 'Soleil', de: 'Sonne' }),
    makeEntry({ id: 'w2', es: 'luna', en: 'Moon', fr: 'Lune', de: 'Mond' }),
    makeEntry({ id: 'w3', es: 'soldado', en: 'Soldier', fr: null, de: 'Soldat' }),
  ];

  it('returns all words in original order for an empty query', () => {
    expect(filterWords(words, '')).toEqual(words);
    expect(filterWords(words, '   ')).toEqual(words);
  });

  it('preserves input order among matches', () => {
    expect(filterWords(words, 'sol')).toEqual([words[0], words[2]]);
    expect(filterWords(words, 'sol').map(word => word.id)).toEqual(['w1', 'w3']);
  });

  it('matches by EN substring through filterWords', () => {
    expect(filterWords(words, 'moon')).toEqual([words[1]]);
    expect(filterWords(words, 'moon').map(word => word.id)).toEqual(['w2']);
  });

  it('returns an empty list when nothing matches', () => {
    expect(filterWords(words, 'xyz')).toEqual([]);
  });
});
