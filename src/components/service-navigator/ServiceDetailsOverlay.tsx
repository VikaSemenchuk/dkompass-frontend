'use client';

import {
  animate,
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  Check,
  ExternalLink,
  FileText,
  GripHorizontal,
  LogIn,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { UserStepStatus } from '../../api/progressApi';
import { HighlightedText } from './HighlightedText';
import { NO_HIGHLIGHT } from './searchText';
import type { ServiceNode, ServiceStatus } from './serviceData';
import {
  getServiceDocuments,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';

interface ServiceDetailsOverlayProps {
  /** Words to mark in the card text (set when it was opened from search). */
  highlightWords?: readonly string[];
  categoryTitle: string;
  categoryDocuments?: readonly string[];
  contained?: boolean;
  isMobile: boolean;
  node: ServiceNode | null;
  status: ServiceStatus | null;
  isLoadingDetails?: boolean;
  detailsError?: string | null;
  isAuthenticated?: boolean;
  onRetryDetails?: () => void;
  onClose: () => void;
  onChangeStepStatus: (node: ServiceNode, status: UserStepStatus) => void;
}

function formatFetchedAt(value: string | undefined, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

const OVERLAY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SLIDE_ENTER_EASE: [number, number, number, number] = [0.32, 0.72, 0, 1];
const SLIDE_EXIT_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];
const MOBILE_SWIPE_CLOSE_OFFSET = 100;
const MOBILE_SWIPE_CLOSE_VELOCITY = 500;
const MOBILE_SWIPE_VELOCITY_MIN_OFFSET = 24;

export function ServiceDetailsOverlay({
  highlightWords = NO_HIGHLIGHT,
  categoryTitle,
  categoryDocuments,
  contained = false,
  isMobile,
  node,
  status,
  isLoadingDetails = false,
  detailsError = null,
  isAuthenticated = false,
  onRetryDetails,
  onClose,
  onChangeStepStatus,
}: ServiceDetailsOverlayProps) {
  const { t, i18n } = useTranslation();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const constraintsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const dragControls = useDragControls();
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const prefersReducedMotion = useReducedMotion();
  const [hostWidth, setHostWidth] = useState(0);
  const [lastDragX, setLastDragX] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isAnimatingSize, setIsAnimatingSize] = useState(false);
  const [dragConstraints, setDragConstraints] = useState({
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  });

  // The map only explores. Working with a card happens in the cabinet.
  const cabinetLink = node ? `/profile?service=${encodeURIComponent(node.id)}` : '/profile';

  const updateDragConstraints = () => {
    if (isMobile || !constraintsRef.current || !sectionRef.current) return;
    const containerRect = constraintsRef.current.getBoundingClientRect();
    const panelWidth = size?.width ?? sectionRef.current.offsetWidth;
    const panelHeight = size?.height ?? sectionRef.current.offsetHeight;
    const padding = 20;

    const horizontalTravel = Math.max(
      0,
      (containerRect.width - panelWidth) / 2 - padding,
    );
    const restingTop = Math.max(containerRect.top + padding, 80);
    const maxVisibleBottom = Math.min(containerRect.bottom, window.innerHeight);
    const verticalTravel = Math.max(
      0,
      maxVisibleBottom - padding - panelHeight - restingTop,
    );

    setDragConstraints({
      left: -horizontalTravel,
      right: horizontalTravel,
      top: 0,
      bottom: verticalTravel,
    });
  };

  const getSizeBounds = () => {
    const padding = 20;
    const viewportCapH = Math.floor(window.innerHeight - 96);
    const viewportMaxW = Math.floor(window.innerWidth * 0.85);
    const hostEl = constraintsRef.current ?? measureRef.current;
    const containerRect = hostEl?.getBoundingClientRect();
    const containerW = hostEl
      ? hostEl.clientWidth - padding * 2
      : viewportMaxW;
    const containerH = hostEl
      ? hostEl.clientHeight - padding * 2
      : viewportCapH;

    const restingTop = containerRect
      ? Math.max(containerRect.top + padding, 80)
      : 80;
    const visibleBottom = containerRect
      ? Math.min(containerRect.bottom - padding, window.innerHeight - padding)
      : window.innerHeight - padding;
    const visibleH = Math.floor(visibleBottom - restingTop);

    const maxAllowedH = Math.min(viewportCapH, containerH, visibleH);
    const minW = Math.min(380, Math.max(280, containerW));
    const maxW = Math.max(minW, Math.min(viewportMaxW, containerW));
    const minH = Math.min(320, Math.max(240, maxAllowedH));
    const maxH = Math.max(minH, maxAllowedH);
    return { minW, maxW, minH, maxH };
  };

  const getDefaultSize = () => {
    const { minW, maxW, minH, maxH } = getSizeBounds();
    return {
      width: Math.max(minW, Math.min(720, maxW)),
      height: Math.max(minH, Math.min(620, Math.floor(window.innerHeight * 0.72), maxH)),
    };
  };

  const getFullContainerSize = () => {
    const padding = 20;
    const { minW, minH, maxH } = getSizeBounds();
    const hostEl = constraintsRef.current ?? measureRef.current;
    const containerW = hostEl
      ? hostEl.clientWidth - padding * 2
      : Math.floor(window.innerWidth * 0.85);
    const containerH = hostEl
      ? hostEl.clientHeight - padding * 2
      : Math.floor(window.innerHeight * 0.9);
    return {
      width: Math.max(minW, Math.round(containerW * 0.7)),
      height: Math.max(minH, Math.min(maxH, Math.round(Math.min(containerH, window.innerHeight - 96) * 0.7))),
    };
  };

  useEffect(() => {
    if (isMobile) return;
    const el = measureRef.current;
    if (!el) return;

    const updateWidth = () => {
      setHostWidth(el.clientWidth);
    };

    const frameId = requestAnimationFrame(updateWidth);
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateWidth);
      observer.observe(el);
      return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
      };
    }

    window.addEventListener('resize', updateWidth);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', updateWidth);
    };
  }, [isMobile, contained]);

  useLayoutEffect(() => {
    resizeCleanupRef.current?.();
    resizeCleanupRef.current = null;
    if (isMobile) {
      setIsExpanded(false);
      setIsResizing(false);
      setIsAnimatingSize(false);
      setSize(null);
      return;
    }
    if (!node) return;
    setIsExpanded(false);
    setIsResizing(false);
    setIsAnimatingSize(false);
    setLastDragX(0);
    dragX.set(0);
    dragY.set(0);
    setSize(getDefaultSize());
  }, [node?.id, isMobile]);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!node || isMobile) return;
    const frameId = requestAnimationFrame(updateDragConstraints);
    window.addEventListener('resize', updateDragConstraints);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', updateDragConstraints);
    };
  }, [node?.id, size?.width, size?.height, isMobile]);

  useEffect(() => {
    if (node) closeButtonRef.current?.focus({ preventScroll: true });
  }, [node, isMobile]);

  const handleToggleExpand = () => {
    if (isMobile) return;
    setIsAnimatingSize(true);
    setLastDragX(0);

    const resetDuration = prefersReducedMotion ? 0 : 0.25;
    animate(dragX, 0, { duration: resetDuration, ease: OVERLAY_EASE });
    animate(dragY, 0, { duration: resetDuration, ease: OVERLAY_EASE });

    if (isExpanded) {
      setSize(getDefaultSize());
      setIsExpanded(false);
      return;
    }
    setSize(getFullContainerSize());
    setIsExpanded(true);
  };

  const handleResizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isMobile || !sectionRef.current) return;
    event.stopPropagation();
    event.preventDefault();

    resizeCleanupRef.current?.();

    const rect = sectionRef.current.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = rect.width;
    const startHeight = rect.height;
    const { minW, maxW, minH, maxH } = getSizeBounds();
    const previousUserSelect = document.body.style.userSelect;

    document.body.style.userSelect = 'none';
    setIsResizing(true);
    setIsAnimatingSize(false);
    setIsExpanded(false);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const nextWidth = Math.round(
        Math.min(maxW, Math.max(minW, startWidth + (moveEvent.clientX - startX))),
      );
      const nextHeight = Math.round(
        Math.min(maxH, Math.max(minH, startHeight + (moveEvent.clientY - startY))),
      );
      setSize({ width: nextWidth, height: nextHeight });
    };

    const cleanup = () => {
      document.body.style.userSelect = previousUserSelect;
      setIsResizing(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (resizeCleanupRef.current === cleanup) {
        resizeCleanupRef.current = null;
      }
    };

    resizeCleanupRef.current = cleanup;
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const statusStyle = status ? SERVICE_STATUS_STYLES[status] : null;
  const documents = node ? getServiceDocuments(node, categoryDocuments) : [];
  const fetchedAtLabel =
    node?.kind === 'service' ? formatFetchedAt(node.fetchedAt, i18n.language) : null;

  const fallbackViewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const containerW = hostWidth > 0 ? hostWidth : fallbackViewportW;
  const panelW = size?.width ?? Math.min(720, Math.max(380, containerW - 40));
  const enterOffsetX = Math.ceil((containerW + panelW) / 2) + 32;
  const exitOffsetX = Math.max(
    240,
    enterOffsetX + (lastDragX < 0 ? Math.ceil(-lastDragX) : -Math.floor(lastDragX)),
  );

  return (
    <>
      {!isMobile && (
        <div
          ref={measureRef}
          aria-hidden="true"
          className={
            contained
              ? 'pointer-events-none absolute inset-0'
              : 'pointer-events-none fixed inset-0'
          }
        />
      )}
      <AnimatePresence>
        {node && status && statusStyle && (
          <motion.div
            ref={constraintsRef}
            key={isMobile ? 'mobile-service-details' : 'desktop-service-details'}
            className={
              contained
                ? 'absolute inset-0 z-30 flex items-start justify-center overflow-clip rounded-3xl px-5 py-5'
                : 'fixed inset-0 z-50 flex items-end justify-center overflow-hidden md:items-start md:justify-center md:px-6 md:pt-10'
            }
            initial={isMobile ? { opacity: 0 } : false}
            animate={isMobile ? { opacity: 1 } : undefined}
            exit={
              isMobile
                ? {
                    opacity: 0,
                    pointerEvents: 'none',
                    transition: {
                      duration: prefersReducedMotion ? 0 : 0.18,
                      ease: OVERLAY_EASE,
                    },
                  }
                : {
                    pointerEvents: 'none',
                    transition: {
                      duration: prefersReducedMotion ? 0 : 0.5,
                      ease: SLIDE_EXIT_EASE,
                    },
                  }
            }
            transition={
              isMobile
                ? {
                    duration: prefersReducedMotion ? 0 : 0.18,
                    ease: OVERLAY_EASE,
                  }
                : undefined
            }
          >
            <motion.button
              type="button"
              aria-label={t('map.details.close')}
              onClick={onClose}
              initial={prefersReducedMotion || isMobile ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={
                prefersReducedMotion || isMobile
                  ? undefined
                  : {
                      opacity: 0,
                      pointerEvents: 'none',
                      transition: { duration: 0.42, delay: 0.04, ease: SLIDE_EXIT_EASE },
                    }
              }
              transition={{
                duration: prefersReducedMotion ? 0 : 0.32,
                ease: OVERLAY_EASE,
              }}
              className={`absolute inset-0 cursor-pointer bg-emerald-ink/20 backdrop-blur-[3px] ${
                contained ? 'rounded-3xl' : ''
              }`}
            />

            <motion.div
              key={isMobile ? 'mobile-slide-wrapper' : `desktop-slide-${node.id}`}
              initial={
                isMobile || prefersReducedMotion ? false : { x: enterOffsetX }
              }
              animate={isMobile ? undefined : { x: 0 }}
              exit={
                isMobile || prefersReducedMotion
                  ? undefined
                  : {
                      x: exitOffsetX,
                      pointerEvents: 'none',
                      transition: { duration: 0.5, ease: SLIDE_EXIT_EASE },
                    }
              }
              transition={
                isMobile
                  ? undefined
                  : prefersReducedMotion
                    ? { duration: 0 }
                    : { duration: 0.85, delay: 0.06, ease: SLIDE_ENTER_EASE }
              }
              style={!isMobile ? { willChange: 'transform' } : undefined}
              className={
                isMobile
                  ? 'relative z-10 flex w-full justify-center'
                  : `${contained ? 'sticky top-20' : 'relative'} z-10 max-w-full`
              }
            >
              <motion.section
                ref={sectionRef}
                key={isMobile ? 'mobile-panel' : `desktop-panel-${node.id}`}
                role="dialog"
                aria-modal="true"
                aria-labelledby="service-details-title"
                drag={isMobile ? 'y' : true}
                dragControls={dragControls}
                dragListener={false}
                dragConstraints={isMobile ? { top: 0 } : dragConstraints}
                dragElastic={isMobile ? { top: 0.08, bottom: 0 } : 0}
                dragMomentum={false}
                dragSnapToOrigin={isMobile}
                onDragEnd={
                  isMobile
                    ? (_event, info) => {
                        const shouldClose =
                          info.offset.y > MOBILE_SWIPE_CLOSE_OFFSET ||
                          (info.velocity.y > MOBILE_SWIPE_CLOSE_VELOCITY &&
                            info.offset.y > MOBILE_SWIPE_VELOCITY_MIN_OFFSET);
                        if (shouldClose) {
                          onClose();
                        }
                      }
                    : () => setLastDragX(dragX.get())
                }
                initial={
                  isMobile && !prefersReducedMotion
                    ? { y: '100%' }
                    : false
                }
                animate={isMobile ? { y: 0 } : undefined}
                exit={
                  isMobile && !prefersReducedMotion
                    ? { y: '100%' }
                    : undefined
                }
                transition={
                  isMobile
                    ? prefersReducedMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 360, damping: 34 }
                    : undefined
                }
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitFontSmoothing: 'antialiased',
                  ...(!isMobile ? { x: dragX, y: dragY } : {}),
                  ...(!isMobile && size
                    ? {
                        width: size.width,
                        height: size.height,
                        maxWidth: isExpanded ? '100%' : '85vw',
                        maxHeight: isExpanded ? 'calc(100dvh - 96px)' : 'calc(100dvh - 110px)',
                      }
                    : {}),
                }}
                className={
                  isMobile
                    ? 'relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-3xl border-x border-t border-teal-ink/15 bg-surface text-foreground shadow-[0_-8px_32px_color-mix(in_srgb,var(--emerald-ink)_12%,transparent)]'
                    : `relative z-10 flex w-full flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface text-foreground shadow-[0_8px_24px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent),0_24px_60px_-16px_color-mix(in_srgb,var(--emerald-ink)_18%,transparent)] ${
                        size ? '' : 'h-[min(72dvh,calc(100%-40px))] w-[min(720px,85vw)] max-h-[calc(100dvh-110px)]'
                      } ${
                        isAnimatingSize && !isResizing && !prefersReducedMotion
                          ? 'transition-[width,height] duration-300 ease-out'
                          : ''
                      }`
                }
              >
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

            <header
              onPointerDown={(event) => {
                if (!isMobile) updateDragConstraints();
                dragControls.start(event);
              }}
              style={{ touchAction: 'none' }}
              className={`flex shrink-0 select-none items-center justify-between gap-3 border-b border-teal-ink/10 bg-surface px-5 py-4 sm:px-6 ${
                !isMobile ? 'cursor-grab active:cursor-grabbing' : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-ink/15 bg-background/25 text-teal-ink">
                  <node.icon size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground/55">
                    {categoryTitle}
                  </p>
                  <p className="mt-0.5 text-[13px] font-semibold text-emerald-ink">
                    {t('map.details.title')}
                  </p>
                </div>
              </div>

              {!isMobile && (
                <GripHorizontal
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  aria-hidden="true"
                  className="hidden shrink-0 text-teal-ink/30 sm:block"
                />
              )}

              <div className="flex shrink-0 items-center gap-2">
                {!isMobile && (
                  <button
                    type="button"
                    aria-label={
                      isExpanded
                        ? t('map.details.restoreWindow')
                        : t('map.details.expandWindow')
                    }
                    aria-pressed={isExpanded}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={handleToggleExpand}
                    className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-teal-ink transition-all duration-150 hover:border-teal-ink/30 hover:bg-background-soft hover:text-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    {isExpanded ? (
                      <Minimize2 size={15} {...ICON_STROKE} aria-hidden="true" />
                    ) : (
                      <Maximize2 size={15} {...ICON_STROKE} aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label={t('map.details.close')}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onClose}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-teal-ink transition-all duration-150 hover:border-teal-ink/30 hover:bg-background-soft hover:text-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink md:h-9 md:w-9"
                >
                  <X size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              className={`min-h-0 flex-1 overflow-y-auto scrollbar-ink bg-surface ${
                isExpanded ? 'px-5 py-5 sm:px-8 sm:py-6' : 'px-5 py-5 sm:px-6 sm:py-6'
              }`}
            >
              <div className="w-full max-w-none">
                {node.kind === 'service' && (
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
                )}

                <h2
                  id="service-details-title"
                  className={`${
                    node.kind === 'service' ? 'mt-3.5' : ''
                  } text-xl font-bold leading-snug tracking-[-0.02em] text-emerald-ink text-balance sm:text-2xl`}
                >
                  <HighlightedText text={node.title} words={highlightWords} />
                </h2>

                {node.details && (
                  <p className="mt-3 text-[15px] font-normal leading-relaxed text-foreground/80">
                    <HighlightedText text={node.details} words={highlightWords} />
                  </p>
                )}

                {node.kind === 'service' && isLoadingDetails && (
                  <div
                    aria-live="polite"
                    aria-busy="true"
                    className="mt-6 space-y-3 rounded-2xl border border-teal-ink/15 bg-background-soft p-4"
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
                    className="mt-6 rounded-2xl border border-teal-ink/15 bg-amber-soft/40 p-4"
                  >
                    <p className="text-sm font-semibold text-emerald-ink">
                      {t('map.details.loadError')}
                    </p>
                    <p className="mt-1 text-xs font-normal text-foreground/75">
                      {detailsError}
                    </p>
                    {onRetryDetails && (
                      <button
                        type="button"
                        onClick={onRetryDetails}
                        className="mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-teal-ink/20 bg-surface px-3.5 py-1.5 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                      >
                        <RotateCcw size={14} {...ICON_STROKE} aria-hidden="true" />
                        {t('map.details.retry')}
                      </button>
                    )}
                  </div>
                )}

                {node.onlineLinks && node.onlineLinks.length > 0 && (
                  <div className="mt-6 space-y-2.5">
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
                  <div className="mt-6 rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                        <FileText size={ICON_SIZE.sm} {...ICON_STROKE} className="text-teal-ink" aria-hidden="true" />
                        {t('map.details.documents')}
                      </h3>
                      <span className="rounded-full border border-teal-ink/15 bg-surface px-2.5 py-0.5 text-xs font-semibold tabular-nums text-teal-ink">
                        {documents.length}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {documents.map((document) => (
                        <li
                          key={document}
                          className="flex items-start gap-2.5 text-sm font-normal leading-relaxed text-foreground/80"
                        >
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-ink/50"
                            aria-hidden="true"
                          />
                          <span><HighlightedText text={document} words={highlightWords} /></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {node.extraSections && node.extraSections.length > 0 && (
                  <div className="mt-6 space-y-4 border-t border-teal-ink/10 pt-5">
                    {node.extraSections.map((section) => (
                      <div key={section.title}>
                        <h3 className="text-xs font-semibold tracking-[0.02em] text-emerald-ink">
                          <HighlightedText text={section.title} words={highlightWords} />
                        </h3>
                        <p className="mt-1.5 text-sm font-normal leading-relaxed text-foreground/75">
                          <HighlightedText text={section.content} words={highlightWords} />
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {node.intentExamples && node.intentExamples.length > 0 && (
                  <div className="mt-6 border-t border-teal-ink/10 pt-5">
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
                  <p className="mt-6 border-t border-teal-ink/10 pt-4 text-xs font-medium text-foreground/55">
                    {t('map.details.dataAsOf', { date: fetchedAtLabel })}
                  </p>
                )}
              </div>
            </div>

            {node.kind === 'service' && (
              <footer className="sticky bottom-0 z-10 shrink-0 border-t border-teal-ink/10 bg-surface px-6 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-4">
                {!isAuthenticated ? (
                  <Link
                    to="/login"
                    className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-center text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                  >
                    <LogIn size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" className="shrink-0" />
                    <span>{t('map.details.loginToSaveProgress')}</span>
                  </Link>
                ) : (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {status === 'pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onChangeStepStatus(node, 'in_progress')}
                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                        >
                          <Play size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                          <span>{t('map.details.startWorking')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeStepStatus(node, 'completed')}
                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-5 py-2.5 text-sm font-semibold text-emerald-ink transition-all duration-150 hover:bg-background/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                        >
                          <Check size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                          <span>{t('map.details.markCompleted')}</span>
                        </button>
                      </>
                    )}
                    {status === 'in_progress' && (
                      <>
                        <Link                          to={cabinetLink}                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"                        >                          <ArrowRight size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />                          <span>{t('map.details.openInCabinet')}</span>                        </Link>
                        <button
                          type="button"
                          onClick={() => onChangeStepStatus(node, 'not_started')}
                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-background-soft px-5 py-2.5 text-sm font-semibold text-foreground/80 transition-all duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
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
                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-background/25 px-5 py-2.5 text-sm font-semibold text-emerald-ink transition-all duration-150 hover:bg-background/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                        >
                          <Play size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                          <span>{t('map.details.moveToInProgress')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onChangeStepStatus(node, 'not_started')}
                          className="flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-background-soft px-5 py-2.5 text-sm font-semibold text-foreground/80 transition-all duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                        >
                          <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                          <span>{t('map.details.markNotCompleted')}</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </footer>
            )}

            {!isMobile && (
              <div
                role="separator"
                aria-label={t('map.details.resizeWindow')}
                onPointerDown={handleResizePointerDown}
                style={{ touchAction: 'none' }}
                className="absolute bottom-1 right-1 z-20 flex h-6 w-6 cursor-nwse-resize items-end justify-end p-1 text-teal-ink/35 transition-colors hover:text-teal-ink"
              >
                <svg
                  viewBox="0 0 12 12"
                  className="h-3.5 w-3.5"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M11 3L3 11M11 7L7 11"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              )}
              </motion.section>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
