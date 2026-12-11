'use client';

import { useTranslation } from 'react-i18next';
import type { ServiceStatus } from './serviceData';
import { SERVICE_STATUS_STYLES } from './servicePresentation';

/** dkompass mascot mark — refined badge in soft mint + teal ink. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_6%,transparent)] ${className}`}
      aria-hidden="true"
    >
      <svg className="h-5 w-4" viewBox="0 0 24 32" fill="none">
        <rect x="3" y="3" width="18" height="26" rx="9" stroke="currentColor" strokeWidth="2" />
        <circle cx="9.5" cy="12" r="1.5" fill="currentColor" />
        <circle cx="14.5" cy="12" r="1.5" fill="currentColor" />
        <path d="M9 17.5C10.2 19 13.8 19 15 17.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M12 22V26" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </span>
  );
}

interface ProgressBarProps {
  value: number;
  total: number;
  label: string;
  className?: string;
  track?: string;
  fill?: string;
}

/** Sleek thin progress meter with an accessible progressbar role. */
export function ProgressBar({
  value,
  total,
  label,
  className = '',
  track = 'bg-teal-ink/10',
  fill = 'bg-teal-ink',
}: ProgressBarProps) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className={`relative block h-1 overflow-hidden rounded-full ${track} ${className}`}
    >
      <span
        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${fill}`}
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

const LEGEND_ORDER: readonly ServiceStatus[] = ['completed', 'in_progress', 'pending'];

/** Airy status capsules matching the sidebar aesthetic — shape + label + live tally. */
export function StatusLegend({
  counts,
  className = '',
}: {
  counts: Readonly<Record<ServiceStatus, number>>;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <ul aria-label={t('map.legend.pathStatus')} className={`flex flex-wrap items-center gap-2 ${className}`}>
      {LEGEND_ORDER.map((status) => {
        const style = SERVICE_STATUS_STYLES[status];
        const markerClass =
          status === 'completed'
            ? 'bg-teal-ink'
            : status === 'in_progress'
              ? 'bg-background ring-1 ring-teal-ink/30'
              : 'bg-teal-ink/25';

        return (
          <li
            key={status}
            className="inline-flex items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-foreground/80 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${markerClass}`}
            />
            <span>{t(style.labelKey)}</span>
            <span className="font-semibold tabular-nums text-emerald-ink">
              {counts[status]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
