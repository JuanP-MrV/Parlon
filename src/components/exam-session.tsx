import { useEffect, useRef, useState } from 'react';
import { loadUiLang, t, isUiLang } from '../lib/i18n';
import { withBase } from '../lib/base-url';
import type { UiLang } from '../lib/i18n';
import { loadWords, saveWords } from '../features/words/words.storage';
import type { WordEntry, ContentLang } from '../features/words/words.schema';
import { CONTENT_LANGS } from '../features/words/words.schema';
import { gradeWord, todayISODate } from '../features/words/srs';
import type { Grade } from '../features/words/srs';
import { buildMixedItems, buildSingleItems, checkTypedAnswer, aggregateGrade } from '../features/words/exam';
import type { ExamScope, MixedItem, SingleItem } from '../features/words/exam';

type Phase = 'setup' | 'session' | 'done';
type ExamMode = 'mixed' | 'single';

const CHAR_SETS: Record<ContentLang, string[]> = {
  es: ['ñ', 'á', 'é', 'í', 'ó', 'ú', 'ü', '¡', '¿'],
  en: [],
  fr: ['à', 'â', 'ç', 'é', 'è', 'ê', 'ë', 'î', 'ï', 'ô', 'ù', 'û', 'ü', 'ÿ'],
  de: ['ä', 'ö', 'ü', 'Ä', 'Ö', 'Ü', 'ß'],
};

const CARD_CLASS =
  'mx-auto w-full max-w-2xl rounded-2xl border border-primary-200 bg-white p-6 shadow-sm dark:border-primary-800 dark:bg-primary-100';
const PRIMARY_BTN_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-primary-500 px-5 py-2 font-semibold text-white transition-colors hover:bg-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-primary-600 dark:text-primary-100 dark:hover:bg-primary-700 dark:disabled:opacity-80';
const FAILED_BTN_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-5 py-2 font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600';
const TOGGLE_GROUP_CLASS = 'flex rounded-full bg-primary-50 p-1 dark:bg-primary-200';
const TOGGLE_BTN_CLASS =
  'min-h-11 flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500';
const LINK_CLASS =
  'inline-flex min-h-11 items-center font-semibold text-primary-700 underline-offset-4 hover:text-primary-500 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-primary-800 dark:hover:text-primary-700';

function isContentLang(value: string): value is ContentLang {
  return CONTENT_LANGS.some(lang => lang === value);
}

function toggleBtnClass(active: boolean): string {
  return active
    ? `${TOGGLE_BTN_CLASS} bg-primary-500 text-white dark:bg-primary-600 dark:text-primary-100`
    : `${TOGGLE_BTN_CLASS} hover:bg-primary-100 dark:hover:bg-primary-400`;
}

