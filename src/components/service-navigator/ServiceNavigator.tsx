'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Info,
  MousePointerClick,
  RotateCcw,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import i18n from '../../i18n';
import {
  fetchCatalogGraph,
  fetchServiceDetails,
  type ApiServiceDetails,
  type CatalogLang,
} from '../../api/catalogApi';
import {
  fetchUserProgress,
  ProgressApiError,
  saveNavigationSelection,
  setStepStatus,
  type UserStepStatus,
} from '../../api/progressApi';
import { useAuth } from '../../auth/useAuth';
import { DesktopDetailsSidebar } from './DesktopDetailsSidebar';
import { DesktopServiceTree } from './DesktopServiceTree';
import { DesktopSidebar } from './DesktopSidebar';
import { UserMenu } from '../auth/UserMenu';
import { BrandLogo } from '../BrandLogo';
import { LanguageSwitcher } from '../LanguageSwitcher';
import { TranslationNotice } from '../TranslationNotice';
import { WorkspaceHeaderSwitcher } from '../WorkspaceHeaderSwitcher';
import { StatusLegend } from './MapChrome';
import { MobileServiceTree } from './MobileServiceTree';
import { ServiceDetailsOverlay } from './ServiceDetailsOverlay';
import { ServiceSearch } from './ServiceSearch';
import { getSearchWords } from './searchText';
import {
  getServiceStatus,
  ICON_SIZE,
  ICON_STROKE,
} from './servicePresentation';
import {
  buildServiceCategoriesFromGraph,
  mergeServiceDetails,
  type ServiceCategory,
  type ServiceNode,
  type ServiceStatus,
} from './serviceData';
import {
  createServiceTreeLayout,
  getGroupPath,
  getVisibleNodes,
} from './treeLayout';
import { useIsMobile } from './useIsMobile';

export interface ServiceNavigatorProps {
  className?: string;
}

const SELECTION_STORAGE_KEY = 'dkompass.map.selection';

interface SavedSelection {
  categoryId: string | null;
  subcategoryId: string | null;
  groupPath: string[];
  nodeId: string | null;
}

function readSavedSelection(): SavedSelection | null {
  try {
    const raw = sessionStorage.getItem(SELECTION_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedSelection>;
    return {
      categoryId: typeof value.categoryId === 'string' ? value.categoryId : null,
      subcategoryId: typeof value.subcategoryId === 'string' ? value.subcategoryId : null,
      groupPath: Array.isArray(value.groupPath)
        ? value.groupPath.filter((id): id is string => typeof id === 'string')
        : [],
      nodeId: typeof value.nodeId === 'string' ? value.nodeId : null,
    };
  } catch {
    return null;
  }
}

const EMPTY_STEP_SET: ReadonlySet<string> = new Set();

function isWideDesktop(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(min-width: 1280px)').matches
  );
}

function findServiceLocation(
  categories: readonly ServiceCategory[],
  serviceId: string,
) {
  for (const category of categories) {
    for (const subcategory of category.subcategories) {
      const matchedNode = subcategory.nodes.find(
        (node) => node.kind === 'service' && node.id === serviceId,
      );
      if (!matchedNode) continue;

      return {
        categoryId: category.id,
        subcategoryId: subcategory.id,
        groupPath: getGroupPath(subcategory.nodes, matchedNode.id),
        nodeId: matchedNode.id,
      };
    }
  }
  return null;
}

