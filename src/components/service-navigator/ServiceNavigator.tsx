'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronRight,
  MapPin,
  MousePointerClick,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DesktopServiceTree } from './DesktopServiceTree';
import { BrandMark, ProgressBar, StatusLegend } from './MapChrome';
import { MobileServiceTree } from './MobileServiceTree';
import { ServiceDetailsOverlay } from './ServiceDetailsOverlay';
import {
  getServiceStatus,
  ICON_SIZE,
  ICON_STROKE,
} from './servicePresentation';
import { SERVICE_CATEGORIES, type ServiceNode, type ServiceStatus } from './serviceData';
import type { UserProfile } from './Types';
import { createServiceTreeLayout } from './treeLayout';
import { useIsMobile } from './useIsMobile';

export interface ServiceNavigatorProps {
  profile: UserProfile;
  className?: string;
}

const TOTAL_SERVICE_COUNT = SERVICE_CATEGORIES.reduce(
  (sum, category) => sum + category.serviceCount,
  0,
);

export function ServiceNavigator({ profile, className }: ServiceNavigatorProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    () => SERVICE_CATEGORIES[0]?.id ?? null,
  );
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(
    () => SERVICE_CATEGORIES[0]?.subcategories[0]?.id ?? null,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const [completedStepIds, setCompletedStepIds] = useState<ReadonlySet<string>>(
    () => new Set(profile.completedSteps),
  );
  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();
  const selectedCategory =
    SERVICE_CATEGORIES.find((category) => category.id === selectedCategoryId) ?? null;
  const selectedSubcategory =
    selectedCategory?.subcategories.find((sub) => sub.id === selectedSubcategoryId) ?? null;
  const visibleNodes = useMemo(() => {
    if (!selectedSubcategory) return [];
    const groupIds = new Set(
      selectedSubcategory.nodes
        .filter((node) => node.kind === 'group')
        .map((node) => node.id),
    );
    if (groupIds.size === 0) return selectedSubcategory.nodes;
    return selectedSubcategory.nodes.filter(
      (node) =>
        !node.parentId ||
        !groupIds.has(node.parentId) ||
        node.parentId === expandedGroupId,
    );
  }, [selectedSubcategory, expandedGroupId]);
  const treeLayout = useMemo(
    () =>
      visibleNodes.length > 0 ? createServiceTreeLayout(visibleNodes) : null,
    [visibleNodes],
  );
  const groupStats = useMemo(() => {
    const stats = new Map<string, { total: number; completed: number }>();
    if (!selectedSubcategory) return stats;

    for (const node of selectedSubcategory.nodes) {
      if (node.kind === 'group') {
        stats.set(node.id, { total: 0, completed: 0 });
      }
    }
    for (const node of selectedSubcategory.nodes) {
      if (node.kind === 'service' && node.parentId && stats.has(node.parentId)) {
        const entry = stats.get(node.parentId)!;
        entry.total += 1;
        if (getServiceStatus(node, completedStepIds) === 'completed') {
          entry.completed += 1;
        }
      }
    }
    return stats;
  }, [selectedSubcategory, completedStepIds]);
  const selectedNode =
    selectedSubcategory?.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedStatus = selectedNode
    ? getServiceStatus(selectedNode, completedStepIds)
    : null;

  // Presentation-only tally for the status legend of the open pathway.
  const pathwayStatusCounts = useMemo(() => {
    const counts: Record<ServiceStatus, number> = {
      completed: 0,
      in_progress: 0,
      pending: 0,
      attention_required: 0,
    };
    for (const node of selectedSubcategory?.nodes ?? []) {
      if (node.kind === 'service') counts[getServiceStatus(node, completedStepIds)] += 1;
    }
    return counts;
  }, [selectedSubcategory, completedStepIds]);

  useEffect(() => {
    if (!selectedNodeId) return;
    const previousOverflow = document.body.style.overflow;
    if (isMobile) {
      document.body.style.overflow = 'hidden';
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNodeId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      if (isMobile) {
        document.body.style.overflow = previousOverflow;
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedNodeId, isMobile]);

  const selectCategory = (categoryId: string) => {
    const nextCategory =
      SERVICE_CATEGORIES.find((category) => category.id === categoryId) ?? null;
    setSelectedCategoryId(categoryId);
    setSelectedSubcategoryId(nextCategory?.subcategories[0]?.id ?? null);
    setExpandedGroupId(null);
    setSelectedNodeId(null);
  };

  const selectSubcategory = (subcategoryId: string) => {
    setSelectedSubcategoryId(subcategoryId);
    setExpandedGroupId(null);
    setSelectedNodeId(null);
  };

  const handleSelectNode = (nodeId: string) => {
    const node = selectedSubcategory?.nodes.find((item) => item.id === nodeId);
    if (node?.kind === 'group') {
      setExpandedGroupId((current) => (current === nodeId ? null : nodeId));
      setSelectedNodeId(null);
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const toggleCompleted = (node: ServiceNode) => {
    setCompletedStepIds((current) => {
      const next = new Set(current);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      return next;
    });
  };

  const subcategoryCompleteCount = (nodes: readonly ServiceNode[]) =>
    nodes.filter(
      (node) =>
        node.kind === 'service' &&
        getServiceStatus(node, completedStepIds) === 'completed',
    ).length;

  const categoryCompleteCount = (categoryId: string) => {
    const category = SERVICE_CATEGORIES.find((item) => item.id === categoryId);
    return (
      category?.subcategories.reduce(
        (sum, sub) => sum + subcategoryCompleteCount(sub.nodes),
        0,
      ) ?? 0
    );
  };

  const overallCompleted = SERVICE_CATEGORIES.reduce(
    (sum, category) => sum + categoryCompleteCount(category.id),
    0,
  );

  const sectionMotion = {
    initial: prefersReducedMotion ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    exit: prefersReducedMotion ? undefined : { opacity: 0, y: -8 },
    transition: { duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeOut' as const },
  };

  return (
    <main
      className={`relative isolate min-h-screen overflow-x-clip bg-background-soft text-foreground ${className ?? ''}`}
    >
      {/* ───────────── Top bar ───────────── */}
      <header className="sticky top-0 z-40 border-b-2 border-teal-ink bg-background-soft">
        <div className="flex h-16 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            aria-label="dkompass home"
            className="group flex min-h-11 items-center gap-3 rounded-full focus-ink"
          >
            <BrandMark className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
            <span className="flex items-baseline gap-2">
              <span className="font-display-brutal text-xl leading-none tracking-[-0.01em] text-teal-ink">
                dkompass
              </span>
              <span className="font-script-brutal hidden -rotate-3 text-2xl leading-none text-teal-ink sm:inline">
                service map
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden min-h-9 items-center gap-2 rounded-full border-[1.5px] border-teal-ink bg-acid-yellow px-3.5 text-xs font-extrabold uppercase tracking-[0.06em] text-emerald-ink shadow-ink-sm lg:inline-flex">
              <Check size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
              <span className="tabular-nums">
                {overallCompleted} / {TOTAL_SERVICE_COUNT}
              </span>
              steps done
            </span>
            <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] border-teal-ink bg-sky-pill px-3.5 text-xs font-extrabold uppercase tracking-[0.06em] text-emerald-ink shadow-ink-sm">
              <MapPin size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
              {profile.city}
            </span>
            <span
              role="img"
              aria-label="Your profile"
              className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-teal-ink bg-peach text-sm font-extrabold text-emerald-ink shadow-ink-sm"
            >
              JD
            </span>
          </div>
        </div>
      </header>

      {/* ───────────── Desktop: full-bleed split workspace ───────────── */}
      <div className="hidden w-full md:grid md:grid-cols-[288px_minmax(0,1fr)] md:gap-6 md:px-6 md:py-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-8 lg:px-8 2xl:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="flex flex-col self-start overflow-hidden rounded-[var(--radius-card)] border-2 border-teal-ink bg-surface shadow-ink md:sticky md:top-[88px] md:max-h-[calc(100dvh-112px)]">
          <div className="border-b-2 border-teal-ink bg-background px-5 pb-4 pt-4">
            <p className="font-script-brutal -rotate-2 text-xl leading-none text-teal-ink">
              your roadmap
            </p>
            <h2 className="mt-1.5 font-display-brutal text-2xl uppercase leading-none tracking-[-0.01em] text-teal-ink">
              Lebenslagen
            </h2>
            <div className="mt-4 flex items-center gap-3">
              <ProgressBar
                value={overallCompleted}
                total={TOTAL_SERVICE_COUNT}
                label="Overall progress"
                className="flex-1"
              />
              <span className="text-xs font-extrabold tabular-nums text-emerald-ink">
                {overallCompleted}/{TOTAL_SERVICE_COUNT}
              </span>
            </div>
          </div>

          <nav aria-label="Service categories" className="scrollbar-ink flex-1 overflow-y-auto p-3">
            <ul className="flex flex-col gap-1.5">
              {SERVICE_CATEGORIES.map((category, index) => {
                const Icon = category.icon;
                const active = selectedCategoryId === category.id;
                const hasServices = category.serviceCount > 0;
                const completed = categoryCompleteCount(category.id);
                return (
                  <li key={category.id}>
                    <button
                      type="button"
                      onClick={() => selectCategory(category.id)}
                      aria-expanded={active}
                      className={`group flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-2.5 py-2 text-left transition-colors duration-150 focus-ink ${
                        active
                          ? 'border-teal-ink bg-background-soft'
                          : 'border-transparent hover:border-teal-ink hover:bg-background-soft'
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 transition-colors duration-150 ${
                          active
                            ? 'border-teal-ink bg-teal-ink text-background'
                            : hasServices
                              ? 'border-teal-ink bg-surface text-teal-ink'
                              : 'border-dashed border-teal-ink bg-surface text-teal-ink'
                        }`}
                      >
                        <Icon size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-extrabold leading-tight text-emerald-ink">
                          {category.title}
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold text-teal-ink">
                          {hasServices
                            ? `${completed} / ${category.serviceCount} complete`
                            : 'Coming soon'}
                        </span>
                      </span>
                      {category.subcategories.length > 0 && (
                        <ChevronDown
                          size={ICON_SIZE.sm}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className={`shrink-0 text-teal-ink transition-transform duration-200 motion-reduce:transition-none ${
                            active ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                      <span className="sr-only">
                        Category {index + 1} of {SERVICE_CATEGORIES.length}
                      </span>
                    </button>

                    {active && category.subcategories.length > 0 && (
                      <ul className="mb-2 ml-[29px] mt-2 flex flex-col gap-2 border-l-2 border-teal-ink pl-4">
                        {category.subcategories.map((subcategory) => {
                          const activeSub = selectedSubcategoryId === subcategory.id;
                          const completedCount = subcategoryCompleteCount(subcategory.nodes);
                          return (
                            <li key={subcategory.id} className="relative">
                              <span
                                aria-hidden="true"
                                className="absolute -left-4 top-1/2 h-0.5 w-3 -translate-y-1/2 bg-teal-ink"
                              />
                              <button
                                type="button"
                                onClick={() => selectSubcategory(subcategory.id)}
                                aria-pressed={activeSub}
                                className={`w-full cursor-pointer rounded-xl border-2 border-teal-ink px-3 py-2.5 text-left press-ink-sm focus-ink ${
                                  activeSub ? 'bg-acid-yellow' : 'bg-surface hover:bg-background-soft'
                                }`}
                              >
                                <span className="block text-sm font-extrabold leading-5 text-emerald-ink">
                                  {subcategory.title}
                                </span>
                                <span className="mt-1.5 flex items-center gap-2">
                                  <ProgressBar
                                    value={completedCount}
                                    total={subcategory.serviceCount}
                                    label={`${subcategory.title} progress`}
                                    className="h-2 flex-1"
                                  />
                                  <span className="text-[11px] font-extrabold tabular-nums text-teal-ink">
                                    {completedCount}/{subcategory.serviceCount}
                                  </span>
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <section className="min-w-0" aria-labelledby="desktop-pathway-heading">
          {selectedSubcategory && treeLayout ? (
            <div className="flex flex-col">
              <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div className="min-w-0 max-w-3xl">
                  <p className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-teal-ink">
                    {selectedCategory?.title}
                    <ChevronRight size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                    <span className="tabular-nums">{selectedSubcategory.serviceCount} Dienste</span>
                  </p>
                  <h1
                    id="desktop-pathway-heading"
                    className="mt-2 font-display-brutal text-[clamp(1.75rem,2.4vw,2.6rem)] uppercase leading-[0.98] tracking-[-0.01em] text-teal-ink [text-wrap:balance]"
                  >
                    {selectedSubcategory.title}
                  </h1>
                  <p className="mt-3 line-clamp-2 max-w-[68ch] text-[15px] font-semibold leading-relaxed text-foreground">
                    {selectedSubcategory.description}
                  </p>
                </div>
                <StatusLegend counts={pathwayStatusCounts} className="xl:justify-end" />
              </div>

              <div className="relative rounded-[var(--radius-card-lg)] border-2 border-teal-ink bg-background-soft px-3 lg:px-5">
                <DesktopServiceTree
                  category={selectedSubcategory}
                  layout={treeLayout}
                  completedStepIds={completedStepIds}
                  expandedGroupId={expandedGroupId}
                  groupStats={groupStats}
                  onSelectNode={handleSelectNode}
                />
                {!isMobile && (
                  <ServiceDetailsOverlay
                    contained
                    categoryTitle={selectedSubcategory?.title ?? selectedCategory?.title ?? ''}
                    categoryDocuments={selectedCategory?.documents}
                    isMobile={isMobile}
                    node={selectedNode}
                    status={selectedStatus}
                    onClose={() => setSelectedNodeId(null)}
                    onToggleCompleted={toggleCompleted}
                  />
                )}
              </div>

              <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-teal-ink">
                <MousePointerClick size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                Select a step to see required documents and online services.
              </p>
            </div>
          ) : selectedCategory ? (
            <EmptyCategory title={selectedCategory.title} />
          ) : null}
        </section>
      </div>

      {/* ───────────── Mobile: stacked, thumb-first ───────────── */}
      <div className="px-4 pb-12 md:hidden">
        <section className="pt-6" aria-labelledby="mobile-hero-heading">
          <p className="font-script-brutal -rotate-2 text-2xl leading-none text-teal-ink">
            your personal roadmap
          </p>
          <h1
            id="mobile-hero-heading"
            className="mt-2 font-display-brutal text-[clamp(1.9rem,9vw,2.5rem)] uppercase leading-[0.95] tracking-[-0.01em] text-teal-ink"
          >
            A new start, made simpler.
          </h1>
          <p className="mt-3 text-[15px] font-semibold leading-relaxed text-foreground">
            Your essential services in {profile.city}, organised one step at a time.
          </p>

          <div className="mt-5 flex items-center gap-3.5 rounded-[var(--radius-card)] border-2 border-teal-ink bg-surface p-4 shadow-ink">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-teal-ink bg-background text-emerald-ink">
              <Check size={ICON_SIZE.lg} {...ICON_STROKE} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-extrabold leading-tight text-emerald-ink">
                {completedStepIds.size} steps completed
              </span>
              <span className="mt-0.5 block text-sm font-semibold text-teal-ink">
                Keep your progress moving
              </span>
              <ProgressBar
                value={overallCompleted}
                total={TOTAL_SERVICE_COUNT}
                label="Overall progress"
                className="mt-2.5"
              />
            </span>
          </div>
        </section>

        <section className="mt-9" aria-labelledby="categories-heading">
          <h2
            id="categories-heading"
            className="text-lg font-extrabold leading-tight text-emerald-ink"
          >
            Explore by category
          </h2>
          <p className="mt-1 text-sm font-semibold text-teal-ink">
            Choose a part of your journey to focus on
          </p>

          <ul className="mt-4 grid grid-cols-5 gap-2">
            {SERVICE_CATEGORIES.map((category, index) => {
              const Icon = category.icon;
              const active = selectedCategoryId === category.id;
              const hasServices = category.serviceCount > 0;
              return (
                <li key={category.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => selectCategory(category.id)}
                    aria-pressed={active}
                    className="group flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl pb-1 text-center focus-ink"
                  >
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-teal-ink press-ink-sm ${
                        active
                          ? 'bg-background text-emerald-ink'
                          : hasServices
                            ? 'bg-surface text-teal-ink'
                            : 'border-dashed bg-background-soft text-teal-ink'
                      }`}
                    >
                      <Icon size={ICON_SIZE.lg} {...ICON_STROKE} aria-hidden="true" />
                    </span>
                    <span
                      lang="de"
                      className={`w-full hyphens-auto break-words text-xs leading-tight text-emerald-ink ${
                        active ? 'font-extrabold underline decoration-2 underline-offset-4' : 'font-bold'
                      }`}
                    >
                      {category.title}
                    </span>
                    <span className="sr-only">
                      Category {index + 1} of {SERVICE_CATEGORIES.length}
                      {hasServices ? '' : ', coming soon'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <AnimatePresence initial={false} mode="wait">
          {selectedCategory && (
            <motion.section
              key={selectedCategory.id}
              {...sectionMotion}
              className="mt-9 flex flex-col"
              aria-labelledby="subcategory-heading"
            >
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-ink">
                {selectedCategory.subtitle}
              </p>
              <h2
                id="subcategory-heading"
                className="mt-1.5 font-display-brutal text-2xl uppercase leading-none tracking-[-0.01em] text-teal-ink"
              >
                {selectedCategory.title}
              </h2>
              <p className="mt-2.5 text-[15px] font-semibold leading-relaxed text-foreground">
                {selectedCategory.description}
              </p>

              {selectedCategory.subcategories.length > 0 ? (
                <ul className="mt-5 flex flex-col gap-3">
                  {selectedCategory.subcategories.map((subcategory) => {
                    const SubIcon = subcategory.icon;
                    const activeSub = selectedSubcategoryId === subcategory.id;
                    const completedCount = subcategoryCompleteCount(subcategory.nodes);
                    const isCompleted =
                      subcategory.serviceCount > 0 &&
                      completedCount === subcategory.serviceCount;

                    return (
                      <li key={subcategory.id}>
                        <button
                          type="button"
                          onClick={() => selectSubcategory(subcategory.id)}
                          aria-pressed={activeSub}
                          className={`flex min-h-[72px] w-full cursor-pointer items-center gap-3.5 rounded-2xl border-2 border-teal-ink p-3 text-left press-ink-sm focus-ink ${
                            activeSub ? 'bg-acid-yellow' : 'bg-surface'
                          }`}
                        >
                          <span
                            className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-teal-ink ${
                              isCompleted
                                ? 'bg-teal-ink text-background'
                                : 'bg-background-soft text-teal-ink'
                            }`}
                          >
                            <SubIcon size={ICON_SIZE.lg} {...ICON_STROKE} aria-hidden="true" />
                            {isCompleted && (
                              <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-teal-ink bg-background text-emerald-ink">
                                <Check size={14} strokeWidth={3} absoluteStrokeWidth aria-hidden="true" />
                              </span>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-[15px] font-extrabold leading-snug text-emerald-ink">
                              {subcategory.title}
                            </span>
                            <span className="mt-1.5 flex items-center gap-2">
                              <ProgressBar
                                value={completedCount}
                                total={subcategory.serviceCount}
                                label={`${subcategory.title} progress`}
                                className="h-2 flex-1"
                              />
                              <span className="text-xs font-extrabold tabular-nums text-teal-ink">
                                {completedCount}/{subcategory.serviceCount}
                              </span>
                            </span>
                          </span>
                          <ChevronRight
                            size={ICON_SIZE.md}
                            {...ICON_STROKE}
                            aria-hidden="true"
                            className="shrink-0 text-teal-ink"
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyCategory title={selectedCategory.title} className="mt-5" />
              )}

              <AnimatePresence initial={false} mode="wait">
                {selectedSubcategory && treeLayout && (
                  <motion.div
                    key={selectedSubcategory.id}
                    {...sectionMotion}
                    className="mt-9 flex flex-col border-t-2 border-teal-ink pt-6"
                    aria-labelledby="mobile-pathway-heading"
                  >
                    <p className="font-script-brutal -rotate-2 text-xl leading-none text-teal-ink">
                      your path
                    </p>
                    <h3
                      id="mobile-pathway-heading"
                      className="mt-1.5 text-xl font-extrabold leading-tight tracking-[-0.01em] text-emerald-ink"
                    >
                      {selectedSubcategory.title}
                    </h3>
                    <p className="mt-1.5 text-sm font-semibold leading-relaxed text-foreground">
                      {selectedSubcategory.description}
                    </p>

                    <StatusLegend counts={pathwayStatusCounts} className="mb-4 mt-4" />

                    <MobileServiceTree
                      category={selectedSubcategory}
                      layout={treeLayout}
                      completedStepIds={completedStepIds}
                      onSelectNode={handleSelectNode}
                    />

                    <p className="mt-3 text-sm font-semibold text-teal-ink">
                      Tap a step to see required documents and details.
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {isMobile && (
        <ServiceDetailsOverlay
          categoryTitle={selectedSubcategory?.title ?? selectedCategory?.title ?? ''}
          categoryDocuments={selectedCategory?.documents}
          isMobile={isMobile}
          node={selectedNode}
          status={selectedStatus}
          onClose={() => setSelectedNodeId(null)}
          onToggleCompleted={toggleCompleted}
        />
      )}
    </main>
  );
}

function EmptyCategory({ title, className = '' }: { title: string; className?: string }) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border-2 border-dashed border-teal-ink bg-surface p-6 ${className}`}
    >
      <p className="font-script-brutal -rotate-1 text-2xl leading-none text-teal-ink">
        coming soon
      </p>
      <p className="mt-2 text-[15px] font-semibold leading-relaxed text-foreground">
        Für „{title}“ sind in den Beispieldaten noch keine Dienste hinterlegt.
      </p>
    </div>
  );
}
