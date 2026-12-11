import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './locales/de.json';
import en from './locales/en.json';
import uk from './locales/uk.json';

export const LANGUAGES = ['de', 'en', 'uk'] as const;
export type AppLanguage = (typeof LANGUAGES)[number];

export const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  de: 'Deutsch',
  en: 'English',
  uk: 'Українська',
};

const LANGUAGE_STORAGE_KEY = 'dkompass_lang';

// The chosen language is remembered in the browser. German is the default.
function getInitialLanguage(): AppLanguage {
  const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  return LANGUAGES.find((language) => language === saved) ?? 'de';
}

i18n.use(initReactI18next).init({
  resources: {
    de: { translation: de },
    en: { translation: en },
    uk: { translation: uk },
  },
  lng: getInitialLanguage(),
  fallbackLng: 'de',
  interpolation: { escapeValue: false }, // React already escapes values
});

document.documentElement.lang = i18n.language;

i18n.on('languageChanged', (language) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  document.documentElement.lang = language;
});

export default i18n;
