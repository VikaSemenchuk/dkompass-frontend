import { ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, type AppLanguage } from '../i18n';

const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  de: 'DE',
  en: 'EN',
  uk: 'UK',
};

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();

  return (
    <label className="relative inline-flex shrink-0 items-center">
      <span className="sr-only">{t('common.languageSwitcher')}</span>
      <select
        value={i18n.language}
        onChange={(event) => void i18n.changeLanguage(event.target.value)}
        className="min-h-8 cursor-pointer appearance-none rounded-full border border-teal-ink/15 bg-surface py-0 pl-3 pr-7 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9"
      >
        {LANGUAGES.map((language) => (
          <option key={language} value={language}>
            {LANGUAGE_NAMES[language]}
          </option>
        ))}
      </select>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className="pointer-events-none absolute right-2 text-teal-ink"
      />
    </label>
  );
}
