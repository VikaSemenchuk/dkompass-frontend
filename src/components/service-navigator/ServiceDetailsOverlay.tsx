'use client';

import {
  animate,
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import {
  Check,
  ExternalLink,
  FileText,
  GripHorizontal,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { ServiceNode, ServiceStatus } from './serviceData';
import {
  getServiceDocuments,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';

interface ServiceDetailsOverlayProps {
  categoryTitle: string;
  categoryDocuments?: readonly string[];
  contained?: boolean;
  isMobile: boolean;
  node: ServiceNode | null;
  status: ServiceStatus | null;
  isLoadingDetails?: boolean;
  detailsError?: string | null;
  onRetryDetails?: () => void;
  onClose: () => void;
  onToggleCompleted: (node: ServiceNode) => void;
}

function formatFetchedAt(value?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(date);
}

const OVERLAY_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ServiceDetailsOverlay({
  categoryTitle,
  categoryDocuments,
  contained = false,
  isMobile,
  node,
  status,
  isLoadingDetails = false,
  detailsError = null,
  onRetryDetails,
  onClose,
  onToggleCompleted,
}: ServiceDetailsOverlayProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const constraintsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const dragControls = useDragControls();
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const prefersReducedMotion = useReducedMotion();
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

  const updateDragConstraints = () => {
    if (isMobile || !constraintsRef.current || !sectionRef.current) return;
    const containerRect = constraintsRef.current.getBoundingClientRect();
    const panelWidth = size?.width ?? sectionRef.current.offsetWidth;
    const panelHeight = size?.height ?? sectionRef.current.offsetHeight;
    const padding = 24;

    const horizontalTravel = Math.max(
      0,
      (containerRect.width - panelWidth) / 2 - padding,
    );
    const restingTop = containerRect.top + padding;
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
    const viewportMaxW = Math.floor(window.innerWidth * 0.85);
    const viewportMaxH = Math.floor(window.innerHeight * 0.9);
    const containerW = constraintsRef.current
      ? constraintsRef.current.clientWidth - 48
      : viewportMaxW;
    const containerH = constraintsRef.current
      ? constraintsRef.current.clientHeight - 48
      : viewportMaxH;
    const minW = Math.min(380, Math.max(280, containerW));
    const maxW = Math.max(minW, Math.min(viewportMaxW, containerW));
    const minH = Math.min(360, Math.max(240, containerH));
    const maxH = Math.max(minH, Math.min(viewportMaxH, containerH));
    return { minW, maxW, minH, maxH };
  };

  const getDefaultSize = () => {
    const { minW, maxW, minH, maxH } = getSizeBounds();
    return {
      width: Math.max(minW, Math.min(720, maxW)),
      height: Math.max(minH, Math.min(Math.floor(window.innerHeight * 0.8), maxH)),
    };
  };

  const getFullContainerSize = () => {
    const padding = 48;
    const { minW, minH } = getSizeBounds();
    const containerW = constraintsRef.current
      ? constraintsRef.current.clientWidth - padding
      : Math.floor(window.innerWidth * 0.85);
    const containerH = constraintsRef.current
      ? constraintsRef.current.clientHeight - padding
      : Math.floor(window.innerHeight * 0.9);
    const viewportMaxH = Math.floor(window.innerHeight * 0.86);
    return {
      width: Math.max(minW, containerW),
      height: Math.max(minH, Math.min(containerH, viewportMaxH)),
    };
  };

  useLayoutEffect(() => {
    resizeCleanupRef.current?.();
    resizeCleanupRef.current = null;
    setIsExpanded(false);
    setIsResizing(false);
    setIsAnimatingSize(false);
    dragY.set(0);
    if (!node || isMobile) {
      setSize(null);
      return;
    }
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
    if (node) closeButtonRef.current?.focus();
  }, [node, isMobile]);

  const handleToggleExpand = () => {
    if (isMobile) return;
    setIsAnimatingSize(true);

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
    node?.kind === 'service' ? formatFetchedAt(node.fetchedAt) : null;
  const statusDotClass =
    status === 'completed'
      ? 'bg-teal-ink'
      : status === 'in_progress'
        ? 'bg-background'
        : (statusStyle?.dot ?? 'bg-surface');

  return (
    <AnimatePresence>
      {node && status && statusStyle && (
        <motion.div
          ref={constraintsRef}
          key={isMobile ? 'mobile-service-details' : 'desktop-service-details'}
          className={
            contained
              ? 'absolute inset-0 z-30 flex items-start justify-center overflow-hidden rounded-[calc(var(--radius-card-lg)-2px)] px-6 py-6'
              : 'fixed inset-0 z-50 flex items-end justify-center overflow-hidden md:items-start md:justify-center md:px-6 md:pt-10'
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: {
              duration: prefersReducedMotion ? 0 : isMobile ? 0.18 : 0.22,
              ease: OVERLAY_EASE,
            },
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : isMobile ? 0.18 : 0.4,
            ease: OVERLAY_EASE,
          }}
        >
          <motion.button
            type="button"
            aria-label="Close service details"
            onClick={onClose}
            initial={prefersReducedMotion || isMobile ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={
              prefersReducedMotion || isMobile
                ? undefined
                : {
                    opacity: 0,
                    pointerEvents: 'none',
                    transition: { duration: 0.22, ease: OVERLAY_EASE },
                  }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.4,
              ease: OVERLAY_EASE,
            }}
            className={`absolute inset-0 cursor-pointer bg-emerald-ink/35 backdrop-blur-[2px] ${
              contained ? 'rounded-[calc(var(--radius-card-lg)-2px)]' : ''
            }`}
          />

          <motion.section
            ref={sectionRef}
            key={isMobile ? 'mobile-panel' : `desktop-panel-${node.id}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="service-details-title"
            drag={!isMobile}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={dragConstraints}
            dragElastic={0}
            dragMomentum={false}
            initial={
              prefersReducedMotion
                ? false
                : isMobile
                  ? { y: '100%' }
                  : { x: 120, opacity: 0 }
            }
            animate={isMobile ? { y: 0 } : { x: 0, opacity: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : isMobile
                  ? { y: '100%' }
                  : {
                      x: 80,
                      opacity: 0,
                      pointerEvents: 'none',
                      transition: { duration: 0.24, ease: OVERLAY_EASE },
                    }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : isMobile
                  ? { type: 'spring', stiffness: 360, damping: 34 }
                  : { duration: 0.55, ease: OVERLAY_EASE }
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
                    maxHeight: isExpanded ? '100%' : '90vh',
                  }
                : {}),
            }}
            className={
              isMobile
                ? 'relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[var(--radius-card-lg)] border-x-2 border-t-2 border-teal-ink bg-surface text-foreground shadow-[0_-6px_0_var(--teal-ink)]'
                : `relative z-10 flex w-full flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-teal-ink bg-surface text-foreground shadow-ink-lg ${
                    size ? '' : 'h-[min(80vh,calc(100%-48px))] max-w-[min(720px,85vw)]'
                  } ${
                    isAnimatingSize && !isResizing && !prefersReducedMotion
                      ? 'transition-[width,height] duration-300 ease-out'
                      : ''
                  }`
            }
          >
            {isMobile && (
              <div className="flex justify-center bg-background-soft pt-3" aria-hidden="true">
                <span className="h-1.5 w-12 rounded-full bg-teal-ink" />
              </div>
            )}

            <header
              onPointerDown={
                !isMobile
                  ? (event) => {
                      updateDragConstraints();
                      dragControls.start(event);
                    }
                  : undefined
              }
              style={!isMobile ? { touchAction: 'none' } : undefined}
              className={`flex items-center justify-between gap-3 border-b-2 border-teal-ink bg-background-soft px-5 py-3.5 sm:px-6 ${
                !isMobile ? 'cursor-grab select-none active:cursor-grabbing' : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-teal-ink bg-surface text-teal-ink shadow-ink-sm">
                  <node.icon size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold uppercase tracking-[0.16em] text-teal-ink">
                    {categoryTitle}
                  </p>
                  <p className="font-script-brutal mt-0.5 text-xl leading-none text-emerald-ink">
                    Service details
                  </p>
                </div>
              </div>

              {!isMobile && (
                <GripHorizontal
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  aria-hidden="true"
                  className="hidden shrink-0 text-teal-ink/50 sm:block"
                />
              )}

              <div className="flex shrink-0 items-center gap-2">
                {!isMobile && (
                  <button
                    type="button"
                    aria-label={isExpanded ? 'Restore window size' : 'Expand window size'}
                    aria-pressed={isExpanded}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={handleToggleExpand}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-teal-ink bg-surface text-teal-ink press-ink-sm focus-ink hover:bg-acid-yellow hover:text-emerald-ink"
                  >
                    {isExpanded ? (
                      <Minimize2 size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    ) : (
                      <Maximize2 size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close service details"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onClose}
                  className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border-2 border-teal-ink bg-surface text-teal-ink press-ink-sm focus-ink hover:bg-peach hover:text-emerald-ink md:h-10 md:w-10"
                >
                  <X size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto scrollbar-ink bg-surface px-5 py-5 sm:px-6 sm:py-6">
              <div className="max-w-[66ch]">
                {node.kind === 'service' && (
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border-2 px-3 py-1 text-xs font-extrabold uppercase tracking-[0.08em] ${statusStyle.chip}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full border border-teal-ink ${statusDotClass} ${
                        status === 'in_progress' && !prefersReducedMotion ? 'animate-pulse' : ''
                      }`}
                    />
                    {statusStyle.label}
                  </span>
                )}

                <h2
                  id="service-details-title"
                  className={`${
                    node.kind === 'service' ? 'mt-4' : ''
                  } font-display-brutal text-xl uppercase leading-[1.08] tracking-[-0.01em] text-teal-ink [text-wrap:balance] sm:text-2xl`}
                >
                  {node.title}
                </h2>

                {node.details && (
                  <p className="mt-3.5 text-[15px] font-semibold leading-[1.65] text-foreground sm:text-base">
                    {node.details}
                  </p>
                )}

                {node.kind === 'service' && isLoadingDetails && (
                  <div
                    aria-live="polite"
                    aria-busy="true"
                    className="mt-6 space-y-3 rounded-[var(--radius-drawer)] border-2 border-dashed border-teal-ink/50 bg-background-soft p-4"
                  >
                    <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-teal-ink">
                      Details & Unterlagen werden geladen…
                    </p>
                    <div className="h-4 w-3/4 animate-pulse rounded-full bg-teal-ink/15" />
                    <div className="h-4 w-1/2 animate-pulse rounded-full bg-teal-ink/15" />
                  </div>
                )}

                {node.kind === 'service' && detailsError && !isLoadingDetails && (
                  <div
                    role="alert"
                    className="mt-6 rounded-[var(--radius-drawer)] border-2 border-teal-ink bg-amber-soft p-4"
                  >
                    <p className="text-sm font-extrabold text-emerald-ink">
                      Vollständige Details konnten nicht geladen werden.
                    </p>
                    <p className="mt-1 text-xs font-semibold text-foreground">
                      {detailsError}
                    </p>
                    {onRetryDetails && (
                      <button
                        type="button"
                        onClick={onRetryDetails}
                        className="mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border-2 border-teal-ink bg-surface px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-[0.06em] text-emerald-ink press-ink-sm focus-ink hover:bg-acid-yellow"
                      >
                        <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                        Erneut laden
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
                        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border-2 border-teal-ink bg-sky-pill px-4 py-3 text-sm font-extrabold text-emerald-ink press-ink-sm focus-ink hover:bg-acid-yellow"
                      >
                        <span className="truncate">{link.title}</span>
                        <ExternalLink
                          size={ICON_SIZE.md}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      </a>
                    ))}
                  </div>
                )}

                {documents.length > 0 && (
                  <div className="mt-6 rounded-[var(--radius-drawer)] border-2 border-teal-ink bg-background-soft p-4 sm:p-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.14em] text-teal-ink">
                        <FileText size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                        Erforderliche Unterlagen
                      </h3>
                      <span className="rounded-full border-[1.5px] border-teal-ink bg-surface px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-emerald-ink">
                        {documents.length}
                      </span>
                    </div>
                    <ul className="space-y-2.5">
                      {documents.map((document) => (
                        <li
                          key={document}
                          className="flex items-start gap-2.5 text-sm font-semibold leading-relaxed text-foreground"
                        >
                          <span
                            className="mt-2 h-2 w-2 shrink-0 rounded-full border-[1.5px] border-teal-ink bg-background"
                            aria-hidden="true"
                          />
                          <span>{document}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {node.extraSections && node.extraSections.length > 0 && (
                  <div className="mt-6 space-y-4 border-t-2 border-teal-ink/20 pt-5">
                    {node.extraSections.map((section) => (
                      <div key={section.title}>
                        <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-teal-ink">
                          {section.title}
                        </h3>
                        <p className="mt-1.5 text-sm font-semibold leading-relaxed text-foreground">
                          {section.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {node.intentExamples && node.intentExamples.length > 0 && (
                  <div className="mt-6 border-t-2 border-teal-ink/20 pt-5">
                    <h3 className="mb-3 text-xs font-extrabold uppercase tracking-[0.14em] text-teal-ink">
                      Typische Fragen
                    </h3>
                    <ul className="space-y-2.5">
                      {node.intentExamples.map((example) => (
                        <li
                          key={example}
                          className="rounded-xl border-[1.5px] border-teal-ink border-l-4 bg-background-soft px-3.5 py-2.5 text-sm font-semibold leading-snug text-emerald-ink"
                        >
                          „{example}“
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {fetchedAtLabel && (
                  <p className="mt-6 border-t-2 border-teal-ink/15 pt-4 text-xs font-semibold text-teal-ink">
                    Datenstand: {fetchedAtLabel}
                  </p>
                )}
              </div>
            </div>

            {node.kind === 'service' && (
              <footer className="shrink-0 border-t-2 border-teal-ink bg-background-soft px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-4">
                <button
                  type="button"
                  onClick={() => onToggleCompleted(node)}
                  className={`flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-teal-ink px-5 py-3 text-sm font-extrabold uppercase tracking-[0.06em] press-ink focus-ink ${
                    status === 'completed'
                      ? 'bg-surface text-teal-ink hover:bg-peach hover:text-emerald-ink'
                      : 'bg-background text-emerald-ink hover:bg-acid-yellow'
                  }`}
                >
                  {status === 'completed' ? (
                    <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                  ) : (
                    <Check size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                  )}
                  {status === 'completed' ? 'Mark as not completed' : 'Mark as completed'}
                </button>
              </footer>
            )}

            {!isMobile && (
              <div
                role="separator"
                aria-label="Resize service details window"
                onPointerDown={handleResizePointerDown}
                style={{ touchAction: 'none' }}
                className="absolute bottom-0 right-0 z-20 flex h-7 w-7 cursor-nwse-resize items-end justify-end p-1.5 text-teal-ink/60 transition-colors hover:text-emerald-ink"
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
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
