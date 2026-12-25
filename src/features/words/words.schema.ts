import { z } from 'zod';

export const WORDS_STORAGE_KEY = 'jp-words-v1';

export const CONTENT_LANGS = ['es', 'en', 'fr', 'de'] as const;

export type ContentLang = (typeof CONTENT_LANGS)[number];

function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export const wordEntrySchema = z
  .object({
    id: z.string().min(1),
    es: z.string().trim().min(1),
    en: z.string().trim().min(1).nullable(),
    fr: z.string().trim().min(1).nullable(),
    de: z.string().trim().min(1).nullable(),
    box: z.number().int().min(1).max(4),
    dueAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine(isCalendarDate, { message: 'invalid calendar date' }),
    createdAt: z.string().min(1),
  })
  .refine(entry => [entry.en, entry.fr, entry.de].filter(value => value !== null).length >= 2, {
    message: 'target-required',
  });

export type WordEntry = z.infer<typeof wordEntrySchema>;

export const wordListSchema = z.array(wordEntrySchema);

export function normalizeWordInput(input: { es: string; en: string; fr: string; de: string }): {
  es: string;
  en: string | null;
  fr: string | null;
  de: string | null;
} {
  const en = input.en.trim();
  const fr = input.fr.trim();
  const de = input.de.trim();
  return {
    es: input.es.trim(),
    en: en.length > 0 ? en : null,
    fr: fr.length > 0 ? fr : null,
    de: de.length > 0 ? de : null,
  };
}

export function createWordEntry(
  normalized: { es: string; en: string | null; fr: string | null; de: string | null },
  dates: { dueAt: string; createdAt: string; id: string }
): WordEntry {
  return {
    id: dates.id,
    es: normalized.es,
    en: normalized.en,
    fr: normalized.fr,
    de: normalized.de,
    box: 1,
    dueAt: dates.dueAt,
    createdAt: dates.createdAt,
  };
}
