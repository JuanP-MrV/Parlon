import { describe, expect, it } from 'vitest';
import {
  DEFAULT_UI_LANG,
  UI_LANGS,
  UI_STORAGE_KEY,
  isUiLang,
  loadUiLang,
  saveUiLang,
  t,
  translations,
} from '../src/lib/i18n';

const REQUIRED_KEYS = [
  'nav.words',
  'nav.exam',
  'nav.about',
  'search.placeholder',
  'actions.add',
  'actions.edit',
  'actions.deleteSelected',
  'actions.save',
  'actions.cancel',
  'dialog.addTitle',
  'dialog.editTitle',
  'dialog.errorDuplicate',
  'dialog.errorTargetRequired',
  'table.selectedCount',
  'table.selectAll',
  'exam.showTranslation',
  'exam.again',
  'exam.gotIt',
  'exam.emptyTitle',
  'exam.backToWords',
  'home.emptyTitle',
  'lang.label',
  'storage.saveFailed',
] as const;

function makeFakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const requestedKeys: string[] = [];
  const writtenKeys: string[] = [];
  const storage = {
    getItem(key: string): string | null {
      requestedKeys.push(key);
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      writtenKeys.push(key);
      data.set(key, value);
    },
  };
  return { storage, data, requestedKeys, writtenKeys };
}

describe('UI_LANGS and defaults', () => {
  it('UI_LANGS is exactly en, es, fr, de in that order', () => {
    expect([...UI_LANGS]).toEqual(['en', 'es', 'fr', 'de']);
  });

  it('DEFAULT_UI_LANG is en', () => {
    expect(DEFAULT_UI_LANG).toBe('en');
  });

  it('UI_STORAGE_KEY is jp-ui-lang', () => {
    expect(UI_STORAGE_KEY).toBe('jp-ui-lang');
  });
});

describe('translations', () => {
  it('has key parity across en, es, fr and de', () => {
    const enKeys = Object.keys(translations.en).sort();
    expect(Object.keys(translations.es).sort()).toEqual(enKeys);
    expect(Object.keys(translations.fr).sort()).toEqual(enKeys);
    expect(Object.keys(translations.de).sort()).toEqual(enKeys);
  });

  it('contains every guaranteed key in every language', () => {
    for (const lang of UI_LANGS) {
      for (const key of REQUIRED_KEYS) {
        expect(Object.keys(translations[lang])).toContain(key);
      }
    }
  });

  it('contains at least the guaranteed keys in every language', () => {
    for (const lang of UI_LANGS) {
      expect(Object.keys(translations[lang])).toEqual(expect.arrayContaining([...REQUIRED_KEYS]));
    }
  });

  it('has only non-empty string values in every language', () => {
    for (const lang of UI_LANGS) {
      for (const value of Object.values(translations[lang])) {
        expect(typeof value).toBe('string');
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('t returns different nav.words text for en, es, fr and de', () => {
    const values = [t('en', 'nav.words'), t('es', 'nav.words'), t('fr', 'nav.words'), t('de', 'nav.words')];
    expect(new Set(values).size).toBe(4);
    expect(values[0]).not.toBe(values[1]);
    expect(values[0]).not.toBe(values[2]);
    expect(values[0]).not.toBe(values[3]);
    expect(values[1]).not.toBe(values[2]);
    expect(values[1]).not.toBe(values[3]);
    expect(values[2]).not.toBe(values[3]);
  });
});

describe('isUiLang', () => {
  it('accepts en, es, fr and de', () => {
    expect(isUiLang('en')).toBe(true);
    expect(isUiLang('es')).toBe(true);
    expect(isUiLang('fr')).toBe(true);
    expect(isUiLang('de')).toBe(true);
  });

  it('rejects it, empty string, null and 42', () => {
    expect(isUiLang('it')).toBe(false);
    expect(isUiLang('')).toBe(false);
    expect(isUiLang(null)).toBe(false);
    expect(isUiLang(42)).toBe(false);
  });
});

describe('loadUiLang', () => {
  it('returns the stored valid ES language', () => {
    const { storage } = makeFakeStorage({ 'jp-ui-lang': 'es' });
    expect(loadUiLang(storage)).toBe('es');
  });

  it('returns the stored valid FR language', () => {
    const { storage } = makeFakeStorage({ 'jp-ui-lang': 'fr' });
    expect(loadUiLang(storage)).toBe('fr');
  });

  it('reads from UI_STORAGE_KEY', () => {
    const { storage, requestedKeys } = makeFakeStorage({ 'jp-ui-lang': 'de' });
    expect(loadUiLang(storage)).toBe('de');
    expect(requestedKeys).toEqual(['jp-ui-lang']);
    expect(requestedKeys).toContain(UI_STORAGE_KEY);
  });

  it('falls back to en when nothing is stored', () => {
    const { storage } = makeFakeStorage();
    expect(loadUiLang(storage)).toBe('en');
  });

  it('falls back to en when the stored value is invalid', () => {
    const { storage } = makeFakeStorage({ 'jp-ui-lang': 'it' });
    expect(loadUiLang(storage)).toBe('en');
  });
});

describe('saveUiLang', () => {
  it('writes the language under UI_STORAGE_KEY', () => {
    const { storage, data, writtenKeys } = makeFakeStorage();
    saveUiLang('de', storage);
    expect(data.get('jp-ui-lang')).toBe('de');
    expect(data.get(UI_STORAGE_KEY)).toBe('de');
    expect(writtenKeys).toEqual(['jp-ui-lang']);
  });

  it('writes FR under UI_STORAGE_KEY', () => {
    const { storage, data } = makeFakeStorage();
    saveUiLang('fr', storage);
    expect(data.get('jp-ui-lang')).toBe('fr');
  });
});
