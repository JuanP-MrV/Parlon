import type { WordEntry } from './words.schema';

export const BOX_INTERVAL_DAYS = [1, 3, 7, 30] as const;

export type Grade = 'again' | 'gotIt';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function todayISODate(d: Date = new Date()): string {
  const year = String(d.getFullYear()).padStart(4, '0');
  return `${year}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function addDaysISO(iso: string, days: number): string {
  const parts = iso.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  const resultYear = String(date.getUTCFullYear()).padStart(4, '0');
  return `${resultYear}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function gradeWord(entry: WordEntry, grade: Grade, todayISO: string): WordEntry {
  switch (grade) {
    case 'again':
      return { ...entry, box: 1, dueAt: addDaysISO(todayISO, 1) };
    case 'gotIt': {
      const newBox = Math.min(4, entry.box + 1);
      const interval = BOX_INTERVAL_DAYS[newBox - 1] ?? 30;
      return { ...entry, box: newBox, dueAt: addDaysISO(todayISO, interval) };
    }
    default: {
      const exhaustive: never = grade;
      throw new Error(`Unknown grade: ${String(exhaustive)}`);
    }
  }
}

export function dueWords(words: WordEntry[], todayISO: string): WordEntry[] {
  return words
    .filter(word => word.dueAt <= todayISO)
    .sort((a, b) => {
      if (a.box !== b.box) {
        return a.box - b.box;
      }
      if (a.dueAt !== b.dueAt) {
        return a.dueAt < b.dueAt ? -1 : 1;
      }
      if (a.createdAt !== b.createdAt) {
        return a.createdAt < b.createdAt ? -1 : 1;
      }
      return 0;
    });
}
