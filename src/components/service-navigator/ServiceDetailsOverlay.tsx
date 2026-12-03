'use client';

import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
} from 'framer-motion';
import { Check, ExternalLink, FileText, Maximize2, Minimize2, X } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { ServiceNode, ServiceStatus } from './serviceData';
import { getServiceDocuments, SERVICE_STATUS_STYLES } from './servicePresentation';

interface ServiceDetailsOverlayProps {
  categoryTitle: string;
  categoryDocuments?: readonly string[];
  contained?: boolean;
  isMobile: boolean;
  node: ServiceNode | null;
  status: ServiceStatus | null;
  onClose: () => void;
  onToggleCompleted: (node: ServiceNode) => void;
}

export function ServiceDetailsOverlay({
  categoryTitle,
  categoryDocuments,
  contained = false,
  isMobile,
  node,
  status,
  onClose,
  onToggleCompleted,
}: ServiceDetailsOverlayProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const constraintsRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const dragControls = useDragControls();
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
    return {
      minW: 380,
      maxW: Math.max(380, Math.min(viewportMaxW, containerW)),
      minH: 400,
      maxH: Math.max(400, Math.min(viewportMaxH, containerH)),
    };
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
    const containerW = constraintsRef.current
      ? constraintsRef.current.clientWidth - padding
      : Math.floor(window.innerWidth * 0.85);
    const containerH = constraintsRef.current
      ? constraintsRef.current.clientHeight - padding
      : Math.floor(window.innerHeight * 0.9);
    const viewportMaxH = Math.floor(window.innerHeight * 0.86);
    return {
      width: Math.max(380, containerW),
      height: Math.max(400, Math.min(containerH, viewportMaxH)),
    };
  };

  useLayoutEffect(() => {
    setIsExpanded(false);
    setIsResizing(false);
    setIsAnimatingSize(false);
    if (!node || isMobile) {
      setSize(null);
      return;
    }
    setSize(getDefaultSize());
  }, [node?.id, isMobile]);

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

    const rect = sectionRef.current.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const startWidth = rect.width;
    const startHeight = rect.height;
    const { minW, maxW, minH, maxH } = getSizeBounds();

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

    const onPointerUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  return (
    <AnimatePresence>
      {node && status && (
        <motion.div
          ref={constraintsRef}
          key={isMobile ? 'mobile-service-details' : 'desktop-service-details'}
          className={
            contained
              ? 'absolute inset-0 z-30 flex items-start justify-center overflow-hidden px-6 pt-6 pb-6'
              : 'fixed inset-0 z-50 flex items-end justify-center overflow-hidden md:items-start md:justify-center md:px-6 md:pt-10'
          }
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            pointerEvents: 'none',
            transition: {
              duration: prefersReducedMotion ? 0 : isMobile ? 0.18 : 0.22,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
          transition={{
            duration: prefersReducedMotion ? 0 : isMobile ? 0.18 : 0.6,
            ease: [0.22, 1, 0.36, 1],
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
                    transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
                  }
            }
            transition={{
              duration: prefersReducedMotion ? 0 : 0.6,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute inset-0 bg-black/20 backdrop-blur-[2px] md:rounded-xl md:bg-black/30"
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
                      transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
                    }
            }
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : isMobile
                  ? { type: 'spring', stiffness: 340, damping: 34 }
                  : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
            }
            style={{
              backfaceVisibility: 'hidden',
              WebkitFontSmoothing: 'antialiased',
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
                ? 'relative z-10 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-lg border border-black bg-white text-black'
                : `relative z-10 flex w-full flex-col overflow-hidden rounded-lg border border-black bg-white text-black shadow-xl ${
                    size ? '' : 'h-[min(80vh,calc(100%-48px))] max-w-[min(720px,85vw)]'
                  } ${
                    isAnimatingSize && !isResizing && !prefersReducedMotion
                      ? 'transition-[width,height] duration-300 ease-out'
                      : ''
                  }`
            }
          >
            {isMobile && (
              <div className="flex justify-center pt-3" aria-hidden="true">
                <span className="h-1 w-10 rounded-full bg-black" />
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
              className={`flex items-start justify-between gap-4 border-b border-black px-5 py-4 sm:px-6 ${
                !isMobile ? 'cursor-grab select-none active:cursor-grabbing' : ''
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-black bg-white text-black">
                  <node.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold uppercase tracking-[0.16em] text-black">
                    {categoryTitle}
                  </p>
                  <p className="mt-1 text-sm text-black">Service details</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {!isMobile && (
                  <button
                    type="button"
                    aria-label={isExpanded ? 'Restore window size' : 'Expand window size'}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={handleToggleExpand}
                    className="shrink-0 rounded-lg border border-black bg-white p-2 text-black transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                  >
                    {isExpanded ? (
                      <Minimize2 className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                )}
                <button
                  ref={closeButtonRef}
                  type="button"
                  aria-label="Close service details"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={onClose}
                  className="shrink-0 rounded-lg border border-black bg-white p-2 text-black transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {node.kind === 'service' && (
                <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${SERVICE_STATUS_STYLES[status].badge}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${SERVICE_STATUS_STYLES[status].icon.split(' ')[0]}`} />
                  {SERVICE_STATUS_STYLES[status].label}
                </span>
              )}
              <h2 id="service-details-title" className={`${node.kind === 'service' ? 'mt-4' : ''} text-xl font-semibold leading-tight tracking-[-0.03em] text-black`}>
                {node.title}
              </h2>
              {node.details && (
                <p className="mt-3 text-base leading-relaxed text-black">{node.details}</p>
              )}

              {node.onlineLinks && node.onlineLinks.length > 0 && (
                <div className="mt-5 space-y-2">
                  {node.onlineLinks.map((link) => (
                    <a
                      key={link.uri}
                      href={link.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-black bg-black px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                    >
                      <span className="truncate">{link.title}</span>
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}

              {getServiceDocuments(node, categoryDocuments).length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-black">
                    <FileText className="h-4 w-4 text-black" aria-hidden="true" />
                    Erforderliche Unterlagen
                  </h3>
                  <ul className="space-y-2.5">
                    {getServiceDocuments(node, categoryDocuments).map((document) => (
                      <li key={document} className="flex items-start gap-2.5 text-sm leading-relaxed text-black">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-black" aria-hidden="true" />
                        {document}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {node.extraSections && node.extraSections.length > 0 && (
                <div className="mt-6 space-y-4 border-t border-neutral-200 pt-5">
                  {node.extraSections.map((section) => (
                    <div key={section.title}>
                      <h3 className="text-sm font-semibold text-black">{section.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-neutral-800">{section.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {node.intentExamples && node.intentExamples.length > 0 && (
                <div className="mt-6">
                  <h3 className="mb-2.5 text-sm font-semibold text-black">Typische Fragen</h3>
                  <ul className="space-y-2">
                    {node.intentExamples.map((example) => (
                      <li key={example} className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-black">
                        „{example}“
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {node.kind === 'service' && (
              <footer className="border-t border-black px-5 py-4 sm:px-6">
                <button
                  type="button"
                  onClick={() => onToggleCompleted(node)}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                    status === 'completed'
                      ? 'border border-black bg-white text-emerald-700 hover:bg-emerald-50'
                      : 'border border-black bg-white text-sky-700 hover:bg-sky-50'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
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
                className="absolute bottom-0 right-0 z-20 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 text-neutral-400 transition-colors hover:text-black"
              >
                <svg
                  viewBox="0 0 12 12"
                  className="h-3 w-3"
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
      )}
    </AnimatePresence>
  );
}
