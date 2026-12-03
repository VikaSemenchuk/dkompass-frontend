'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Compass,
  MapPin,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { DesktopServiceTree } from './DesktopServiceTree';
import { MobileServiceTree } from './MobileServiceTree';
import { ServiceDetailsOverlay } from './ServiceDetailsOverlay';
import { getServiceStatus, SERVICE_STATUS_STYLES } from './servicePresentation';
import { SERVICE_CATEGORIES, type ServiceNode } from './serviceData';
import type { UserProfile } from './Types';
import { createServiceTreeLayout } from './treeLayout';
import { useIsMobile } from './useIsMobile';

export interface ServiceNavigatorProps {
  profile: UserProfile;
  className?: string;
}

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

  return (
    <main
      className={`relative isolate min-h-screen overflow-x-hidden bg-background-soft text-black ${className ?? ''}`}
    >
      <div className="mx-auto flex min-h-screen w-full max-w-[98vw] flex-col px-4 pb-8 pt-5 sm:px-6 lg:px-8">
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-black pb-4">
          <div className="flex items-center gap-3" aria-label="dkompass">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-black bg-white text-black">
              <Compass className="h-[17px] w-[17px]" aria-hidden="true" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-black">
              dkompass<span>.</span>
            </span>
            <span className="hidden h-4 w-px bg-black sm:block" />
            <span className="hidden text-sm text-black sm:block">Service map</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-lg border border-black bg-white px-3 py-1.5 text-sm text-black sm:inline-flex">
              <MapPin className="h-3.5 w-3.5 text-black" aria-hidden="true" />
              {profile.city}
            </span>
            <span
              className="flex h-8 w-8 items-center justify-center rounded-full border border-black bg-white text-sm font-semibold text-black"
              aria-label="Your profile"
            >
              JD
            </span>
          </div>
        </header>

        {/* Desktop split-screen layout */}
        <div className="hidden md:flex md:flex-1 md:gap-6 md:pt-5">
          <aside className="w-72 shrink-0 border-r border-neutral-200 pr-5 lg:w-80">
            <p className="mb-3 text-xs font-medium uppercase tracking-wider text-neutral-500">
              Navigation
            </p>
            <nav aria-label="Service categories">
              {SERVICE_CATEGORIES.map((category, index) => {
                const Icon = category.icon;
                const active = selectedCategoryId === category.id;
                return (
                  <div
                    key={category.id}
                    className="border-b border-neutral-200 py-3 first:pt-0 last:border-b-0"
                  >
                    <button
                      type="button"
                      onClick={() => selectCategory(category.id)}
                      aria-expanded={active}
                      className="group flex w-full items-center gap-3 rounded-lg py-1 text-left text-black transition-colors hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-white text-black ${
                          active ? 'border-black' : 'border-neutral-300'
                        }`}
                      >
                        <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-black">
                          {category.title}
                        </span>
                        {category.serviceCount > 0 && (
                          <span className="mt-0.5 block text-xs text-neutral-600">
                            {categoryCompleteCount(category.id)} / {category.serviceCount} complete
                          </span>
                        )}
                      </span>
                      <span className="sr-only">
                        Category {index + 1} of {SERVICE_CATEGORIES.length}
                      </span>
                    </button>

                    {active && category.subcategories.length > 0 && (
                      <div className="ml-4 mt-3 flex flex-col gap-2 border-l border-neutral-300 pl-4">
                        {category.subcategories.map((subcategory) => {
                          const activeSub = selectedSubcategoryId === subcategory.id;
                          const completedCount = subcategoryCompleteCount(subcategory.nodes);
                          return (
                            <button
                              type="button"
                              key={subcategory.id}
                              onClick={() => selectSubcategory(subcategory.id)}
                              aria-pressed={activeSub}
                              className={`w-full rounded-lg bg-white px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                                activeSub
                                  ? 'border-2 border-black'
                                  : 'border border-neutral-300 hover:border-black'
                              }`}
                            >
                              <span className="block text-sm font-semibold leading-5 text-black">
                                {subcategory.title}
                              </span>
                              <span className="mt-0.5 block text-xs text-neutral-600">
                                {completedCount} / {subcategory.serviceCount} complete
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          </aside>

          <section className="min-w-0 flex-1" aria-labelledby="desktop-pathway-heading">
            {selectedSubcategory && treeLayout ? (
              <div className="flex flex-col">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1
                        id="desktop-pathway-heading"
                        className="text-lg font-semibold tracking-tight text-black"
                      >
                        {selectedSubcategory.title}
                      </h1>
                      <ChevronRight className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                      <span className="text-sm text-neutral-600">
                        {selectedSubcategory.serviceCount} Dienste
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-neutral-700">
                      {selectedSubcategory.description}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-3 text-xs text-black"
                    aria-label="Path status legend"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-teal-ink" />
                      Complete
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                      In progress
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-neutral-500" />
                      Up next
                    </span>
                  </div>
                </div>

                <div className="relative">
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
              </div>
            ) : selectedCategory ? (
              <div className="rounded-lg border border-neutral-300 bg-white p-6 text-sm text-black">
                Für „{selectedCategory.title}“ sind in den Beispieldaten noch keine Dienste hinterlegt.
              </div>
            ) : null}
          </section>
        </div>

        {/* Mobile layout */}
        <div className="md:hidden">
          <section className="flex flex-col justify-between gap-3 py-5">
            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-black">
                <span className="h-px w-5 bg-black" />
                Your personal roadmap
              </p>
              <h1 className="text-3xl font-semibold leading-tight tracking-[-0.04em] text-black">
                A new start, made simpler.
              </h1>
              <p className="mt-2 text-sm leading-6 text-black">
                Your essential services in {profile.city}, organised one step at a time.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start rounded-lg border border-black bg-white px-3 py-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-emerald-600 bg-white text-emerald-700">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-black">
                  {completedStepIds.size} steps completed
                </span>
                <span className="mt-0.5 block text-xs text-black">
                  Keep your progress moving
                </span>
              </span>
            </div>
          </section>

          <section aria-labelledby="categories-heading">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2
                  id="categories-heading"
                  className="text-base font-semibold tracking-wide text-black"
                >
                  Explore by category
                </h2>
                <p className="mt-1 text-sm text-black">
                  Choose a part of your journey to focus on
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-3 sm:justify-start sm:gap-4">
              {SERVICE_CATEGORIES.map((category, index) => {
                const Icon = category.icon;
                const active = selectedCategoryId === category.id;
                const hasServices = category.serviceCount > 0;
                return (
                  <button
                    type="button"
                    key={category.id}
                    onClick={() => selectCategory(category.id)}
                    aria-pressed={active}
                    className={`group flex flex-col items-center gap-1.5 text-center transition-opacity focus-visible:outline-none ${
                      hasServices ? '' : 'opacity-45'
                    }`}
                  >
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-150 group-hover:scale-105 group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-black ${
                        active
                          ? 'border-2 border-black bg-sky-50 text-black shadow-sm'
                          : 'border border-neutral-300 bg-white text-black group-hover:border-black group-hover:bg-neutral-50'
                      }`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="max-w-[80px] text-center text-xs font-medium leading-tight text-black">
                      {category.title}
                    </span>
                    <span className="sr-only">
                      Category {index + 1} of {SERVICE_CATEGORIES.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <AnimatePresence initial={false} mode="wait">
            {selectedCategory && (
              <motion.section
                key={selectedCategory.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeOut' }}
                className="mt-5 flex flex-col"
                aria-labelledby="subcategory-heading"
              >
                <div className="mb-3">
                  <div className="flex items-center gap-2">
                    <h2
                      id="subcategory-heading"
                      className="text-lg font-semibold tracking-tight text-black"
                    >
                      {selectedCategory.title}
                    </h2>
                    <ChevronRight className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                    <span className="text-sm text-black">
                      {selectedCategory.subtitle}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-black">
                    {selectedCategory.description}
                  </p>
                </div>

                {selectedCategory.subcategories.length > 0 ? (
                  <div className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-6 py-2">
                    {selectedCategory.subcategories.map((subcategory) => {
                      const SubIcon = subcategory.icon;
                      const activeSub = selectedSubcategoryId === subcategory.id;
                      const completedCount = subcategoryCompleteCount(subcategory.nodes);
                      const isCompleted =
                        subcategory.serviceCount > 0 &&
                        completedCount === subcategory.serviceCount;
                      const buttonStyle = isCompleted
                        ? SERVICE_STATUS_STYLES.completed.button
                        : activeSub
                          ? SERVICE_STATUS_STYLES.in_progress.button
                          : SERVICE_STATUS_STYLES.pending.button;

                      return (
                        <button
                          type="button"
                          key={subcategory.id}
                          onClick={() => selectSubcategory(subcategory.id)}
                          aria-pressed={activeSub}
                          className="group flex w-[112px] flex-col items-center text-center focus-visible:outline-none"
                        >
                          <span
                            className={`relative flex h-[68px] w-[68px] items-center justify-center rounded-full border-[3px] transition-transform duration-100 group-active:translate-y-[4px] group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-black ${buttonStyle} ${
                              activeSub ? 'ring-2 ring-sky-500 ring-offset-2' : ''
                            }`}
                          >
                            <SubIcon className="h-7 w-7" aria-hidden="true" />
                            {isCompleted && (
                              <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-black bg-emerald-300 text-emerald-950">
                                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                              </span>
                            )}
                          </span>
                          <span className="mt-2.5 text-sm font-semibold leading-tight text-black">
                            {subcategory.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-lg border border-black bg-white p-6 text-sm text-black">
                    Für diese Lebenslage sind in den Beispieldaten noch keine Dienste hinterlegt.
                  </div>
                )}

                <AnimatePresence initial={false} mode="wait">
                  {selectedSubcategory && treeLayout && (
                    <motion.div
                      key={selectedSubcategory.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeOut' }}
                      className="mt-6 flex flex-col border-t border-black/15 pt-5"
                      aria-labelledby="mobile-pathway-heading"
                    >
                      <div className="mb-3">
                        <div className="flex items-center gap-2">
                          <h3
                            id="mobile-pathway-heading"
                            className="text-lg font-semibold tracking-tight text-black"
                          >
                            {selectedSubcategory.title}
                          </h3>
                          <ChevronRight className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                          <span className="text-sm text-black">Your path</span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-black">
                          {selectedSubcategory.description}
                        </p>
                      </div>

                      <MobileServiceTree
                        category={selectedSubcategory}
                        layout={treeLayout}
                        completedStepIds={completedStepIds}
                        onSelectNode={handleSelectNode}
                      />

                      <p className="mt-3 text-sm text-black">
                        Tap a step to see required documents and details
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.section>
            )}
          </AnimatePresence>
        </div>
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
