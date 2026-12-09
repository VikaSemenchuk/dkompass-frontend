import { useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Compass,
  GitBranch,
  Languages,
  LayoutList,
  LogIn,
  MousePointerClick,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { fetchCatalogGraph, type CatalogLang } from '../api/catalogApi';
import {
  fetchUserProgress,
  ProgressApiError,
  setStepStatus,
  type ApiStepProgress,
  type UserStepStatus,
} from '../api/progressApi';
import { useAuth } from '../auth/useAuth';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { UserMenu } from '../components/auth/UserMenu';
import { DesktopServiceTree } from '../components/service-navigator/DesktopServiceTree';
import { DesktopSidebar } from '../components/service-navigator/DesktopSidebar';
import {
  BrandMark,
  ProgressBar,
} from '../components/service-navigator/MapChrome';
import { MobileServiceTree } from '../components/service-navigator/MobileServiceTree';
import {
  buildServiceCategoriesFromGraph,
  type ServiceCategory,
  type ServiceNode,
  type ServiceSubcategory,
} from '../components/service-navigator/serviceData';
import {
  getServiceStatus,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from '../components/service-navigator/servicePresentation';
import { createServiceTreeLayout } from '../components/service-navigator/treeLayout';
import i18n from '../i18n';

type ProgressStatusFilter = 'all' | 'in_progress' | 'completed';
type MobileProgressView = 'cards' | 'tree';

interface TrackedServiceItem {
  service: ServiceNode;
  category: ServiceCategory;
  subcategory: ServiceSubcategory;
  status: 'in_progress' | 'completed';
  updatedAt: string | null;
}

const EMPTY_STEP_SET: ReadonlySet<string> = new Set();
const EMPTY_UPDATED_MAP: ReadonlyMap<string, string | null> = new Map();

function formatStepDate(value: string | null, locale: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

function compareByUpdatedDesc(
  a: TrackedServiceItem,
  b: TrackedServiceItem,
): number {
  const timeA = a.updatedAt ? Date.parse(a.updatedAt) : 0;
  const timeB = b.updatedAt ? Date.parse(b.updatedAt) : 0;
  if (timeA !== timeB) return timeB - timeA;
  return a.service.title.localeCompare(b.service.title);
}

function buildPersonalTreeNodes(
  subcategory: ServiceSubcategory,
  completedStepIds: ReadonlySet<string>,
  inProgressStepIds: ReadonlySet<string>,
): ServiceNode[] {
  const root = subcategory.nodes.find((node) => !node.parentId);
  if (!root) return [];

  const trackedServices = subcategory.nodes.filter(
    (node) =>
      node.kind === 'service' &&
      (completedStepIds.has(node.id) || inProgressStepIds.has(node.id)),
  );
  if (trackedServices.length === 0) return [];

  const nodesById = new Map(subcategory.nodes.map((node) => [node.id, node]));
  const groupIds = new Set(
    subcategory.nodes
      .filter((node) => node.kind === 'group')
      .map((node) => node.id),
  );
  const keepIds = new Set<string>([root.id]);

  for (const service of trackedServices) {
    keepIds.add(service.id);
    let cursorId = service.parentId;
    const seen = new Set<string>([service.id]);

    while (cursorId && !seen.has(cursorId)) {
      seen.add(cursorId);
      const ancestor = nodesById.get(cursorId);
      if (!ancestor) break;
      if (ancestor.kind !== 'group') {
        keepIds.add(ancestor.id);
      }
      cursorId = ancestor.parentId;
    }
  }

  return subcategory.nodes
    .filter((node) => keepIds.has(node.id))
    .map((node) =>
      node.parentId && groupIds.has(node.parentId)
        ? { ...node, parentId: root.id }
        : node,
    );
}

function pickDefaultSubcategoryId(
  category: ServiceCategory | null,
  completedStepIds: ReadonlySet<string>,
  inProgressStepIds: ReadonlySet<string>,
): string | null {
  if (!category) return null;

  const withInProgress = category.subcategories.find((sub) =>
    sub.nodes.some(
      (node) => node.kind === 'service' && inProgressStepIds.has(node.id),
    ),
  );
  if (withInProgress) return withInProgress.id;

  const withCompleted = category.subcategories.find((sub) =>
    sub.nodes.some(
      (node) => node.kind === 'service' && completedStepIds.has(node.id),
    ),
  );
  if (withCompleted) return withCompleted.id;

  return category.subcategories[0]?.id ?? null;
}

function pickDefaultCategoryId(
  categories: readonly ServiceCategory[],
  completedStepIds: ReadonlySet<string>,
  inProgressStepIds: ReadonlySet<string>,
): string | null {
  const withInProgress = categories.find((category) =>
    category.subcategories.some((sub) =>
      sub.nodes.some(
        (node) => node.kind === 'service' && inProgressStepIds.has(node.id),
      ),
    ),
  );
  if (withInProgress) return withInProgress.id;

  const withCompleted = categories.find((category) =>
    category.subcategories.some((sub) =>
      sub.nodes.some(
        (node) => node.kind === 'service' && completedStepIds.has(node.id),
      ),
    ),
  );
  if (withCompleted) return withCompleted.id;

  return categories[0]?.id ?? null;
}

export function Progress() {
  const { t } = useTranslation();
  const { token, isAuthenticated, logout } = useAuth();
  const prefersReducedMotion = useReducedMotion();
  const lang = i18n.language as CatalogLang;

  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [isLoadingGraph, setIsLoadingGraph] = useState(true);
  const [graphError, setGraphError] = useState<string | null>(null);
  const [graphReloadKey, setGraphReloadKey] = useState(0);
  const [graphNotice, setGraphNotice] = useState<'ai' | 'missing' | null>(null);

  const [progressState, setProgressState] = useState<{
    token: string;
    reloadKey: number;
    completedStepIds: ReadonlySet<string>;
    inProgressStepIds: ReadonlySet<string>;
    updatedAtByStep: ReadonlyMap<string, string | null>;
  } | null>(null);
  const [progressErrorState, setProgressErrorState] = useState<{
    token: string;
    reloadKey: number;
    message: string;
  } | null>(null);
  const [progressReloadKey, setProgressReloadKey] = useState(0);
  const [progressSaveError, setProgressSaveError] = useState<string | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ProgressStatusFilter>('all');
  const [mobileView, setMobileView] = useState<MobileProgressView>('cards');

  const tokenRef = useRef<string | null>(token);
  const logoutRef = useRef(logout);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const controller = new AbortController();

    fetchCatalogGraph(lang, controller.signal)
      .then((graph) => {
        setCategories(buildServiceCategoriesFromGraph(graph));
        setGraphError(null);
        setGraphNotice(
          graph.translationMissing ? 'missing' : graph.isAiTranslated ? 'ai' : null,
        );
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        const message =
          error instanceof Error
            ? error.message
            : i18n.t('map.errors.servicesLoadFailed');
        setGraphError(message);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingGraph(false);
        }
      });

    return () => controller.abort();
  }, [graphReloadKey, lang, isAuthenticated]);

  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    fetchUserProgress(token, controller.signal)
      .then((progress) => {
        const updatedMap = new Map<string, string | null>();
        for (const step of progress.steps) {
          updatedMap.set(step.pvogId, step.updatedAt);
        }
        setProgressState({
          token,
          reloadKey: progressReloadKey,
          completedStepIds: new Set(progress.completedSteps),
          inProgressStepIds: new Set(progress.inProgressSteps),
          updatedAtByStep: updatedMap,
        });
        setProgressErrorState(null);
        setProgressSaveError(null);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (error instanceof ProgressApiError && error.status === 401) {
          logoutRef.current();
          setProgressSaveError(i18n.t('auth.errors.sessionExpired'));
          return;
        }
        const message =
          error instanceof Error
            ? error.message
            : i18n.t('progress.errors.loadFailed');
        setProgressErrorState({
          token,
          reloadKey: progressReloadKey,
          message,
        });
      });

    return () => controller.abort();
  }, [token, progressReloadKey]);

  const progressError =
    token &&
    progressErrorState?.token === token &&
    progressErrorState.reloadKey === progressReloadKey
      ? progressErrorState.message
      : null;

  const isLoadingProgress = Boolean(
    token &&
      (progressState?.token !== token ||
        progressState.reloadKey !== progressReloadKey) &&
      !progressError,
  );

  const completedStepIds = useMemo(
    () =>
      token && progressState?.token === token
        ? progressState.completedStepIds
        : EMPTY_STEP_SET,
    [token, progressState],
  );

  const inProgressStepIds = useMemo(
    () =>
      token && progressState?.token === token
        ? progressState.inProgressStepIds
        : EMPTY_STEP_SET,
  [token, progressState],
  );

  const updatedAtByStep = useMemo(
    () =>
      token && progressState?.token === token
        ? progressState.updatedAtByStep
        : EMPTY_UPDATED_MAP,
    [token, progressState],
  );

  const effectiveCategoryId = useMemo(() => {
    if (
      selectedCategoryId &&
      categories.some((category) => category.id === selectedCategoryId)
    ) {
      return selectedCategoryId;
    }
    return pickDefaultCategoryId(categories, completedStepIds, inProgressStepIds);
  }, [categories, selectedCategoryId, completedStepIds, inProgressStepIds]);

  const selectedCategory = useMemo(
    () =>
      categories.find((category) => category.id === effectiveCategoryId) ?? null,
    [categories, effectiveCategoryId],
  );

  const effectiveSubcategoryId = useMemo(() => {
    if (!selectedCategory) return null;
    if (
      selectedSubcategoryId &&
      selectedCategory.subcategories.some(
        (sub) => sub.id === selectedSubcategoryId,
      )
    ) {
      return selectedSubcategoryId;
    }
    return pickDefaultSubcategoryId(
      selectedCategory,
      completedStepIds,
      inProgressStepIds,
    );
  }, [
    selectedCategory,
    selectedSubcategoryId,
    completedStepIds,
    inProgressStepIds,
  ]);

  const selectedSubcategory = useMemo(
    () =>
      selectedCategory?.subcategories.find(
        (sub) => sub.id === effectiveSubcategoryId,
      ) ?? null,
    [selectedCategory, effectiveSubcategoryId],
  );

  const totalServiceCount = useMemo(
    () => categories.reduce((sum, category) => sum + category.serviceCount, 0),
    [categories],
  );

  const subcategoryCompleteCount = (nodes: readonly ServiceNode[]) =>
    nodes.filter(
      (node) =>
        node.kind === 'service' &&
        getServiceStatus(node, completedStepIds, inProgressStepIds) ===
          'completed',
    ).length;

  const categoryCompleteCount = (categoryId: string) => {
    const category = categories.find((item) => item.id === categoryId);
    return (
      category?.subcategories.reduce(
        (sum, sub) => sum + subcategoryCompleteCount(sub.nodes),
        0,
      ) ?? 0
    );
  };

  const overallCompletedCount = useMemo(() => {
    let count = 0;
    for (const category of categories) {
      for (const sub of category.subcategories) {
        for (const node of sub.nodes) {
          if (node.kind === 'service' && completedStepIds.has(node.id)) {
            count += 1;
          }
        }
      }
    }
    return count;
  }, [categories, completedStepIds]);

  const overallInProgressCount = useMemo(() => {
    let count = 0;
    for (const category of categories) {
      for (const sub of category.subcategories) {
        for (const node of sub.nodes) {
          if (
            node.kind === 'service' &&
            !completedStepIds.has(node.id) &&
            inProgressStepIds.has(node.id)
          ) {
            count += 1;
          }
        }
      }
    }
    return count;
  }, [categories, completedStepIds, inProgressStepIds]);

  const subcategoryTrackedItems = useMemo(() => {
    if (!selectedCategory || !selectedSubcategory) return [];
    const items: TrackedServiceItem[] = [];
    for (const node of selectedSubcategory.nodes) {
      if (node.kind !== 'service') continue;
      if (completedStepIds.has(node.id)) {
        items.push({
          service: node,
          category: selectedCategory,
          subcategory: selectedSubcategory,
          status: 'completed',
          updatedAt: updatedAtByStep.get(node.id) ?? null,
        });
      } else if (inProgressStepIds.has(node.id)) {
        items.push({
          service: node,
          category: selectedCategory,
          subcategory: selectedSubcategory,
          status: 'in_progress',
          updatedAt: updatedAtByStep.get(node.id) ?? null,
        });
      }
    }
    return items;
  }, [
    selectedCategory,
    selectedSubcategory,
    completedStepIds,
    inProgressStepIds,
    updatedAtByStep,
  ]);

  const inProgressItems = useMemo(
    () =>
      subcategoryTrackedItems
        .filter((item) => item.status === 'in_progress')
        .sort(compareByUpdatedDesc),
    [subcategoryTrackedItems],
  );

  const completedItems = useMemo(
    () =>
      subcategoryTrackedItems
        .filter((item) => item.status === 'completed')
        .sort(compareByUpdatedDesc),
    [subcategoryTrackedItems],
  );

  const personalTreeNodes = useMemo(
    () =>
      selectedSubcategory
        ? buildPersonalTreeNodes(
            selectedSubcategory,
            completedStepIds,
            inProgressStepIds,
          )
        : [],
    [selectedSubcategory, completedStepIds, inProgressStepIds],
  );

  const personalTreeLayout = useMemo(
    () =>
      personalTreeNodes.length > 0
        ? createServiceTreeLayout(personalTreeNodes)
        : null,
    [personalTreeNodes],
  );

  const handleSelectCategory = (categoryId: string) => {
    const nextCategory =
      categories.find((category) => category.id === categoryId) ?? null;
    setSelectedCategoryId(categoryId);
    setSelectedSubcategoryId(
      pickDefaultSubcategoryId(
        nextCategory,
        completedStepIds,
        inProgressStepIds,
      ),
    );
    setSelectedNodeId(null);
    setStatusFilter('all');
  };

  const handleSelectSubcategory = (subcategoryId: string) => {
    setSelectedSubcategoryId(subcategoryId);
    setSelectedNodeId(null);
    setStatusFilter('all');
  };

  const handleSelectTreeNode = (nodeId: string) => {
    if (!selectedSubcategory || nodeId === selectedSubcategory.id) {
      setSelectedNodeId(null);
      return;
    }

    const matchedItem = subcategoryTrackedItems.find(
      (item) => item.service.id === nodeId,
    );
    if (!matchedItem) {
      setSelectedNodeId(null);
      return;
    }

    if (statusFilter !== 'all' && statusFilter !== matchedItem.status) {
      setStatusFilter('all');
    }
    setSelectedNodeId(nodeId);

    requestAnimationFrame(() => {
      document.getElementById(`progress-card-${nodeId}`)?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    });
  };

  const handleChangeStatus = (stepId: string, nextStatus: UserStepStatus) => {
    if (!isAuthenticated || !token) return;

    const prevCompleted = new Set(completedStepIds);
    const prevInProgress = new Set(inProgressStepIds);
    const prevUpdatedMap = new Map(updatedAtByStep);

    setProgressSaveError(null);
    setProgressState((current) => {
      const baseCompleted =
        current?.token === token ? current.completedStepIds : EMPTY_STEP_SET;
      const baseInProgress =
        current?.token === token ? current.inProgressStepIds : EMPTY_STEP_SET;
      const baseUpdated =
        current?.token === token ? current.updatedAtByStep : EMPTY_UPDATED_MAP;

      const nextCompleted = new Set(baseCompleted);
      const nextInProgress = new Set(baseInProgress);
      const nextUpdated = new Map(baseUpdated);

      nextCompleted.delete(stepId);
      nextInProgress.delete(stepId);
      if (nextStatus === 'completed') {
        nextCompleted.add(stepId);
        nextUpdated.set(stepId, new Date().toISOString());
      } else if (nextStatus === 'in_progress') {
        nextInProgress.add(stepId);
        nextUpdated.set(stepId, new Date().toISOString());
      } else {
        nextUpdated.delete(stepId);
      }

      return {
        token,
        reloadKey: progressReloadKey,
        completedStepIds: nextCompleted,
        inProgressStepIds: nextInProgress,
        updatedAtByStep: nextUpdated,
      };
    });

    if (nextStatus === 'not_started' && selectedNodeId === stepId) {
      setSelectedNodeId(null);
    }

    void setStepStatus(token, stepId, nextStatus)
      .then((updated) => {
        if (tokenRef.current !== token) return;
        const updatedMap = new Map<string, string | null>();
        for (const step of updated.steps as readonly ApiStepProgress[]) {
          updatedMap.set(step.pvogId, step.updatedAt);
        }
        setProgressState({
          token,
          reloadKey: progressReloadKey,
          completedStepIds: new Set(updated.completedSteps),
          inProgressStepIds: new Set(updated.inProgressSteps),
          updatedAtByStep: updatedMap,
        });
      })
      .catch((error: unknown) => {
        setProgressState((current) => {
          if (current?.token !== token) return current;
          return {
            token,
            reloadKey: current.reloadKey,
            completedStepIds: prevCompleted,
            inProgressStepIds: prevInProgress,
            updatedAtByStep: prevUpdatedMap,
          };
        });
        if (error instanceof ProgressApiError && error.status === 401) {
          logoutRef.current();
          setProgressSaveError(i18n.t('auth.errors.sessionExpired'));
          return;
        }
        setProgressSaveError(i18n.t('map.errors.progressSaveFailed'));
      });
  };

  const showInProgressSection =
    (statusFilter === 'all' || statusFilter === 'in_progress') &&
    inProgressItems.length > 0;
  const showCompletedSection =
    (statusFilter === 'all' || statusFilter === 'completed') &&
    completedItems.length > 0;
  const isFilteredEmpty = !showInProgressSection && !showCompletedSection;

  const renderTrackedCard = (item: TrackedServiceItem) => {
    const isSelected = selectedNodeId === item.service.id;
    const isCompleted = item.status === 'completed';
    const formattedDate = formatStepDate(item.updatedAt, i18n.language);
    const inProgressStyle = SERVICE_STATUS_STYLES.in_progress;

    return (
      <article
        key={item.service.id}
        id={`progress-card-${item.service.id}`}
        className={`flex flex-col rounded-2xl border p-4 transition-all duration-150 ${
          isCompleted
            ? 'border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_8px_24px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]'
            : 'border-teal-ink/20 bg-background/20 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_10px_28px_-12px_color-mix(in_srgb,var(--teal-ink)_16%,transparent)]'
        } ${
          isSelected
            ? 'ring-2 ring-teal-ink/45 ring-offset-2 ring-offset-background-soft'
            : ''
        }`}
      >
        <button
          type="button"
          onClick={() => setSelectedNodeId(item.service.id)}
          aria-pressed={isSelected}
          className="w-full cursor-pointer rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
        >
          <div className="flex items-center justify-between gap-2">
            {isCompleted ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-teal-ink bg-teal-ink px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-surface">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-background"
                />
                {t('map.status.completed')}
              </span>
            ) : (
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${inProgressStyle.chip}`}
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full bg-teal-ink ${
                    prefersReducedMotion ? '' : 'animate-pulse'
                  }`}
                />
                {t(inProgressStyle.labelKey)}
              </span>
            )}

            {formattedDate && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground/55">
                <Clock size={11} {...ICON_STROKE} aria-hidden="true" />
                <span>{formattedDate}</span>
              </span>
            )}
          </div>

          <h3 className="mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-emerald-ink">
            {item.service.title}
          </h3>
          {item.service.description && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground/75">
              {item.service.description}
            </p>
          )}
        </button>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-teal-ink/10 pt-3">
          {isCompleted ? (
            <>
              <button
                type="button"
                onClick={() =>
                  handleChangeStatus(item.service.id, 'in_progress')
                }
                className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/20 bg-background/25 px-3 py-1.5 text-xs font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <Play size={13} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.moveToInProgress')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleChangeStatus(item.service.id, 'not_started')
                }
                aria-label={t('progress.actions.resetAria', {
                  title: item.service.title,
                })}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-3 py-1.5 text-xs font-semibold text-foreground/80 transition-colors duration-150 hover:border-teal-ink/30 hover:bg-surface hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <RotateCcw size={13} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('progress.actions.reset')}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleChangeStatus(item.service.id, 'completed')}
                className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-3 py-1.5 text-xs font-semibold text-surface shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_22%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <Check size={14} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('map.details.markCompleted')}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleChangeStatus(item.service.id, 'not_started')
                }
                aria-label={t('progress.actions.removeAria', {
                  title: item.service.title,
                })}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-semibold text-foreground/80 transition-colors duration-150 hover:border-teal-ink/30 hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <RotateCcw size={13} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('progress.actions.remove')}</span>
              </button>
            </>
          )}

          <Link
            to={`/map?service=${encodeURIComponent(item.service.id)}`}
            aria-label={t('progress.actions.openOnMapAria', {
              title: item.service.title,
            })}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-semibold text-teal-ink transition-colors duration-150 hover:border-teal-ink/30 hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <span>{t('progress.actions.openOnMap')}</span>
            <ArrowUpRight size={13} {...ICON_STROKE} aria-hidden="true" />
          </Link>
        </div>
      </article>
    );
  };

  const renderStatusFilters = () => (
    <div
      role="group"
      aria-label={t('progress.filters.aria')}
      className="flex flex-wrap items-center gap-2"
    >
      {(
        [
          {
            key: 'all' as const,
            label: t('progress.filters.all'),
            count: subcategoryTrackedItems.length,
          },
          {
            key: 'in_progress' as const,
            label: t('map.status.inProgress'),
            count: inProgressItems.length,
          },
          {
            key: 'completed' as const,
            label: t('map.status.completed'),
            count: completedItems.length,
          },
        ] as const
      ).map((tab) => {
        const active = statusFilter === tab.key;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            aria-pressed={active}
            className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
              active
                ? 'border-teal-ink/35 bg-background/30 text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_12%,transparent)]'
                : 'border-teal-ink/15 bg-surface text-foreground/75 hover:border-teal-ink/30 hover:text-emerald-ink'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums ${
                active
                  ? 'bg-surface/85 text-teal-ink'
                  : 'bg-background-soft text-foreground/60'
              }`}
            >
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );

  const renderCardsEmptyState = () => (
    <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 text-center shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-teal-ink/15 bg-background/25 text-teal-ink">
        <Compass size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
      </div>
      <h2 className="mt-3.5 text-base font-bold text-emerald-ink">
        {subcategoryTrackedItems.length === 0 && selectedSubcategory
          ? t('progress.empty.subcategoryTitle', {
              title: selectedSubcategory.title,
            })
          : t('progress.empty.filteredTitle')}
      </h2>
      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-foreground/70">
        {subcategoryTrackedItems.length === 0
          ? t('progress.empty.subcategoryDescription')
          : t('progress.empty.filteredDescription')}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {subcategoryTrackedItems.length > 0 && statusFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-teal-ink/15 bg-background-soft px-3.5 py-1.5 text-xs font-semibold text-emerald-ink transition-colors hover:border-teal-ink/30 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            {t('progress.filters.resetFilters')}
          </button>
        )}
        <Link
          to="/map"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-4 py-1.5 text-xs font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
        >
          <Compass size={14} {...ICON_STROKE} aria-hidden="true" />
          <span>{t('progress.empty.openMap')}</span>
        </Link>
      </div>
    </div>
  );

  const renderCardSections = () => (
    <div className="flex flex-col gap-5">
      {showInProgressSection && (
        <section aria-labelledby="progress-in-progress-heading">
          <div className="mb-2.5 flex items-center gap-2">
            <h2
              id="progress-in-progress-heading"
              className="text-sm font-bold tracking-[-0.01em] text-emerald-ink"
            >
              {t('progress.sections.inProgress')}
            </h2>
            <span className="rounded-full border border-teal-ink/15 bg-background/30 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-ink">
              {inProgressItems.length}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {inProgressItems.map(renderTrackedCard)}
          </div>
        </section>
      )}

      {showCompletedSection && (
        <section aria-labelledby="progress-completed-heading">
          <div className="mb-2.5 flex items-center gap-2">
            <h2
              id="progress-completed-heading"
              className="text-sm font-bold tracking-[-0.01em] text-emerald-ink"
            >
              {t('progress.sections.completed')}
            </h2>
            <span className="rounded-full border border-teal-ink/15 bg-surface px-2 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-ink">
              {completedItems.length}
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {completedItems.map(renderTrackedCard)}
          </div>
        </section>
      )}
    </div>
  );

  return (
    <main className="relative isolate min-h-screen overflow-x-clip bg-background-soft text-foreground">
      {/* ───────────── Top bar (matching /map) ───────────── */}
      <header className="sticky top-0 z-40 border-b border-teal-ink/10 bg-background-soft/90 backdrop-blur-md">
        <div className="flex h-14 w-full items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 md:h-16 lg:px-8">
          <Link
            to="/"
            aria-label={t('map.navigator.home')}
            className="group flex min-h-11 items-center gap-2 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:gap-3"
          >
            <BrandMark className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
            <span className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold leading-none tracking-[-0.02em] text-emerald-ink sm:text-base">
                dkompass
              </span>
              <span
                className="hidden h-3.5 w-px self-center bg-teal-ink/15 sm:block"
                aria-hidden="true"
              />
              <span className="hidden text-xs font-medium leading-none text-foreground/60 sm:inline">
                {t('progress.header.title')}
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <Link
              to="/map"
              aria-label={t('map.navigator.serviceMap')}
              className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9 sm:px-3"
            >
              <Compass
                size={14}
                {...ICON_STROKE}
                aria-hidden="true"
                className="shrink-0 text-teal-ink"
              />
              <span className="hidden sm:inline">
                {t('map.navigator.serviceMap')}
              </span>
            </Link>
            <LanguageSwitcher />
            <UserMenu />
          </div>
        </div>
      </header>

      {isAuthenticated && graphNotice && (
        <p
          role="status"
          className="pointer-events-none fixed right-3 top-[3.75rem] z-30 flex max-w-[16rem] items-start gap-2 rounded-2xl border border-teal-ink/15 bg-acid-yellow/50 px-3 py-2 text-xs font-medium leading-snug text-emerald-ink shadow-[0_4px_16px_color-mix(in_srgb,var(--emerald-ink)_10%,transparent)] backdrop-blur-sm sm:max-w-xs md:right-6 md:top-[4.5rem]"
        >
          <Languages
            size={14}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-teal-ink"
          />
          <span>
            {graphNotice === 'ai'
              ? t('map.aiNotice')
              : t('map.translationMissing')}
          </span>
        </p>
      )}

      {progressSaveError && (
        <div
          role="alert"
          className="border-b border-teal-ink/15 bg-amber-soft/50 px-4 py-2.5 sm:px-6 lg:px-8"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-emerald-ink sm:text-sm">
              <AlertTriangle
                size={ICON_SIZE.sm}
                {...ICON_STROKE}
                aria-hidden="true"
                className="shrink-0 text-teal-ink"
              />
              <span>{progressSaveError}</span>
            </p>
            <button
              type="button"
              onClick={() => setProgressSaveError(null)}
              aria-label={t('map.navigator.closeError')}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-teal-ink/15 bg-surface text-teal-ink transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              <X size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {!isAuthenticated ? (
        <section className="mx-auto max-w-xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-ink/15 bg-background/25 px-3 py-1 text-xs font-semibold text-emerald-ink">
              <Sparkles size={13} {...ICON_STROKE} aria-hidden="true" />
              {t('progress.guest.badge')}
            </span>
            <h1 className="mt-4 text-2xl font-bold leading-tight tracking-[-0.02em] text-emerald-ink sm:text-3xl">
              {t('progress.guest.title')}
            </h1>
            <p className="mt-2.5 text-sm font-normal leading-relaxed text-foreground/75">
              {t('progress.guest.description')}
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                to="/login"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2.5 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <LogIn size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('progress.guest.loginCta')}</span>
              </Link>
              <Link
                to="/map"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-teal-ink/15 bg-background-soft px-5 py-2.5 text-sm font-semibold text-emerald-ink transition-colors duration-150 hover:border-teal-ink/30 hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <Compass size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                <span>{t('progress.guest.exploreMapCta')}</span>
              </Link>
            </div>
          </div>
        </section>
      ) : isLoadingGraph || isLoadingProgress ? (
        <section
          aria-live="polite"
          aria-busy="true"
          className="w-full px-4 py-8 sm:px-6 lg:px-8"
        >
          <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:p-8">
            <p className="text-xs font-semibold tracking-[0.04em] text-teal-ink/75">
              {t('progress.loading.label')}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold leading-tight tracking-[-0.02em] text-emerald-ink sm:text-3xl">
              {t('progress.loading.title')}
            </h1>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl border border-teal-ink/10 bg-background-soft"
                />
              ))}
            </div>
          </div>
        </section>
      ) : graphError || progressError ? (
        <section
          role="alert"
          className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8"
        >
          <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:p-8">
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-ink/15 bg-amber-soft/50 px-3 py-1 text-xs font-semibold text-emerald-ink">
              <AlertTriangle size={14} {...ICON_STROKE} aria-hidden="true" />
              {t('map.navigator.connectionError')}
            </span>
            <h1 className="mt-4 text-2xl font-bold leading-tight tracking-[-0.02em] text-emerald-ink">
              {t('progress.errors.loadFailedTitle')}
            </h1>
            <p className="mt-2 text-sm font-normal leading-relaxed text-foreground/75">
              {graphError ?? progressError}
            </p>
            <button
              type="button"
              onClick={() => {
                if (graphError) {
                  setGraphError(null);
                  setIsLoadingGraph(true);
                  setGraphReloadKey((key) => key + 1);
                }
                if (progressError) {
                  setProgressErrorState(null);
                  setProgressReloadKey((key) => key + 1);
                }
              }}
              className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-teal-ink/20 bg-background/30 px-5 py-2.5 text-sm font-semibold text-emerald-ink transition-colors duration-150 hover:bg-background/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
            >
              <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
              {t('map.navigator.retry')}
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* ───────────── Desktop: full-bleed 3-zone workspace ───────────── */}
          <div className="hidden w-full flex-col md:flex md:px-6 md:py-6 lg:px-8">
            <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div className="min-w-0 max-w-3xl">
                <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground/55">
                  <span>
                    {selectedCategory?.title ?? t('progress.hero.eyebrow')}
                  </span>
                  {selectedSubcategory && (
                    <>
                      <ChevronRight
                        size={14}
                        {...ICON_STROKE}
                        aria-hidden="true"
                        className="text-foreground/35"
                      />
                      <span className="tabular-nums text-teal-ink">
                        {t('map.navigator.servicesCount', {
                          value: selectedSubcategory.serviceCount,
                        })}
                      </span>
                    </>
                  )}
                </p>
                <h1 className="mt-1.5 text-[clamp(1.5rem,2.1vw,2rem)] font-bold leading-tight tracking-tight text-emerald-ink text-balance">
                  {selectedSubcategory?.title ?? t('progress.hero.title')}
                </h1>
                <p className="mt-2 line-clamp-2 max-w-[66ch] text-sm font-normal leading-relaxed text-foreground/65">
                  {t('progress.hero.description')}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 xl:items-end">
                <ul className="flex flex-wrap items-center gap-2">
                  <li className="inline-flex items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-foreground/80 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-teal-ink"
                    />
                    <span>{t('map.status.completed')}</span>
                    <span className="font-semibold tabular-nums text-emerald-ink">
                      {overallCompletedCount}
                    </span>
                  </li>
                  <li className="inline-flex items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-medium text-foreground/80 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-background ring-1 ring-teal-ink/30"
                    />
                    <span>{t('map.status.inProgress')}</span>
                    <span className="font-semibold tabular-nums text-emerald-ink">
                      {overallInProgressCount}
                    </span>
                  </li>
                  <li className="inline-flex items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-3 py-1.5 text-xs font-semibold tabular-nums text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]">
                    <span>
                      {overallCompletedCount}/{totalServiceCount}
                    </span>
                    <span className="font-medium text-foreground/65">
                      {t('map.navigator.stepsDone')}
                    </span>
                  </li>
                </ul>
                <ProgressBar
                  value={overallCompletedCount}
                  total={totalServiceCount}
                  label={t('map.sidebar.overallProgress')}
                  className="w-full xl:w-72"
                />
              </div>
            </div>

            <div className="flex w-full items-start gap-6 lg:gap-8">
              <DesktopSidebar
                categories={categories}
                selectedCategoryId={effectiveCategoryId}
                selectedSubcategoryId={effectiveSubcategoryId}
                overallCompleted={overallCompletedCount}
                totalServiceCount={totalServiceCount}
                isPinned={isSidebarPinned}
                onTogglePin={() => setIsSidebarPinned((pinned) => !pinned)}
                onSelectCategory={handleSelectCategory}
                onSelectSubcategory={handleSelectSubcategory}
                getCategoryCompleteCount={categoryCompleteCount}
                getSubcategoryCompleteCount={subcategoryCompleteCount}
              />

              <div className="flex min-w-0 flex-1 flex-col gap-6 lg:flex-row lg:items-start">
                {/* ───────────── Center: selected subcategory cards ───────────── */}
                <section
                  aria-label={t('progress.header.title')}
                  className="flex min-w-0 flex-col gap-4 lg:w-[380px] lg:shrink-0 xl:w-[430px] 2xl:w-[480px]"
                >
                  {renderStatusFilters()}
                  {isFilteredEmpty ? renderCardsEmptyState() : renderCardSections()}
                </section>

                {/* ───────────── Right: pruned personal progress tree ───────────── */}
                <section
                  aria-label={t('progress.tree.heading')}
                  className="min-w-0 flex-1"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GitBranch
                        size={15}
                        {...ICON_STROKE}
                        aria-hidden="true"
                        className="text-teal-ink"
                      />
                      <h2 className="text-sm font-semibold text-emerald-ink">
                        {t('progress.tree.heading')}
                      </h2>
                    </div>
                    {selectedSubcategory && (
                      <span className="rounded-full border border-teal-ink/15 bg-surface px-3 py-1 text-xs font-medium tabular-nums text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]">
                        {t('progress.tree.activeCount', {
                          active: subcategoryTrackedItems.length,
                          total: selectedSubcategory.serviceCount,
                        })}
                      </span>
                    )}
                  </div>

                  {selectedSubcategory && personalTreeLayout ? (
                    <div className="flex flex-col">
                      <div className="relative rounded-3xl border border-teal-ink/15 bg-surface px-4 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] lg:px-6">
                        <DesktopServiceTree
                          category={selectedSubcategory}
                          layout={personalTreeLayout}
                          completedStepIds={completedStepIds}
                          inProgressStepIds={inProgressStepIds}
                          selectedNodeId={selectedNodeId}
                          onSelectNode={handleSelectTreeNode}
                        />
                      </div>

                      <p className="mt-3 flex items-center gap-2 text-xs font-medium text-foreground/55">
                        <MousePointerClick
                          size={14}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className="text-teal-ink/70"
                        />
                        <span>{t('progress.tree.selectHint')}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-3xl border border-teal-ink/15 bg-surface p-8 text-center shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-ink/15 bg-background/25 text-teal-ink">
                        <GitBranch
                          size={ICON_SIZE.lg}
                          {...ICON_STROKE}
                          aria-hidden="true"
                        />
                      </div>
                      <h3 className="mt-4 text-base font-bold text-emerald-ink">
                        {t('progress.tree.emptyTitle')}
                      </h3>
                      <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-foreground/70">
                        {t('progress.tree.emptyDescription')}
                      </p>
                      <Link
                        to="/map"
                        className="mt-5 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-teal-ink/20 bg-teal-ink px-5 py-2 text-sm font-semibold text-surface shadow-[0_2px_10px_color-mix(in_srgb,var(--teal-ink)_25%,transparent)] transition-all duration-150 hover:bg-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                      >
                        <Compass
                          size={ICON_SIZE.sm}
                          {...ICON_STROKE}
                          aria-hidden="true"
                        />
                        <span>{t('progress.empty.openMap')}</span>
                      </Link>
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>

          {/* ───────────── Mobile: compact navigation + cards / tree toggle ───────────── */}
          <div className="px-4 pb-8 md:hidden">
            <section
              className="pt-3"
              aria-label={t('map.navigator.exploreByCategory')}
            >
              <ul className="grid grid-cols-5 gap-1.5">
                {categories.map((category) => {
                  const Icon = category.icon;
                  const active = effectiveCategoryId === category.id;
                  const hasServices = category.serviceCount > 0;
                  return (
                    <li key={category.id} className="min-w-0">
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(category.id)}
                        aria-pressed={active}
                        className="group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-xl pb-0.5 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                      >
                        <span
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-150 active:scale-95 ${
                            active
                              ? 'border-teal-ink/30 bg-background/30 text-teal-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_16%,transparent)]'
                              : hasServices
                                ? 'border-teal-ink/15 bg-surface text-foreground/80 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] group-hover:border-teal-ink/30 group-hover:bg-background-soft'
                                : 'border-teal-ink/10 bg-surface/60 text-foreground/40'
                          }`}
                        >
                          <Icon
                            size={ICON_SIZE.md}
                            {...ICON_STROKE}
                            aria-hidden="true"
                          />
                        </span>
                        <span
                          lang="de"
                          className={`w-full hyphens-auto wrap-break-word text-[10.5px] leading-tight ${
                            active
                              ? 'font-semibold text-emerald-ink'
                              : hasServices
                                ? 'font-medium text-foreground/75'
                                : 'font-medium text-foreground/45'
                          }`}
                        >
                          {category.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {selectedCategory && selectedCategory.subcategories.length > 0 && (
              <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
                <ul
                  aria-label={t('map.navigator.areasAria', {
                    title: selectedCategory.title,
                  })}
                  className="flex w-max snap-x snap-proximity items-center gap-2"
                >
                  {selectedCategory.subcategories.map((subcategory) => {
                    const SubIcon = subcategory.icon;
                    const activeSub = effectiveSubcategoryId === subcategory.id;
                    const completedCount = subcategoryCompleteCount(
                      subcategory.nodes,
                    );
                    const isCompleted =
                      subcategory.serviceCount > 0 &&
                      completedCount === subcategory.serviceCount;

                    return (
                      <li key={subcategory.id} className="snap-start">
                        <button
                          type="button"
                          onClick={() => handleSelectSubcategory(subcategory.id)}
                          aria-pressed={activeSub}
                          className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                            activeSub
                              ? 'border-teal-ink/35 bg-background/30 font-semibold text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_14%,transparent)]'
                              : 'border-teal-ink/15 bg-surface font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] hover:border-teal-ink/30'
                          }`}
                        >
                          {isCompleted ? (
                            <Check
                              size={12}
                              strokeWidth={2.5}
                              aria-hidden="true"
                              className="shrink-0 text-teal-ink"
                            />
                          ) : (
                            <SubIcon
                              size={14}
                              {...ICON_STROKE}
                              aria-hidden="true"
                              className={
                                activeSub
                                  ? 'shrink-0 text-teal-ink'
                                  : 'shrink-0 text-foreground/55'
                              }
                            />
                          )}
                          <span>{subcategory.title}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums ${
                              activeSub
                                ? 'bg-surface/80 text-teal-ink'
                                : 'bg-background-soft text-foreground/55'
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
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-emerald-ink">
                  {selectedSubcategory?.title ?? t('progress.hero.title')}
                </h1>
                <p className="text-xs font-medium text-foreground/65">
                  {overallCompletedCount}/{totalServiceCount}{' '}
                  {t('map.navigator.stepsDone')} · {overallInProgressCount}{' '}
                  {t('map.status.inProgress')}
                </p>
              </div>

              {selectedSubcategory && personalTreeLayout && (
                <div
                  role="group"
                  aria-label={t('progress.tree.heading')}
                  className="inline-flex items-center rounded-full border border-teal-ink/15 bg-surface p-0.5 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]"
                >
                  <button
                    type="button"
                    onClick={() => setMobileView('cards')}
                    aria-pressed={mobileView === 'cards'}
                    className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                      mobileView === 'cards'
                        ? 'bg-background/35 text-emerald-ink'
                        : 'text-foreground/70'
                    }`}
                  >
                    <LayoutList size={13} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('progress.mobile.cardsTab')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileView('tree')}
                    aria-pressed={mobileView === 'tree'}
                    className={`inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                      mobileView === 'tree'
                        ? 'bg-background/35 text-emerald-ink'
                        : 'text-foreground/70'
                    }`}
                  >
                    <GitBranch size={13} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('progress.mobile.treeTab')}</span>
                  </button>
                </div>
              )}
            </div>

            {mobileView === 'tree' &&
            selectedSubcategory &&
            personalTreeLayout ? (
              <div className="mt-3">
                <MobileServiceTree
                  category={selectedSubcategory}
                  layout={personalTreeLayout}
                  completedStepIds={completedStepIds}
                  inProgressStepIds={inProgressStepIds}
                  onSelectNode={(id) => {
                    if (id !== selectedSubcategory.id) {
                      setSelectedNodeId(id);
                      setStatusFilter('all');
                      setMobileView('cards');
                    }
                  }}
                />
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {renderStatusFilters()}
                {isFilteredEmpty ? renderCardsEmptyState() : renderCardSections()}
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
}

export default Progress;
