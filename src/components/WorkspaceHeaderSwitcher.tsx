import { Compass, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ICON_STROKE } from './service-navigator/servicePresentation';

export interface WorkspaceHeaderSwitcherProps {
  active: 'map' | 'dashboard';
}

export function WorkspaceHeaderSwitcher({ active }: WorkspaceHeaderSwitcherProps) {
  const { t } = useTranslation();
  const isMap = active === 'map';
  const isDashboard = active === 'dashboard';

  return (
    <nav
      aria-label={t('progress.header.title')}
      className="hidden items-center justify-self-center gap-1 rounded-full border border-teal-ink/15 bg-surface p-1 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] md:inline-flex"
    >
      <Link
        to="/map"
        aria-current={isMap ? 'page' : undefined}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
          isMap
            ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
            : 'text-foreground/75 hover:bg-background-soft hover:text-emerald-ink'
        }`}
      >
        <Compass
          size={14}
          {...ICON_STROKE}
          aria-hidden="true"
          className={`shrink-0 ${isMap ? 'text-surface' : 'text-teal-ink'}`}
        />
        <span className="whitespace-nowrap">{t('map.navigator.serviceMap')}</span>
      </Link>

      <Link
        to="/dashboard"
        aria-current={isDashboard ? 'page' : undefined}
        className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
          isDashboard
            ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
            : 'text-foreground/75 hover:bg-background-soft hover:text-emerald-ink'
        }`}
      >
        <User
          size={14}
          {...ICON_STROKE}
          aria-hidden="true"
          className={`shrink-0 ${isDashboard ? 'text-surface' : 'text-teal-ink'}`}
        />
        <span className="whitespace-nowrap">{t('progress.cabinet.title')}</span>
      </Link>
    </nav>
  );
}
