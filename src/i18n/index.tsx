import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { de } from './locales/de';
import {
  LanguageCode,
  LanguageOption,
  LanguagePreference,
  TranslationDictionary,
} from './types';

export type {
  CountdownCopy,
  LanguageCode,
  LanguageOption,
  LanguagePreference,
  SecretTranslation,
  TranslationDictionary,
} from './types';

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'de', nativeName: 'Deutsch', shortCode: 'DE' },
  { code: 'en', nativeName: 'English', shortCode: 'EN' },
  { code: 'es', nativeName: 'Español', shortCode: 'ES' },
  { code: 'fr', nativeName: 'Français', shortCode: 'FR' },
  { code: 'it', nativeName: 'Italiano', shortCode: 'IT' },
  { code: 'pl', nativeName: 'Polski', shortCode: 'PL' },
  { code: 'ru', nativeName: 'Русский', shortCode: 'RU' },
];

const SUPPORTED_LANGUAGE_SET = new Set<string>(LANGUAGE_OPTIONS.map((opt) => opt.code));
const LANGUAGE_STORAGE_KEY = 'weihnachtsbaum-language-v1';

const LOCALE_CACHE: Partial<Record<LanguageCode, TranslationDictionary>> = {
  de,
};

const LOCALE_LOADERS: Record<Exclude<LanguageCode, 'de'>, () => Promise<TranslationDictionary>> = {
  en: () => import('./locales/en').then((m) => m.en),
  es: () => import('./locales/es').then((m) => m.es),
  fr: () => import('./locales/fr').then((m) => m.fr),
  it: () => import('./locales/it').then((m) => m.it),
  pl: () => import('./locales/pl').then((m) => m.pl),
  ru: () => import('./locales/ru').then((m) => m.ru),
};

export function detectDeviceLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'de';
  try {
    const candidates: string[] = [];
    if (Array.isArray(navigator.languages)) {
      candidates.push(...navigator.languages);
    }
    if (typeof navigator.language === 'string') {
      candidates.push(navigator.language);
    }
    for (const raw of candidates) {
      if (typeof raw !== 'string' || !raw) continue;
      const primary = raw.toLowerCase().trim().split(/[-_]/)[0];
      if (SUPPORTED_LANGUAGE_SET.has(primary)) {
        return primary as LanguageCode;
      }
    }
  } catch {
    return 'de';
  }
  return 'de';
}

function loadLanguagePreference(): LanguagePreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'auto') return 'auto';
    if (stored && SUPPORTED_LANGUAGE_SET.has(stored)) {
      return stored as LanguageCode;
    }
  } catch {
    // Ignore storage access errors in restricted modes
  }
  return 'auto';
}

function saveLanguagePreference(pref: LanguagePreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, pref);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export interface I18nContextValue {
  lang: LanguageCode;
  detectedLang: LanguageCode;
  preference: LanguagePreference;
  setPreference: (pref: LanguagePreference) => void;
  t: TranslationDictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [preference, setPreferenceState] = useState<LanguagePreference>(() =>
    loadLanguagePreference()
  );
  const [detectedLang, setDetectedLang] = useState<LanguageCode>(() => detectDeviceLanguage());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleLanguageChange = () => {
      setDetectedLang(detectDeviceLanguage());
    };
    window.addEventListener('languagechange', handleLanguageChange);
    return () => window.removeEventListener('languagechange', handleLanguageChange);
  }, []);

  const setPreference = useCallback((next: LanguagePreference) => {
    setPreferenceState(next);
    saveLanguagePreference(next);
  }, []);

  const [loadedLocaleVersion, setLoadedLocaleVersion] = useState(0);

  const lang: LanguageCode = preference === 'auto' ? detectedLang : preference;

  useEffect(() => {
    if (lang === 'de' || LOCALE_CACHE[lang]) return;
    let cancelled = false;
    LOCALE_LOADERS[lang]()
      .then((dict) => {
        LOCALE_CACHE[lang] = dict;
        if (!cancelled) {
          setLoadedLocaleVersion((v) => v + 1);
        }
      })
      .catch(() => {
        // Keep German fallback if locale chunk fails to load
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const t = useMemo(
    () => LOCALE_CACHE[lang] ?? de,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang, loadedLocaleVersion]
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = lang;
    document.title = t.meta.pageTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', t.meta.pageDescription);
    }
  }, [lang, t]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      detectedLang,
      preference,
      setPreference,
      t,
    }),
    [lang, detectedLang, preference, setPreference, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
