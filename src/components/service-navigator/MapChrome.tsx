'use client';

import type { ServiceStatus } from './serviceData';
import { SERVICE_STATUS_STYLES } from './servicePresentation';

/** dkompass mascot mark — same drawing as the landing hero, token-coloured. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`flex h-11 w-8 shrink-0 items-center justify-center rounded-full border-[1.5px] border-foreground bg-foreground text-background shadow-brutal ${className}`}
      aria-hidden="true"
    >
      <svg className="h-6 w-5" viewBox="0 0 24 32" fill="none">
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

/** Ink-outlined progress meter with an accessible progressbar role. */
export function ProgressBar({
  value,
  total,
  label,
  className = '',
  track = 'border-teal-ink bg-surface',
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
      className={`relative block h-2.5 overflow-hidden rounded-full border-[1.5px] ${track} ${className}`}
    >
      <span
        className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none ${fill}`}
        style={{ width: `${percent}%` }}
      />
    </span>
  );
}

const LEGEND_ORDER: readonly ServiceStatus[] = ['completed', 'in_progress', 'pending'];

/** Legend that doubles as a live tally — shape + label, never colour alone. */
export function StatusLegend({
  counts,
  className = '',
}: {
  counts: Readonly<Record<ServiceStatus, number>>;
  className?: string;
}) {
  return (
    <ul aria-label="Path status" className={`flex flex-wrap items-center gap-2 ${className}`}>
      {LEGEND_ORDER.map((status) => {
        const style = SERVICE_STATUS_STYLES[status];
        return (
          <li
            key={status}
            className="inline-flex items-center gap-2 rounded-full border-2 border-teal-ink bg-surface py-1 pl-1 pr-3 text-xs font-extrabold uppercase tracking-[0.08em] text-emerald-ink"
          >
            <span
              aria-hidden="true"
              className={`h-5 w-5 rounded-full border-2 border-teal-ink ${style.dot} ${
                status === 'pending' ? 'border-dashed' : ''
              }`}
            />
            {style.label}
            <span className="tabular-nums text-teal-ink">{counts[status]}</span>
          </li>
        );
      })}
    </ul>
  );
}
