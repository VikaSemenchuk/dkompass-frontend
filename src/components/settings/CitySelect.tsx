import { Check, ChevronDown } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { CITIES, type Profile } from './profile';

interface CitySelectProps {
  value: Profile['city'];
  onChange: (city: Profile['city']) => void;
  labelId: string;
}

// The empty string means "no city": it is the first row of the list.
const OPTIONS: readonly Profile['city'][] = ['', ...CITIES];

// Custom drop-down in the same style as LanguageSwitcher.
// A native <select> cannot be styled to match the site.
export function CitySelect({ value, onChange, labelId }: CitySelectProps) {
  const { t } = useTranslation();
  const valueId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // While the list is open: a click outside closes it.
  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen]);

  // Escape closes only the list. Without preventDefault it would also
  // close the whole modal window around it.
  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
      buttonRef.current?.focus();
    }
  }

  function selectCity(city: Profile['city']) {
    onChange(city);
    setIsOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <div ref={rootRef} onKeyDown={handleKeyDown} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby="kompi-hint"
        className="flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-teal-ink/15 bg-background-soft px-3.5 text-left text-sm font-normal transition-colors duration-150 hover:border-teal-ink/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
      >
        <span
          id={valueId}
          className={value ? 'text-foreground' : 'text-foreground/50'}
        >
          {value || t('settings.profile.city.placeholder')}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-teal-ink transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <ul className="absolute left-0 right-0 top-full z-20 mt-2 overflow-hidden rounded-2xl border border-teal-ink/15 bg-surface p-1 shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_14%,transparent)]">
          {OPTIONS.map((city) => {
            const isCurrent = city === value;
            return (
              <li key={city || 'none'}>
                <button
                  type="button"
                  onClick={() => selectCity(city)}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm font-normal transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-teal-ink ${
                    isCurrent
                      ? 'font-semibold text-emerald-ink'
                      : city === ''
                        ? 'text-foreground/60'
                        : 'text-foreground/80'
                  }`}
                >
                  <span>{city || t('settings.profile.city.none')}</span>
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