export default function ExamSession() {
  const [lang, setLang] = useState<UiLang>('en');
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [phase, setPhase] = useState<Phase>('setup');
  const [mode, setMode] = useState<ExamMode>('mixed');
  const [scope, setScope] = useState<ExamScope>('due');
  const [targetLang, setTargetLang] = useState<ContentLang>('de');
  const [showEmpty, setShowEmpty] = useState(false);
  const [mixedItems, setMixedItems] = useState<MixedItem[]>([]);
  const [singleItems, setSingleItems] = useState<SingleItem[]>([]);
  const [index, setIndex] = useState(0);
  const [partIndex, setPartIndex] = useState(0);
  const [parts, setParts] = useState<boolean[]>([]);
  const [typed, setTyped] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [correctFlash, setCorrectFlash] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [failed, setFailed] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const correctTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    setLang(loadUiLang(window.localStorage));
    function onUiLangChange(event: Event): void {
      if (event instanceof CustomEvent && isUiLang(event.detail)) {
        setLang(event.detail);
      }
    }
    window.addEventListener('ui-lang-change', onUiLangChange);
    return () => window.removeEventListener('ui-lang-change', onUiLangChange);
  }, []);

  useEffect(() => {
    const loadedWords = loadWords(window.localStorage, {
      dueAt: todayISODate(),
      createdAt: new Date().toISOString(),
      makeId: () => crypto.randomUUID(),
    });
    setWords(loadedWords);
    setLoaded(true);
  }, []);

  useEffect(() => {
    return () => {
      if (correctTimeoutRef.current !== null) {
        window.clearTimeout(correctTimeoutRef.current);
      }
    };
  }, []);

  function finishWord(finishedParts: boolean[]): void {
    const currentEntry = mode === 'mixed' ? mixedItems[index]?.entry : singleItems[index]?.entry;
    if (currentEntry === undefined) {
      return;
    }
    const grade: Grade = aggregateGrade(finishedParts);
    const updated = gradeWord(currentEntry, grade, todayISODate());
    const nextWords = words.map(w => (w.id === updated.id ? updated : w));
    const persisted = saveWords(nextWords, window.localStorage);
    setSaveFailed(!persisted);
    setWords(nextWords);
    setReviewed(count => count + 1);
    if (grade === 'again') {
      setFailed(count => count + 1);
    }
    const total = mode === 'mixed' ? mixedItems.length : singleItems.length;
    if (index + 1 < total) {
      setIndex(index + 1);
      setPartIndex(0);
      setParts([]);
      setTyped('');
      setRevealed(false);
      setCorrectFlash(false);
    } else {
      setCorrectFlash(false);
      setPhase('done');
    }
  }

  function recordPart(correct: boolean): void {
    const nextParts = [...parts, correct];
    if (mode === 'mixed') {
      const item = mixedItems[index];
      if (item === undefined) {
        return;
      }
      if (partIndex + 1 < item.targets.length) {
        setParts(nextParts);
        setPartIndex(partIndex + 1);
        setTyped('');
        setRevealed(false);
        setCorrectFlash(false);
      } else {
        finishWord(nextParts);
      }
    } else {
      finishWord(nextParts);
    }
  }

  function handleCheck(expected: string): void {
    if (revealed || correctFlash) {
      return;
    }
    if (checkTypedAnswer(expected, typed)) {
      setCorrectFlash(true);
      if (correctTimeoutRef.current !== null) {
        window.clearTimeout(correctTimeoutRef.current);
      }
      correctTimeoutRef.current = window.setTimeout(() => {
        correctTimeoutRef.current = null;
        setCorrectFlash(false);
        recordPart(true);
      }, 600);
    } else {
      setRevealed(true);
    }
  }

  function insertChar(ch: string): void {
    const input = inputRef.current;
    if (input === null) {
      setTyped(prev => prev + ch);
      return;
    }
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    const next = `${input.value.slice(0, start)}${ch}${input.value.slice(end)}`;
    setTyped(next);
    input.focus();
    window.requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(start + 1, start + 1);
    });
  }

  function handleStart(): void {
    const today = todayISODate();
    if (mode === 'mixed') {
      const items = buildMixedItems(words, scope, today, Math.random);
      if (items.length === 0) {
        setShowEmpty(true);
        return;
      }
      setMixedItems(items);
      setSingleItems([]);
    } else {
      const items = buildSingleItems(words, scope, targetLang, today, Math.random);
      if (items.length === 0) {
        setShowEmpty(true);
        return;
      }
      setSingleItems(items);
      setMixedItems([]);
    }
    setShowEmpty(false);
    setIndex(0);
    setPartIndex(0);
    setParts([]);
    setTyped('');
    setRevealed(false);
    setCorrectFlash(false);
    setReviewed(0);
    setFailed(0);
    setPhase('session');
  }

  function backToSetup(): void {
    setPhase('setup');
    setMixedItems([]);
    setSingleItems([]);
    setIndex(0);
    setPartIndex(0);
    setParts([]);
    setTyped('');
    setRevealed(false);
    setCorrectFlash(false);
    setReviewed(0);
    setFailed(0);
    setShowEmpty(false);
  }

  function renderAnswerField(expected: string, answerLang: ContentLang, inputId: string, inputKey: string) {
    const chars = CHAR_SETS[answerLang];
    const revealedId = `${inputId}-revealed`;
    return (
      <form
        onSubmit={event => {
          event.preventDefault();
          handleCheck(expected);
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={inputId} className="text-primary-700 dark:text-primary-700 text-xs font-bold tracking-wider">
            {answerLang.toUpperCase()}
          </label>
          {correctFlash ? (
            <span className="border-primary-200 bg-primary-50 text-primary-700 dark:border-primary-800 dark:bg-primary-200 dark:text-primary-800 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-bold">
              {t(lang, 'exam.correct')}
            </span>
          ) : null}
        </div>
        <input
          id={inputId}
          key={inputKey}
          ref={inputRef}
          type="text"
          name={inputId}
          autoComplete="off"
          autoFocus
          value={typed}
          onChange={event => setTyped(event.target.value)}
          aria-describedby={revealed ? revealedId : undefined}
          className="border-primary-300 focus-visible:ring-primary-500 dark:border-primary-700 dark:bg-primary-100 mt-2 h-12 w-full rounded-xl border bg-white px-4 text-base focus-visible:ring-2 focus-visible:outline-none"
        />
        {revealed ? (
          <div className="mt-3">
            <p id={revealedId} className="text-primary-800 dark:text-primary-800 text-base font-semibold">
              <strong>{expected}</strong>
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <button type="button" onClick={() => recordPart(true)} className={PRIMARY_BTN_CLASS}>
                {t(lang, 'exam.wroteItWell')}
              </button>
              <button type="button" onClick={() => recordPart(false)} className={FAILED_BTN_CLASS}>
                {t(lang, 'exam.iFailed')}
              </button>
            </div>
          </div>
        ) : null}
        {chars.length > 0 ? (
          <div className="border-primary-100 dark:border-primary-800 mt-4 flex flex-wrap gap-2 border-t pt-4">
            {chars.map(ch => (
              <button
                key={ch}
                type="button"
                aria-label={`${t(lang, 'exam.insertChar')} ${ch}`}
                onMouseDown={event => event.preventDefault()}
                onClick={() => insertChar(ch)}
                className="border-primary-200 bg-primary-50 text-primary-800 hover:bg-primary-100 focus-visible:ring-primary-500 dark:border-primary-800 dark:bg-primary-200 dark:text-primary-800 dark:hover:bg-primary-300 flex h-10 w-10 items-center justify-center rounded-[10px] border text-lg font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none"
              >
                {ch}
              </button>
            ))}
          </div>
        ) : null}
        {!revealed ? (
          <button
            type="button"
            disabled={correctFlash}
            onClick={() => handleCheck(expected)}
            className={`${PRIMARY_BTN_CLASS} mt-5`}
          >
            {t(lang, 'exam.checkAnswer')}
          </button>
        ) : null}
      </form>
    );
  }

  const saveAlert = saveFailed ? (
    <div
      role="alert"
      className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 dark:border-red-500 dark:bg-red-950 dark:text-red-200"
    >
      {t(lang, 'storage.saveFailed')}
    </div>
  ) : null;

  const emptyPanel = (
    <div className="bg-primary-50 dark:bg-primary-200 rounded-xl p-5 text-center">
      <p className="font-semibold">{t(lang, 'exam.emptyTitle')}</p>
      <a href={withBase('/')} className={`${LINK_CLASS} mt-2`}>
        {t(lang, 'exam.backToWords')}
      </a>
    </div>
  );

  if (!loaded) {
    return (
      <section className={CARD_CLASS} aria-hidden="true">
        <div className="bg-primary-50 dark:bg-primary-200 h-40 animate-pulse rounded-xl" />
      </section>
    );
  }

  if (phase === 'done') {
    return (
      <section className={CARD_CLASS}>
        {saveAlert}
        <h2 className="font-instrument text-2xl font-bold">{t(lang, 'exam.doneTitle')}</h2>
        <p className="mt-4">{`${t(lang, 'exam.doneReviewed')}: ${reviewed}`}</p>
        <p>{`${t(lang, 'exam.doneFailed')}: ${failed}`}</p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a href={withBase('/')} className={LINK_CLASS}>
            {t(lang, 'exam.backToWords')}
          </a>
          <button type="button" onClick={backToSetup} className={PRIMARY_BTN_CLASS}>
            {t(lang, 'exam.start')}
          </button>
        </div>
      </section>
    );
  }

  if (phase === 'session' && mode === 'mixed') {
    const item = mixedItems[index];
    const target = item?.targets[partIndex];
    if (item === undefined || target === undefined) {
      return null;
    }
    return (
      <section className={CARD_CLASS}>
        {saveAlert}
        <p className="text-sm font-semibold">{`${index + 1} / ${mixedItems.length} ${t(lang, 'exam.progress')}`}</p>
        <div className="bg-primary-50 dark:bg-primary-200 mt-4 rounded-xl p-4">
          <span className="text-primary-700 dark:text-primary-700 block text-xs font-bold tracking-wider">
            {item.promptLang.toUpperCase()}
          </span>
          <span className="font-instrument mt-1 block text-3xl font-bold">{item.promptText}</span>
        </div>
        <div className="mt-6">
          {renderAnswerField(
            target.expected,
            target.lang,
            `exam-answer-${target.lang}`,
            `${item.entry.id}-${partIndex}`
          )}
        </div>
      </section>
    );
  }

  if (phase === 'session' && mode === 'single') {
    const item = singleItems[index];
    if (item === undefined) {
      return null;
    }
    return (
      <section className={CARD_CLASS}>
        {saveAlert}
        <p className="text-sm font-semibold">{`${index + 1} / ${singleItems.length} ${t(lang, 'exam.progress')}`}</p>
        <div className="mt-4 grid gap-2">
          {item.prompts.map(prompt => (
            <div
              key={prompt.lang}
              className="bg-primary-50 dark:bg-primary-200 flex items-baseline gap-3 rounded-xl px-4 py-3"
            >
              <span className="text-primary-700 dark:text-primary-700 min-w-7 text-xs font-bold tracking-wider">
                {prompt.lang.toUpperCase()}
              </span>
              <span className="text-lg font-semibold">{prompt.text}</span>
            </div>
          ))}
        </div>
        <div className="mt-6">
          {renderAnswerField(item.expected, item.targetLang, `exam-answer-${item.targetLang}`, item.entry.id)}
        </div>
      </section>
    );
  }

  return (
    <section className={CARD_CLASS}>
      {saveAlert}
      {words.length === 0 ? (
        emptyPanel
      ) : (
        <div className="grid gap-4">
          <div className={TOGGLE_GROUP_CLASS}>
            <button
              type="button"
              aria-pressed={mode === 'mixed'}
              onClick={() => {
                setMode('mixed');
                setShowEmpty(false);
              }}
              className={toggleBtnClass(mode === 'mixed')}
            >
              {t(lang, 'exam.mixed')}
            </button>
            <button
              type="button"
              aria-pressed={mode === 'single'}
              onClick={() => {
                setMode('single');
                setShowEmpty(false);
              }}
              className={toggleBtnClass(mode === 'single')}
            >
              {t(lang, 'exam.single')}
            </button>
          </div>
          <div className={TOGGLE_GROUP_CLASS}>
            <button
              type="button"
              aria-pressed={scope === 'due'}
              onClick={() => {
                setScope('due');
                setShowEmpty(false);
              }}
              className={toggleBtnClass(scope === 'due')}
            >
              {t(lang, 'exam.scopeDue')}
            </button>
            <button
              type="button"
              aria-pressed={scope === 'general'}
              onClick={() => {
                setScope('general');
                setShowEmpty(false);
              }}
              className={toggleBtnClass(scope === 'general')}
            >
              {t(lang, 'exam.scopeGeneral')}
            </button>
          </div>
          {mode === 'single' ? (
            <div>
              <label
                htmlFor="exam-target-lang"
                className="text-primary-700 dark:text-primary-700 text-xs font-bold tracking-wider"
              >
                {t(lang, 'exam.targetLanguage')}
              </label>
              <select
                id="exam-target-lang"
                aria-label={t(lang, 'exam.targetLanguage')}
                value={targetLang}
                onChange={event => {
                  const next = event.target.value;
                  if (isContentLang(next)) {
                    setTargetLang(next);
                    setShowEmpty(false);
                  }
                }}
                className="border-primary-300 focus-visible:ring-primary-500 dark:border-primary-700 dark:bg-primary-100 mt-2 h-11 w-full rounded-xl border bg-white px-3 text-base focus-visible:ring-2 focus-visible:outline-none"
              >
                {CONTENT_LANGS.map(contentLang => (
                  <option key={contentLang} value={contentLang}>
                    {contentLang.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <button type="button" onClick={handleStart} className={PRIMARY_BTN_CLASS}>
            {t(lang, 'exam.start')}
          </button>
          {showEmpty ? emptyPanel : null}
        </div>
      )}
    </section>
  );
}
