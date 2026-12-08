import { LogIn, LogOut, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/useAuth';

const PILL_CLASS =
  'inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9 sm:px-3';

export function UserMenu() {
  const { t } = useTranslation();
  const { isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) {
    return (
      <Link to="/login" aria-label={t('auth.nav.login')} className={PILL_CLASS}>
        <LogIn size={14} aria-hidden="true" className="shrink-0 text-teal-ink" />
        <span className="hidden sm:inline">{t('auth.nav.login')}</span>
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={logout}
        aria-label={t('auth.nav.logout')}
        className={PILL_CLASS}
      >
        <LogOut size={14} aria-hidden="true" className="shrink-0 text-teal-ink" />
        <span className="hidden sm:inline">{t('auth.nav.logout')}</span>
      </button>

      {/* Placeholder: later initials of the user from the profile */}
      <span
        role="img"
        aria-label={t('auth.nav.profile')}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-teal-ink/15 bg-peach/35 text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] sm:h-9 sm:w-9"
      >
        <User size={16} aria-hidden="true" />
      </span>
    </>
  );
}
