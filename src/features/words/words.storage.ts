import { WORDS_STORAGE_KEY, createWordEntry, wordListSchema, type WordEntry } from './words.schema';

export const WORDS_BACKUP_KEY = 'jp-words-v1-backup';

export type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function createSeedWords(dueAt: string, createdAt: string, makeId: () => string): WordEntry[] {
  return [
    createWordEntry({ es: 'hola', en: 'Hello', fr: 'Bonjour', de: 'Hallo' }, { dueAt, createdAt, id: makeId() }),
    createWordEntry(
      { es: 'buenos días', en: 'Good morning', fr: 'Bonjour', de: 'Guten Morgen' },
      { dueAt, createdAt, id: makeId() }
    ),
  ];
}

export type RestoreBackupResult =
  | { ok: true; words: WordEntry[] }
  | { ok: false; reason: 'missing' | 'invalidJson' | 'invalidSchema' | 'saveFailed' };

export function hasBackup(storage: StorageLike): boolean {
  return storage.getItem(WORDS_BACKUP_KEY) !== null;
}

export function restoreBackup(storage: StorageLike): RestoreBackupResult {
  const raw = storage.getItem(WORDS_BACKUP_KEY);
  if (raw === null) {
    return { ok: false, reason: 'missing' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'invalidJson' };
  }
  const result = wordListSchema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, reason: 'invalidSchema' };
  }
  const seenIds = new Set<string>();
  for (const entry of result.data) {
    if (seenIds.has(entry.id)) {
      return { ok: false, reason: 'invalidSchema' };
    }
    seenIds.add(entry.id);
  }
  if (!saveWords(result.data, storage)) {
    return { ok: false, reason: 'saveFailed' };
  }
  return { ok: true, words: result.data };
}

export function saveWords(words: WordEntry[], storage: StorageLike): boolean {
  try {
    storage.setItem(WORDS_STORAGE_KEY, JSON.stringify(words));
    return true;
  } catch {
    return false;
  }
}

export function loadWords(
  storage: StorageLike,
  now: { dueAt: string; createdAt: string; makeId: () => string }
): WordEntry[] {
  const raw = storage.getItem(WORDS_STORAGE_KEY);
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      const result = wordListSchema.safeParse(parsed);
      if (result.success) {
        return result.data;
      }
    } catch {
      // Fall through to backup quarantine and reseeding below.
    }
    try {
      storage.setItem(WORDS_BACKUP_KEY, raw);
    } catch {
      // A failed backup write must not block reseeding.
    }
  }
  const seeds = createSeedWords(now.dueAt, now.createdAt, now.makeId);
  saveWords(seeds, storage);
  return seeds;
}
