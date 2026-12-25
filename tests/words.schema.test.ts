import { describe, expect, it } from 'vitest';
import {
  CONTENT_LANGS,
  WORDS_STORAGE_KEY,
  createWordEntry,
  normalizeWordInput,
  wordEntrySchema,
  wordListSchema,
  type WordEntry,
} from '../src/features/words/words.schema';

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'w1',
    es: 'hola',
    en: 'Hello',
    fr: 'Bonjour',
    de: 'Hallo',
    box: 2,
    dueAt: '2026-12-31',
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('WORDS_STORAGE_KEY', () => {
  it('is jp-words-v1', () => {
    expect(WORDS_STORAGE_KEY).toBe('jp-words-v1');
  });
});

describe('CONTENT_LANGS', () => {
  it('is exactly es, en, fr, de in that order', () => {
    expect([...CONTENT_LANGS]).toEqual(['es', 'en', 'fr', 'de']);
  });
});

describe('wordEntrySchema', () => {
  it('accepts a valid entry with en, fr and de all present', () => {
    expect(wordEntrySchema.safeParse(makeEntry()).success).toBe(true);
  });

  it('accepts a valid entry with en null and fr and de set', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ en: null })).success).toBe(true);
  });

  it('accepts a valid entry with fr null and en and de set', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ fr: null })).success).toBe(true);
  });

  it('accepts a valid entry with de null and en and fr set', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ de: null })).success).toBe(true);
  });

  it('rejects an entry with en and fr null', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ en: null, fr: null })).success).toBe(false);
  });

  it('rejects an entry with fr and de null', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ fr: null, de: null })).success).toBe(false);
  });

  it('rejects an entry with en and de null', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ en: null, de: null })).success).toBe(false);
  });

  it('rejects an entry with en, fr and de all null', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ en: null, fr: null, de: null })).success).toBe(false);
  });

  it('reports the target-required refinement message for two null targets', () => {
    const result = wordEntrySchema.safeParse(makeEntry({ en: null, fr: null }));
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.some(issue => issue.message === 'target-required')).toBe(true);
    }
  });

  it('rejects an entry with empty es', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ es: '' })).success).toBe(false);
  });

  it('rejects an entry with whitespace-only es', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ es: '   ' })).success).toBe(false);
  });

  it('rejects box 0', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ box: 0 })).success).toBe(false);
  });

  it('rejects box 5', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ box: 5 })).success).toBe(false);
  });

  it('rejects dueAt 2026-13-40', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ dueAt: '2026-13-40' })).success).toBe(false);
  });

  it('rejects dueAt hello', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ dueAt: 'hello' })).success).toBe(false);
  });

  it('accepts dueAt 2026-12-31', () => {
    expect(wordEntrySchema.safeParse(makeEntry({ dueAt: '2026-12-31' })).success).toBe(true);
  });
});

describe('wordListSchema', () => {
  it('accepts a list of valid entries', () => {
    expect(
      wordListSchema.safeParse([makeEntry(), makeEntry({ id: 'w2', en: null }), makeEntry({ id: 'w3', de: null })])
        .success
    ).toBe(true);
  });

  it('rejects a list containing an entry with en and fr null', () => {
    expect(wordListSchema.safeParse([makeEntry({ en: null, fr: null })]).success).toBe(false);
  });

  it('rejects a list containing an entry with fr and de null', () => {
    expect(wordListSchema.safeParse([makeEntry({ fr: null, de: null })]).success).toBe(false);
  });
});

describe('normalizeWordInput', () => {
  it('trims es, en, fr and de', () => {
    expect(normalizeWordInput({ es: '  hola  ', en: '  Hello ', fr: '  Bonjour ', de: ' Hallo  ' })).toEqual({
      es: 'hola',
      en: 'Hello',
      fr: 'Bonjour',
      de: 'Hallo',
    });
  });

  it('maps empty en, fr and de to null while keeping trimmed es', () => {
    expect(normalizeWordInput({ es: '  hola ', en: '', fr: '', de: '   ' })).toEqual({
      es: 'hola',
      en: null,
      fr: null,
      de: null,
    });
  });

  it('maps whitespace-only en to null and keeps fr and de trimmed', () => {
    expect(normalizeWordInput({ es: 'hola', en: '   ', fr: ' Bonjour ', de: '  Hallo ' })).toEqual({
      es: 'hola',
      en: null,
      fr: 'Bonjour',
      de: 'Hallo',
    });
  });

  it('maps whitespace-only fr to null and keeps en and de trimmed', () => {
    expect(normalizeWordInput({ es: 'hola', en: ' Hello ', fr: '   ', de: '  Hallo ' })).toEqual({
      es: 'hola',
      en: 'Hello',
      fr: null,
      de: 'Hallo',
    });
  });

  it('maps whitespace-only de to null and keeps en and fr trimmed', () => {
    expect(normalizeWordInput({ es: 'hola', en: ' Hello ', fr: ' Bonjour ', de: '' })).toEqual({
      es: 'hola',
      en: 'Hello',
      fr: 'Bonjour',
      de: null,
    });
  });
});

describe('createWordEntry', () => {
  it('sets box 1 and uses the given id, dates and en field', () => {
    expect(
      createWordEntry(
        { es: 'hola', en: null, fr: 'Bonjour', de: 'Hallo' },
        { dueAt: '2026-12-31', createdAt: '2026-12-01T00:00:00.000Z', id: 'id-1' }
      )
    ).toEqual({
      id: 'id-1',
      es: 'hola',
      en: null,
      fr: 'Bonjour',
      de: 'Hallo',
      box: 1,
      dueAt: '2026-12-31',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });

  it('keeps a present en value from the normalized input', () => {
    expect(
      createWordEntry(
        { es: 'gracias', en: 'Thank you', fr: null, de: 'Danke' },
        { dueAt: '2026-12-31', createdAt: '2026-12-01T00:00:00.000Z', id: 'id-2' }
      )
    ).toEqual({
      id: 'id-2',
      es: 'gracias',
      en: 'Thank you',
      fr: null,
      de: 'Danke',
      box: 1,
      dueAt: '2026-12-31',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
  });
});
