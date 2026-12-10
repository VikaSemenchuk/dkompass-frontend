import { motion, useDragControls, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { UserStepStatus } from '../../api/progressApi';
import type { ServiceNode, ServiceStatus } from '../service-navigator/serviceData';
import {
  getServiceDocuments,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from '../service-navigator/servicePresentation';

const PANEL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const MOBILE_SWIPE_CLOSE_OFFSET = 100;
const MOBILE_SWIPE_CLOSE_VELOCITY = 500;
const MOBILE_SWIPE_VELOCITY_MIN_OFFSET = 24;

function formatDate(value: string | null | undefined, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

export interface ProgressServiceDetailsProps {
  node: ServiceNode;
  subcategoryTitle: string;
  status: ServiceStatus;
  updatedAt: string | null;
  isLoadingDetails: boolean;
  detailsError: string | null;
  isMobile?: boolean;
  onRetryDetails: () => void;
  onClose: () => void;
  onChangeStepStatus: (stepId: string, nextStatus: UserStepStatus) => void;
}

export function ProgressServiceDetails({
  node,
  subcategoryTitle,
  status,
  updatedAt,
  isLoadingDetails,
  detailsError,
  isMobile = false,
  onRetryDetails,
  onClose,
  onChangeStepStatus,
}: ProgressServiceDetailsProps) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const dragControls = useDragControls();
  const statusStyle = SERVICE_STATUS_STYLES[status];
  const documents = getServiceDocuments(node);
  const Icon = node.icon;
  const fetchedAtLabel = formatDate(node.fetchedAt, i18n.language);
  const updatedAtLabel = formatDate(updatedAt, i18n.language);

  useEffect(() => {
    if (!isMobile) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobile, onClose]);

  const cardInner = (
    <>
      {isMobile && (
        <div
          onPointerDown={(event) => dragControls.start(event)}
          style={{ touchAction: 'none' }}
          className="flex shrink-0 cursor-grab select-none justify-center bg-surface pb-1 pt-3 active:cursor-grabbing"
          aria-hidden="true"
        >
          <span className="h-1 w-10 rounded-full bg-teal-ink/20" />
        </div>
      )}

      {/* ───────────── Header ───────────── */}
      <div
        onPointerDown={isMobile ? (event) => dragControls.start(event) : undefined}
        style={isMobile ? { touchAction: 'none' } : undefined}
        className={`flex shrink-0 items-center justify-between gap-3 px-5 py-4 sm:px-6 ${
          isMobile ? 'cursor-grab select-none active:cursor-grabbing' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink">
            <Icon size={19} {...ICON_STROKE} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-foreground/60">
              {subcategoryTitle}
            </p>
            <p className="truncate text-sm font-bold tracking-[-0.015em] text-emerald-ink">
              {t('map.details.title')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onPointerDown={isMobile ? (event) => event.stopPropagation() : undefined}
          onClick={onClose}
          aria-label={t('progress.details.close')}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-background-soft text-teal-ink transition-colors hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
        >
          <X size={16} {...ICON_STROKE} aria-hidden="true" />
        </button>
      </div>

      <div className="mx-5 h-px shrink-0 bg-teal-ink/10 sm:mx-6" aria-hidden="true" />

      {/* ───────────── Scrollable body ───────────── */}
      <div
        className={`min-h-0 flex-1 overflow-y-auto px-5 py-5 [scrollbar-width:thin] sm:px-6 ${
          isMobile ? 'overscroll-contain' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle.chip}`}
          >
            {status === 'completed' ? (
              <Check size={12} strokeWidth={2.25} aria-hidden="true" />
            ) : status === 'in_progress' ? (
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full bg-teal-ink ${
                  prefersReducedMotion ? '' : 'animate-pulse'
                }`}
              />
            ) : (
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
              />
            )}
            {t(statusStyle.labelKey)}
          </span>

          {updatedAtLabel && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/60">
              <Clock size={12} {...ICON_STROKE} aria-hidden="true" />
              <span>
                {t('progress.card.updatedAt', { date: updatedAtLabel })}
              </span>
            </span>
          )}
        </div>

        <h2
          id="progress-details-title"
          className="mt-3 text-xl font-bold leading-snug tracking-[-0.02em] text-emerald-ink text-balance"
        >
          {node.title}
        </h2>

        {node.details && (
          <p className="mt-2.5 text-sm font-normal leading-relaxed text-foreground/80">
            {node.details}
          </p>
        )}

        {isLoadingDetails && (
          <div
            aria-live="polite"
            aria-busy="true"
            className="mt-5 space-y-3 rounded-2xl border border-teal-ink/15 bg-background-soft p-4"
          >
            <p className="text-xs font-semibold text-teal-ink">
              {t('map.details.loading')}
            </p>
            <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-teal-ink/10" />
            <div className="h-3.5 w-1/2 animate-pulse rounded-full bg-teal-ink/10" />
          </div>
        )}

        {detailsError && !isLoadingDetails && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-teal-ink/15 bg-amber-soft/40 p-4"
          >
            <p className="text-sm font-semibold text-emerald-ink">
              {t('map.details.loadError')}
            </p>
            <p className="mt-1 text-xs font-normal text-foreground/75">
              {detailsError}
            </p>
            <button
              type="button"
              onClick={onRetryDetails}
              className="mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-teal-ink/20 bg-surface px-3.5 py-1.5 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              <RotateCcw size={14} {...ICON_STROKE} aria-hidden="true" />
              <span>{t('map.details.retry')}</span>
            </button>
          </div>
        )}

        {node.onlineLinks && node.onlineLinks.length > 0 && (
          <div className="mt-5 space-y-2.5">
            {node.onlineLinks.map((link) => (
              <a
                key={link.uri}
                href={link.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-teal-ink/15 bg-background-soft px-4 py-3 text-sm font-semibold text-emerald-ink transition-all duration-150 hover:border-teal-ink/30 hover:bg-background/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <span className="truncate">{link.title}</span>
                <ExternalLink
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  aria-hidden="true"
                  className="shrink-0 text-teal-ink"
                />
              </a>
            ))}
          </div>
        )}

        {documents.length > 0 && (
          <div className="mt-5 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                <FileText
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  className="text-teal-ink"
                  aria-hidden="true"
                />
                <span>{t('map.details.documents')}</span>
              </h3>
              <span className="rounded-full border border-teal-ink/15 bg-surface px-2.5 py-0.5 text-xs font-semibold tabular-nums text-teal-ink">
                {documents.length}
              </span>
            </div>
            <ul className="space-y-2.5">
              {documents.map((doc) => (
                <li
                  key={doc}
                  className="flex items-start gap-2.5 text-sm font-normal leading-relaxed text-foreground/80"
                >
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-ink/50"
                    aria-hidden="true"
                  />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {node.extraSections && node.extraSections.length > 0 && (
          <div className="mt-5 space-y-4 border-t border-teal-ink/10 pt-4">
            {node.extraSections.map((section) => (
              <div key={section.title}>
                <h3 className="text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                  {section.title}
                </h3>
                <p className="mt-1.5 text-sm font-normal leading-relaxed text-foreground/75">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        )}

        {node.intentExamples && node.intentExamples.length > 0 && (
          <div className="mt-5 border-t border-teal-ink/10 pt-4">
            <h3 className="mb-3 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
              {t('map.details.questions')}
            </h3>
            <ul className="space-y-2">
              {node.intentExamples.map((example) => (
                <li
                  key={example}
                  className="rounded-xl border border-teal-ink/10 bg-background-soft/80 px-3.5 py-2.5 text-sm font-normal leading-snug text-foreground/80"
                >
                  „{example}“
                </li>
              ))}
            </ul>
          </div>
        )}

        {fetchedAtLabel && (
          <p className="mt-5 border-t border-teal-ink/10 pt-4 text-xs font-medium text-foreground/55">
            {t('map.details.dataAsOf', { date: fetchedAtLabel })}
          </p>
        )}
      </div>

      {/* ───────────── Footer actions ───────────── */}
      <footer className="sticky bottom-0 z-10 mt-auto shrink-0 rounded-b-3xl border-t border-teal-ink/10 bg-surface/95 px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-6 sm:pb-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {status === 'pending' && (
            <>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'in_progress')}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-4 py-2 text-xs font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <Play size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.startWorking')}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'completed')}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-4 py-2 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <Check size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.markCompleted')}</span>
              </button>
            </>
          )}

          {status === 'in_progress' && (
            <>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'completed')}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-4 py-2 text-xs font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <Check size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.markCompleted')}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'not_started')}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-4 py-2 text-xs font-semibold text-foreground/80 transition-colors duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <RotateCcw size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.removeFromInProgress')}</span>
              </button>
            </>
          )}

          {status === 'completed' && (
            <>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'in_progress')}
                className="inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-4 py-2 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <Play size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.moveToInProgress')}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeStepStatus(node.id, 'not_started')}
                className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-4 py-2 text-xs font-semibold text-foreground/80 transition-colors duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
              >
                <RotateCcw size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.markNotCompleted')}</span>
              </button>
            </>
          )}

          <Link
            to={`/map?service=${encodeURIComponent(node.id)}`}
            aria-label={t('progress.actions.openOnMapAria', {
              title: node.title,
            })}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-4 py-2 text-xs font-semibold text-teal-ink transition-colors duration-150 hover:border-teal-ink/30 hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:text-sm"
          >
            <span>{t('progress.actions.openOnMap')}</span>
            <ArrowUpRight size={14} {...ICON_STROKE} aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </>
  );

  if (isMobile) {
    return (
      <motion.div
        key="mobile-progress-details-backdrop"
        className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden md:hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{
          opacity: 0,
          pointerEvents: 'none',
          transition: {
            duration: prefersReducedMotion ? 0 : 0.18,
            ease: PANEL_EASE,
          },
        }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.18,
          ease: PANEL_EASE,
        }}
      >
        <button
          type="button"
          aria-label={t('progress.details.close')}
          onClick={onClose}
          className="absolute inset-0 cursor-pointer bg-emerald-ink/20 backdrop-blur-[3px]"
        />

        <motion.section
          key={node.id}
          role="dialog"
          aria-modal="true"
          aria-labelledby="progress-details-title"
          drag="y"
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={{ top: 0 }}
          dragElastic={{ top: 0.08, bottom: 0 }}
          dragMomentum={false}
          dragSnapToOrigin
          onDragEnd={(_event, info) => {
            const shouldClose =
              info.offset.y > MOBILE_SWIPE_CLOSE_OFFSET ||
              (info.velocity.y > MOBILE_SWIPE_CLOSE_VELOCITY &&
                info.offset.y > MOBILE_SWIPE_VELOCITY_MIN_OFFSET);
            if (shouldClose) {
              onClose();
            }
          }}
          initial={prefersReducedMotion ? false : { y: '100%' }}
          animate={{ y: 0 }}
          exit={prefersReducedMotion ? undefined : { y: '100%' }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 360, damping: 34 }
          }
          style={{
            backfaceVisibility: 'hidden',
            WebkitFontSmoothing: 'antialiased',
          }}
          className="relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-x border-t border-teal-ink/15 bg-surface text-foreground shadow-[0_-8px_32px_color-mix(in_srgb,var(--emerald-ink)_12%,transparent)]"
        >
          {cardInner}
        </motion.section>
      </motion.div>
    );
  }

  return (
    <motion.section
      key={node.id}
      aria-labelledby="progress-details-title"
      initial={prefersReducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={
        prefersReducedMotion
          ? undefined
          : { opacity: 0, transition: { duration: 0.16 } }
      }
      transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: PANEL_EASE }}
      className="flex h-full flex-col overflow-x-clip rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]"
    >
      {cardInner}
    </motion.section>
  );
}
