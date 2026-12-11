import { LogIn, LogOut, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../auth/useAuth';
import { useProfile } from '../../profile/useProfile';
import { getInitials } from '../settings/profile';

const PILL_CLASS =
  'inline-flex min-h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9 sm:px-3';

export function UserMenu() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const { isAuthenticated, logout } = useAuth();
  const { profile } = useProfile();
  const initials = getInitials(profile.displayName);
  const isDashboardPage = pathname === '/profile';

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

      {/* Link to personal dashboard */}
      <Link
        to="/profile"
        aria-label={t('progress.header.title')}
        title={t('progress.header.title')}
        aria-current={isDashboardPage ? 'page' : undefined}
        className={`flex h-8 w-8 items-center justify-center rounded-full border border-teal-ink/15 bg-sky-pill text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-all duration-150 hover:border-teal-ink/35 hover:bg-sky-pill/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:h-9 sm:w-9 ${
          isDashboardPage
            ? 'ring-2 ring-teal-ink/40 ring-offset-1 ring-offset-background-soft'
            : ''
        }`}
      >
        {initials ? (
          <span aria-hidden="true" className="text-xs font-bold leading-none">
            {initials}
          </span>
        ) : (
          <User size={16} aria-hidden="true" />
        )}
      </Link>
    </>
  );
}
