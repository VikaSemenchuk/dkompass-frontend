'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
} from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceCategory, ServiceNode } from './serviceData';

const COLLAPSED_WIDTH = 72;
const SIDEBAR_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MQ_2XL = '(min-width: 1536px)';
const MQ_LG = '(min-width: 1024px)';

function subscribeSidebarWidth(onChange: () => void) {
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

function getExpandedSidebarWidthSnapshot(): number {
  if (typeof window === 'undefined') return 288;
  if (window.matchMedia(MQ_2XL).matches) return 304;
  if (window.matchMedia(MQ_LG).matches) return 288;
  return 272;
}

function getExpandedSidebarWidthServerSnapshot(): number {
  return 288;
}

function useExpandedSidebarWidth(): number {
  return useSyncExternalStore(
    subscribeSidebarWidth,
    getExpandedSidebarWidthSnapshot,
    getExpandedSidebarWidthServerSnapshot,
  );
}

export interface DesktopSidebarProps {
  categories: readonly ServiceCategory[];
  selectedCategoryId: string | null;
  selectedSubcategoryId: string | null;
  isHomeActive: boolean;
  overallCompleted: number;
  totalServiceCount: number;
  isPinned: boolean;
  onTogglePin: () => void;
  onSelectHome: () => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectSubcategory: (subcategoryId: string) => void;
  getCategoryCompleteCount: (categoryId: string) => number;
  getSubcategoryCompleteCount: (nodes: readonly ServiceNode[]) => number;
}

const RING_RADIUS = 16.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const TREE_PAD = 4;
const TREE_ROW_HEIGHT = 36;
const TREE_ROW_GAP = 2;
const TREE_INDENT = 38;
const TREE_TRUNK_X = 22;
const TREE_END_X = 34;
const TREE_RADIUS = 9;
const TREE_DRAW_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

interface SubcategoryBranchedTreeProps {
  subcategories: ServiceCategory['subcategories'];
  selectedSubcategoryId: string | null;
  expandedWidth: number;
  prefersReducedMotion: boolean;
  onSelectSubcategory: (subcategoryId: string) => void;
  getSubcategoryCompleteCount: (nodes: readonly ServiceNode[]) => number;
}

function SubcategoryBranchedTree({
  subcategories,
  selectedSubcategoryId,
  expandedWidth,
  prefersReducedMotion,
  onSelectSubcategory,
  getSubcategoryCompleteCount,
}: SubcategoryBranchedTreeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [measured, setMeasured] = useState<{
    height: number;
    centers: number[];
  } | null>(null);

  useEffect(() => {
    const containerEl = containerRef.current;
    const listEl = listRef.current;
    if (!containerEl || !listEl) return;

    const measure = () => {
      const nextCenters = Array.from(listEl.children).map((el) => {
        const li = el as HTMLElement;
        return li.offsetTop + li.offsetHeight / 2;
      });
      const nextHeight = containerEl.offsetHeight;
      setMeasured((prev) => {
        if (
          prev &&
          prev.height === nextHeight &&
          prev.centers.length === nextCenters.length &&
          prev.centers.every((val, idx) => val === nextCenters[idx])
        ) {
          return prev;
        }
        return { height: nextHeight, centers: nextCenters };
      });
    };

    const frameId = requestAnimationFrame(measure);
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(listEl);
      return () => {
        cancelAnimationFrame(frameId);
        observer.disconnect();
      };
    }

    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', measure);
    };
  }, [subcategories, expandedWidth]);

  const hasExactMeasure =
    measured !== null && measured.centers.length === subcategories.length;

  const centers = hasExactMeasure
    ? measured.centers
    : subcategories.map(
        (_, k) =>
          TREE_PAD + k * (TREE_ROW_HEIGHT + TREE_ROW_GAP) + TREE_ROW_HEIGHT / 2,
      );

  const bodyHeight = hasExactMeasure
    ? measured.height
    : TREE_PAD * 2 +
      subcategories.length * TREE_ROW_HEIGHT +
      Math.max(0, subcategories.length - 1) * TREE_ROW_GAP;

  const lastIndex = subcategories.length - 1;
  const lastY = centers[lastIndex] ?? 0;
  const lastR = Math.min(TREE_RADIUS, Math.max(4, lastY - 2));
  const trunkPath =
    subcategories.length > 0
      ? `M ${TREE_TRUNK_X} 0 V ${Math.max(0, lastY - lastR)}`
      : '';

  const branchPath = (k: number) => {
    const y = centers[k];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return `M ${TREE_TRUNK_X} ${y - r} A ${r} ${r} 0 0 0 ${TREE_TRUNK_X + r} ${y} H ${TREE_END_X}`;
  };

  const reachPath = (k: number) => {
    const y = centers[k];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return `M ${TREE_TRUNK_X} 0 V ${y - r} A ${r} ${r} 0 0 0 ${TREE_TRUNK_X + r} ${y} H ${TREE_END_X}`;
  };

  const reachLength = (k: number) => {
    const y = centers[k];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return y - r + (Math.PI * r) / 2 + (TREE_END_X - TREE_TRUNK_X - r);
  };

  return (
    <div style={{ width: expandedWidth - 26 }} className="overflow-hidden">
      <div ref={containerRef} className="relative mb-1.5 mt-1 pl-[38px]">
        <svg
          className="pointer-events-none absolute left-0 top-0"
          width={TREE_INDENT}
          height={bodyHeight}
          viewBox={`0 0 ${TREE_INDENT} ${bodyHeight}`}
          aria-hidden="true"
        >
          {trunkPath && (
            <path
              d={trunkPath}
              fill="none"
              stroke="color-mix(in srgb, var(--teal-ink) 18%, transparent)"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {subcategories.map((subcategory, k) => (
            <path
              key={`base-${subcategory.id}`}
              d={branchPath(k)}
              fill="none"
              stroke="color-mix(in srgb, var(--teal-ink) 18%, transparent)"
              strokeWidth={1.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {subcategories.map((subcategory, k) => {
            const isActive = selectedSubcategoryId === subcategory.id;
            const len = reachLength(k);
            return (
              <path
                key={`reach-${subcategory.id}`}
                d={reachPath(k)}
                fill="none"
                stroke="var(--teal-ink)"
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  strokeDasharray: `${len} ${len + 4}`,
                  strokeDashoffset: isActive ? 0 : len + 2,
                  transition: prefersReducedMotion
                    ? 'none'
                    : `stroke-dashoffset 400ms ${TREE_DRAW_EASE}`,
                }}
              />
            );
          })}
        </svg>

        <ul ref={listRef} className="flex flex-col gap-0.5 py-1">
          {subcategories.map((subcategory) => {
            const activeSub = selectedSubcategoryId === subcategory.id;
            const completedCount = getSubcategoryCompleteCount(
              subcategory.nodes,
            );
            const isSubDone =
              subcategory.serviceCount > 0 &&
              completedCount === subcategory.serviceCount;
            const dotClass = isSubDone
              ? 'bg-teal-ink'
              : completedCount > 0 || activeSub
                ? 'bg-peach'
                : 'bg-teal-ink/25';

            return (
              <li key={subcategory.id} className="relative">
                <button
                  type="button"
                  onClick={() => onSelectSubcategory(subcategory.id)}
                  aria-pressed={activeSub}
                  className={`flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                    activeSub
                      ? 'bg-background/25 font-semibold text-emerald-ink'
                      : 'font-medium text-foreground/75 hover:bg-background-soft hover:text-emerald-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`}
                  />
                  <span className="min-w-0 flex-1 text-[13px] leading-snug">
                    {subcategory.title}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap text-[11px] font-medium tabular-nums ${
                      activeSub || isSubDone
                        ? 'text-teal-ink'
                        : 'text-foreground/50'
                    }`}
                  >
                    {completedCount}/{subcategory.serviceCount}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export function DesktopSidebar({
  categories,
  selectedCategoryId,
  selectedSubcategoryId,
  isHomeActive,
  overallCompleted,
  totalServiceCount,
  isPinned,
  onTogglePin,
  onSelectHome,
  onSelectCategory,
  onSelectSubcategory,
  getCategoryCompleteCount,
  getSubcategoryCompleteCount,
}: DesktopSidebarProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  const expandedWidth = useExpandedSidebarWidth();
  const asideRef = useRef<HTMLElement>(null);
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    label: string;
    top: number;
  } | null>(null);

  const isExpanded = isPinned;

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

  const handleToggle = () => {
    setHoveredTooltip(null);
    onTogglePin();
  };

  const handleCategoryClick = (categoryId: string) => {
    setHoveredTooltip(null);
    onSelectCategory(categoryId);
    if (!isExpanded) {
      onTogglePin();
    }
  };

  const progressRatio =
    totalServiceCount > 0
      ? Math.min(1, Math.max(0, overallCompleted / totalServiceCount))
      : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - progressRatio);
  const progressPercent = Math.round(progressRatio * 100);

  return (
    <motion.aside
      ref={asideRef}
      initial={false}
      animate={{ width: isExpanded ? expandedWidth : COLLAPSED_WIDTH }}
      transition={sidebarTransition}
      className="sticky top-[88px] z-[35] shrink-0 self-start"
    >
      {/* Protruding circular toggle button */}
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isExpanded}
        aria-label={isExpanded ? t('map.sidebar.collapse') : t('map.sidebar.expand')}
        title={isExpanded ? t('map.sidebar.collapse') : t('map.sidebar.expand')}
        className="absolute -right-3.5 top-5 z-30 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-teal-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)] transition-all duration-150 hover:border-teal-ink/35 hover:bg-background-soft hover:text-emerald-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
      >
        {isExpanded ? (
          <ChevronLeft size={15} strokeWidth={2} aria-hidden="true" />
        ) : (
          <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
        )}
      </button>

      {/* Instant floating tooltip in collapsed mode */}
      {!isExpanded && hoveredTooltip && (
        <div
          role="tooltip"
          style={{ top: hoveredTooltip.top }}
          className="pointer-events-none absolute left-[calc(100%+12px)] z-40 -translate-y-1/2 whitespace-nowrap rounded-lg border border-teal-ink/20 bg-emerald-ink px-2.5 py-1 text-xs font-medium text-surface shadow-[0_4px_12px_color-mix(in_srgb,var(--emerald-ink)_16%,transparent)]"
        >
          {hoveredTooltip.label}
        </div>
      )}

      {/* Light, warm, airy sidebar surface */}
      <div className="flex max-h-[calc(100dvh-112px)] w-full flex-col overflow-hidden rounded-[var(--radius-card)] border border-teal-ink/15 bg-surface text-foreground shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_5%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)]">
        {/* ───────────── Header ───────────── */}
        <button
          type="button"
          onClick={onSelectHome}
          title={!isExpanded ? t('map.sidebar.heading') : undefined}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`flex w-full shrink-0 cursor-pointer items-center gap-3 px-[15px] py-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal-ink ${
            isHomeActive ? 'bg-background/20' : 'hover:bg-background-soft'
          }`}
        >
          <span
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-background/35 ${
              isHomeActive
                ? 'border-teal-ink/30 text-teal-ink'
                : 'border-teal-ink/15 text-teal-ink'
            }`}
          >
            <Compass size={19} strokeWidth={1.75} />
          </span>

          <motion.div
            aria-hidden={!isExpanded}
            initial={false}
            animate={{
              opacity: isExpanded ? 1 : 0,
              x: isExpanded ? 0 : -6,
            }}
            transition={textTransition}
            style={{ width: expandedWidth - 86 }}
            className={`shrink-0 overflow-hidden ${
              isExpanded ? '' : 'pointer-events-none'
            }`}
          >
            <h2 className="truncate whitespace-nowrap text-[15px] font-bold leading-tight tracking-[-0.015em] text-emerald-ink">
              {t('map.sidebar.heading')}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-foreground/60">
              <span>{t('map.sidebar.subheading')}</span>
              <span aria-hidden="true" className="text-foreground/30">
                ·
              </span>
              <span className="font-semibold tabular-nums text-teal-ink">
                {overallCompleted}/{totalServiceCount}
              </span>
            </p>
          </motion.div>
        </button>

        <div className="mx-4 h-px shrink-0 bg-teal-ink/10" aria-hidden="true" />

        {/* ───────────── Categories & Subcategories ───────────── */}
        <nav
          aria-label={t('map.sidebar.categoriesAria')}
          onScroll={() => setHoveredTooltip(null)}
          className="scrollbar-ink flex-1 overflow-y-auto overflow-x-hidden px-3 py-3"
        >
          <motion.p
            aria-hidden={!isExpanded}
            initial={false}
            animate={{
              opacity: isExpanded ? 1 : 0,
              height: isExpanded ? 24 : 0,
            }}
            transition={textTransition}
            className="overflow-hidden whitespace-nowrap px-2.5 text-[11px] font-semibold tracking-[0.03em] text-foreground/45"
          >
            {t('map.sidebar.categories')}
          </motion.p>

          <ul className="flex flex-col gap-1">
            {categories.map((category, index) => {
              const Icon = category.icon;
              const active = selectedCategoryId === category.id;
              const hasServices = category.serviceCount > 0;
              const completed = getCategoryCompleteCount(category.id);
              const tooltipLabel = hasServices
                ? category.title
                : t('map.sidebar.comingSoonTooltip', { title: category.title });

              return (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => handleCategoryClick(category.id)}
                    onMouseEnter={(event) => {
                      if (!isExpanded) showTooltip(tooltipLabel, event.currentTarget);
                    }}
                    onMouseLeave={() => setHoveredTooltip(null)}
                    onFocus={(event) => {
                      if (!isExpanded) showTooltip(tooltipLabel, event.currentTarget);
                    }}
                    onBlur={() => setHoveredTooltip(null)}
                    aria-expanded={active}
                    className={`group flex h-[44px] w-full cursor-pointer items-center overflow-hidden rounded-xl border text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                      active
                        ? 'border-teal-ink/15 bg-background/20 text-emerald-ink'
                        : hasServices
                          ? 'border-transparent text-foreground/80 hover:bg-background-soft hover:text-emerald-ink'
                          : 'border-transparent text-foreground/40 hover:bg-background-soft/70 hover:text-foreground/65'
                    }`}
                  >
                    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                      <Icon
                        size={19}
                        strokeWidth={1.75}
                        aria-hidden="true"
                        className={active ? 'text-teal-ink' : ''}
                      />
                      {!isExpanded && hasServices && completed > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-teal-ink ring-2 ring-surface"
                        />
                      )}
                    </span>

                    <motion.span
                      aria-hidden={!isExpanded}
                      initial={false}
                      animate={{
                        opacity: isExpanded ? 1 : 0,
                        x: isExpanded ? 0 : -6,
                      }}
                      transition={textTransition}
                      style={{ width: expandedWidth - 72 }}
                      className={`flex shrink-0 items-center gap-2 overflow-hidden pr-2.5 ${
                        isExpanded ? '' : 'pointer-events-none'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate whitespace-nowrap text-[13.5px] font-semibold tracking-[-0.01em]">
                        {category.title}
                      </span>

                      {hasServices ? (
                        <span className="flex shrink-0 items-center gap-1.5">
                          <span className="text-xs font-medium tabular-nums text-teal-ink/75">
                            {completed}/{category.serviceCount}
                          </span>
                          {category.subcategories.length > 0 && (
                            <ChevronDown
                              size={14}
                              strokeWidth={1.75}
                              aria-hidden="true"
                              className={`text-foreground/45 transition-transform duration-200 motion-reduce:transition-none ${
                                active ? 'rotate-180 text-teal-ink' : ''
                              }`}
                            />
                          )}
                        </span>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-foreground/40">
                          {t('map.sidebar.soon')}
                        </span>
                      )}
                    </motion.span>

                    <span className="sr-only">
                      {t('map.sidebar.categoryPosition', {
                        title: category.title,
                        index: index + 1,
                        total: categories.length,
                      })}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {active && category.subcategories.length > 0 && isExpanded && (
                      <motion.div
                        key="expanded-tree"
                        initial={
                          prefersReducedMotion
                            ? false
                            : { height: 0, opacity: 0, x: -6 }
                        }
                        animate={{
                          height: 'auto',
                          opacity: 1,
                          x: 0,
                          transition: prefersReducedMotion
                            ? { duration: 0 }
                            : {
                                height: { duration: 0.26, ease: SIDEBAR_EASE },
                                opacity: {
                                  duration: 0.22,
                                  delay: 0.08,
                                  ease: SIDEBAR_EASE,
                                },
                                x: {
                                  duration: 0.22,
                                  delay: 0.08,
                                  ease: SIDEBAR_EASE,
                                },
                              },
                        }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : {
                                height: 0,
                                opacity: 0,
                                x: -6,
                                transition: {
                                  opacity: { duration: 0.14, ease: SIDEBAR_EASE },
                                  x: { duration: 0.14, ease: SIDEBAR_EASE },
                                  height: {
                                    duration: 0.2,
                                    delay: 0.04,
                                    ease: SIDEBAR_EASE,
                                  },
                                },
                              }
                        }
                        className="overflow-hidden"
                      >
                        <SubcategoryBranchedTree
                          subcategories={category.subcategories}
                          selectedSubcategoryId={selectedSubcategoryId}
                          expandedWidth={expandedWidth}
                          prefersReducedMotion={Boolean(prefersReducedMotion)}
                          onSelectSubcategory={onSelectSubcategory}
                          getSubcategoryCompleteCount={
                            getSubcategoryCompleteCount
                          }
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mx-4 h-px shrink-0 bg-teal-ink/10" aria-hidden="true" />

        {/* ───────────── Sleek Progress Footer ───────────── */}
        <div className="flex shrink-0 items-center gap-3 px-[15px] py-3.5">
          <div
            role="progressbar"
            aria-label={t('map.sidebar.overallProgress')}
            aria-valuemin={0}
            aria-valuemax={totalServiceCount}
            aria-valuenow={overallCompleted}
            tabIndex={isExpanded ? -1 : 0}
            onMouseEnter={(event) => {
              if (!isExpanded) {
                showTooltip(
                  t('map.details.progressCount', {
                    done: overallCompleted,
                    total: totalServiceCount,
                  }),
                  event.currentTarget,
                );
              }
            }}
            onMouseLeave={() => setHoveredTooltip(null)}
            onFocus={(event) => {
              if (!isExpanded) {
                showTooltip(
                  t('map.details.progressCount', {
                    done: overallCompleted,
                    total: totalServiceCount,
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
            <span className="absolute text-[11px] font-bold leading-none tabular-nums text-emerald-ink">
              {overallCompleted}
            </span>
          </div>

          <motion.div
            aria-hidden={!isExpanded}
            initial={false}
            animate={{
              opacity: isExpanded ? 1 : 0,
              x: isExpanded ? 0 : -6,
            }}
            transition={textTransition}
            style={{ width: expandedWidth - 86 }}
            className={`shrink-0 overflow-hidden ${
              isExpanded ? '' : 'pointer-events-none'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="whitespace-nowrap font-semibold text-foreground/75">
                {t('map.sidebar.overallProgress')}
              </span>
              <span className="whitespace-nowrap font-bold tabular-nums text-emerald-ink">
                {overallCompleted}
                <span className="font-medium text-foreground/45">
                  /{totalServiceCount}
                </span>
              </span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-teal-ink/10">
              <div
                className="h-full rounded-full bg-teal-ink transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </motion.div>
        </div>
      </div>
    </motion.aside>
  );
}
