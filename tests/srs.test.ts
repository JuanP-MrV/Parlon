import { describe, expect, it } from 'vitest';
import type { WordEntry } from '../src/features/words/words.schema';
import { BOX_INTERVAL_DAYS, addDaysISO, dueWords, gradeWord, todayISODate } from '../src/features/words/srs';

function makeEntry(overrides: Partial<WordEntry> = {}): WordEntry {
  return {
    id: 'w1',
    es: 'hola',
    en: 'Hello',
    fr: 'Bonjour',
    de: 'Hallo',
    box: 1,
    dueAt: '2026-01-10',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('BOX_INTERVAL_DAYS', () => {
  it('is exactly 1, 3, 7, 30', () => {
    expect([...BOX_INTERVAL_DAYS]).toEqual([1, 3, 7, 30]);
  });
});

describe('todayISODate', () => {
  it('formats a late-night local date as YYYY-MM-DD', () => {
    expect(todayISODate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('zero-pads month and day', () => {
    expect(todayISODate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05');
  });
});

describe('addDaysISO', () => {
  it('crosses a month boundary', () => {
    expect(addDaysISO('2026-01-31', 1)).toBe('2026-02-01');
  });

  it('crosses a year boundary', () => {
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lands on Feb 29 in a leap year', () => {
    expect(addDaysISO('2028-02-28', 1)).toBe('2028-02-29');
  });
});

describe('gradeWord', () => {
  const today = '2026-01-10';

  it('again from box 3 demotes to box 1 due tomorrow', () => {
    expect(gradeWord(makeEntry({ box: 3 }), 'again', today)).toEqual({
      ...makeEntry({ box: 3 }),
      box: 1,
      dueAt: '2026-01-11',
    });
  });

  it('gotIt promotes box 1 to box 2 due in 3 days', () => {
    expect(gradeWord(makeEntry({ box: 1 }), 'gotIt', today)).toEqual({
      ...makeEntry({ box: 1 }),
      box: 2,
      dueAt: '2026-01-13',
    });
  });

  it('gotIt promotes box 2 to box 3 due in 7 days', () => {
    expect(gradeWord(makeEntry({ box: 2 }), 'gotIt', today)).toEqual({
      ...makeEntry({ box: 2 }),
      box: 3,
      dueAt: '2026-01-17',
    });
  });

  it('gotIt promotes box 3 to box 4 due in 30 days', () => {
    expect(gradeWord(makeEntry({ box: 3 }), 'gotIt', today)).toEqual({
      ...makeEntry({ box: 3 }),
      box: 4,
      dueAt: '2026-02-09',
    });
  });

  it('gotIt keeps box 4 at box 4 due in 30 days', () => {
    expect(gradeWord(makeEntry({ box: 4 }), 'gotIt', today)).toEqual({
      ...makeEntry({ box: 4 }),
      box: 4,
      dueAt: '2026-02-09',
    });
  });

  it('does not mutate the input entry', () => {
    const entry = makeEntry({ box: 2 });
    const snapshot = { ...entry };
    gradeWord(entry, 'again', today);
    gradeWord(entry, 'gotIt', today);
    expect(entry).toEqual(snapshot);
  });

  it('returns a new object instead of the input entry', () => {
    const entry = makeEntry({ box: 2 });
    expect(gradeWord(entry, 'gotIt', today)).not.toBe(entry);
  });
});

describe('dueWords', () => {
  const today = '2026-06-15';

  it('excludes future words, includes today and past, and sorts by box, dueAt, then createdAt', () => {
    const future = makeEntry({
      id: 'future',
      box: 1,
      dueAt: '2026-06-16',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    const box3Past = makeEntry({
      id: 'a',
      box: 3,
      dueAt: '2026-06-10',
      createdAt: '2026-01-02T00:00:00.000Z',
    });
    const box1Today = makeEntry({
      id: 'b',
      box: 1,
      dueAt: '2026-06-15',
      createdAt: '2026-01-03T00:00:00.000Z',
    });
    const box1PastLateCreated = makeEntry({
      id: 'c',
      box: 1,
      dueAt: '2026-06-01',
      createdAt: '2026-01-05T00:00:00.000Z',
    });
    const box1PastEarlyCreated = makeEntry({
      id: 'd',
      box: 1,
      dueAt: '2026-06-01',
      createdAt: '2026-01-04T00:00:00.000Z',
    });
    const box2Past = makeEntry({
      id: 'e',
      box: 2,
      dueAt: '2026-06-14',
      createdAt: '2026-01-06T00:00:00.000Z',
    });
    const input = [box3Past, future, box1Today, box2Past, box1PastLateCreated, box1PastEarlyCreated];

    const result = dueWords(input, today);

    expect(result.map(word => word.id)).toEqual(['d', 'c', 'b', 'e', 'a']);
    expect(result).toEqual([box1PastEarlyCreated, box1PastLateCreated, box1Today, box2Past, box3Past]);
  });

  it('returns empty when nothing is due', () => {
    const future = makeEntry({ id: 'future', dueAt: '2026-06-16' });
    expect(dueWords([future], today)).toEqual([]);
    expect(dueWords([], today)).toEqual([]);
  });
});
