import { describe, expect, it } from 'vitest';
import type { WordEntry } from '../src/features/words/words.schema';
import { createSeedWords, loadWords, parseWordsJson, saveWords, serializeWords } from '../src/features/words/words.storage';

const DUE_AT = '2026-12-25';
const CREATED_AT = '2026-12-25T10:00:00.000Z';

function makeFakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const writtenKeys: string[] = [];
  const storage = {
    getItem(key: string): string | null {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      writtenKeys.push(key);
      data.set(key, value);
    },
  };
  return { storage, data, writtenKeys };
}

function makeIdSequence() {
  let next = 0;
  const makeId = (): string => {
    next += 1;
    return `seed-${next}`;
  };
  const calls = (): number => next;
  return { makeId, calls };
}

function expectedSeeds(): WordEntry[] {
  return [
    {
      id: 'seed-1',
      es: 'hola',
      en: 'Hello',
      fr: 'Bonjour',
      de: 'Hallo',
      box: 1,
      dueAt: DUE_AT,
      createdAt: CREATED_AT,
    },
    {
      id: 'seed-2',
      es: 'buenos días',
      en: 'Good morning',
      fr: 'Bonjour',
      de: 'Guten Morgen',
      box: 1,
      dueAt: DUE_AT,
      createdAt: CREATED_AT,
    },
  ];
}

const customEntry: WordEntry = {
  id: 'custom-1',
  es: 'gracias',
  en: 'Thank you',
  fr: null,
  de: 'Danke',
  box: 3,
  dueAt: '2027-01-01',
  createdAt: '2026-12-01T00:00:00.000Z',
};

describe('createSeedWords', () => {
  it('returns exactly the two seed entries with EN values, box 1, given dates and ids in order', () => {
    const { makeId } = makeIdSequence();
    expect(createSeedWords(DUE_AT, CREATED_AT, makeId)).toEqual(expectedSeeds());
  });
});

describe('loadWords', () => {
  it('returns and persists the seeds when the key is absent, with no backup write', () => {
    const { storage, data, writtenKeys } = makeFakeStorage();
    const { makeId, calls } = makeIdSequence();
    const words = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId });
    expect(words).toEqual(expectedSeeds());
    expect(JSON.parse(data.get('jp-words-v1') ?? 'null')).toEqual(expectedSeeds());
    expect(calls()).toBe(2);
    expect(storage.getItem('jp-words-v1-backup')).toBeNull();
    expect(writtenKeys).not.toContain('jp-words-v1-backup');
  });

  it('loads an existing valid stored list unchanged without reseeding and without a backup write', () => {
    const stored = [customEntry];
    const { storage, data, writtenKeys } = makeFakeStorage({ 'jp-words-v1': JSON.stringify(stored) });
    const { makeId, calls } = makeIdSequence();
    const words = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId });
    expect(words).toEqual(stored);
    expect(calls()).toBe(0);
    expect(data.get('jp-words-v1')).toBe(JSON.stringify(stored));
    expect(storage.getItem('jp-words-v1-backup')).toBeNull();
    expect(writtenKeys).not.toContain('jp-words-v1-backup');
  });

  it('loads a stored empty array as empty without reseeding and without a backup write', () => {
    const { storage, data, writtenKeys } = makeFakeStorage({ 'jp-words-v1': '[]' });
    const { makeId, calls } = makeIdSequence();
    const words = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId });
    expect(words).toEqual([]);
    expect(calls()).toBe(0);
    expect(data.get('jp-words-v1')).toBe('[]');
    expect(storage.getItem('jp-words-v1-backup')).toBeNull();
    expect(writtenKeys).not.toContain('jp-words-v1-backup');
  });

  it('quarantines corrupt JSON under the backup key, then seeds and persists fresh seeds', () => {
    const corruptRaw = 'not-json{ "broken": tru';
    const { storage, data } = makeFakeStorage({ 'jp-words-v1': corruptRaw });
    const { makeId } = makeIdSequence();
    const words = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId });
    expect(words).toEqual(expectedSeeds());
    expect(JSON.parse(data.get('jp-words-v1') ?? 'null')).toEqual(expectedSeeds());
    expect(storage.getItem('jp-words-v1-backup')).toBe(corruptRaw);
    expect(data.get('jp-words-v1-backup')).toBe(corruptRaw);
  });

  it('quarantines a schema-invalid payload under the backup key, then seeds and persists fresh seeds', () => {
    const invalid = [{ ...customEntry, en: null, fr: null }];
    const rawInvalid = JSON.stringify(invalid);
    const { storage, data } = makeFakeStorage({ 'jp-words-v1': rawInvalid });
    const { makeId } = makeIdSequence();
    const words = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId });
    expect(words).toEqual(expectedSeeds());
    expect(JSON.parse(data.get('jp-words-v1') ?? 'null')).toEqual(expectedSeeds());
    expect(storage.getItem('jp-words-v1-backup')).toBe(rawInvalid);
    expect(data.get('jp-words-v1-backup')).toBe(rawInvalid);
  });

  it('overwrites the backup with the latest corrupt raw string on a second corrupt load', () => {
    const firstCorruptRaw = 'not-json{first';
    const secondCorruptRaw = '{"es":"hola","en":';
    const { storage, data } = makeFakeStorage({ 'jp-words-v1': firstCorruptRaw });
    const first = makeIdSequence();
    const firstWords = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId: first.makeId });
    expect(firstWords).toEqual(expectedSeeds());
    expect(storage.getItem('jp-words-v1-backup')).toBe(firstCorruptRaw);

    storage.setItem('jp-words-v1', secondCorruptRaw);
    const second = makeIdSequence();
    const secondWords = loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId: second.makeId });
    expect(secondWords).toEqual(expectedSeeds());
    expect(JSON.parse(data.get('jp-words-v1') ?? 'null')).toEqual(expectedSeeds());
    expect(storage.getItem('jp-words-v1-backup')).toBe(secondCorruptRaw);
    expect(data.get('jp-words-v1-backup')).toBe(secondCorruptRaw);
  });
});

