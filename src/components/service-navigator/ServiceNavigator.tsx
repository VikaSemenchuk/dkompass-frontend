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
import { getServiceStatus } from './servicePresentation';
import { SERVICE_CATEGORIES, type ServiceNode } from './serviceData';
import type { UserProfile } from './Types';
import { createServiceTreeLayout } from './treeLayout';
import { useIsMobile } from './useIsMobile';

export interface ServiceNavigatorProps {
  profile: UserProfile;
  className?: string;
}

export function ServiceNavigator({ profile, className }: ServiceNavigatorProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [completedStepIds, setCompletedStepIds] = useState<ReadonlySet<string>>(
    () => new Set(profile.completedSteps),
  );
  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();
  const selectedCategory =
    SERVICE_CATEGORIES.find((category) => category.id === selectedCategoryId) ?? null;
  const treeLayout = useMemo(
    () => (selectedCategory ? createServiceTreeLayout(selectedCategory.nodes) : null),
    [selectedCategory],
  );
  const selectedNode =
    selectedCategory?.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedStatus = selectedNode
    ? getServiceStatus(selectedNode, completedStepIds)
    : null;

  useEffect(() => {
    if (!selectedNodeId) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNodeId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedNodeId]);

  const selectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setSelectedNodeId(null);
  };

  const toggleCompleted = (node: ServiceNode) => {
    setCompletedStepIds((current) => {
      const next = new Set(current);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      return next;
    });
  };

  const categoryCompleteCount = (categoryId: string) => {
    const category = SERVICE_CATEGORIES.find((item) => item.id === categoryId);
    return (
      category?.nodes.filter(
        (node) => getServiceStatus(node, completedStepIds) === 'completed',
      ).length ?? 0
    );
  };

  return (
    <main
      className={`relative isolate min-h-screen overflow-hidden bg-white text-black ${className ?? ''}`}
    >
      <div className="mx-auto flex min-h-screen w-full max-w-[1480px] flex-col px-5 pb-8 pt-5 sm:px-8 lg:px-12">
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

        <section className="flex flex-col justify-between gap-3 py-6 sm:flex-row sm:items-end sm:py-7">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-black">
              <span className="h-px w-5 bg-black" />
              Your personal roadmap
            </p>
            <h1 className="text-4xl font-semibold leading-tight tracking-[-0.04em] text-black md:text-5xl">
              A new start, made simpler.
            </h1>
            <p className="mt-2 max-w-xl text-base leading-7 text-black">
              Your essential services in {profile.city}, organised one step at a time.
            </p>
          </div>
          <div className="flex items-center gap-2 self-start rounded-lg border border-black bg-white px-3 py-2 sm:self-auto">
            <span className="flex h-7 w-7 items-center justify-center rounded-full border border-emerald-600 bg-white text-emerald-700">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-black">
                {completedStepIds.size} steps completed
              </span>
              <span className="mt-0.5 block text-sm text-black">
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
            <span className="hidden text-sm font-medium uppercase tracking-[0.14em] text-black sm:block">
              {String(SERVICE_CATEGORIES.length).padStart(2, '0')} pathways
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-5">
            {SERVICE_CATEGORIES.map((category, index) => {
              const Icon = category.icon;
              const active = selectedCategoryId === category.id;
              return (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => selectCategory(category.id)}
                  aria-pressed={active}
                  className={`group flex min-h-[108px] min-w-0 flex-col items-start gap-2 rounded-lg border border-black bg-white p-3 text-left text-black transition-[background-color,transform] duration-200 hover:-translate-y-0.5 hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black md:min-h-[88px] md:flex-row md:items-center md:gap-3 ${
                    active
                      ? 'ring-1 ring-black'
                      : ''
                  }`}
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-black bg-white text-black"
                  >
                    <Icon className="h-[17px] w-[17px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block whitespace-normal break-words text-base font-semibold leading-5 text-black"
                    >
                      {category.title}
                    </span>
                    <span className="mt-1 block text-sm leading-5 text-black">
                      {categoryCompleteCount(category.id)} / {category.nodes.length} complete
                    </span>
                  </span>
                  <span
                    className={`hidden h-1.5 w-1.5 shrink-0 rounded-full md:block ${
                      active
                        ? 'bg-black'
                        : 'bg-neutral-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="sr-only">
                    Category {index + 1} of {SERVICE_CATEGORIES.length}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <AnimatePresence initial={false} mode="wait">
          {selectedCategory && treeLayout && (
            <motion.section
              key={selectedCategory.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.24, ease: 'easeOut' }}
              className="mt-5 flex flex-col md:mt-6"
              aria-labelledby="pathway-heading"
            >
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2
                      id="pathway-heading"
                      className="text-lg font-semibold tracking-tight text-black"
                    >
                      {selectedCategory.title}
                    </h2>
                    <ChevronRight className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                    <span className="text-sm text-black">
                      {isMobile ? 'Your path' : selectedCategory.subtitle}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-black">
                    {selectedCategory.description}
                  </p>
                </div>
                <div
                  className="flex items-center gap-3 text-sm text-black"
                  aria-label="Path status legend"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                    Complete
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-600" />
                    In progress
                  </span>
                  <span className="hidden items-center gap-1.5 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-neutral-500" />
                    Up next
                  </span>
                </div>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={isMobile ? 'mobile-tree' : 'desktop-tree'}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                >
                  {isMobile ? (
                    <MobileServiceTree
                      category={selectedCategory}
                      layout={treeLayout}
                      completedStepIds={completedStepIds}
                      onSelectNode={setSelectedNodeId}
                    />
                  ) : (
                    <DesktopServiceTree
                      category={selectedCategory}
                      layout={treeLayout}
                      completedStepIds={completedStepIds}
                      onSelectNode={setSelectedNodeId}
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              <p className="mt-3 text-sm text-black">
                {isMobile
                  ? 'Tap a step to see required documents and details'
                  : 'Select a service card to see what to expect'}
              </p>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <ServiceDetailsOverlay
        categoryTitle={selectedCategory?.title ?? ''}
        categoryDocuments={selectedCategory?.documents}
        isMobile={isMobile}
        node={selectedNode}
        status={selectedStatus}
        onClose={() => setSelectedNodeId(null)}
        onToggleCompleted={toggleCompleted}
      />
    </main>
  );
}
