import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, type AppLanguage } from '../i18n';

const LANGUAGE_NAMES: Record<AppLanguage, string> = {
  de: 'Deutsch',
  en: 'English',
  uk: 'Українська',
};

// Custom drop-down: the page texts and the data from the API change language.
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // While the list is open: a click outside or the Escape key closes it.
  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  function selectLanguage(language: AppLanguage) {
    void i18n.changeLanguage(language);
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={t('common.languageSwitcher')}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 text-xs font-semibold uppercase text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9 sm:px-3"
      >
        <Globe size={14} aria-hidden="true" className="shrink-0 text-teal-ink" />
        <span>{i18n.language}</span>
        <ChevronDown
          size={14}
          aria-hidden="true"
          className={`shrink-0 text-teal-ink transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <ul className="absolute right-0 top-full z-50 mt-2 w-44 overflow-hidden rounded-2xl border border-teal-ink/15 bg-surface p-1 shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_14%,transparent)]">
          {LANGUAGES.map((language) => {
            const isCurrent = language === i18n.language;
            return (
              <li key={language}>
                <button
                  type="button"
                  onClick={() => selectLanguage(language)}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-ink ${
                    isCurrent ? 'font-semibold text-emerald-ink' : 'text-foreground/80'
                  }`}
                >
                  <span>{LANGUAGE_NAMES[language]}</span>
                  {isCurrent && (
                    <Check size={14} aria-hidden="true" className="text-teal-ink" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