describe('saveWords', () => {
  it('returns true on success and round-trips through loadWords', () => {
    const { storage, data } = makeFakeStorage();
    const words: WordEntry[] = [
      customEntry,
      { ...customEntry, id: 'custom-2', es: 'por favor', en: 'Please', fr: 'Svp', de: null, box: 1 },
    ];
    expect(saveWords(words, storage)).toBe(true);
    expect(JSON.parse(data.get('jp-words-v1') ?? 'null')).toEqual(words);
    const { makeId, calls } = makeIdSequence();
    expect(loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId })).toEqual(words);
    expect(calls()).toBe(0);
  });

  it('returns false without throwing when setItem throws', () => {
    const throwingStorage = {
      getItem(): string | null {
        return null;
      },
      setItem(): void {
        throw new Error('quota exceeded');
      },
    };
    let result: boolean | undefined;
    expect(() => {
      result = saveWords([customEntry], throwingStorage);
    }).not.toThrow();
    expect(result).toBe(false);
  });
});

describe('serializeWords and parseWordsJson', () => {
  it('round-trips a word list including Leitner box and due date', () => {
    const words: WordEntry[] = [customEntry];
    const exported = serializeWords(words);
    const parsed = parseWordsJson(exported);
    expect(parsed).toEqual({ ok: true, words });

    const { storage } = makeFakeStorage();
    if (parsed.ok) {
      saveWords(parsed.words, storage);
    }
    const { makeId, calls } = makeIdSequence();
    expect(loadWords(storage, { dueAt: DUE_AT, createdAt: CREATED_AT, makeId })).toEqual(words);
    expect(calls()).toBe(0);
  });

  it('accepts an empty JSON array', () => {
    expect(parseWordsJson('[]')).toEqual({ ok: true, words: [] });
  });

  it('rejects malformed JSON with invalidJson reason', () => {
    expect(parseWordsJson('{not valid json')).toEqual({ ok: false, reason: 'invalidJson' });
  });

  it('rejects schema-invalid JSON with invalidSchema reason', () => {
    const invalid = JSON.stringify([{ ...customEntry, en: null, fr: null }]);
    expect(parseWordsJson(invalid)).toEqual({ ok: false, reason: 'invalidSchema' });
  });

  it('rejects imported lists containing duplicate entry IDs', () => {
    const duplicated = JSON.stringify([customEntry, { ...customEntry, es: 'adiós' }]);
    expect(parseWordsJson(duplicated)).toEqual({ ok: false, reason: 'invalidSchema' });
  });
});
