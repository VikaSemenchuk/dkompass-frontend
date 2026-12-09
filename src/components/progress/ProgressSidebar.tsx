import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronDown,
  Clock,
  Compass,
  ListChecks,
  User,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { ProgressBar } from '../service-navigator/MapChrome';
import type {
  ServiceCategory,
  ServiceNode,
  ServiceSubcategory,
} from '../service-navigator/serviceData';
import {
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from '../service-navigator/servicePresentation';
import i18n from '../../i18n';

export type ProgressStatusFilter = 'all' | 'in_progress' | 'completed';
type CabinetTab = 'services' | 'checklists';

export interface TrackedServiceItem {
  service: ServiceNode;
  category: ServiceCategory;
  subcategory: ServiceSubcategory;
  status: 'in_progress' | 'completed';
  updatedAt: string | null;
}

const SIDEBAR_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const TREE_PAD = 4;
const TREE_ROW_HEIGHT = 36;
const TREE_ROW_GAP = 2;
const TREE_INDENT = 34;
const TREE_TRUNK_X = 19;
const TREE_END_X = 30;
const TREE_RADIUS = 9;
const TREE_DRAW_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';

function formatStepDate(value: string | null, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

interface SubcategoryBranchListProps {
  subcategories: ServiceCategory['subcategories'];
  selectedSubcategoryId: string | null;
  prefersReducedMotion: boolean;
  onSelectSubcategory: (subcategoryId: string) => void;
  getSubcategoryCompleteCount: (nodes: readonly ServiceNode[]) => number;
}

function SubcategoryBranchList({
  subcategories,
  selectedSubcategoryId,
  prefersReducedMotion,
  onSelectSubcategory,
  getSubcategoryCompleteCount,
}: SubcategoryBranchListProps) {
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
  }, [subcategories]);

  const hasExactMeasure =
    measured !== null && measured.centers.length === subcategories.length;

  const centers = hasExactMeasure
    ? measured.centers
    : subcategories.map(
        (_, idx) =>
          TREE_PAD +
          idx * (TREE_ROW_HEIGHT + TREE_ROW_GAP) +
          TREE_ROW_HEIGHT / 2,
      );

  const bodyHeight = hasExactMeasure
    ? measured.height
    : TREE_PAD * 2 +
      subcategories.length * TREE_ROW_HEIGHT +
      Math.max(0, subcategories.length - 1) * TREE_ROW_GAP;

  const lastY = centers[subcategories.length - 1] ?? 0;
  const lastR = Math.min(TREE_RADIUS, Math.max(4, lastY - 2));
  const trunkPath =
    subcategories.length > 0
      ? `M ${TREE_TRUNK_X} 0 V ${Math.max(0, lastY - lastR)}`
      : '';

  const branchPath = (idx: number) => {
    const y = centers[idx];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return `M ${TREE_TRUNK_X} ${y - r} A ${r} ${r} 0 0 0 ${TREE_TRUNK_X + r} ${y} H ${TREE_END_X}`;
  };

  const reachPath = (idx: number) => {
    const y = centers[idx];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return `M ${TREE_TRUNK_X} 0 V ${y - r} A ${r} ${r} 0 0 0 ${TREE_TRUNK_X + r} ${y} H ${TREE_END_X}`;
  };

  const reachLength = (idx: number) => {
    const y = centers[idx];
    const r = Math.min(TREE_RADIUS, Math.max(4, y - 2));
    return y - r + (Math.PI * r) / 2 + (TREE_END_X - TREE_TRUNK_X - r);
  };

  return (
    <div ref={containerRef} className="relative mb-1.5 mt-1 pl-[34px]">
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
        {subcategories.map((subcategory, idx) => (
          <path
            key={`base-${subcategory.id}`}
            d={branchPath(idx)}
            fill="none"
            stroke="color-mix(in srgb, var(--teal-ink) 18%, transparent)"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {subcategories.map((subcategory, idx) => {
          const isActive = selectedSubcategoryId === subcategory.id;
          const len = reachLength(idx);
          return (
            <path
              key={`reach-${subcategory.id}`}
              d={reachPath(idx)}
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
          const completedCount = getSubcategoryCompleteCount(subcategory.nodes);
          const isSubDone =
            subcategory.serviceCount > 0 &&
            completedCount === subcategory.serviceCount;
          const dotClass = isSubDone
            ? 'bg-teal-ink'
            : completedCount > 0 || activeSub
              ? 'bg-peach'
              : 'bg-teal-ink/25';

          return (
            <li key={subcategory.id}>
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
                    activeSub || isSubDone ? 'text-teal-ink' : 'text-foreground/50'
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
  );
}

export interface ProgressSidebarProps {
  categories: readonly ServiceCategory[];
  selectedCategoryId: string | null;
  selectedSubcategoryId: string | null;
  items: readonly TrackedServiceItem[];
  selectedNodeId: string | null;
  statusFilter: ProgressStatusFilter;
  overallCompleted: number;
  totalServiceCount: number;
  onChangeStatusFilter: (filter: ProgressStatusFilter) => void;
  onSelectCategory: (categoryId: string) => void;
  onSelectSubcategory: (subcategoryId: string) => void;
  onSelectItem: (item: TrackedServiceItem) => void;
  getCategoryCompleteCount: (categoryId: string) => number;
  getSubcategoryCompleteCount: (nodes: readonly ServiceNode[]) => number;
}

export function ProgressSidebar({
  categories,
  selectedCategoryId,
  selectedSubcategoryId,
  items,
  selectedNodeId,
  statusFilter,
  overallCompleted,
  totalServiceCount,
  onChangeStatusFilter,
  onSelectCategory,
  onSelectSubcategory,
  onSelectItem,
  getCategoryCompleteCount,
  getSubcategoryCompleteCount,
}: ProgressSidebarProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [cabinetTab, setCabinetTab] = useState<CabinetTab>('services');

  const inProgressCount = useMemo(
    () => items.filter((item) => item.status === 'in_progress').length,
    [items],
  );
  const completedCount = useMemo(
    () => items.filter((item) => item.status === 'completed').length,
    [items],
  );
  const visibleItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  return (
    <aside
      aria-label={t('progress.cabinet.title')}
      className="flex w-[288px] shrink-0 flex-col gap-4 xl:w-[304px]"
    >
      {/* ───────────── Top card: My workspace ───────────── */}
      <section className="flex flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink">
            <User size={18} {...ICON_STROKE} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-bold tracking-[-0.015em] text-emerald-ink">
                {t('progress.cabinet.title')}
              </p>
              <span className="shrink-0 rounded-full border border-teal-ink/15 bg-background-soft px-2 py-0.5 text-[11px] font-semibold tabular-nums text-teal-ink">
                {items.length}
              </span>
            </div>
            <p className="truncate text-[11px] font-medium text-foreground/55">
              {t('progress.cabinet.allServicesSubtitle')}
            </p>
          </div>
        </div>

        <div className="mx-4 h-px bg-teal-ink/10" aria-hidden="true" />

        <div className="px-3.5 pt-3">
          <div
            role="tablist"
            aria-label={t('progress.cabinet.title')}
            className="grid grid-cols-2 gap-1 rounded-2xl border border-teal-ink/10 bg-background-soft p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={cabinetTab === 'services'}
              onClick={() => setCabinetTab('services')}
              className={`min-h-8 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                cabinetTab === 'services'
                  ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
                  : 'text-foreground/75 hover:text-emerald-ink'
              }`}
            >
              {t('progress.cabinet.servicesTab')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={cabinetTab === 'checklists'}
              onClick={() => setCabinetTab('checklists')}
              className={`min-h-8 cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                cabinetTab === 'checklists'
                  ? 'bg-teal-ink text-surface shadow-[0_1px_4px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)]'
                  : 'text-foreground/75 hover:text-emerald-ink'
              }`}
            >
              {t('progress.cabinet.checklistsTab')}
            </button>
          </div>
        </div>

        {cabinetTab === 'services' ? (
          <div className="flex flex-col px-3.5 pb-3.5 pt-3">
            <div
              role="group"
              aria-label={t('progress.filters.aria')}
              className="mb-3 flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  {
                    key: 'all' as const,
                    label: t('progress.filters.all'),
                    count: items.length,
                  },
                  {
                    key: 'in_progress' as const,
                    label: t('map.status.inProgress'),
                    count: inProgressCount,
                  },
                  {
                    key: 'completed' as const,
                    label: t('map.status.completed'),
                    count: completedCount,
                  },
                ] as const
              ).map((pill) => {
                const active = statusFilter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => onChangeStatusFilter(pill.key)}
                    aria-pressed={active}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                      active
                        ? 'border-teal-ink/35 bg-background/30 text-emerald-ink'
                        : 'border-teal-ink/15 bg-background-soft text-foreground/70 hover:border-teal-ink/30 hover:text-emerald-ink'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span className="tabular-nums text-teal-ink">
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {visibleItems.length === 0 ? (
              <div className="rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 text-center">
                <p className="text-xs font-semibold text-emerald-ink">
                  {items.length === 0
                    ? t('progress.empty.title')
                    : t('progress.empty.filteredTitle')}
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-foreground/65">
                  {items.length === 0
                    ? t('progress.empty.description')
                    : t('progress.empty.filteredDescription')}
                </p>
                {items.length > 0 && statusFilter !== 'all' ? (
                  <button
                    type="button"
                    onClick={() => onChangeStatusFilter('all')}
                    className="mt-3 inline-flex cursor-pointer items-center gap-1 rounded-full border border-teal-ink/20 bg-surface px-3 py-1 text-[11px] font-semibold text-emerald-ink transition-colors hover:border-teal-ink/35"
                  >
                    {t('progress.filters.resetFilters')}
                  </button>
                ) : (
                  <Link
                    to="/map"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-3.5 py-1.5 text-[11px] font-semibold text-surface transition-colors hover:bg-emerald-ink"
                  >
                    <Compass size={12} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('progress.empty.openMap')}</span>
                  </Link>
                )}
              </div>
            ) : (
              <ul className="scrollbar-ink flex max-h-[340px] flex-col gap-2 overflow-y-auto pr-0.5">
                {visibleItems.map((item) => {
                  const isSelected = selectedNodeId === item.service.id;
                  const isCompleted = item.status === 'completed';
                  const SubIcon = item.subcategory.icon;
                  const formattedDate = formatStepDate(
                    item.updatedAt,
                    i18n.language,
                  );
                  const statusStyle = SERVICE_STATUS_STYLES[item.status];

                  const cardClass = isCompleted
                    ? isSelected
                      ? 'border-teal-ink bg-teal-ink text-surface ring-2 ring-teal-ink/35 shadow-[0_4px_14px_-4px_color-mix(in_srgb,var(--teal-ink)_35%,transparent)]'
                      : 'border-teal-ink/15 bg-background-soft/80 text-emerald-ink hover:border-teal-ink/30 hover:bg-surface'
                    : isSelected
                      ? 'border-teal-ink/45 bg-background/35 text-emerald-ink ring-2 ring-teal-ink/30 shadow-[0_4px_14px_-6px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)]'
                      : 'border-teal-ink/20 bg-background/20 text-emerald-ink hover:border-teal-ink/35 hover:bg-background/30';

                  return (
                    <li key={item.service.id}>
                      <button
                        type="button"
                        id={`progress-card-${item.service.id}`}
                        onClick={() => onSelectItem(item)}
                        aria-pressed={isSelected}
                        className={`flex w-full cursor-pointer flex-col rounded-2xl border p-3 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${cardClass}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              isCompleted && isSelected
                                ? 'border-background bg-background text-emerald-ink'
                                : isCompleted
                                  ? 'border-teal-ink bg-teal-ink text-surface'
                                  : statusStyle.chip
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full ${
                                isCompleted && isSelected
                                  ? 'bg-teal-ink'
                                  : isCompleted
                                    ? 'bg-background'
                                    : 'bg-teal-ink'
                              }`}
                            />
                            {t(statusStyle.labelKey)}
                          </span>

                          {formattedDate && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10.5px] font-medium ${
                                isCompleted && isSelected
                                  ? 'text-surface/80'
                                  : 'text-foreground/55'
                              }`}
                            >
                              <Clock
                                size={10}
                                {...ICON_STROKE}
                                aria-hidden="true"
                              />
                              <span>{formattedDate}</span>
                            </span>
                          )}
                        </div>

                        <span
                          className={`mt-2 line-clamp-2 text-[13px] font-semibold leading-snug ${
                            isCompleted && isSelected
                              ? 'text-surface'
                              : 'text-emerald-ink'
                          }`}
                        >
                          {item.service.title}
                        </span>

                        <span
                          className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                            isCompleted && isSelected
                              ? 'text-surface/80'
                              : 'text-foreground/60'
                          }`}
                        >
                          <SubIcon
                            size={12}
                            {...ICON_STROKE}
                            aria-hidden="true"
                            className="shrink-0"
                          />
                          <span className="truncate">
                            {item.subcategory.title}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="px-3.5 pb-4 pt-3">
            <div className="rounded-2xl border border-teal-ink/10 bg-background-soft/80 p-4 text-center">
              <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-teal-ink/15 bg-background/25 text-teal-ink">
                <ListChecks
                  size={ICON_SIZE.sm}
                  {...ICON_STROKE}
                  aria-hidden="true"
                />
              </span>
              <p className="mt-3 text-xs font-bold text-emerald-ink">
                {t('progress.cabinet.checklistsSoonTitle')}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-foreground/70">
                {t('progress.cabinet.checklistsSoonDescription')}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* ───────────── Bottom card: Life situations (matching DesktopSidebar) ───────────── */}
      <nav
        aria-label={t('map.sidebar.categoriesAria')}
        className="flex flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]"
      >
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-teal-ink/15 bg-background/35 text-teal-ink">
            <Compass size={19} {...ICON_STROKE} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold tracking-[-0.015em] text-emerald-ink">
              {t('map.sidebar.heading')}
            </p>
            <p className="truncate text-[11px] font-medium text-foreground/55">
              {t('map.sidebar.subheading')} ·{' '}
              <span className="tabular-nums text-teal-ink">
                {overallCompleted}/{totalServiceCount}
              </span>
            </p>
          </div>
        </div>

        <div className="mx-4 h-px bg-teal-ink/10" aria-hidden="true" />

        <div className="px-3.5 py-3">
          <p className="mb-2 px-1.5 text-[11px] font-semibold tracking-[0.04em] text-foreground/55">
            {t('map.sidebar.categories')}
          </p>

          <ul className="flex flex-col gap-1">
            {categories.map((category, index) => {
              const Icon = category.icon;
              const active = selectedCategoryId === category.id;
              const completed = getCategoryCompleteCount(category.id);
              const hasServices = category.serviceCount > 0;

              return (
                <li key={category.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(category.id)}
                    aria-expanded={active}
                    className={`group flex h-[44px] w-full cursor-pointer items-center gap-2.5 overflow-hidden rounded-xl border px-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                      active
                        ? 'border-teal-ink/15 bg-background/20 text-emerald-ink'
                        : hasServices
                          ? 'border-transparent text-foreground/80 hover:bg-background-soft hover:text-emerald-ink'
                          : 'border-transparent text-foreground/40 hover:bg-background-soft/70 hover:text-foreground/65'
                    }`}
                  >
                    <Icon
                      size={18}
                      strokeWidth={1.75}
                      aria-hidden="true"
                      className={`shrink-0 ${active ? 'text-teal-ink' : ''}`}
                    />
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold tracking-[-0.01em]">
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

                    <span className="sr-only">
                      {t('map.sidebar.categoryPosition', {
                        title: category.title,
                        index: index + 1,
                        total: categories.length,
                      })}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {active && category.subcategories.length > 0 && (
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
                                height: { duration: 0.24, ease: SIDEBAR_EASE },
                                opacity: { duration: 0.2, delay: 0.04 },
                                x: { duration: 0.22, ease: SIDEBAR_EASE },
                              },
                        }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : {
                                height: 0,
                                opacity: 0,
                                x: -4,
                                transition: {
                                  height: { duration: 0.2, ease: SIDEBAR_EASE },
                                  opacity: { duration: 0.14 },
                                },
                              }
                        }
                        className="overflow-hidden"
                      >
                        <SubcategoryBranchList
                          subcategories={category.subcategories}
                          selectedSubcategoryId={selectedSubcategoryId}
                          prefersReducedMotion={prefersReducedMotion}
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
        </div>

        <div className="mx-4 h-px bg-teal-ink/10" aria-hidden="true" />

        <div className="px-4 py-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
            <span className="text-foreground/65">
              {t('map.sidebar.overallProgress')}
            </span>
            <span className="font-semibold tabular-nums text-emerald-ink">
              {overallCompleted}/{totalServiceCount}
            </span>
          </div>
          <ProgressBar
            value={overallCompleted}
            total={totalServiceCount}
            label={t('map.sidebar.overallProgress')}
          />
        </div>
      </nav>
    </aside>
  );
}
