import { describe, expect, it } from 'vitest';
import type { ContentLang, WordEntry } from '../src/features/words/words.schema';
import {
  aggregateGrade,
  buildMixedItems,
  buildSingleItems,
  checkTypedAnswer,
  presentLangs,
} from '../src/features/words/exam';

const TODAY = '2026-06-15';
const PAST = '2026-06-01';
const FUTURE = '2026-06-16';

const rngZero = (): number => 0;
const rngHigh = (): number => 0.999;

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'w1',
    es: 'hola',
    en: 'Hello',
    fr: 'Bonjour',
    de: 'Hallo',
    box: 1,
    dueAt: TODAY,
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

// Due order is box asc, then dueAt asc, then createdAt asc:
// due-box1-past, due-box1-today, due-box2. The future entry is excluded.
function makeDuePool(): WordEntry[] {
  const box2Past = makeEntry({
    id: 'due-box2',
    es: 'luna',
    en: 'Moon',
    fr: 'Lune',
    de: 'Mond',
    box: 2,
    dueAt: PAST,
    createdAt: '2026-01-02T00:00:00.000Z',
  });
  const future = makeEntry({
    id: 'future',
    es: 'sol',
    en: 'Sun',
    fr: 'Soleil',
    de: 'Sonne',
    box: 1,
    dueAt: FUTURE,
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  const box1Today = makeEntry({
    id: 'due-box1-today',
    es: 'casa',
    en: 'House',
    fr: 'Maison',
    de: 'Haus',
    box: 1,
    dueAt: TODAY,
    createdAt: '2026-01-03T00:00:00.000Z',
  });
  const box1Past = makeEntry({
    id: 'due-box1-past',
    es: 'gato',
    en: 'Cat',
    fr: 'Chat',
    de: 'Katze',
    box: 1,
    dueAt: PAST,
    createdAt: '2026-01-04T00:00:00.000Z',
  });
  return [box2Past, future, box1Today, box1Past];
}

// All due entries share box and dueAt, so due order follows createdAt: s1, s2, s3.
function makeSinglePool(): WordEntry[] {
  const s1 = makeEntry({
    id: 's1',
    es: 'gato',
    en: 'Cat',
    fr: 'Chat',
    de: 'Katze',
    dueAt: PAST,
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  const s2 = makeEntry({
    id: 's2',
    es: 'gracias',
    en: null,
    fr: 'Merci',
    de: 'Danke',
    dueAt: PAST,
    createdAt: '2026-01-02T00:00:00.000Z',
  });
  const s3 = makeEntry({
    id: 's3',
    es: 'perro',
    en: 'Dog',
    fr: 'Chien',
    de: null,
    dueAt: PAST,
    createdAt: '2026-01-03T00:00:00.000Z',
  });
  const future = makeEntry({
    id: 'future-s',
    es: 'sol',
    en: 'Sun',
    fr: 'Soleil',
    de: 'Sonne',
    dueAt: FUTURE,
    createdAt: '2026-01-04T00:00:00.000Z',
  });
  return [s3, future, s1, s2];
}

function makeGeneralPool(): WordEntry[] {
  return [
    makeEntry({ id: 'g-a', es: 'gato', en: 'Cat', fr: 'Chat', de: 'Katze', dueAt: TODAY }),
    makeEntry({ id: 'g-b', es: 'perro', en: 'Dog', fr: 'Chien', de: 'Hund', dueAt: TODAY }),
    makeEntry({ id: 'g-c', es: 'casa', en: 'House', fr: 'Maison', de: 'Haus', dueAt: TODAY }),
    makeEntry({ id: 'g-d', es: 'sol', en: 'Sun', fr: 'Soleil', de: 'Sonne', dueAt: FUTURE }),
  ];
}

function makeGeneralSinglePool(): WordEntry[] {
  return [
    makeEntry({ id: 'g-a', es: 'gato', en: 'Cat', fr: 'Chat', de: 'Katze', dueAt: TODAY }),
    makeEntry({ id: 'g-b', es: 'perro', en: 'Dog', fr: 'Chien', de: null, dueAt: TODAY }),
    makeEntry({ id: 'g-c', es: 'casa', en: 'House', fr: 'Maison', de: 'Haus', dueAt: TODAY }),
    makeEntry({ id: 'g-d', es: 'sol', en: 'Sun', fr: 'Soleil', de: 'Sonne', dueAt: FUTURE }),
  ];
}

describe('presentLangs', () => {
  it('returns es, en, fr, de in CONTENT_LANGS order for a full entry', () => {
    expect(presentLangs(makeEntry())).toEqual(['es', 'en', 'fr', 'de']);
  });

  it('omits en when en is null and keeps es, fr, de order', () => {
    expect(presentLangs(makeEntry({ en: null }))).toEqual(['es', 'fr', 'de']);
  });

  it('omits fr when fr is null and keeps es, en, de order', () => {
    expect(presentLangs(makeEntry({ fr: null }))).toEqual(['es', 'en', 'de']);
  });

  it('omits de when de is null and keeps es, en, fr order', () => {
    expect(presentLangs(makeEntry({ de: null }))).toEqual(['es', 'en', 'fr']);
  });
});

describe('buildMixedItems due scope', () => {
  it('excludes future-dated words and preserves dueWords order', () => {
    const items = buildMixedItems(makeDuePool(), 'due', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['due-box1-past', 'due-box1-today', 'due-box2']);
  });

  it('with rng 0 prompts the first present language (es) and targets the rest in order', () => {
    const items = buildMixedItems(makeDuePool(), 'due', TODAY, rngZero);
    const first = items[0];
    expect(first?.entry.id).toBe('due-box1-past');
    expect(first?.promptLang).toBe('es');
    expect(first?.promptText).toBe('gato');
    expect(first?.targets).toEqual([
      { lang: 'en', expected: 'Cat' },
      { lang: 'fr', expected: 'Chat' },
      { lang: 'de', expected: 'Katze' },
    ]);
  });

  it('with rng 0.999 prompts the last present language (de) and targets the rest in order', () => {
    const items = buildMixedItems(makeDuePool(), 'due', TODAY, rngHigh);
    const first = items[0];
    expect(first?.entry.id).toBe('due-box1-past');
    expect(first?.promptLang).toBe('de');
    expect(first?.promptText).toBe('Katze');
    expect(first?.targets).toEqual([
      { lang: 'es', expected: 'gato' },
      { lang: 'en', expected: 'Cat' },
      { lang: 'fr', expected: 'Chat' },
    ]);
  });

  it('never targets the prompt language and never targets a null language', () => {
    const pool = [
      makeEntry({ id: 'n1', es: 'gracias', en: null, fr: 'Merci', de: 'Danke', dueAt: PAST }),
      makeEntry({ id: 'n2', es: 'perro', en: 'Dog', fr: null, de: 'Hund', dueAt: PAST }),
      makeEntry({ id: 'n3', es: 'gato', en: 'Cat', fr: 'Chat', de: null, dueAt: PAST }),
    ];
    for (const rng of [rngZero, rngHigh]) {
      const items = buildMixedItems(pool, 'due', TODAY, rng);
      for (const item of items) {
        const present = presentLangs(item.entry);
        expect(item.promptText).toBe(item.entry[item.promptLang]);
        expect(item.targets.map(target => target.lang)).not.toContain(item.promptLang);
        expect(item.targets.map(target => target.lang)).toEqual(present.filter(lang => lang !== item.promptLang));
        for (const target of item.targets) {
          expect(target.expected).toBe(item.entry[target.lang]);
          expect(target.expected).not.toBeNull();
        }
      }
    }
  });

  it('with rng 0.999 prompts the last present (non-null) language for a null entry', () => {
    const entry = makeEntry({ id: 'n1', es: 'gracias', en: null, fr: 'Merci', de: 'Danke', dueAt: PAST });
    const items = buildMixedItems([entry], 'due', TODAY, rngHigh);
    expect(items[0]?.promptLang).toBe('de');
    expect(items[0]?.promptText).toBe('Danke');
    expect(items[0]?.targets).toEqual([
      { lang: 'es', expected: 'gracias' },
      { lang: 'fr', expected: 'Merci' },
    ]);
  });

  it('with rng 0 prompts es and excludes the null en language from targets', () => {
    const entry = makeEntry({ id: 'n1', es: 'gracias', en: null, fr: 'Merci', de: 'Danke', dueAt: PAST });
    const items = buildMixedItems([entry], 'due', TODAY, rngZero);
    expect(items[0]?.promptLang).toBe('es');
    expect(items[0]?.promptText).toBe('gracias');
    expect(items[0]?.targets).toEqual([
      { lang: 'fr', expected: 'Merci' },
      { lang: 'de', expected: 'Danke' },
    ]);
  });
});

describe('buildMixedItems general scope', () => {
  // Hand-computed Fisher-Yates with rng = () => 0 on [g-a, g-b, g-c, g-d]:
  // i=3, j=0: swap g-a/g-d -> [g-d, g-b, g-c, g-a]
  // i=2, j=0: swap g-d/g-c -> [g-c, g-b, g-d, g-a]
  // i=1, j=0: swap g-c/g-b -> [g-b, g-c, g-d, g-a]
  it('with rng 0 produces the exact Fisher-Yates order and includes future-dated words', () => {
    const pool = makeGeneralPool();
    const items = buildMixedItems(pool, 'general', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['g-b', 'g-c', 'g-d', 'g-a']);
    expect(items.map(item => item.promptLang)).toEqual(['es', 'es', 'es', 'es']);
  });

  it('does not mutate the input order when shuffling a copy', () => {
    const pool = makeGeneralPool();
    buildMixedItems(pool, 'general', TODAY, rngZero);
    expect(pool.map(entry => entry.id)).toEqual(['g-a', 'g-b', 'g-c', 'g-d']);
  });

  // With rng = () => 0.999, j = floor(0.999 * (i + 1)) = i at every step, so each swap is with itself.
  it('with rng 0.999 leaves the general order unchanged and prompts the last present language', () => {
    const items = buildMixedItems(makeGeneralPool(), 'general', TODAY, rngHigh);
    expect(items.map(item => item.entry.id)).toEqual(['g-a', 'g-b', 'g-c', 'g-d']);
    expect(items.map(item => item.promptLang)).toEqual(['de', 'de', 'de', 'de']);
    expect(items[0]?.promptText).toBe('Katze');
  });
});

describe('buildSingleItems due scope', () => {
  it('excludes future-dated words and preserves dueWords order', () => {
    const items = buildSingleItems(makeSinglePool(), 'due', 'de', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['s1', 's2']);
  });

  it('with target de excludes de-null entries and prompts only present non-target languages', () => {
    const items = buildSingleItems(makeSinglePool(), 'due', 'de', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['s1', 's2']);
    expect(items[0]?.targetLang).toBe('de');
    expect(items[0]?.expected).toBe('Katze');
    expect(items[0]?.prompts).toEqual([
      { lang: 'es', text: 'gato' },
      { lang: 'en', text: 'Cat' },
      { lang: 'fr', text: 'Chat' },
    ]);
    // s2 has en null, so its prompts are only es and fr; de is the target and never a prompt.
    expect(items[1]?.expected).toBe('Danke');
    expect(items[1]?.prompts).toEqual([
      { lang: 'es', text: 'gracias' },
      { lang: 'fr', text: 'Merci' },
    ]);
  });

  it('with target es includes every due entry including de-null and en-null entries', () => {
    const items = buildSingleItems(makeSinglePool(), 'due', 'es', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['s1', 's2', 's3']);
    expect(items.map(item => item.targetLang)).toEqual(['es', 'es', 'es']);
    expect(items.map(item => item.expected)).toEqual(['gato', 'gracias', 'perro']);
    expect(items[0]?.prompts).toEqual([
      { lang: 'en', text: 'Cat' },
      { lang: 'fr', text: 'Chat' },
      { lang: 'de', text: 'Katze' },
    ]);
    expect(items[1]?.prompts).toEqual([
      { lang: 'fr', text: 'Merci' },
      { lang: 'de', text: 'Danke' },
    ]);
    expect(items[2]?.prompts).toEqual([
      { lang: 'en', text: 'Dog' },
      { lang: 'fr', text: 'Chien' },
    ]);
  });

  it('prompts never include the target language and always match present entry texts', () => {
    const targets: ContentLang[] = ['es', 'en', 'fr', 'de'];
    for (const target of targets) {
      const items = buildSingleItems(makeSinglePool(), 'due', target, TODAY, rngZero);
      for (const item of items) {
        const present = presentLangs(item.entry);
        expect(item.targetLang).toBe(target);
        expect(item.expected).toBe(item.entry[target]);
        expect(item.prompts.map(prompt => prompt.lang)).toEqual(present.filter(lang => lang !== target));
        for (const prompt of item.prompts) {
          expect(prompt.text).toBe(item.entry[prompt.lang]);
        }
      }
    }
  });
});

describe('buildSingleItems general scope', () => {
  // Same rng 0 shuffle as mixed general: [g-a, g-b, g-c, g-d] -> [g-b, g-c, g-d, g-a],
  // then entries whose target language is null are filtered out.
  it('with target de and rng 0 shuffles first, excludes de-null entries, and includes future-dated words', () => {
    const items = buildSingleItems(makeGeneralSinglePool(), 'general', 'de', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['g-c', 'g-d', 'g-a']);
    for (const item of items) {
      expect(item.prompts.map(prompt => prompt.lang)).not.toContain('de');
    }
  });

  it('with target es and rng 0 includes all entries (including de-null and future) in shuffled order', () => {
    const items = buildSingleItems(makeGeneralSinglePool(), 'general', 'es', TODAY, rngZero);
    expect(items.map(item => item.entry.id)).toEqual(['g-b', 'g-c', 'g-d', 'g-a']);
    expect(items.map(item => item.expected)).toEqual(['perro', 'casa', 'sol', 'gato']);
  });

  it('with rng 0.999 leaves the general order unchanged before filtering de-null entries', () => {
    const items = buildSingleItems(makeGeneralSinglePool(), 'general', 'de', TODAY, rngHigh);
    expect(items.map(item => item.entry.id)).toEqual(['g-a', 'g-c', 'g-d']);
  });

  it('does not mutate the input order when shuffling a copy', () => {
    const pool = makeGeneralSinglePool();
    buildSingleItems(pool, 'general', 'es', TODAY, rngZero);
    expect(pool.map(entry => entry.id)).toEqual(['g-a', 'g-b', 'g-c', 'g-d']);
  });
});

describe('checkTypedAnswer', () => {
  it('is case-insensitive for a single word', () => {
    expect(checkTypedAnswer('Hallo', 'hallo')).toBe(true);
  });

  it('is case-insensitive for multi-word text', () => {
    expect(checkTypedAnswer('Guten Morgen', 'guten morgen')).toBe(true);
  });

  it('trims surrounding whitespace on both sides', () => {
    expect(checkTypedAnswer('Hallo', '  Hallo  ')).toBe(true);
    expect(checkTypedAnswer('  Hallo  ', 'Hallo')).toBe(true);
  });

  it('is diacritic-sensitive', () => {
    expect(checkTypedAnswer('buenos días', 'buenos dias')).toBe(false);
    expect(checkTypedAnswer('buenos dias', 'buenos días')).toBe(false);
  });

  it('rejects a different word', () => {
    expect(checkTypedAnswer('Hello', 'Hallo')).toBe(false);
  });

  it('rejects empty and whitespace-only typed answers', () => {
    expect(checkTypedAnswer('Hallo', '')).toBe(false);
    expect(checkTypedAnswer('Hallo', '   ')).toBe(false);
  });

  it('accepts two empty strings after trimming', () => {
    expect(checkTypedAnswer('', '   ')).toBe(true);
  });
});

describe('aggregateGrade', () => {
  it('returns again for an empty array', () => {
    expect(aggregateGrade([])).toBe('again');
  });

  it('returns gotIt when every part is correct', () => {
    expect(aggregateGrade([true])).toBe('gotIt');
    expect(aggregateGrade([true, true, true])).toBe('gotIt');
  });

  it('returns again when any part is incorrect', () => {
    expect(aggregateGrade([false])).toBe('again');
    expect(aggregateGrade([true, false, true])).toBe('again');
    expect(aggregateGrade([false, false])).toBe('again');
  });
});