export function ServiceNavigator({ className }: ServiceNavigatorProps) {
  const { t } = useTranslation();
  const { token, isAuthenticated, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const serviceParam = searchParams.get('service');
  // useTranslation re-renders this component when the language changes.
  const lang = i18n.language as CatalogLang;
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [isLoadingGraph, setIsLoadingGraph] = useState(true);
  const [graphError, setGraphError] = useState<string | null>(null);
  const [graphReloadKey, setGraphReloadKey] = useState(0);
  const [graphNoticeState, setGraphNoticeState] = useState<{
    lang: CatalogLang;
    notice: 'ai' | 'missing' | null;
  } | null>(null);
  const graphNotice =
    graphNoticeState?.lang === lang ? graphNoticeState.notice : null;

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [expandedGroupIds, setExpandedGroupIds] = useState<string[]>([]);
  const [progressState, setProgressState] = useState<{
    token: string;
    completedStepIds: ReadonlySet<string>;
    inProgressStepIds: ReadonlySet<string>;
  } | null>(null);

  const [detailsByMongoId, setDetailsByMongoId] = useState<
    Record<string, ApiServiceDetails>
  >({});
  const [detailsErrorState, setDetailsErrorState] = useState<{
    mongoId: string;
    message: string;
  } | null>(null);
  const [detailsRetryKey, setDetailsRetryKey] = useState(0);
  const [progressSaveError, setProgressSaveError] = useState<string | null>(null);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const [isDetailsSidebarOpen, setIsDetailsSidebarOpen] = useState(false);
  const [isMobileInfoOpen, setIsMobileInfoOpen] = useState(false);
  // Words to mark in the card that was opened from search.
  const [searchHighlight, setSearchHighlight] = useState<{
    nodeId: string;
    words: string[];
  } | null>(null);

  const isMobile = useIsMobile();
  const prefersReducedMotion = useReducedMotion();

  const tokenRef = useRef<string | null>(token);
  const logoutRef = useRef(logout);
  const isMobileRef = useRef(isMobile);
  const serviceParamRef = useRef(serviceParam);
  const hasRestoredSelectionRef = useRef(false);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);

  useEffect(() => {
    logoutRef.current = logout;
  }, [logout]);

  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  useEffect(() => {
    serviceParamRef.current = serviceParam;
  }, [serviceParam]);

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

  useEffect(() => {
    if (!hasRestoredSelectionRef.current) return;
    try {
      const selection: SavedSelection = {
        categoryId: selectedCategoryId,
        subcategoryId: selectedSubcategoryId,
        groupPath: expandedGroupIds,
        nodeId: selectedNodeId,
      };
      sessionStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(selection));
    } catch {
      // storage can be unavailable (private mode); the map still works
    }
  }, [selectedCategoryId, selectedSubcategoryId, expandedGroupIds, selectedNodeId]);

  useEffect(() => {
    const controller = new AbortController();

    fetchCatalogGraph(lang, controller.signal)
      .then((graph) => {
        const nextCategories = buildServiceCategoriesFromGraph(graph);
        setCategories(nextCategories);
        setGraphNoticeState({
          lang,
          notice: graph.translationMissing
            ? 'missing'
            : graph.isAiTranslated
              ? 'ai'
              : null,
        });

        const targetServiceId = serviceParamRef.current;
        const deepLinked = targetServiceId
          ? findServiceLocation(nextCategories, targetServiceId)
          : null;

        if (deepLinked) {
          setSelectedCategoryId(deepLinked.categoryId);
          setSelectedSubcategoryId(deepLinked.subcategoryId);
          setExpandedGroupIds(deepLinked.groupPath);
          setSelectedNodeId(deepLinked.nodeId);
          setIsMobileInfoOpen(false);
          if (!isMobileRef.current) {
            setIsDetailsSidebarOpen(true);
            if (!isWideDesktop()) {
              setIsSidebarPinned(false);
            }
          }
          serviceParamRef.current = null;
          setSearchParams(
            (currentParams) => {
              const nextParams = new URLSearchParams(currentParams);
              nextParams.delete('service');
              return nextParams;
            },
            { replace: true },
          );
        } else if (!hasRestoredSelectionRef.current) {
          // Page was reloaded: bring back the branch the user had open.
          const saved = readSavedSelection();
          const savedCategory = saved
            ? nextCategories.find((category) => category.id === saved.categoryId)
            : undefined;
          const savedSubcategory = savedCategory?.subcategories.find(
            (subcategory) => subcategory.id === saved?.subcategoryId,
          );

          if (saved && savedCategory && savedSubcategory) {
            setSelectedCategoryId(savedCategory.id);
            setSelectedSubcategoryId(savedSubcategory.id);
            setExpandedGroupIds(saved.groupPath);
            setSelectedNodeId(saved.nodeId);
          }
        }
        hasRestoredSelectionRef.current = true;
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
  }, [graphReloadKey, lang, setSearchParams]);

  useEffect(() => {
    if (!token) {
      return;
    }

    const controller = new AbortController();

    fetchUserProgress(token, controller.signal)
      .then((progress) => {
        setProgressState({
          token,
          completedStepIds: new Set(progress.completedSteps),
          inProgressStepIds: new Set(progress.inProgressSteps),
        });
        setProgressSaveError(null);

      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (error instanceof ProgressApiError && error.status === 401) {
          logoutRef.current();
          setProgressSaveError(i18n.t('auth.errors.sessionExpired'));
        }
      });

    return () => controller.abort();
  }, [token]);

  const selectedCategory =
    categories.find((category) => category.id === selectedCategoryId) ?? null;
  const selectedSubcategory =
    selectedCategory?.subcategories.find((sub) => sub.id === selectedSubcategoryId) ?? null;
  const visibleNodes = useMemo(() => {
    if (!selectedSubcategory) return [];
    return getVisibleNodes(selectedSubcategory.nodes, expandedGroupIds);
  }, [selectedSubcategory, expandedGroupIds]);
  const treeLayout = useMemo(
    () =>
      visibleNodes.length > 0 ? createServiceTreeLayout(visibleNodes) : null,
    [visibleNodes],
  );
  const groupStats = useMemo(() => {
    const stats = new Map<
      string,
      { total: number; completed: number; inProgress: number }
    >();
    if (!selectedSubcategory) return stats;

    for (const node of selectedSubcategory.nodes) {
      if (node.kind === 'group') {
        stats.set(node.id, { total: 0, completed: 0, inProgress: 0 });
      }
    }
    
    for (const node of selectedSubcategory.nodes) {
      if (node.kind !== 'service') continue;
      const nodeStatus = getServiceStatus(
        node,
        completedStepIds,
        inProgressStepIds,
      );
      for (const groupId of getGroupPath(selectedSubcategory.nodes, node.id)) {
        const entry = stats.get(groupId);
        if (!entry) continue;
        entry.total += 1;
        if (nodeStatus === 'completed') {
          entry.completed += 1;
        } else if (nodeStatus === 'in_progress') {
          entry.inProgress += 1;
        }
      }
    }
    return stats;
  }, [selectedSubcategory, completedStepIds, inProgressStepIds]);
  const selectedNode =
    selectedSubcategory?.nodes.find((node) => node.id === selectedNodeId) ?? null;
  const selectedStatus = selectedNode
    ? getServiceStatus(selectedNode, completedStepIds, inProgressStepIds)
    : null;
  const selectedServiceMongoId =
    selectedNode?.kind === 'service' ? (selectedNode.mongoId ?? null) : null;
 
  const detailsCacheKey = selectedServiceMongoId
    ? `${lang}:${selectedServiceMongoId}`
    : null;

  useEffect(() => {
    if (!selectedServiceMongoId || !detailsCacheKey || detailsByMongoId[detailsCacheKey]) {
      return;
    }

    const controller = new AbortController();

    fetchServiceDetails(selectedServiceMongoId, lang, controller.signal)
      .then((details) => {
        setDetailsErrorState((current) =>
          current?.mongoId === selectedServiceMongoId ? null : current,
        );
        setDetailsByMongoId((current) => ({
          ...current,
          [detailsCacheKey]: details,
        }));
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        const message =
          error instanceof Error
            ? error.message
            : i18n.t('map.errors.detailsLoadFailed');
        setDetailsErrorState({ mongoId: selectedServiceMongoId, message });
      });

    return () => controller.abort();
  }, [selectedServiceMongoId, detailsCacheKey, lang, detailsByMongoId, detailsRetryKey]);

  const detailsError =
    selectedServiceMongoId && detailsErrorState?.mongoId === selectedServiceMongoId
      ? detailsErrorState.message
      : null;
  const isLoadingDetails = Boolean(
    detailsCacheKey &&
      !detailsByMongoId[detailsCacheKey] &&
      !detailsError,
  );

  const resolvedSelectedNode = useMemo(() => {
    if (!selectedNode) return null;
    if (selectedNode.kind !== 'service' || !selectedNode.mongoId) {
      return selectedNode;
    }
    const cached = detailsByMongoId[`${lang}:${selectedNode.mongoId}`];
    return cached ? mergeServiceDetails(selectedNode, cached) : selectedNode;
  }, [selectedNode, detailsByMongoId, lang]);

  // Presentation-only tally for the status legend of the open pathway.
  const pathwayStatusCounts = useMemo(() => {
    const counts: Record<ServiceStatus, number> = {
      completed: 0,
      in_progress: 0,
      pending: 0,
      attention_required: 0,
    };
    for (const node of selectedSubcategory?.nodes ?? []) {
      if (node.kind === 'service') {
        counts[getServiceStatus(node, completedStepIds, inProgressStepIds)] += 1;
      }
    }
    return counts;
  }, [selectedSubcategory, completedStepIds, inProgressStepIds]);

  useEffect(() => {
    if (!isMobile || !selectedNodeId) return;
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
  }, [selectedNodeId, isMobile]);

  useEffect(() => {
    if (isMobile || !isDetailsSidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDetailsSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile, isDetailsSidebarOpen]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1280px)');
    const onChange = (event: MediaQueryListEvent) => {
      if (!event.matches && isSidebarPinned && isDetailsSidebarOpen) {
        setIsSidebarPinned(false);
      }
    };
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [isSidebarPinned, isDetailsSidebarOpen]);

  const handleToggleLeftSidebar = () => {
    setIsSidebarPinned((pinned) => {
      const next = !pinned;
      if (next && !isWideDesktop()) {
        setIsDetailsSidebarOpen(false);
      }
      return next;
    });
  };

  const openDetailsSidebar = () => {
    setIsDetailsSidebarOpen(true);
    if (!isWideDesktop()) {
      setIsSidebarPinned(false);
    }
  };

  const handleToggleDetailsSidebar = () => {
    setIsDetailsSidebarOpen((open) => {
      const next = !open;
      if (next && !isWideDesktop()) {
        setIsSidebarPinned(false);
      }
      return next;
    });
  };

  const selectCategory = (categoryId: string) => {
    const nextCategory =
      categories.find((category) => category.id === categoryId) ?? null;
    const nextSubcategoryId = nextCategory?.subcategories[0]?.id ?? null;
    setSelectedCategoryId(categoryId);
    setSelectedSubcategoryId(nextSubcategoryId);
    setExpandedGroupIds([]);
    setSelectedNodeId(null);
    setIsMobileInfoOpen(false);
    // Keep the category list visible, so the user can see other categories exist.
    setIsSidebarPinned(true);
    if (!isWideDesktop()) {
      setIsDetailsSidebarOpen(false);
    }
    if (isAuthenticated && token) {
      void saveNavigationSelection(token, categoryId, nextSubcategoryId).catch(
        (error: unknown) => {
          if (error instanceof ProgressApiError && error.status === 401) {
            logoutRef.current();
            setProgressSaveError(i18n.t('auth.errors.sessionExpired'));
          }
        },
      );
    }
  };

  const selectSubcategory = (subcategoryId: string) => {
    setSelectedSubcategoryId(subcategoryId);
    setExpandedGroupIds([]);
    setSelectedNodeId(null);
    setIsMobileInfoOpen(false);
    if (isAuthenticated && token) {
      void saveNavigationSelection(
        token,
        selectedCategoryId,
        subcategoryId,
      ).catch((error: unknown) => {
        if (error instanceof ProgressApiError && error.status === 401) {
          logoutRef.current();
          setProgressSaveError(i18n.t('auth.errors.sessionExpired'));
        }
      });
    }
  };

  const selectHome = () => {
    setSelectedCategoryId(null);
    setSelectedSubcategoryId(null);
    setExpandedGroupIds([]);
    setSelectedNodeId(null);
    setIsDetailsSidebarOpen(false);
    setIsMobileInfoOpen(false);
  };

  const isHomeView = selectedCategoryId === null;
  // Marks are shown only while the card opened from search is still selected.
  const highlightWords =
    searchHighlight && searchHighlight.nodeId === resolvedSelectedNode?.id
      ? searchHighlight.words
      : undefined;

  const handleSelectNode = (nodeId: string) => {
    const node = selectedSubcategory?.nodes.find((item) => item.id === nodeId);
    if (node?.kind === 'group') {
      const path = getGroupPath(selectedSubcategory?.nodes ?? [], nodeId);
      
      setExpandedGroupIds((current) =>
        current.includes(nodeId) ? path.slice(0, -1) : path,
      );
      setSelectedNodeId(null);
      return;
    }
    setSelectedNodeId(nodeId);
    if (!isMobile) {
      openDetailsSidebar();
    }
  };

  // Opens a service found via search: same steps as the ?service= deep link.
  const handleSearchSelect = (serviceId: string, query: string) => {
    const location = findServiceLocation(categories, serviceId);
    if (!location) return;
    setSelectedCategoryId(location.categoryId);
    setSelectedSubcategoryId(location.subcategoryId);
    setExpandedGroupIds(location.groupPath);
    setSelectedNodeId(location.nodeId);
    setSearchHighlight({ nodeId: location.nodeId, words: getSearchWords(query) });
    setIsMobileInfoOpen(false);
    if (!isMobile) {
      openDetailsSidebar();
    }
  };

  const changeStepStatus = (node: ServiceNode, nextStatus: UserStepStatus) => {
    if (!isAuthenticated || !token) return;

    const prevCompleted = new Set(completedStepIds);
    const prevInProgress = new Set(inProgressStepIds);

    setProgressSaveError(null);
    setProgressState((current) => {
      const baseCompleted =
        current?.token === token ? current.completedStepIds : EMPTY_STEP_SET;
      const baseInProgress =
        current?.token === token ? current.inProgressStepIds : EMPTY_STEP_SET;
      const nextCompleted = new Set(baseCompleted);
      const nextInProgress = new Set(baseInProgress);
      nextCompleted.delete(node.id);
      nextInProgress.delete(node.id);
      if (nextStatus === 'completed') nextCompleted.add(node.id);
      else if (nextStatus === 'in_progress') nextInProgress.add(node.id);
      return {
        token,
        completedStepIds: nextCompleted,
        inProgressStepIds: nextInProgress,
      };
    });

    void setStepStatus(token, node.id, nextStatus)
      .then((updated) => {
        if (tokenRef.current !== token) return;
        setProgressState({
          token,
          completedStepIds: new Set(updated.completedSteps),
          inProgressStepIds: new Set(updated.inProgressSteps),
        });
      })
      .catch((error: unknown) => {
        setProgressState((current) => {
          if (current?.token !== token) return current;
          return {
            token,
            completedStepIds: prevCompleted,
            inProgressStepIds: prevInProgress,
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

  const subcategoryCompleteCount = (nodes: readonly ServiceNode[]) =>
    nodes.filter(
      (node) =>
        node.kind === 'service' &&
        getServiceStatus(node, completedStepIds, inProgressStepIds) === 'completed',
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
      <header className="sticky top-0 z-40 border-b border-teal-ink/10 bg-background-soft/90 backdrop-blur-md">
        <div
          className={`flex h-14 w-full items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 md:h-16 lg:px-8 ${
            isAuthenticated ? 'md:grid md:grid-cols-[1fr_auto_1fr] md:items-center' : ''
          }`}
        >
          <Link
            to="/"
            aria-label={t('map.navigator.home')}
            className="group flex min-h-11 items-center gap-2 justify-self-start rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:gap-3"
          >
            <BrandLogo />
            <span className="flex items-baseline gap-2">
              <span
                className={`hidden h-3.5 w-px self-center bg-teal-ink/15 sm:block ${
                  isAuthenticated ? 'md:hidden' : ''
                }`}
                aria-hidden="true"
              />
              <span
                className={`hidden text-xs font-medium leading-none text-foreground/60 sm:inline ${
                  isAuthenticated ? 'md:hidden' : ''
                }`}
              >
                {t('map.navigator.serviceMap')}
              </span>
            </span>
          </Link>

          {isAuthenticated && <WorkspaceHeaderSwitcher active="map" />}

          <div className="flex items-center justify-self-end gap-1.5 sm:gap-2.5">
            {/* Step counter hidden for now: it reads as if every opened card was started.
            {isAuthenticated ? (
              <Link
                to="/profile"
                aria-label={t('map.navigator.stepsCompletedAria', {
                  completed: overallCompleted,
                  total: totalServiceCount,
                })}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-teal-ink/15 bg-surface px-2 text-xs font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink md:hidden"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-background/40 text-teal-ink">
                  <Check size={10} strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="font-semibold tabular-nums text-emerald-ink">
                  {overallCompleted}/{totalServiceCount}
                </span>
              </Link>
            ) : (
              <span
                aria-label={t('map.navigator.stepsCompletedAria', {
                  completed: overallCompleted,
                  total: totalServiceCount,
                })}
                className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border border-teal-ink/15 bg-surface px-2 text-xs font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] md:hidden"
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-background/40 text-teal-ink">
                  <Check size={10} strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="font-semibold tabular-nums text-emerald-ink">
                  {overallCompleted}/{totalServiceCount}
                </span>
              </span>
            )}
            {isAuthenticated ? (
              <Link
                to="/profile"
                className="hidden min-h-9 items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 text-xs font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink xl:inline-flex"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-background/40 text-teal-ink">
                  <Check size={12} strokeWidth={2.25} aria-hidden="true" />
                </span>
                <span className="font-semibold tabular-nums text-emerald-ink">
                  {overallCompleted}/{totalServiceCount}
                </span>
                <span>{t('map.navigator.stepsDone')}</span>
              </Link>
            ) : (
              <span className="hidden min-h-9 items-center gap-2 rounded-full border border-teal-ink/15 bg-surface px-3 text-xs font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] lg:inline-flex">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-background/40 text-teal-ink">
                  <Check size={12} strokeWidth={2.25} aria-hidden="true" />
                </span>
                <span className="font-semibold tabular-nums text-emerald-ink">
                  {overallCompleted}/{totalServiceCount}
                </span>
                <span>{t('map.navigator.stepsDone')}</span>
              </span>
            )}
            */}
            {/* Static initials, replaced by <UserMenu /> (login / logout and user icon).
            Later the icon becomes the initials from the user profile.
            <span
              role="img"
              aria-label="Your profile"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-teal-ink/15 bg-peach/35 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] sm:h-9 sm:w-9"
            >
              JD
            </span>
            */}
            {categories.length > 0 && (
              <ServiceSearch
                categories={categories}
                onSelect={handleSearchSelect}
                className="hidden lg:block lg:w-56 xl:w-80"
              />
            )}
            <LanguageSwitcher />
            <UserMenu />
          </div>
        </div>
        {categories.length > 0 && (
          <div className="px-4 pb-2 sm:px-6 lg:hidden">
            <ServiceSearch categories={categories} onSelect={handleSearchSelect} />
          </div>
        )}
      </header>

      <TranslationNotice notice={graphNotice} lang={lang} />

      {progressSaveError && (
        <div
          role="alert"
          className="border-b border-teal-ink/15 bg-amber-soft/50 px-4 py-2.5 sm:px-6 lg:px-8"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-emerald-ink sm:text-sm">
              <AlertTriangle size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" className="shrink-0 text-teal-ink" />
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

      {isLoadingGraph ? (
        <section
          aria-live="polite"
          aria-busy="true"
          className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8"
        >
          <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:p-8">
            <p className="text-xs font-semibold tracking-[0.04em] text-teal-ink/75">
              {t('map.navigator.loadingLabel')}
            </p>
            <h1 className="mt-1.5 text-2xl font-bold leading-tight tracking-[-0.02em] text-emerald-ink sm:text-3xl">
              {t('map.navigator.loadingTitle')}
            </h1>
            <p className="mt-2 text-sm font-normal text-foreground/70">
              {t('map.navigator.loadingText')}
            </p>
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
      ) : graphError ? (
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
              {t('map.navigator.mapLoadError')}
            </h1>
            <p className="mt-2 text-sm font-normal leading-relaxed text-foreground/75">
              {graphError}
            </p>
            <button
              type="button"
              onClick={() => {
                setGraphError(null);
                setIsLoadingGraph(true);
                setGraphReloadKey((key) => key + 1);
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
          {/* ───────────── Desktop: full-bleed split workspace ───────────── */}
          <div className="hidden w-full flex-col md:flex md:px-6 md:py-6 lg:px-8">
            {selectedSubcategory && treeLayout && (
              <div className="mb-5 min-w-0 max-w-3xl">
                <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground/55">
                  <span>{selectedCategory?.title}</span>
                  <ChevronRight size={14} {...ICON_STROKE} aria-hidden="true" className="text-foreground/35" />
                  <span className="tabular-nums text-teal-ink">
                    {t('map.navigator.servicesCount', { value: selectedSubcategory.serviceCount })}
                  </span>
                </p>
                <h1
                  id="desktop-pathway-heading"
                  className="mt-1.5 text-[clamp(1.5rem,2.1vw,2rem)] font-bold leading-tight tracking-tight text-emerald-ink text-balance"
                >
                  {selectedSubcategory.title}
                </h1>
                <p className="mt-2 line-clamp-2 max-w-[66ch] text-sm font-normal leading-relaxed text-foreground/65">
                  {selectedSubcategory.description}
                </p>
              </div>
            )}

            <div className="flex w-full items-start gap-6 lg:gap-8">
              <DesktopSidebar
                categories={categories}
                selectedCategoryId={selectedCategoryId}
                selectedSubcategoryId={selectedSubcategoryId}
                isHomeActive={isHomeView}
                isPinned={isSidebarPinned}
                onTogglePin={handleToggleLeftSidebar}
                onSelectHome={selectHome}
                onSelectCategory={selectCategory}
                onSelectSubcategory={selectSubcategory}
                getCategoryCompleteCount={categoryCompleteCount}
                getSubcategoryCompleteCount={subcategoryCompleteCount}
              />

              <section
                className="min-w-0 flex-1"
                aria-labelledby={
                  selectedSubcategory && treeLayout ? 'desktop-pathway-heading' : undefined
                }
              >
                {selectedSubcategory && treeLayout ? (
                  <div className="flex flex-col">
                    <div className="relative overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
                      <DesktopServiceTree
                        category={selectedSubcategory}
                        layout={treeLayout}
                        completedStepIds={completedStepIds}
                        inProgressStepIds={inProgressStepIds}
                        selectedNodeId={selectedNodeId}
                        expandedGroupIds={expandedGroupIds}
                        groupStats={groupStats}
                        onSelectNode={handleSelectNode}
                      />
                    </div>

                    <p className="mt-3 flex items-center gap-2 text-xs font-medium text-foreground/55">
                      <MousePointerClick size={14} {...ICON_STROKE} aria-hidden="true" className="text-teal-ink/70" />
                    {t('map.navigator.selectStepHint')}
                    </p>
                  </div>
                ) : isHomeView ? (
                  <LandingPage categories={categories} onSelectCategory={selectCategory} />
                ) : selectedCategory ? (
                  <EmptyCategory title={selectedCategory.title} />
                ) : null}
              </section>

              <DesktopDetailsSidebar
                highlightWords={highlightWords}
                category={selectedCategory}
                subcategory={selectedSubcategory}
                pathwayStatusCounts={pathwayStatusCounts}
                subcategoryCompletedCount={
                  selectedSubcategory
                    ? subcategoryCompleteCount(selectedSubcategory.nodes)
                    : 0
                }
                node={resolvedSelectedNode}
                status={selectedStatus}
                isLoadingDetails={isLoadingDetails}
                detailsError={detailsError}
                isExpanded={isDetailsSidebarOpen}
                isAuthenticated={isAuthenticated}
                onToggleExpanded={handleToggleDetailsSidebar}
                onExpand={openDetailsSidebar}
                onClearSelectedNode={() => setSelectedNodeId(null)}
                onRetryDetails={() => {
                  setDetailsErrorState(null);
                  setDetailsRetryKey((key) => key + 1);
                }}
                onChangeStepStatus={changeStepStatus}
              />
            </div>
          </div>

      {/* ───────────── Mobile: compact tree-first ───────────── */}
      <div className="px-4 pb-8 md:hidden">
        <h1 className="sr-only">
          {t('map.navigator.srMapTitle')}
        </h1>

        <section className="pt-3" aria-label={t('map.navigator.exploreByCategory')}>
          <ul className="grid grid-cols-5 gap-1.5">
            {categories.map((category, index) => {
              const Icon = category.icon;
              const active = selectedCategoryId === category.id;
              const hasServices = category.serviceCount > 0;
              return (
                <li key={category.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => selectCategory(category.id)}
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
                      <Icon size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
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
                    <span className="sr-only">
                      {t('map.navigator.categoryPosition', {
                        index: index + 1,
                        total: categories.length,
                      })}
                      {hasServices ? '' : t('map.navigator.comingSoonSr')}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {isHomeView && (
          <LandingPage categories={categories} onSelectCategory={selectCategory} />
        )}

        <AnimatePresence initial={false} mode="wait">
          {selectedCategory && (
            <motion.section
              key={selectedCategory.id}
              {...sectionMotion}
              className="flex flex-col"
              aria-label={selectedCategory.title}
            >
              {selectedCategory.subcategories.length > 0 ? (
                <>
                  <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
                    <ul
                      aria-label={t('map.navigator.areasAria', { title: selectedCategory.title })}
                      className="flex w-max snap-x snap-proximity items-center gap-2"
                    >
                      {selectedCategory.subcategories.map((subcategory) => {
                        const SubIcon = subcategory.icon;
                        const activeSub = selectedSubcategoryId === subcategory.id;
                        const completedCount = subcategoryCompleteCount(subcategory.nodes);
                        const isCompleted =
                          subcategory.serviceCount > 0 &&
                          completedCount === subcategory.serviceCount;

                        return (
                          <li key={subcategory.id} className="snap-start">
                            <button
                              type="button"
                              onClick={() => selectSubcategory(subcategory.id)}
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

                  <AnimatePresence initial={false} mode="wait">
                    {selectedSubcategory && treeLayout && (
                      <motion.div
                        key={selectedSubcategory.id}
                        {...sectionMotion}
                        className="mt-2.5 flex flex-col"
                        aria-labelledby="mobile-pathway-heading"
                      >
                        <div className="flex items-center gap-2">
                          <h2
                            id="mobile-pathway-heading"
                            className="min-w-0 truncate text-base font-bold leading-tight tracking-[-0.015em] text-emerald-ink"
                          >
                            {selectedSubcategory.title}
                          </h2>
                          <button
                            type="button"
                            onClick={() => setIsMobileInfoOpen((open) => !open)}
                            aria-expanded={isMobileInfoOpen}
                            aria-controls="mobile-path-info"
                            aria-label={
                              isMobileInfoOpen
                                ? t('map.navigator.hideInfo')
                                : t('map.navigator.showInfo')
                            }
                            className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                              isMobileInfoOpen
                                ? 'border-teal-ink/35 bg-background/30 text-teal-ink'
                                : 'border-teal-ink/15 bg-surface text-teal-ink/80 hover:border-teal-ink/30'
                            }`}
                          >
                            <Info size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                          </button>
                        </div>

                        <AnimatePresence initial={false}>
                          {isMobileInfoOpen && (
                            <motion.div
                              id="mobile-path-info"
                              initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={prefersReducedMotion ? undefined : { opacity: 0, height: 0 }}
                              transition={{
                                duration: prefersReducedMotion ? 0 : 0.18,
                                ease: 'easeOut',
                              }}
                              className="overflow-hidden"
                            >
                              <div className="mt-2 rounded-2xl border border-teal-ink/15 bg-surface px-3.5 py-3 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]">
                                {(selectedCategory.subtitle || selectedCategory.description) && (
                                  <div>
                                    <p className="text-[11px] font-semibold tracking-[0.02em] text-teal-ink/80">
                                      {selectedCategory.title}
                                      {selectedCategory.subtitle
                                        ? ` · ${selectedCategory.subtitle}`
                                        : ''}
                                    </p>
                                    {selectedCategory.description && (
                                      <p className="mt-1 text-xs font-normal leading-relaxed text-foreground/70">
                                        {selectedCategory.description}
                                      </p>
                                    )}
                                  </div>
                                )}
                                {selectedSubcategory.description && (
                                  <p
                                    className={`text-xs font-normal leading-relaxed text-foreground/80 ${
                                      selectedCategory.subtitle || selectedCategory.description
                                        ? 'mt-2 border-t border-teal-ink/10 pt-2'
                                        : ''
                                    }`}
                                  >
                                    {selectedSubcategory.description}
                                  </p>
                                )}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <StatusLegend
                          counts={pathwayStatusCounts}
                          className="mb-2.5 mt-2 gap-1.5"
                        />

                        <MobileServiceTree
                          category={selectedSubcategory}
                          layout={treeLayout}
                          completedStepIds={completedStepIds}
                          inProgressStepIds={inProgressStepIds}
                          onSelectNode={handleSelectNode}
                        />

                        <p className="mt-2.5 text-xs font-medium text-foreground/60">
                          {t('map.navigator.tapStepHint')}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <EmptyCategory title={selectedCategory.title} className="mt-4" />
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      {isMobile && (
        <ServiceDetailsOverlay
          highlightWords={highlightWords}
          categoryTitle={selectedSubcategory?.title ?? selectedCategory?.title ?? ''}
          categoryDocuments={selectedCategory?.documents}
          isMobile={isMobile}
          node={resolvedSelectedNode}
          status={selectedStatus}
          isLoadingDetails={isLoadingDetails}
          detailsError={detailsError}
          isAuthenticated={isAuthenticated}
          onRetryDetails={() => {
            setDetailsErrorState(null);
            setDetailsRetryKey((key) => key + 1);
          }}
          onClose={() => setSelectedNodeId(null)}
          onChangeStepStatus={changeStepStatus}
        />
      )}
        </>
      )}
    </main>
  );
}

function EmptyCategory({ title, className = '' }: { title: string; className?: string }) {
  const { t } = useTranslation();

  return (
    <div
      className={`rounded-3xl border border-teal-ink/15 bg-surface p-6 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] ${className}`}
    >
      <p className="text-xs font-semibold tracking-[0.04em] text-teal-ink/80">
        {t('map.navigator.emptyTitle')}
      </p>
      <p className="mt-1.5 text-[15px] font-normal leading-relaxed text-foreground/75">
        {t('map.navigator.emptyText', { title })}
      </p>
    </div>
  );
}

function LandingPage({
  categories,
  onSelectCategory,
}: {
  categories: readonly ServiceCategory[];
  onSelectCategory: (categoryId: string) => void;
}) {
  const { t } = useTranslation();
  const positions = [
    'left-1/2 top-0 -translate-x-1/2',
    'left-0 top-1/4 -translate-y-1/2',
    'right-0 top-1/4 -translate-y-1/2',
    'left-[5%] bottom-[8%]',
    'right-[5%] bottom-[8%]',
  ] as const;

  return (
    <div>
      <div className="mb-5 min-w-0 max-w-3xl">
        <h1
          id="life-situations-heading"
          className="text-[clamp(1.5rem,2.1vw,2rem)] font-bold leading-tight tracking-tight text-emerald-ink text-balance"
        >
          {t('map.sidebar.heading')}
        </h1>
        <p className="mt-2 max-w-[66ch] text-sm font-normal leading-relaxed text-foreground/65">
          {t('map.sidebar.intro')}
        </p>
      </div>

      <section
        aria-labelledby="life-situations-heading"
        className="rounded-3xl border border-teal-ink/15 bg-surface px-4 py-8 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] sm:px-8 sm:py-10"
      >
        <div className="mx-auto max-w-4xl">

        <div className="relative mx-auto mt-8 hidden min-h-[560px] max-w-3xl md:block">
          <div className="absolute left-1/2 top-1/2 z-10 flex h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 items-center justify-center">
            <img
              src="/kompi-search.webp"
              alt={t('settings.kompi.alt')}
              className="h-[28rem] w-[28rem] object-contain drop-shadow-[0_18px_18px_color-mix(in_srgb,var(--emerald-ink)_15%,transparent)]"
            />
          </div>

          {categories.map((category, index) => {
            const Icon = category.icon;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className={`absolute z-20 flex min-h-14 max-w-52 items-center gap-2 rounded-xl border border-teal-ink/15 bg-background/20 px-3.5 py-2.5 text-left text-sm font-semibold text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_10%,transparent)] transition-all duration-150 hover:border-teal-ink/30 hover:bg-background/35 hover:shadow-[0_4px_12px_color-mix(in_srgb,var(--teal-ink)_14%,transparent)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${positions[index] ?? ''}`}
              >
                <Icon size={19} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-teal-ink" />
                <span lang="de" className="min-w-0 hyphens-auto">
                  {category.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 md:hidden">
          {categories.map((category) => {
            const Icon = category.icon;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => onSelectCategory(category.id)}
                className="flex min-h-14 items-center gap-2 rounded-xl border border-teal-ink/15 bg-background/20 px-3 py-2.5 text-left text-sm font-semibold text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_10%,transparent)] transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
              >
                <Icon size={18} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-teal-ink" />
                <span lang="de" className="min-w-0 hyphens-auto">
                  {category.title}
                </span>
              </button>
            );
          })}
        </div>

        </div>
      </section>
    </div>
  );
}
