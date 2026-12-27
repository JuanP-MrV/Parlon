import { useEffect, useMemo, useRef, useState } from 'react';
import { loadUiLang, t } from '../lib/i18n';
import type { UiLang } from '../lib/i18n';
import { isUiLang } from '../lib/i18n';
import { createWordEntry, normalizeWordInput } from '../features/words/words.schema';
import type { WordEntry } from '../features/words/words.schema';
import { hasBackup, loadWords, restoreBackup, saveWords } from '../features/words/words.storage';
import { todayISODate } from '../features/words/srs';
import { filterWords, normalizeSearchText } from '../features/words/search';

type WordForm = {
  es: string;
  en: string;
  fr: string;
  de: string;
};

type DialogMode = { kind: 'add' } | { kind: 'edit'; entry: WordEntry };

type FormError = 'target' | 'duplicate' | 'saveFailed';

type BackupFeedback =
  | { kind: 'restored'; count: number }
  | { kind: 'error'; reason: 'missing' | 'invalidJson' | 'invalidSchema' | 'saveFailed' };

const UNDO_TIMEOUT_MS = 10_000;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

function trapTabKey(
  event: { key: string; shiftKey: boolean; preventDefault: () => void },
  container: HTMLElement | null
): void {
  if (event.key !== 'Tab' || container === null) {
    return;
  }
  const focusable = getFocusable(container);
  if (focusable.length === 0) {
    return;
  }
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) {
    return;
  }
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export default function WordsBoard() {
  const [lang, setLang] = useState<UiLang>('en');
  const [words, setWords] = useState<WordEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [dialog, setDialog] = useState<DialogMode | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmSaveError, setConfirmSaveError] = useState(false);
  const [deletedEntries, setDeletedEntries] = useState<WordEntry[] | null>(null);
  const [undoError, setUndoError] = useState<'duplicate' | 'saveFailed' | null>(null);
  const [backupAvailable, setBackupAvailable] = useState(false);
  const [backupFeedback, setBackupFeedback] = useState<BackupFeedback | null>(null);
  const [form, setForm] = useState<WordForm>({ es: '', en: '', fr: '', de: '' });
  const [formError, setFormError] = useState<FormError | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const dialogCardRef = useRef<HTMLDivElement>(null);
  const confirmCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLang(loadUiLang(window.localStorage));
    function handleUiLangChange(event: Event): void {
      if (event instanceof CustomEvent && isUiLang(event.detail)) {
        setLang(event.detail);
      }
    }
    window.addEventListener('ui-lang-change', handleUiLangChange);
    return () => window.removeEventListener('ui-lang-change', handleUiLangChange);
  }, []);

  useEffect(() => {
    const loadedWords = loadWords(window.localStorage, {
      dueAt: todayISODate(),
      createdAt: new Date().toISOString(),
      makeId: () => crypto.randomUUID(),
    });
    setWords(loadedWords);
    setBackupAvailable(hasBackup(window.localStorage));
    setLoaded(true);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (dialog !== null && dialogCardRef.current !== null) {
      getFocusable(dialogCardRef.current)[0]?.focus();
    }
  }, [dialog]);

  useEffect(() => {
    if (confirmOpen && confirmCardRef.current !== null) {
      getFocusable(confirmCardRef.current)[0]?.focus();
    }
  }, [confirmOpen]);

  const sorted = useMemo(
    () =>
      [...words].sort((a, b) => {
        if (a.dueAt !== b.dueAt) {
          return a.dueAt < b.dueAt ? -1 : 1;
        }
        if (a.createdAt !== b.createdAt) {
          return a.createdAt < b.createdAt ? -1 : 1;
        }
        return 0;
      }),
    [words]
  );
  const visible = filterWords(sorted, query);
  const allVisibleSelected = visible.length > 0 && visible.every(entry => selectedIds.includes(entry.id));

  function openAddDialog(trigger: HTMLElement): void {
    returnFocusRef.current = trigger;
    setForm({ es: '', en: '', fr: '', de: '' });
    setFormError(null);
    setDialog({ kind: 'add' });
  }

  function openEditDialog(entry: WordEntry, trigger: HTMLElement): void {
    returnFocusRef.current = trigger;
    setForm({
      es: entry.es,
      en: entry.en ?? '',
      fr: entry.fr ?? '',
      de: entry.de ?? '',
    });
    setFormError(null);
    setDialog({ kind: 'edit', entry });
  }

  function restoreFocus(): void {
    returnFocusRef.current?.focus();
    returnFocusRef.current = null;
  }

  function closeDialog(): void {
    setDialog(null);
    setFormError(null);
    restoreFocus();
  }

  function closeConfirm(): void {
    setConfirmOpen(false);
    restoreFocus();
  }

  function handleSave(): void {
    const normalized = normalizeWordInput(form);
    const nullCount = [normalized.en, normalized.fr, normalized.de].filter(value => value === null).length;
    if (normalized.es === '' || nullCount >= 2) {
      setFormError('target');
      return;
    }
    const editingId = dialog !== null && dialog.kind === 'edit' ? dialog.entry.id : null;
    const normalizedEs = normalizeSearchText(normalized.es);
    const hasDuplicate = words.some(word => word.id !== editingId && normalizeSearchText(word.es) === normalizedEs);
    if (hasDuplicate) {
      setFormError('duplicate');
      return;
    }
    let next: WordEntry[];
    if (editingId !== null) {
      next = words.map(word =>
        word.id === editingId
          ? { ...word, es: normalized.es, en: normalized.en, fr: normalized.fr, de: normalized.de }
          : word
      );
    } else {
      const entry = createWordEntry(normalized, {
        dueAt: todayISODate(),
        createdAt: new Date().toISOString(),
        id: crypto.randomUUID(),
      });
      next = [...words, entry];
    }
    const saved = saveWords(next, window.localStorage);
    if (!saved) {
      setFormError('saveFailed');
      return;
    }
    setWords(next);
    closeDialog();
  }

  function toggleSelection(id: string, checked: boolean): void {
    setSelectedIds(prev => (checked ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter(s => s !== id)));
  }

  function handleSelectAll(checked: boolean): void {
    const visibleIds = visible.map(entry => entry.id);
    if (checked) {
      setSelectedIds(prev => [...prev, ...visibleIds.filter(id => !prev.includes(id))]);
    } else {
      setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)));
    }
  }

  function clearUndoTimer(): void {
    if (undoTimerRef.current !== null) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }

  function handleConfirmDelete(): void {
    const removed = words.filter(word => selectedIds.includes(word.id));
    const next = words.filter(word => !selectedIds.includes(word.id));
    const saved = saveWords(next, window.localStorage);
    if (!saved) {
      setConfirmSaveError(true);
      return;
    }
    setWords(next);
    setSelectedIds([]);
    setUndoError(null);
    setDeletedEntries(removed);
    clearUndoTimer();
    undoTimerRef.current = setTimeout(() => {
      setDeletedEntries(null);
      undoTimerRef.current = null;
    }, UNDO_TIMEOUT_MS);
    closeConfirm();
  }

  function handleUndoDelete(): void {
    if (deletedEntries === null) {
      return;
    }
    const existingIds = new Set(words.map(word => word.id));
    const existingSpanish = new Set(words.map(word => normalizeSearchText(word.es)));
    const toRestore = deletedEntries.filter(entry => !existingIds.has(entry.id));
    const hasDuplicateSpanish = toRestore.some(entry => existingSpanish.has(normalizeSearchText(entry.es)));
    if (hasDuplicateSpanish) {
      setUndoError('duplicate');
      return;
    }
    const next = [...words, ...toRestore];
    if (!saveWords(next, window.localStorage)) {
      setUndoError('saveFailed');
      return;
    }
    clearUndoTimer();
    setWords(next);
    setDeletedEntries(null);
    setUndoError(null);
  }

  function handleRestoreBackup(): void {
    const result = restoreBackup(window.localStorage);
    if (!result.ok) {
      setBackupFeedback({ kind: 'error', reason: result.reason });
      if (result.reason === 'missing') {
        setBackupAvailable(false);
      }
      return;
    }
    clearUndoTimer();
    setDeletedEntries(null);
    setWords(result.words);
    setSelectedIds([]);
    setBackupFeedback({ kind: 'restored', count: result.words.length });
  }

  if (!loaded) {
    return <section aria-hidden="true" />;
  }

  return (
    <section className="flex flex-col gap-6 text-black/90 dark:text-white/90">
      <div className="relative mx-auto w-full max-w-[600px]">
        <input
          id="words-search"
          ref={searchRef}
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t(lang, 'search.placeholder')}
          aria-label={t(lang, 'search.placeholder')}
          className="dark:bg-primary-100 h-12 w-full rounded-full border border-black/10 bg-white pr-14 pl-5 text-base placeholder:text-black/50 dark:border-white/45 dark:placeholder:text-white/60"
        />
        <button
          type="button"
          onClick={event => openAddDialog(event.currentTarget)}
          aria-label={t(lang, 'actions.add')}
          className="bg-primary-500 hover:bg-primary-600 dark:bg-primary-600 dark:text-primary-100 dark:hover:bg-primary-700 absolute top-1/2 right-1.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-xl text-white"
        >
          +
        </button>
      </div>

      {deletedEntries !== null && (
        <div
          role="status"
          className="dark:bg-primary-100 mx-auto -mt-3 flex flex-wrap items-center justify-center gap-3 rounded-full border border-black/10 bg-white px-4 py-2 text-sm dark:border-white/45"
        >
          <span>
            {t(lang, deletedEntries.length === 1 ? 'delete.undoOne' : 'delete.undoOther').replace(
              '{count}',
              String(deletedEntries.length)
            )}
          </span>
          <button
            type="button"
            onClick={handleUndoDelete}
            className="text-primary-700 hover:underline dark:text-primary-800 font-semibold"
          >
            {t(lang, 'actions.undo')}
          </button>
          {undoError !== null && (
            <span role="alert" className="font-medium text-red-600 dark:text-red-400">
              {undoError === 'duplicate' ? t(lang, 'dialog.errorDuplicate') : t(lang, 'storage.saveFailed')}
            </span>
          )}
        </div>
      )}

      {(backupAvailable || backupFeedback !== null) && (
        <div className="mx-auto -mt-3 flex flex-col items-center gap-2">
          {backupAvailable && (
            <button
              type="button"
              onClick={handleRestoreBackup}
              className="min-h-9 rounded-full border border-black/10 bg-white px-4 py-1.5 text-sm font-medium text-black/80 hover:bg-black/5 dark:border-white/45 dark:bg-white/10 dark:text-white/90 dark:hover:bg-white/15"
            >
              {t(lang, 'actions.restoreBackup')}
            </button>
          )}
          {backupFeedback !== null && (
            <p
              role={backupFeedback.kind === 'error' ? 'alert' : 'status'}
              className={`max-w-[600px] text-center text-sm font-medium ${
                backupFeedback.kind === 'error'
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-primary-700 dark:text-primary-800'
              }`}
            >
              {backupFeedback.kind === 'restored'
                ? t(lang, backupFeedback.count === 1 ? 'backup.restoredOne' : 'backup.restoredOther').replace(
                    '{count}',
                    String(backupFeedback.count)
                  )
                : backupFeedback.reason === 'saveFailed'
                  ? t(lang, 'storage.saveFailed')
                  : backupFeedback.reason === 'missing'
                    ? t(lang, 'backup.errorMissing')
                    : t(lang, 'backup.errorInvalid')}
            </p>
          )}
        </div>
      )}

      {words.length === 0 ? (
        <div className="dark:bg-primary-100 rounded-2xl border border-black/10 bg-white px-6 py-10 text-center dark:border-white/45">
          <h2 className="font-geist text-xl font-bold">{t(lang, 'home.emptyTitle')}</h2>
          <p className="mt-2 text-black/60 dark:text-white/70">{t(lang, 'home.emptyBody')}</p>
        </div>
      ) : visible.length === 0 ? (
        <p className="py-10 text-center text-black/60 dark:text-white/70">
          {`${t(lang, 'search.noResults')} "${query}"`}
        </p>
      ) : (
        <div className="dark:bg-primary-100 overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/45">
          <div className="flex items-center justify-between gap-4 border-b border-black/10 px-4 py-3 dark:border-white/45">
            <span className="text-primary-700 dark:text-primary-700 text-sm font-semibold">
              {`${selectedIds.length} ${t(lang, 'table.selectedCount')}`}
            </span>
            <div className="flex items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={event => handleSelectAll(event.target.checked)}
                  className="accent-primary-500 h-[18px] w-[18px]"
                />
                {t(lang, 'table.selectAll')}
              </label>
              <button
                type="button"
                onClick={event => {
                  returnFocusRef.current = event.currentTarget;
                  setConfirmSaveError(false);
                  setConfirmOpen(true);
                }}
                aria-label={t(lang, 'actions.deleteSelected')}
                disabled={selectedIds.length === 0}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border border-black/10 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/45 dark:disabled:opacity-100 ${
                  selectedIds.length > 0
                    ? 'text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-white/10'
                    : 'text-black/40 dark:text-white'
                }`}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                  <path
                    d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m5 5v6m4-6v6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </div>

          <table className="w-full text-left">
            <thead>
              <tr>
                <th scope="col" className="w-12 px-4 py-3" />
                <th scope="col" className="text-primary-800 dark:text-primary-800 px-4 py-3 text-sm font-semibold">
                  ES
                </th>
                <th scope="col" className="text-primary-800 dark:text-primary-800 px-4 py-3 text-sm font-semibold">
                  EN
                </th>
                <th scope="col" className="text-primary-800 dark:text-primary-800 px-4 py-3 text-sm font-semibold">
                  FR
                </th>
                <th scope="col" className="text-primary-800 dark:text-primary-800 px-4 py-3 text-sm font-semibold">
                  DE
                </th>
                <th scope="col" className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10 dark:divide-white/45">
              {visible.map(entry => {
                const isSelected = selectedIds.includes(entry.id);
                return (
                  <tr key={entry.id} className={isSelected ? 'bg-primary-500/15' : 'hover:bg-primary-500/5'}>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={event => toggleSelection(entry.id, event.target.checked)}
                        aria-label={entry.es}
                        className="accent-primary-500 h-[18px] w-[18px]"
                      />
                    </td>
                    <td className="px-4 py-3">{entry.es}</td>
                    <td className="px-4 py-3">{entry.en ?? ''}</td>
                    <td className="px-4 py-3">{entry.fr ?? ''}</td>
                    <td className="px-4 py-3">{entry.de ?? ''}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={event => openEditDialog(entry, event.currentTarget)}
                        aria-label={`${t(lang, 'actions.edit')} ${entry.es}`}
                        className="text-primary-700 hover:bg-primary-500/10 dark:text-primary-800 flex h-9 w-9 items-center justify-center rounded-lg"
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                          <path
                            d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {dialog !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={event => {
            if (event.target === event.currentTarget) {
              closeDialog();
            }
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              closeDialog();
            }
          }}
        >
          <div
            ref={dialogCardRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="words-dialog-title"
            onKeyDown={event => trapTabKey(event, dialogCardRef.current)}
            className="dark:bg-primary-100 w-full max-w-[520px] rounded-2xl border border-black/10 bg-white p-6 text-black/90 dark:border-white/45 dark:text-white/90"
          >
            <form
              onSubmit={event => {
                event.preventDefault();
                handleSave();
              }}
            >
              <h2 id="words-dialog-title" className="font-geist text-xl font-bold">
                {dialog.kind === 'edit' ? t(lang, 'dialog.editTitle') : t(lang, 'dialog.addTitle')}
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="words-field-es"
                    className="text-primary-800 dark:text-primary-800 mb-1.5 block text-sm font-semibold"
                  >
                    ES
                  </label>
                  <input
                    id="words-field-es"
                    name="words-field-es"
                    type="text"
                    value={form.es}
                    onChange={event => setForm(prev => ({ ...prev, es: event.target.value }))}
                    className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 dark:border-white/45 dark:bg-white/10"
                  />
                </div>
                <div>
                  <label
                    htmlFor="words-field-en"
                    className="text-primary-800 dark:text-primary-800 mb-1.5 block text-sm font-semibold"
                  >
                    EN
                  </label>
                  <input
                    id="words-field-en"
                    name="words-field-en"
                    type="text"
                    value={form.en}
                    onChange={event => setForm(prev => ({ ...prev, en: event.target.value }))}
                    className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 dark:border-white/45 dark:bg-white/10"
                  />
                </div>
                <div>
                  <label
                    htmlFor="words-field-fr"
                    className="text-primary-800 dark:text-primary-800 mb-1.5 block text-sm font-semibold"
                  >
                    FR
                  </label>
                  <input
                    id="words-field-fr"
                    name="words-field-fr"
                    type="text"
                    value={form.fr}
                    onChange={event => setForm(prev => ({ ...prev, fr: event.target.value }))}
                    className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 dark:border-white/45 dark:bg-white/10"
                  />
                </div>
                <div>
                  <label
                    htmlFor="words-field-de"
                    className="text-primary-800 dark:text-primary-800 mb-1.5 block text-sm font-semibold"
                  >
                    DE
                  </label>
                  <input
                    id="words-field-de"
                    name="words-field-de"
                    type="text"
                    value={form.de}
                    onChange={event => setForm(prev => ({ ...prev, de: event.target.value }))}
                    className="h-11 w-full rounded-xl border border-black/10 bg-white px-3 dark:border-white/45 dark:bg-white/10"
                  />
                </div>
              </div>

              {formError !== null && (
                <p role="alert" className="mt-4 text-sm font-medium text-red-600 dark:text-red-400">
                  {formError === 'target'
                    ? t(lang, 'dialog.errorTargetRequired')
                    : formError === 'duplicate'
                      ? t(lang, 'dialog.errorDuplicate')
                      : t(lang, 'storage.saveFailed')}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={closeDialog}
                  className="min-h-10 rounded-xl border border-black/10 bg-white px-4 py-2 text-sm font-semibold dark:border-white/45 dark:bg-white/10"
                >
                  {t(lang, 'actions.cancel')}
                </button>
                <button
                  type="submit"
                  className="bg-primary-500 hover:bg-primary-600 dark:bg-primary-600 dark:text-primary-100 dark:hover:bg-primary-700 min-h-10 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                >
                  {t(lang, 'actions.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={event => {
            if (event.target === event.currentTarget) {
              closeConfirm();
            }
          }}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              closeConfirm();
            }
          }}
        >
          <div
            ref={confirmCardRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="words-delete-title"
            onKeyDown={event => trapTabKey(event, confirmCardRef.current)}
            className="dark:bg-primary-100 w-full max-w-[420px] rounded-2xl border border-black/10 bg-white p-6 text-black/90 dark:border-white/45 dark:text-white/90"
          >
            <h2 id="words-delete-title" className="font-geist text-xl font-bold">
              {t(lang, 'actions.deleteSelected')}
            </h2>
            <p className="mt-3">{`${selectedIds.length} ${t(lang, 'table.selectedCount')}`}</p>
            {confirmSaveError && (
              <p role="alert" className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                {t(lang, 'storage.saveFailed')}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={closeConfirm}
                className="min-h-10 rounded-xl border border-black/10 bg-white px-4 py-2 text-sm font-semibold dark:border-white/45 dark:bg-white/10"
              >
                {t(lang, 'actions.cancel')}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-10 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                {t(lang, 'actions.deleteSelected')}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
