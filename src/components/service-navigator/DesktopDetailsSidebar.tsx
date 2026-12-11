'use client';

import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Files,
  FileText,
  HelpCircle,
  Info,
  LogIn,
  MousePointerClick,
  Play,
  RotateCcw,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { UserStepStatus } from '../../api/progressApi';
import { HighlightedText } from './HighlightedText';
import { NO_HIGHLIGHT } from './searchText';
import type {
  ServiceCategory,
  ServiceNode,
  ServiceStatus,
  ServiceSubcategory,
} from './serviceData';
import {
  getServiceDocuments,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';

const COLLAPSED_WIDTH = 72;
const MIN_PANEL_WIDTH = 320;
const MAX_PANEL_WIDTH = 760;
const WIDTH_KEY_STEP = 24;
const SIDEBAR_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MQ_2XL = '(min-width: 1536px)';
const MQ_LG = '(min-width: 1024px)';

function subscribeDetailsWidth(onChange: () => void) {
  if (typeof window === 'undefined') return () => {};
  const mql2xl = window.matchMedia(MQ_2XL);
  const mqlLg = window.matchMedia(MQ_LG);
  mql2xl.addEventListener('change', onChange);
  mqlLg.addEventListener('change', onChange);
  return () => {
    mql2xl.removeEventListener('change', onChange);
    mqlLg.removeEventListener('change', onChange);
  };
}

function getExpandedDetailsWidthSnapshot(): number {
  if (typeof window === 'undefined') return 380;
  if (window.matchMedia(MQ_2XL).matches) return 400;
  if (window.matchMedia(MQ_LG).matches) return 380;
  return 340;
}

function getExpandedDetailsWidthServerSnapshot(): number {
  return 380;
}

function useExpandedDetailsWidth(): number {
  return useSyncExternalStore(
    subscribeDetailsWidth,
    getExpandedDetailsWidthSnapshot,
    getExpandedDetailsWidthServerSnapshot,
  );
}

function formatFetchedAt(value: string | undefined, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

const RING_RADIUS = 16.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const OVERVIEW_STATUS_ORDER: readonly ServiceStatus[] = [
  'completed',
  'in_progress',
  'pending',
];

type ScrollSectionTarget = 'top' | 'links' | 'documents' | 'extra';

export interface DesktopDetailsSidebarProps {
  /** Words to mark in the card text (set when it was opened from search). */
  highlightWords?: readonly string[];
  category: ServiceCategory | null;
  subcategory: ServiceSubcategory | null;
  pathwayStatusCounts: Readonly<Record<ServiceStatus, number>>;
  subcategoryCompletedCount: number;
  node: ServiceNode | null;
  status: ServiceStatus | null;
  isLoadingDetails: boolean;
  detailsError: string | null;
  isExpanded: boolean;
  isAuthenticated: boolean;
  onToggleExpanded: () => void;
  onExpand: () => void;
  onClearSelectedNode: () => void;
  onRetryDetails: () => void;
  onChangeStepStatus: (node: ServiceNode, status: UserStepStatus) => void;
}

export function DesktopDetailsSidebar({
  highlightWords = NO_HIGHLIGHT,
  category,
  subcategory,
  pathwayStatusCounts,
  subcategoryCompletedCount,
  node,
  status,
  isLoadingDetails,
  detailsError,
  isExpanded,
  isAuthenticated,
  onToggleExpanded,
  onExpand,
  onClearSelectedNode,
  onRetryDetails,
  onChangeStepStatus,
}: DesktopDetailsSidebarProps) {
  const { t, i18n } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const defaultWidth = useExpandedDetailsWidth();
  // Width chosen by dragging the handle; null = default width for the screen.
  const [customWidth, setCustomWidth] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const resizeDragRef = useRef<{ startX: number; startWidth: number } | null>(
    null,
  );
  const expandedWidth = customWidth ?? defaultWidth;

  const clampPanelWidth = (value: number) => {
    // Never wider than 60% of the window, so the tree keeps some room.
    const maxWidth = Math.min(MAX_PANEL_WIDTH, Math.round(window.innerWidth * 0.6));
    return Math.round(Math.min(maxWidth, Math.max(MIN_PANEL_WIDTH, value)));
  };

  const handleResizePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    resizeDragRef.current = { startX: event.clientX, startWidth: expandedWidth };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizing(true);
  };

  const handleResizePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = resizeDragRef.current;
    if (!drag) return;
    // The panel is on the right: dragging left makes it wider.
    setCustomWidth(clampPanelWidth(drag.startWidth + (drag.startX - event.clientX)));
  };

  const handleResizePointerEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    resizeDragRef.current = null;
    setIsResizing(false);
  };

  const handleResizeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setCustomWidth(clampPanelWidth(expandedWidth + WIDTH_KEY_STEP));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setCustomWidth(clampPanelWidth(expandedWidth - WIDTH_KEY_STEP));
    } else if (event.key === 'Home' || event.key === 'Enter') {
      event.preventDefault();
      setCustomWidth(null);
    }
  };
  const asideRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const documentsRef = useRef<HTMLDivElement>(null);
  const extraRef = useRef<HTMLDivElement>(null);

  const [pendingScrollTarget, setPendingScrollTarget] =
    useState<ScrollSectionTarget | null>(null);
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    label: string;
    top: number;
  } | null>(null);

  useEffect(() => {
    if (!isExpanded || !pendingScrollTarget) return;
    const frameId = requestAnimationFrame(() => {
      if (pendingScrollTarget === 'top') {
        scrollBodyRef.current?.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
        });
      } else {
        const refMap = {
          links: linksRef.current,
          documents: documentsRef.current,
          extra: extraRef.current,
        };
        refMap[pendingScrollTarget]?.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }
      setPendingScrollTarget(null);
    });
    return () => cancelAnimationFrame(frameId);
  }, [isExpanded, pendingScrollTarget, prefersReducedMotion]);

  useEffect(() => {
    if (!isExpanded) return;
    scrollBodyRef.current?.scrollTo({ top: 0 });
  }, [node?.id, subcategory?.id, isExpanded]);

  useLayoutEffect(() => {
    let frameId = 0;

    const updateMaxHeight = () => {
      const asideEl = asideRef.current;
      const cardEl = cardRef.current;
      if (!asideEl || !cardEl) return;
      const rect = asideEl.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      const visibleTop = Math.max(rect.top, 88);
      const available = Math.max(
        300,
        Math.floor(window.innerHeight - visibleTop - 24),
      );
      cardEl.style.maxHeight = `${available}px`;
    };

    const scheduleUpdate = () => {
      if (frameId) return;
      frameId = requestAnimationFrame(() => {
        frameId = 0;
        updateMaxHeight();
      });
    };

    updateMaxHeight();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    const headerWrapperEl = asideRef.current?.parentElement?.parentElement;
    let observer: ResizeObserver | null = null;
    if (headerWrapperEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(scheduleUpdate);
      observer.observe(headerWrapperEl);
    }

    return () => {
      if (frameId) cancelAnimationFrame(frameId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      observer?.disconnect();
    };
  }, [category?.id, subcategory?.id, node?.id, isExpanded]);

  const sidebarTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.32, ease: SIDEBAR_EASE };

  const textTransition = prefersReducedMotion
    ? { duration: 0 }
    : isExpanded
      ? { duration: 0.22, delay: 0.08, ease: SIDEBAR_EASE }
      : { duration: 0.14, delay: 0, ease: SIDEBAR_EASE };

  const showTooltip = (label: string, target: HTMLElement) => {
    const asideRect = asideRef.current?.getBoundingClientRect();
    if (!asideRect) return;
    const targetRect = target.getBoundingClientRect();
    setHoveredTooltip({
      label,
      top: targetRect.top + targetRect.height / 2 - asideRect.top,
    });
  };

  // The map only explores. Working with a card happens in the cabinet.
  const cabinetLink = node ? `/profile?service=${encodeURIComponent(node.id)}` : '/profile';

  const handleToggle = () => {
    setHoveredTooltip(null);
    onToggleExpanded();
  };

  const expandToSection = (target: ScrollSectionTarget) => {
    setHoveredTooltip(null);
    setPendingScrollTarget(target);
    onExpand();
  };

  const statusStyle = status ? SERVICE_STATUS_STYLES[status] : null;
  const documents = node
    ? getServiceDocuments(node, category?.documents)
    : (category?.documents ?? []);
  const onlineLinksCount = node?.onlineLinks?.length ?? 0;
  const hasExtraContent = Boolean(
    node
      ? node.extraSections?.length || node.intentExamples?.length
      : subcategory?.intentExamples?.length,
  );
  const fetchedAtLabel =
    node?.kind === 'service' ? formatFetchedAt(node.fetchedAt, i18n.language) : null;

  const ActiveIcon =
    node?.icon ?? subcategory?.icon ?? category?.icon ?? FileText;

  const subTotal = subcategory?.serviceCount ?? 0;
  // Progress counts only the cards the user saved (done + in progress),
  // not every card in the section.
  const savedTotal = subcategoryCompletedCount + pathwayStatusCounts.in_progress;
  const subRatio =
    savedTotal > 0 ? Math.min(1, subcategoryCompletedCount / savedTotal) : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - subRatio);
  const subPercent = Math.round(subRatio * 100);
  // Section progress is shown only to a signed-in user who has already saved
  // something in this section; otherwise it would just say 0%.
  const hasSavedProgress =
    isAuthenticated &&
    (subcategoryCompletedCount > 0 || pathwayStatusCounts.in_progress > 0);
  const showServiceFooter = Boolean(node?.kind === 'service' && status);
  const showAreaProgressFooter =
    !showServiceFooter &&
    hasSavedProgress &&
    Boolean(subcategory && subcategory.serviceCount > 0);

  let headerDotClass = 'bg-teal-ink/25';
  if (node?.kind === 'service' && status) {
    if (status === 'completed') headerDotClass = 'bg-teal-ink';
    else if (status === 'in_progress') headerDotClass = 'bg-background';
    else if (status === 'attention_required') headerDotClass = 'bg-peach';
    else headerDotClass = 'bg-teal-ink/30';
  } else if (subTotal > 0) {
    if (subcategoryCompletedCount === subTotal) headerDotClass = 'bg-teal-ink';
    else if (subcategoryCompletedCount > 0) headerDotClass = 'bg-peach';
  }

  const headerSubtitle = node
    ? (subcategory?.title ?? category?.title ?? '')
    : (category?.title ?? t('map.details.lifeSituation'));
  const headerTitle = node
    ? node.kind === 'service'
      ? t('map.details.title')
      : t('map.details.areaDetails')
    : (subcategory?.title ?? category?.title ?? t('map.details.overview'));

  const overviewIconLabel = node
    ? node.title
    : t('map.details.overviewOf', {
        title: subcategory?.title ?? category?.title ?? '',
      });

  return (
    <motion.aside
      ref={asideRef}
      aria-label={t('map.details.title')}
      initial={false}
      animate={{ width: isExpanded ? expandedWidth : COLLAPSED_WIDTH }}
      transition={isResizing ? { duration: 0 } : sidebarTransition}
      className={`sticky top-[88px] z-[35] shrink-0 self-start ${
        isResizing ? 'select-none' : ''
      }`}
    >
      {/* Drag handle: change the panel width (double click or Home = default) */}
      {isExpanded && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t('map.details.resizeSidebar')}
          title={t('map.details.resizeSidebar')}
          aria-valuenow={expandedWidth}
          aria-valuemin={MIN_PANEL_WIDTH}
          aria-valuemax={MAX_PANEL_WIDTH}
          tabIndex={0}
          onPointerDown={handleResizePointerDown}
          onPointerMove={handleResizePointerMove}
          onPointerUp={handleResizePointerEnd}
          onPointerCancel={handleResizePointerEnd}
          onDoubleClick={() => setCustomWidth(null)}
          onKeyDown={handleResizeKeyDown}
          style={{ touchAction: 'none' }}
          className="group absolute -left-6 bottom-4 top-20 z-20 flex w-5 cursor-col-resize items-center justify-center focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className={`h-14 w-1.5 rounded-full transition-colors duration-150 group-focus-visible:ring-2 group-focus-visible:ring-teal-ink group-focus-visible:ring-offset-2 ${
              isResizing
                ? 'bg-teal-ink'
                : 'bg-teal-ink/20 group-hover:bg-teal-ink/55'
            }`}
          />
        </div>
      )}

      {/* Protruding circular toggle button */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isExpanded}
        aria-label={
          isExpanded
            ? t('map.details.collapseSidebar')
            : t('map.details.expandSidebar')
        }
        title={
          isExpanded
            ? t('map.details.collapseSidebar')
            : t('map.details.expandSidebar')
        }
        className="absolute -left-3.5 top-5 z-30 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-teal-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)] transition-all duration-150 hover:border-teal-ink/35 hover:bg-background-soft hover:text-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
      >
        {isExpanded ? (
          <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
        ) : (
          <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        )}
      </button>

      {/* Instant floating tooltip in collapsed mode */}
      {!isExpanded && hoveredTooltip && (
        <div
          role="tooltip"
          style={{ top: hoveredTooltip.top }}
          className="pointer-events-none absolute right-[calc(100%+12px)] z-40 -translate-y-1/2 whitespace-nowrap rounded-lg border border-teal-ink/20 bg-emerald-ink px-2.5 py-1 text-xs font-medium text-surface shadow-[0_4px_12px_color-mix(in_srgb,var(--emerald-ink)_16%,transparent)]"
        >
          {hoveredTooltip.label}
        </div>
      )}

      {/* Light, warm, airy sidebar surface */}
      <div
        ref={cardRef}
        className="flex max-h-[calc(100dvh-112px)] w-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-teal-ink/15 bg-surface text-foreground shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)]"
      >
        {/* ───────────── Header ───────────── */}
        <div className="flex shrink-0 items-center gap-3 px-[15px] py-4">
          {!isExpanded ? (
            <button
              type="button"
              onClick={() => expandToSection('top')}
              onMouseEnter={(event) =>
                showTooltip(overviewIconLabel, event.currentTarget)
              }
              onMouseLeave={() => setHoveredTooltip(null)}
              onFocus={(event) =>
                showTooltip(overviewIconLabel, event.currentTarget)
              }
              onBlur={() => setHoveredTooltip(null)}
              aria-label={overviewIconLabel}
              className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              <ActiveIcon size={19} strokeWidth={1.75} aria-hidden="true" />
              <span
                aria-hidden="true"
                className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${headerDotClass}`}
              />
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink"
            >
              <ActiveIcon size={19} strokeWidth={1.75} />
              <span
                className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${headerDotClass}`}
              />
            </span>
          )}

          <motion.div
            aria-hidden={!isExpanded}
            initial={false}
            animate={{
              opacity: isExpanded ? 1 : 0,
              x: isExpanded ? 0 : 6,
            }}
            transition={textTransition}
            style={{ width: expandedWidth - 86 }}
            className={`shrink-0 overflow-hidden ${
              isExpanded ? '' : 'pointer-events-none'
            }`}
          >
            <p className="truncate whitespace-nowrap text-xs font-medium text-foreground/55">
              {headerSubtitle}
            </p>
            <h2 className="mt-0.5 truncate whitespace-nowrap text-[15px] font-bold leading-tight tracking-[-0.015em] text-emerald-ink">
              {headerTitle}
            </h2>
          </motion.div>
        </div>

        <div className="mx-4 h-px shrink-0 bg-teal-ink/10" aria-hidden="true" />

        {/* ───────────── Body: Collapsed Rail vs Expanded Content ───────────── */}
        {!isExpanded ? (
          <div className="flex flex-1 flex-col items-center gap-1 px-3 py-3">
            <button
              type="button"
              onClick={() => expandToSection('top')}
              onMouseEnter={(event) =>
                showTooltip(overviewIconLabel, event.currentTarget)
              }
              onMouseLeave={() => setHoveredTooltip(null)}
              onFocus={(event) =>
                showTooltip(overviewIconLabel, event.currentTarget)
              }
              onBlur={() => setHoveredTooltip(null)}
              aria-label={overviewIconLabel}
              className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-transparent text-foreground/75 transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              {node ? (
                <FileText size={19} strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Info size={19} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            {(documents.length > 0 || isLoadingDetails) && (
              <button
                type="button"
                onClick={() => expandToSection('documents')}
                onMouseEnter={(event) =>
                  showTooltip(
                    documents.length > 0
                      ? t('map.details.documentsCount', { amount: documents.length })
                      : t('map.details.documentsLoadingShort'),
                    event.currentTarget,
                  )
                }
                onMouseLeave={() => setHoveredTooltip(null)}
                onFocus={(event) =>
                  showTooltip(
                    documents.length > 0
                      ? t('map.details.documentsCount', { amount: documents.length })
                      : t('map.details.documentsLoadingShort'),
                    event.currentTarget,
                  )
                }
                onBlur={() => setHoveredTooltip(null)}
                aria-label={t('map.details.documentsCount', { amount: documents.length })}
                className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-transparent text-foreground/75 transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <Files size={19} strokeWidth={1.75} aria-hidden="true" />
                {documents.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-background/60 px-1 text-[10px] font-bold tabular-nums text-emerald-ink">
                    {documents.length}
                  </span>
                )}
              </button>
            )}

            {onlineLinksCount > 0 && (
              <button
                type="button"
                onClick={() => expandToSection('links')}
                onMouseEnter={(event) =>
                  showTooltip(
                    t('map.details.onlineServicesCount', { amount: onlineLinksCount }),
                    event.currentTarget,
                  )
                }
                onMouseLeave={() => setHoveredTooltip(null)}
                onFocus={(event) =>
                  showTooltip(
                    t('map.details.onlineServicesCount', { amount: onlineLinksCount }),
                    event.currentTarget,
                  )
                }
                onBlur={() => setHoveredTooltip(null)}
                aria-label={t('map.details.onlineServicesCount', { amount: onlineLinksCount })}
                className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-transparent text-foreground/75 transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <ExternalLink size={19} strokeWidth={1.75} aria-hidden="true" />
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-background/60 px-1 text-[10px] font-bold tabular-nums text-emerald-ink">
                  {onlineLinksCount}
                </span>
              </button>
            )}

            {hasExtraContent && (
              <button
                type="button"
                onClick={() => expandToSection('extra')}
                onMouseEnter={(event) =>
                  showTooltip(
                    node?.extraSections?.length
                      ? t('map.details.extraAndQuestions')
                      : t('map.details.questions'),
                    event.currentTarget,
                  )
                }
                onMouseLeave={() => setHoveredTooltip(null)}
                onFocus={(event) =>
                  showTooltip(
                    node?.extraSections?.length
                      ? t('map.details.extraAndQuestions')
                      : t('map.details.questions'),
                    event.currentTarget,
                  )
                }
                onBlur={() => setHoveredTooltip(null)}
                aria-label={
                  node?.extraSections?.length
                    ? t('map.details.extraAndQuestions')
                    : t('map.details.questions')
                }
                className="relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-transparent text-foreground/75 transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <HelpCircle size={19} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <div
            ref={scrollBodyRef}
            onScroll={() => setHoveredTooltip(null)}
            className="scrollbar-ink min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-5 py-4"
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={textTransition}
              style={{ width: expandedWidth - 42 }}
            >
              {node && status && statusStyle ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    {node.kind === 'service' ? (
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
                    ) : (
                      <span className="text-xs font-semibold text-teal-ink">
                        {t('map.details.startPoint')}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={onClearSelectedNode}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-teal-ink/15 bg-background-soft px-2.5 py-1 text-[11px] font-semibold text-teal-ink transition-colors duration-150 hover:border-teal-ink/30 hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                    >
                      <ArrowLeft size={13} {...ICON_STROKE} aria-hidden="true" />
                      {t('map.details.overview')}
                    </button>
                  </div>

                  <h3 className="mt-3 text-lg font-bold leading-snug tracking-[-0.02em] text-emerald-ink [text-wrap:balance]">
                    <HighlightedText text={node.title} words={highlightWords} />
                  </h3>

                  {node.details && (
                    <p className="mt-2.5 text-sm font-normal leading-relaxed text-foreground/80">
                      <HighlightedText text={node.details} words={highlightWords} />
                    </p>
                  )}

                  {node.kind === 'service' && isLoadingDetails && (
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

                  {node.kind === 'service' && detailsError && !isLoadingDetails && (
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
                        {t('map.details.retry')}
                      </button>
                    </div>
                  )}

                  {node.onlineLinks && node.onlineLinks.length > 0 && (
                    <div ref={linksRef} className="mt-5 space-y-2.5">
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
                    <div
                      ref={documentsRef}
                      className="mt-5 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h4 className="flex items-center gap-2 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                          <FileText
                            size={ICON_SIZE.sm}
                            {...ICON_STROKE}
                            className="text-teal-ink"
                            aria-hidden="true"
                          />
                          {t('map.details.documents')}
                        </h4>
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
                            <span><HighlightedText text={doc} words={highlightWords} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {node.extraSections && node.extraSections.length > 0 && (
                    <div
                      ref={extraRef}
                      className="mt-5 space-y-4 border-t border-teal-ink/10 pt-4"
                    >
                      {node.extraSections.map((section) => (
                        <div key={section.title}>
                          <h4 className="text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                            <HighlightedText text={section.title} words={highlightWords} />
                          </h4>
                          <p className="mt-1.5 text-sm font-normal leading-relaxed text-foreground/75">
                            <HighlightedText text={section.content} words={highlightWords} />
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {node.intentExamples && node.intentExamples.length > 0 && (
                    <div
                      ref={
                        !node.extraSections?.length ? extraRef : undefined
                      }
                      className="mt-5 border-t border-teal-ink/10 pt-4"
                    >
                      <h4 className="mb-3 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                        {t('map.details.questions')}
                      </h4>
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
                      Datenstand: {fetchedAtLabel}
                    </p>
                  )}
                </>
              ) : (
                <>
                  {category && (
                    <p className="text-xs font-semibold tracking-[0.02em] text-teal-ink/85">
                      {category.title}
                      {category.subtitle ? ` · ${category.subtitle}` : ''}
                    </p>
                  )}

                  <h3 className="mt-2 text-lg font-bold leading-snug tracking-[-0.02em] text-emerald-ink [text-wrap:balance]">
                    {subcategory?.title ?? category?.title ?? t('map.details.overview')}
                  </h3>

                  {subcategory?.description && (
                    <p className="mt-2.5 text-sm font-normal leading-relaxed text-foreground/80">
                      {subcategory.description}
                    </p>
                  )}

                  {category?.description &&
                    category.description !== subcategory?.description && (
                      <p className="mt-2.5 border-t border-teal-ink/10 pt-2.5 text-xs font-normal leading-relaxed text-foreground/65">
                        {category.description}
                      </p>
                    )}

                  {subcategory && subcategory.serviceCount > 0 ? (
                    hasSavedProgress ? (
                    <div className="mt-5 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-emerald-ink">
                          {t('map.details.areaProgress')}
                        </span>
                        <span className="flex items-baseline gap-1.5 tabular-nums">
                          <span className="font-bold text-teal-ink">{subPercent}%</span>
                          <span className="text-[11px] font-medium text-foreground/50">
                            ({subcategoryCompletedCount}/{savedTotal})
                          </span>
                        </span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label={t('map.details.areaProgress')}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={subPercent}
                        aria-valuetext={t('map.details.progressPercent', {
                          percent: subPercent,
                          done: subcategoryCompletedCount,
                          total: savedTotal,
                        })}
                        className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-teal-ink/10"
                      >
                        <div
                          className="h-full rounded-full bg-teal-ink transition-[width] duration-500 ease-out motion-reduce:transition-none"
                          style={{ width: `${subPercent}%` }}
                        />
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {OVERVIEW_STATUS_ORDER.filter((itemStatus) => itemStatus !== 'pending').map((itemStatus) => {
                          const style = SERVICE_STATUS_STYLES[itemStatus];
                          const markerClass =
                            itemStatus === 'completed'
                              ? 'bg-teal-ink'
                              : itemStatus === 'in_progress'
                                ? 'bg-background ring-1 ring-teal-ink/30'
                                : 'bg-teal-ink/25';

                          return (
                            <li
                              key={itemStatus}
                              className="inline-flex items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground/75"
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 rounded-full ${markerClass}`}
                              />
                              <span>{t(style.labelKey)}</span>
                              <span className="font-semibold tabular-nums text-emerald-ink">
                                {pathwayStatusCounts[itemStatus]}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                    ) : null
                  ) : (
                    category && (
                      <div className="mt-5 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 text-sm leading-relaxed text-foreground/75">
                        {t('map.details.noServicesInCategory', { title: category.title })}
                      </div>
                    )
                  )}

                  {category && category.documents.length > 0 && (
                    <div
                      ref={documentsRef}
                      className="mt-5 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h4 className="flex items-center gap-2 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                          <FileText
                            size={ICON_SIZE.sm}
                            {...ICON_STROKE}
                            className="text-teal-ink"
                            aria-hidden="true"
                          />
                          {t('map.details.documents')}
                        </h4>
                        <span className="rounded-full border border-teal-ink/15 bg-surface px-2.5 py-0.5 text-xs font-semibold tabular-nums text-teal-ink">
                          {category.documents.length}
                        </span>
                      </div>
                      <ul className="space-y-2.5">
                        {category.documents.map((doc) => (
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

                  {subcategory?.intentExamples &&
                    subcategory.intentExamples.length > 0 && (
                      <div
                        ref={extraRef}
                        className="mt-5 border-t border-teal-ink/10 pt-4"
                      >
                        <h4 className="mb-3 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                          {t('map.details.questions')}
                        </h4>
                        <ul className="space-y-2">
                          {subcategory.intentExamples.map((example) => (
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

                  <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-dashed border-teal-ink/20 bg-background-soft/70 px-3.5 py-3 text-xs leading-relaxed text-foreground/70">
                    <MousePointerClick
                      size={15}
                      {...ICON_STROKE}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-teal-ink"
                    />
                    <span>
                      {t('map.navigator.selectStepHint')}
                    </span>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}

        {(showServiceFooter || showAreaProgressFooter) && (
          <div className="mx-4 h-px shrink-0 bg-teal-ink/10" aria-hidden="true" />
        )}

        {/* ───────────── Footer ───────────── */}
        {showServiceFooter && node && status ? (
          !isAuthenticated ? (
            !isExpanded ? (
              <div className="flex shrink-0 items-center justify-center bg-surface px-[15px] py-3.5">
                <Link
                  to="/login"
                  onMouseEnter={(event) =>
                    showTooltip(
                      t('map.details.loginToSaveProgress'),
                      event.currentTarget,
                    )
                  }
                  onMouseLeave={() => setHoveredTooltip(null)}
                  onFocus={(event) =>
                    showTooltip(
                      t('map.details.loginToSaveProgress'),
                      event.currentTarget,
                    )
                  }
                  onBlur={() => setHoveredTooltip(null)}
                  aria-label={t('map.details.loginToSaveProgress')}
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-teal-ink/20 bg-teal-ink text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  <LogIn size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="shrink-0 bg-surface px-5 py-3.5">
                <Link
                  to="/login"
                  className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-center text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  <LogIn size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" className="shrink-0" />
                  <span>{t('map.details.loginToSaveProgress')}</span>
                </Link>
              </div>
            )
          ) : !isExpanded ? (
            (() => {
              // "In progress" is handled by the link to the cabinet below.
              const collapsedNextStatus: UserStepStatus =
                status === 'pending' ? 'in_progress' : 'not_started';
              const collapsedLabel =
                status === 'pending'
                  ? t('map.details.startWorking')
                  : status === 'in_progress'
                    ? t('map.details.openInCabinet')
                    : t('map.details.markNotCompleted');

              return (
                <div className="flex shrink-0 items-center justify-center bg-surface px-[15px] py-3.5">
                  {status === 'in_progress' ? (
                  <Link
                    to={cabinetLink}
                    onMouseEnter={(event) =>
                      showTooltip(collapsedLabel, event.currentTarget)
                    }
                    onMouseLeave={() => setHoveredTooltip(null)}
                    onFocus={(event) =>
                      showTooltip(collapsedLabel, event.currentTarget)
                    }
                    onBlur={() => setHoveredTooltip(null)}
                    aria-label={collapsedLabel}
                    className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-teal-ink/20 bg-teal-ink text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <ArrowRight size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                  </Link>
                  ) : (
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, collapsedNextStatus)}
                    onMouseEnter={(event) =>
                      showTooltip(collapsedLabel, event.currentTarget)
                    }
                    onMouseLeave={() => setHoveredTooltip(null)}
                    onFocus={(event) =>
                      showTooltip(collapsedLabel, event.currentTarget)
                    }
                    onBlur={() => setHoveredTooltip(null)}
                    aria-label={collapsedLabel}
                    className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                      status === 'completed'
                        ? 'border-teal-ink/15 bg-background-soft text-teal-ink hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink'
                        : 'border-teal-ink/20 bg-teal-ink text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] hover:bg-emerald-ink'
                    }`}
                  >
                    {status === 'pending' ? (
                      <Play size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    ) : (
                      <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    )}
                  </button>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="flex shrink-0 flex-col gap-2 bg-surface px-5 py-3.5">
              {status === 'pending' && (
                <>
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, 'in_progress')}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <Play size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('map.details.startWorking')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, 'completed')}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-5 py-2 text-sm font-semibold text-emerald-ink transition-all duration-150 hover:bg-background/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <Check size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('map.details.markCompleted')}</span>
                  </button>
                </>
              )}
              {status === 'in_progress' && (
                <>
                  <Link                    to={cabinetLink}                    className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"                  >                    <ArrowRight size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />                    <span>{t('map.details.openInCabinet')}</span>                  </Link>
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, 'not_started')}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-background-soft px-5 py-2 text-sm font-semibold text-foreground/80 transition-all duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('map.details.removeFromInProgress')}</span>
                  </button>
                </>
              )}
              {status === 'completed' && (
                <>
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, 'in_progress')}
                    className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-5 py-2.5 text-sm font-semibold text-emerald-ink transition-all duration-150 hover:bg-background/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <Play size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('map.details.moveToInProgress')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeStepStatus(node, 'not_started')}
                    className="flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-background-soft px-5 py-2 text-sm font-semibold text-foreground/80 transition-all duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('map.details.markNotCompleted')}</span>
                  </button>
                </>
              )}
            </div>
          )
        ) : showAreaProgressFooter ? (
          <div className="flex shrink-0 items-center gap-3 px-[15px] py-3.5">
            <div
              role="progressbar"
              aria-label={t('map.details.areaProgress')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={subPercent}
              aria-valuetext={t('map.details.progressPercent', {
                percent: subPercent,
                done: subcategoryCompletedCount,
                total: savedTotal,
              })}
              tabIndex={isExpanded ? -1 : 0}
              onMouseEnter={(event) => {
                if (!isExpanded) {
                  showTooltip(
                    t('map.details.progressPercent', {
                      percent: subPercent,
                      done: subcategoryCompletedCount,
                      total: savedTotal,
                    }),
                    event.currentTarget,
                  );
                }
              }}
              onMouseLeave={() => setHoveredTooltip(null)}
              onFocus={(event) => {
                if (!isExpanded) {
                  showTooltip(
                    t('map.details.progressPercent', {
                      percent: subPercent,
                      done: subcategoryCompletedCount,
                      total: savedTotal,
                    }),
                    event.currentTarget,
                  );
                }
              }}
              onBlur={() => setHoveredTooltip(null)}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              <svg
                viewBox="0 0 40 40"
                className="h-10 w-10 -rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="20"
                  cy="20"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="color-mix(in srgb, var(--teal-ink) 14%, transparent)"
                  strokeWidth="2"
                />
                <circle
                  cx="20"
                  cy="20"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--teal-ink)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none"
                />
              </svg>
              <span className="absolute text-[10px] font-bold leading-none tabular-nums text-emerald-ink">
                {subPercent}%
              </span>
            </div>

            <motion.div
              aria-hidden={!isExpanded}
              initial={false}
              animate={{
                opacity: isExpanded ? 1 : 0,
                x: isExpanded ? 0 : 6,
              }}
              transition={textTransition}
              style={{ width: expandedWidth - 86 }}
              className={`shrink-0 overflow-hidden ${
                isExpanded ? '' : 'pointer-events-none'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="whitespace-nowrap font-semibold text-foreground/75">
                  {t('map.details.areaProgress')}
                </span>
                <span className="whitespace-nowrap tabular-nums">
                  <span className="font-bold text-emerald-ink">{subPercent}%</span>
                  <span className="ml-1 font-medium text-foreground/45">
                    ({subcategoryCompletedCount}/{savedTotal})
                  </span>
                </span>
              </div>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-teal-ink/10">
                <div
                  className="h-full rounded-full bg-teal-ink transition-[width] duration-500 ease-out motion-reduce:transition-none"
                  style={{ width: `${subPercent}%` }}
                />
              </div>
            </motion.div>
          </div>
        ) : null}
      </div>
    </motion.aside>
  );
}
