import { CONTENT_LANGS } from './words.schema';
import type { ContentLang, WordEntry } from './words.schema';
import { dueWords } from './srs';
import type { Grade } from './srs';

export type ExamScope = 'due' | 'general';

interface PresentText {
  lang: ContentLang;
  text: string;
}

function presentTexts(entry: WordEntry): PresentText[] {
  const result: PresentText[] = [];
  for (const lang of CONTENT_LANGS) {
    const text = entry[lang];
    if (text !== null) {
      result.push({ lang, text });
    }
  }
  return result;
}

export function presentLangs(entry: WordEntry): ContentLang[] {
  return presentTexts(entry).map(present => present.lang);
}

function shuffled(words: WordEntry[], rng: () => number): WordEntry[] {
  const copy = [...words];
  for (let i = copy.length - 1; i >= 1; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const current = copy[i];
    const target = copy[j];
    if (current !== undefined && target !== undefined) {
      copy[i] = target;
      copy[j] = current;
    }
  }
  return copy;
}

function examPool(words: WordEntry[], scope: ExamScope, todayISO: string, rng: () => number): WordEntry[] {
  return scope === 'due' ? dueWords(words, todayISO) : shuffled(words, rng);
}

export interface MixedTarget {
  lang: ContentLang;
  expected: string;
}

export interface MixedItem {
  entry: WordEntry;
  promptLang: ContentLang;
  promptText: string;
  targets: MixedTarget[];
}

export function buildMixedItems(
  words: WordEntry[],
  scope: ExamScope,
  todayISO: string,
  rng: () => number
): MixedItem[] {
  return examPool(words, scope, todayISO, rng).map(entry => {
    const present = presentTexts(entry);
    const promptIndex = Math.min(present.length - 1, Math.floor(rng() * present.length));
    const prompt = present[promptIndex];
    if (prompt === undefined) {
      throw new Error('Exam entry has no present language to prompt with');
    }
    return {
      entry,
      promptLang: prompt.lang,
      promptText: prompt.text,
      targets: present
        .filter(presentText => presentText.lang !== prompt.lang)
        .map(presentText => ({ lang: presentText.lang, expected: presentText.text })),
    };
  });
}

export interface SinglePrompt {
  lang: ContentLang;
  text: string;
}

export interface SingleItem {
  entry: WordEntry;
  targetLang: ContentLang;
  expected: string;
  prompts: SinglePrompt[];
}

export function buildSingleItems(
  words: WordEntry[],
  scope: ExamScope,
  target: ContentLang,
  todayISO: string,
  rng: () => number
): SingleItem[] {
  return examPool(words, scope, todayISO, rng).flatMap(entry => {
    const present = presentTexts(entry);
    const expected = present.find(presentText => presentText.lang === target);
    if (expected === undefined) {
      return [];
    }
    return [
      {
        entry,
        targetLang: target,
        expected: expected.text,
        prompts: present
          .filter(presentText => presentText.lang !== target)
          .map(presentText => ({ lang: presentText.lang, text: presentText.text })),
      },
    ];
  });
}

export function checkTypedAnswer(expected: string, typed: string): boolean {
  return expected.trim().toLowerCase() === typed.trim().toLowerCase();
}

export function aggregateGrade(partsCorrect: boolean[]): Grade {
  return partsCorrect.length > 0 && partsCorrect.every(part => part) ? 'gotIt' : 'again';
}
