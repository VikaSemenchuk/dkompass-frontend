import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Languages, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ICON_STROKE } from './service-navigator/servicePresentation';

const AUTO_HIDE_MS = 5000;
const STORAGE_KEY = 'dkompass:translation-notice-acked';
const TOAST_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function getAckedNoticeKey(): string | null {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function setAckedNoticeKey(key: string): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, key);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

function clearAckedNoticeKey(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors (e.g. private browsing restrictions).
  }
}

interface TranslationNoticeToastProps {
  notice: 'ai' | 'missing';
  noticeKey: string;
}

function TranslationNoticeToast({
  notice,
  noticeKey,
}: TranslationNoticeToastProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [isDismissed, setIsDismissed] = useState(
    () => getAckedNoticeKey() === noticeKey,
  );

  const dismiss = useCallback(() => {
    setAckedNoticeKey(noticeKey);
    setIsDismissed(true);
  }, [noticeKey]);

  useEffect(() => {
    if (isDismissed) return;
    const timer = window.setTimeout(dismiss, AUTO_HIDE_MS);
    return () => window.clearTimeout(timer);
  }, [isDismissed, dismiss]);

  return (
    <AnimatePresence>
      {!isDismissed && (
        <motion.div
          role="status"
          initial={prefersReducedMotion ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.22,
            ease: TOAST_EASE,
          }}
          className={`fixed inset-x-3 top-[3.75rem] z-50 mx-auto flex max-w-sm items-start gap-2.5 rounded-2xl border border-teal-ink/15 px-3.5 py-2.5 text-xs font-medium leading-snug text-emerald-ink shadow-[0_6px_22px_-4px_color-mix(in_srgb,var(--emerald-ink)_14%,transparent)] backdrop-blur-md md:inset-x-auto md:right-6 md:top-[4.5rem] md:mx-0 md:max-w-xs ${
            notice === 'missing' ? 'bg-amber-soft/85' : 'bg-acid-yellow/80'
          }`}
        >
          <Languages
            size={14}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-teal-ink"
          />
          <span className="min-w-0 flex-1">
            {notice === 'ai' ? t('map.aiNotice') : t('map.translationMissing')}
          </span>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t('map.closeNotice')}
            className="-mr-1 -mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-emerald-ink/70 transition-colors duration-150 hover:bg-emerald-ink/10 hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <X size={13} {...ICON_STROKE} aria-hidden="true" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export interface TranslationNoticeProps {
  notice: 'ai' | 'missing' | null;
  lang: string;
}

export function TranslationNotice({ notice, lang }: TranslationNoticeProps) {
  const isGerman = lang.toLowerCase().startsWith('de');

  useEffect(() => {
    if (isGerman) {
      clearAckedNoticeKey();
    }
  }, [isGerman]);

  if (!notice || isGerman) {
    return null;
  }

  const noticeKey = `${lang}:${notice}`;
  return (
    <TranslationNoticeToast
      key={noticeKey}
      notice={notice}
      noticeKey={noticeKey}
    />
  );
}
