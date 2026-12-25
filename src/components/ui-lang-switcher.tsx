import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { isUiLang, loadUiLang, saveUiLang, t } from '../lib/i18n';
import type { UiLang } from '../lib/i18n';

const LANG_OPTIONS: Array<{ value: UiLang; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
];

function FlagIcon({ lang }: { lang: UiLang }) {
  if (lang === 'fr') {
    return (
      <svg viewBox="0 0 22 16" preserveAspectRatio="none" focusable="false" aria-hidden="true">
        <rect x="0" y="0" width="7.3333" height="16" fill="#0055a4" />
        <rect x="7.3333" y="0" width="7.3333" height="16" fill="#ffffff" />
        <rect x="14.6666" y="0" width="7.3334" height="16" fill="#ef4135" />
      </svg>
    );
  }
  if (lang === 'es') {
    return (
      <svg viewBox="0 0 22 16" preserveAspectRatio="none" focusable="false" aria-hidden="true">
        <rect x="0" y="0" width="22" height="4" fill="#aa151b" />
        <rect x="0" y="4" width="22" height="8" fill="#f1bf00" />
        <rect x="0" y="12" width="22" height="4" fill="#aa151b" />
      </svg>
    );
  }
  if (lang === 'de') {
    return (
      <svg viewBox="0 0 22 16" preserveAspectRatio="none" focusable="false" aria-hidden="true">
        <rect x="0" y="0" width="22" height="5.3333" fill="#000000" />
        <rect x="0" y="5.3333" width="22" height="5.3333" fill="#dd0000" />
        <rect x="0" y="10.6666" width="22" height="5.3334" fill="#ffcc00" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 22 16" preserveAspectRatio="none" focusable="false" aria-hidden="true">
      <rect x="0" y="0" width="22" height="2.2857" fill="#b22234" />
      <rect x="0" y="2.2857" width="22" height="2.2857" fill="#ffffff" />
      <rect x="0" y="4.5714" width="22" height="2.2857" fill="#b22234" />
      <rect x="0" y="6.8571" width="22" height="2.2857" fill="#ffffff" />
      <rect x="0" y="9.1428" width="22" height="2.2857" fill="#b22234" />
      <rect x="0" y="11.4285" width="22" height="2.2857" fill="#ffffff" />
      <rect x="0" y="13.7142" width="22" height="2.2857" fill="#b22234" />
      <rect x="0" y="0" width="11" height="8.5714" fill="#3c3b6e" />
      <circle cx="2.5" cy="2.2" r="0.7" fill="#ffffff" />
      <circle cx="5.5" cy="2.2" r="0.7" fill="#ffffff" />
      <circle cx="8.5" cy="2.2" r="0.7" fill="#ffffff" />
      <circle cx="2.5" cy="5" r="0.7" fill="#ffffff" />
      <circle cx="5.5" cy="5" r="0.7" fill="#ffffff" />
      <circle cx="8.5" cy="5" r="0.7" fill="#ffffff" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="text-primary-600 dark:text-primary-400 ml-auto flex-none"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M20 6L9 17l-5-5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function UiLangSwitcher() {
  const [lang, setLang] = useState<UiLang>('en');
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    try {
      setLang(loadUiLang(window.localStorage));
    } catch {
      // Storage unavailable: keep the default language.
    }
    const onLangChange = (event: Event) => {
      if (event instanceof CustomEvent && isUiLang(event.detail)) {
        setLang(event.detail);
      }
    };
    window.addEventListener('ui-lang-change', onLangChange);
    return () => window.removeEventListener('ui-lang-change', onLangChange);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const selectedIndex = LANG_OPTIONS.findIndex(option => option.value === lang);
    optionRefs.current[selectedIndex >= 0 ? selectedIndex : 0]?.focus();
  }, [open, lang]);

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    const buttons = LANG_OPTIONS.map((_, index) => optionRefs.current[index]).filter(
      (button): button is HTMLButtonElement => button !== null
    );
    if (buttons.length === 0) return;
    let currentIndex = buttons.findIndex(
      button => button === document.activeElement || button === event.target || button.contains(event.target as Node)
    );
    if (currentIndex < 0) currentIndex = 0;
    let nextIndex = currentIndex;
    if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = buttons.length - 1;
    } else if (event.key === 'ArrowDown') {
      nextIndex = Math.min(currentIndex + 1, buttons.length - 1);
    } else if (event.key === 'ArrowUp') {
      nextIndex = Math.max(currentIndex - 1, 0);
    }
    buttons[nextIndex]?.focus();
  };

  const handleSelect = (next: UiLang) => {
    try {
      saveUiLang(next, window.localStorage);
    } catch {
      // Storage unavailable: still switch for this session.
    }
    setLang(next);
    window.dispatchEvent(new CustomEvent('ui-lang-change', { detail: next }));
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div className="relative" role="group" aria-label={t(lang, 'lang.label')}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="dark:bg-primary-200 hover:bg-primary-50 dark:hover:bg-primary-100 text-tbase-500/90 border-primary-200 dark:border-primary-300 focus-visible:outline-primary-600 inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border bg-white px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <span
          aria-hidden="true"
          className="inline-block h-4 w-[22px] flex-none overflow-hidden rounded-[3px] border border-black/20 bg-white [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
        >
          <FlagIcon lang={lang} />
        </span>
        <span>{lang.toUpperCase()}</span>
        <svg
          className={open ? 'flex-none rotate-180 transition-transform' : 'flex-none transition-transform'}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
        >
          <path
            d="M6 9l6 6 6-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open ? (
        <>
          <div aria-hidden="true" className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="listbox"
            aria-label={t(lang, 'lang.label')}
            onKeyDown={handleMenuKeyDown}
            className="dark:bg-primary-200 border-primary-100 dark:border-primary-300 absolute top-[calc(100%+8px)] right-0 z-50 w-56 rounded-xl border bg-white p-1.5 shadow-lg"
          >
            {LANG_OPTIONS.map((option, index) => {
              const selected = option.value === lang;
              return (
                <button
                  key={option.value}
                  ref={el => {
                    optionRefs.current[index] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => handleSelect(option.value)}
                  className={`focus-visible:outline-primary-600 flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    selected
                      ? 'bg-primary-50 dark:bg-primary-100 text-primary-700 dark:text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-100 font-semibold'
                      : 'hover:bg-primary-50 dark:hover:bg-primary-100 text-tbase-500/90'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-4 w-[22px] flex-none overflow-hidden rounded-[3px] border border-black/20 bg-white [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                  >
                    <FlagIcon lang={option.value} />
                  </span>
                  <span>{option.label}</span>
                  {selected ? <CheckIcon /> : null}
                </button>
              );
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}
