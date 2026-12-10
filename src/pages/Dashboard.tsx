import { AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  Compass,
  GitBranch,
  LayoutList,
  LogIn,
  MousePointerClick,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import {
  fetchCatalogGraph,
  fetchServiceDetails,
  type ApiServiceDetails,
  type CatalogLang,
} from '../api/catalogApi';
import {
  fetchUserProgress,
  ProgressApiError,
  setStepStatus,
  type ApiStepProgress,
  type UserStepStatus,
} from '../api/progressApi';
import { useAuth } from '../auth/useAuth';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { TranslationNotice } from '../components/TranslationNotice';
import { WorkspaceHeaderSwitcher } from '../components/WorkspaceHeaderSwitcher';
import { UserMenu } from '../components/auth/UserMenu';
import { ProgressServiceDetails } from '../components/progress/ProgressServiceDetails';
import {
  ProgressSidebar,
  type ProgressStatusFilter,
  type TrackedServiceItem,
} from '../components/progress/ProgressSidebar';
import { ProgressServiceTree } from '../components/progress/ProgressServiceTree';
import { BrandMark } from '../components/service-navigator/MapChrome';
import { MobileServiceTree } from '../components/service-navigator/MobileServiceTree';
import {
  buildServiceCategoriesFromGraph,
  mergeServiceDetails,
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
import { useIsMobile } from '../components/service-navigator/useIsMobile';
import i18n from '../i18n';

type MobileProgressView = 'cards' | 'tree';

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
  if (a.status !== b.status) {
    return a.status === 'in_progress' ? -1 : 1;
  }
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

export function Dashboard() {
  const { t } = useTranslation();
  const { token, isAuthenticated, logout } = useAuth();
  const isMobile = useIsMobile();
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
  const [statusFilter, setStatusFilter] = useState<ProgressStatusFilter>('all');
  const [mobileView, setMobileView] = useState<MobileProgressView>('cards');

  const [detailsByMongoId, setDetailsByMongoId] = useState<
    Record<string, ApiServiceDetails>
  >({});
  const [detailsErrorState, setDetailsErrorState] = useState<{
    mongoId: string;
    message: string;
  } | null>(null);
  const [detailsRetryKey, setDetailsRetryKey] = useState(0);

  const tokenRef = useRef<string | null>(token);
  const logoutRef = useRef(logout);
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const detailsCardBoxRef = useRef<HTMLDivElement>(null);
  const detailsHeightDragRef = useRef<{
    startY: number;
    startHeight: number;
  } | null>(null);
  const [splitPercent, setSplitPercent] = useState(50);
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const [detailsHeightPx, setDetailsHeightPx] = useState<number | null>(null);
  const [isResizingDetailsHeight, setIsResizingDetailsHeight] = useState(false);

  const handleSplitPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizingSplit(true);
  };

  const handleSplitPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isResizingSplit || !splitContainerRef.current) return;
    const rect = splitContainerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rawPercent = ((event.clientX - rect.left) / rect.width) * 100;
    const clamped = Math.round(Math.min(70, Math.max(30, rawPercent)) * 10) / 10;
    setSplitPercent(clamped);
  };

  const handleSplitPointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setIsResizingSplit(false);
  };

  const handleSplitKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setSplitPercent((prev) => Math.max(30, prev - 5));
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      setSplitPercent((prev) => Math.min(70, prev + 5));
    } else if (event.key === 'Home' || event.key === 'Enter') {
      event.preventDefault();
      setSplitPercent(50);
    }
  };

  const handleDetailsHeightPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    event.preventDefault();
    const startHeight =
      detailsCardBoxRef.current?.getBoundingClientRect().height ?? 560;
    detailsHeightDragRef.current = {
      startY: event.clientY,
      startHeight,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsResizingDetailsHeight(true);
  };

  const handleDetailsHeightPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const drag = detailsHeightDragRef.current;
    if (!isResizingDetailsHeight || !drag) return;
    const nextHeight = Math.round(
      Math.min(1400, Math.max(360, drag.startHeight + (event.clientY - drag.startY))),
    );
    setDetailsHeightPx(nextHeight);
  };

  const handleDetailsHeightPointerEnd = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    detailsHeightDragRef.current = null;
    setIsResizingDetailsHeight(false);
  };

  const handleDetailsHeightKeyDown = (
    event: ReactKeyboardEvent<HTMLDivElement>,
  ) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const baseHeight =
        detailsHeightPx ??
        Math.round(
          detailsCardBoxRef.current?.getBoundingClientRect().height ?? 560,
        );
      setDetailsHeightPx(Math.min(1400, baseHeight + 40));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const baseHeight =
        detailsHeightPx ??
        Math.round(
          detailsCardBoxRef.current?.getBoundingClientRect().height ?? 560,
        );
      setDetailsHeightPx(Math.max(360, baseHeight - 40));
    } else if (event.key === 'Home' || event.key === 'Enter') {
      event.preventDefault();
      setDetailsHeightPx(null);
    }
  };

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
        setGraphNoticeState({
          lang,
          notice: graph.translationMissing
            ? 'missing'
            : graph.isAiTranslated
              ? 'ai'
              : null,
        });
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

  const allTrackedItems = useMemo(() => {
    const items: TrackedServiceItem[] = [];
    for (const category of categories) {
      for (const subcategory of category.subcategories) {
        for (const node of subcategory.nodes) {
          if (node.kind !== 'service') continue;
          if (completedStepIds.has(node.id)) {
            items.push({
              service: node,
              category,
              subcategory,
              status: 'completed',
              updatedAt: updatedAtByStep.get(node.id) ?? null,
            });
          } else if (inProgressStepIds.has(node.id)) {
            items.push({
              service: node,
              category,
              subcategory,
              status: 'in_progress',
              updatedAt: updatedAtByStep.get(node.id) ?? null,
            });
          }
        }
      }
    }
    return items.sort(compareByUpdatedDesc);
  }, [categories, completedStepIds, inProgressStepIds, updatedAtByStep]);

  const trackedSubcategories = useMemo(() => {
    const map = new Map<
      string,
      { categoryId: string; subcategory: ServiceSubcategory; count: number }
    >();
    for (const item of allTrackedItems) {
      const existing = map.get(item.subcategory.id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(item.subcategory.id, {
          categoryId: item.category.id,
          subcategory: item.subcategory,
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [allTrackedItems]);

  const subcategoryTrackedItems = useMemo(() => {
    if (!selectedCategory || !selectedSubcategory) return [];
    return allTrackedItems.filter(
      (item) => item.subcategory.id === selectedSubcategory.id,
    );
  }, [allTrackedItems, selectedCategory, selectedSubcategory]);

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

  const selectedNode = useMemo(
    () =>
      selectedSubcategory?.nodes.find(
        (node) => node.kind === 'service' && node.id === selectedNodeId,
      ) ?? null,
    [selectedSubcategory, selectedNodeId],
  );

  const selectedServiceMongoId = selectedNode?.mongoId ?? null;
  const detailsCacheKey = selectedServiceMongoId
    ? `${lang}:${selectedServiceMongoId}`
    : null;

  useEffect(() => {
    if (
      !selectedServiceMongoId ||
      !detailsCacheKey ||
      detailsByMongoId[detailsCacheKey]
    ) {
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
  }, [
    selectedServiceMongoId,
    detailsCacheKey,
    lang,
    detailsByMongoId,
    detailsRetryKey,
  ]);

  const detailsError =
    selectedServiceMongoId &&
    detailsErrorState?.mongoId === selectedServiceMongoId
      ? detailsErrorState.message
      : null;

  const isLoadingDetails = Boolean(
    detailsCacheKey && !detailsByMongoId[detailsCacheKey] && !detailsError,
  );

  const resolvedSelectedNode = useMemo(() => {
    if (!selectedNode) return null;
    if (!selectedNode.mongoId) return selectedNode;
    const cached = detailsByMongoId[`${lang}:${selectedNode.mongoId}`];
    return cached ? mergeServiceDetails(selectedNode, cached) : selectedNode;
  }, [selectedNode, detailsByMongoId, lang]);

  const selectedStatus = resolvedSelectedNode
    ? getServiceStatus(resolvedSelectedNode, completedStepIds, inProgressStepIds)
    : null;

  const selectedUpdatedAt = resolvedSelectedNode
    ? (updatedAtByStep.get(resolvedSelectedNode.id) ?? null)
    : null;

  useEffect(() => {
    if (isMobile || !selectedNodeId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedNodeId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile, selectedNodeId]);

  const handleSelectSubcategoryBranch = (
    categoryId: string,
    subcategoryId: string,
  ) => {
    if (effectiveSubcategoryId !== subcategoryId) {
      setSelectedNodeId(null);
    }
    setSelectedCategoryId(categoryId);
    setSelectedSubcategoryId(subcategoryId);
  };

  const handleSelectCabinetItem = (item: TrackedServiceItem) => {
    if (selectedNodeId === item.service.id) {
      setSelectedNodeId(null);
      return;
    }
    setSelectedCategoryId(item.category.id);
    setSelectedSubcategoryId(item.subcategory.id);
    setSelectedNodeId(item.service.id);
  };

  // A link from the map (/profile?service=<id>) opens that card here.
  // Selecting happens while rendering, once, when the data has loaded
  // (React allows setState during render if it is guarded by a condition).
  const [searchParams, setSearchParams] = useSearchParams();
  const openServiceId = searchParams.get('service');
  const [handledServiceId, setHandledServiceId] = useState<string | null>(null);

  if (
    openServiceId &&
    openServiceId !== handledServiceId &&
    !isLoadingGraph &&
    !isLoadingProgress
  ) {
    setHandledServiceId(openServiceId);
    const linkedItem = allTrackedItems.find(
      (tracked) => tracked.service.id === openServiceId,
    );
    if (linkedItem) {
      setSelectedCategoryId(linkedItem.category.id);
      setSelectedSubcategoryId(linkedItem.subcategory.id);
      setSelectedNodeId(linkedItem.service.id);
    }
  }

  // After that, remove the parameter, so a reload does not open the card again.
  useEffect(() => {
    if (openServiceId && openServiceId === handledServiceId) {
      setSearchParams({}, { replace: true });
    }
  }, [openServiceId, handledServiceId, setSearchParams]);

  const handleSelectTreeNode = (nodeId: string) => {
    if (!selectedSubcategory || nodeId === selectedSubcategory.id) {
      setSelectedNodeId(null);
      return;
    }

    const matchedNode = selectedSubcategory.nodes.find(
      (node) => node.kind === 'service' && node.id === nodeId,
    );
    if (!matchedNode) {
      setSelectedNodeId(null);
      return;
    }

    setSelectedNodeId(nodeId);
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

  const mobileInProgressCount = subcategoryTrackedItems.filter(
    (item) => item.status === 'in_progress',
  ).length;
  const mobileCompletedCount = subcategoryTrackedItems.filter(
    (item) => item.status === 'completed',
  ).length;
  const mobileVisibleItems = (
    statusFilter === 'all'
      ? subcategoryTrackedItems
      : subcategoryTrackedItems.filter((item) => item.status === statusFilter)
  )
    .slice()
    .sort((a, b) => {
      if (a.status === b.status) return 0;
      return a.status === 'in_progress' ? -1 : 1;
    });

  return (
    <main className="relative isolate min-h-screen overflow-x-clip bg-background-soft text-foreground">
      {/* ───────────── Top bar (matching /map) ───────────── */}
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
            <BrandMark className="transition-transform duration-150 group-hover:-translate-y-0.5 motion-reduce:transition-none" />
            <span className="flex items-baseline gap-2">
              <span className="text-[15px] font-bold leading-none tracking-[-0.02em] text-emerald-ink sm:text-base">
                dkompass
              </span>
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
                {t('progress.header.title')}
              </span>
            </span>
          </Link>

          {isAuthenticated && <WorkspaceHeaderSwitcher active="dashboard" />}

          <div className="flex items-center justify-self-end gap-1.5 sm:gap-2.5">
            <Link
              to="/map"
              aria-label={t('map.navigator.serviceMap')}
              className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border border-teal-ink/15 bg-surface px-2.5 text-xs font-semibold text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] transition-colors duration-150 hover:border-teal-ink/30 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink sm:min-h-9 sm:px-3 ${
                isAuthenticated ? 'md:hidden' : ''
              }`}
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

      <TranslationNotice notice={isAuthenticated ? graphNotice : null} lang={lang} />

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
          {/* ───────────── Desktop: always-open cabinet sidebar + expanding details + shifting tree ───────────── */}
          <div className="hidden w-full md:flex md:items-start md:gap-6 md:px-6 md:py-5 lg:gap-8 lg:px-8">
            <ProgressSidebar
              items={allTrackedItems}
              activeSubcategoryId={effectiveSubcategoryId}
              selectedNodeId={selectedNodeId}
              statusFilter={statusFilter}
              onChangeStatusFilter={setStatusFilter}
              onSelectSubcategoryBranch={handleSelectSubcategoryBranch}
              onSelectItem={handleSelectCabinetItem}
              onChangeStepStatus={handleChangeStatus}
            />

            <div className="flex min-w-0 flex-1 flex-col gap-5">
              {/* ───────────── Breadcrumb header ───────────── */}
              <div className="min-w-0 max-w-3xl">
                <nav
                  aria-label={t('progress.cabinet.title')}
                  className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-foreground/60"
                >
                  <span>{t('progress.cabinet.title')}</span>
                  {selectedCategory && (
                    <>
                      <ChevronRight
                        size={14}
                        {...ICON_STROKE}
                        aria-hidden="true"
                        className="text-foreground/35"
                      />
                      <span>{selectedCategory.title}</span>
                    </>
                  )}
                  {selectedSubcategory && (
                    <>
                      <ChevronRight
                        size={14}
                        {...ICON_STROKE}
                        aria-hidden="true"
                        className="text-foreground/35"
                      />
                      <span className="text-teal-ink">
                        {selectedSubcategory.title}
                      </span>
                    </>
                  )}
                  {resolvedSelectedNode && (
                    <>
                      <ChevronRight
                        size={14}
                        {...ICON_STROKE}
                        aria-hidden="true"
                        className="text-foreground/35"
                      />
                      <span className="max-w-xs truncate font-semibold text-emerald-ink">
                        {resolvedSelectedNode.title}
                      </span>
                    </>
                  )}
                </nav>

                <h1 className="mt-1.5 text-[clamp(1.5rem,2.1vw,2rem)] font-bold leading-tight tracking-tight text-emerald-ink text-balance">
                  {resolvedSelectedNode?.title ??
                    selectedSubcategory?.title ??
                    t('progress.hero.title')}
                </h1>
                <p className="mt-1.5 line-clamp-2 max-w-[66ch] text-sm font-normal leading-relaxed text-foreground/65">
                  {resolvedSelectedNode
                    ? t('progress.hero.description')
                    : t('progress.cabinet.selectServiceHint')}
                </p>
              </div>

              {/* ───────────── Main area: optional middle details + resize handle + shifting tree ───────────── */}
              <div
                ref={splitContainerRef}
                style={{ '--details-split': `${splitPercent}%` } as CSSProperties}
                className={`flex min-w-0 flex-1 flex-col gap-6 xl:flex-row xl:items-start xl:gap-0 ${
                  isResizingSplit || isResizingDetailsHeight ? 'select-none' : ''
                }`}
              >
                <AnimatePresence initial={false}>
                  {resolvedSelectedNode &&
                    selectedStatus &&
                    selectedSubcategory && (
                      <div
                        key="progress-middle-details"
                        className="flex min-w-0 w-full flex-col xl:w-[calc(var(--details-split)-10px)] xl:shrink-0"
                      >
                        <div
                          ref={detailsCardBoxRef}
                          style={
                            detailsHeightPx !== null
                              ? { height: `${detailsHeightPx}px` }
                              : undefined
                          }
                          className={
                            detailsHeightPx !== null
                              ? 'min-w-0 w-full'
                              : 'h-[520px] min-w-0 w-full xl:h-[calc(100vh-14rem)] xl:min-h-[480px]'
                          }
                        >
                          <ProgressServiceDetails
                            node={resolvedSelectedNode}
                            subcategoryTitle={selectedSubcategory.title}
                            status={selectedStatus}
                            updatedAt={selectedUpdatedAt}
                            isLoadingDetails={isLoadingDetails}
                            detailsError={detailsError}
                            onRetryDetails={() => {
                              setDetailsErrorState(null);
                              setDetailsRetryKey((key) => key + 1);
                            }}
                            onClose={() => setSelectedNodeId(null)}
                            onChangeStepStatus={handleChangeStatus}
                          />
                        </div>

                        <div
                          role="separator"
                          aria-orientation="horizontal"
                          aria-label={t('progress.details.resizeHeight')}
                          title={t('progress.details.resizeHeight')}
                          aria-valuenow={detailsHeightPx ?? 560}
                          aria-valuemin={360}
                          aria-valuemax={1400}
                          tabIndex={0}
                          onPointerDown={handleDetailsHeightPointerDown}
                          onPointerMove={handleDetailsHeightPointerMove}
                          onPointerUp={handleDetailsHeightPointerEnd}
                          onPointerCancel={handleDetailsHeightPointerEnd}
                          onDoubleClick={() => setDetailsHeightPx(null)}
                          onKeyDown={handleDetailsHeightKeyDown}
                          style={{ touchAction: 'none' }}
                          className="group hidden h-5 w-full shrink-0 cursor-row-resize items-center justify-center focus-visible:outline-none md:flex"
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-14 rounded-full transition-colors duration-150 group-focus-visible:ring-2 group-focus-visible:ring-teal-ink group-focus-visible:ring-offset-2 ${
                              isResizingDetailsHeight
                                ? 'bg-teal-ink'
                                : 'bg-teal-ink/20 group-hover:bg-teal-ink/55'
                            }`}
                          />
                        </div>
                      </div>
                    )}
                </AnimatePresence>

                {resolvedSelectedNode &&
                  selectedStatus &&
                  selectedSubcategory && (
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      aria-label={t('progress.details.resizePanels')}
                      title={t('progress.details.resizePanels')}
                      aria-valuenow={Math.round(splitPercent)}
                      aria-valuemin={30}
                      aria-valuemax={70}
                      tabIndex={0}
                      onPointerDown={handleSplitPointerDown}
                      onPointerMove={handleSplitPointerMove}
                      onPointerUp={handleSplitPointerEnd}
                      onPointerCancel={handleSplitPointerEnd}
                      onDoubleClick={() => setSplitPercent(50)}
                      onKeyDown={handleSplitKeyDown}
                      style={{ touchAction: 'none' }}
                      className="group hidden w-5 shrink-0 cursor-col-resize items-center justify-center focus-visible:outline-none xl:flex xl:h-[calc(100vh-14rem)] xl:min-h-[480px]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-14 w-1.5 rounded-full transition-colors duration-150 group-focus-visible:ring-2 group-focus-visible:ring-teal-ink group-focus-visible:ring-offset-2 ${
                          isResizingSplit
                            ? 'bg-teal-ink'
                            : 'bg-teal-ink/20 group-hover:bg-teal-ink/55'
                        }`}
                      />
                    </div>
                  )}

                <section
                  aria-label={t('progress.tree.heading')}
                  className="flex min-w-0 flex-1 flex-col xl:sticky xl:top-20"
                >
                  {selectedSubcategory && personalTreeLayout ? (
                    <div className="relative flex h-[520px] flex-col overflow-hidden rounded-3xl border border-teal-ink/15 bg-surface shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] xl:h-[calc(100vh-14rem)] xl:min-h-[480px]">
                      <div className="min-h-0 flex-1">
                        <ProgressServiceTree
                          category={selectedSubcategory}
                          layout={personalTreeLayout}
                          completedStepIds={completedStepIds}
                          inProgressStepIds={inProgressStepIds}
                          selectedNodeId={selectedNodeId}
                          onSelectNode={handleSelectTreeNode}
                        />
                      </div>

                      <p className="mt-auto flex shrink-0 items-center gap-2 border-t border-teal-ink/10 px-4 py-3 text-xs font-medium text-foreground/55 lg:px-6">
                        <MousePointerClick
                          size={14}
                          {...ICON_STROKE}
                          aria-hidden="true"
                          className="shrink-0 text-teal-ink/70"
                        />
                        <span>{t('progress.tree.selectHint')}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="flex h-[520px] flex-col items-center justify-center rounded-3xl border border-teal-ink/15 bg-surface p-8 text-center shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] xl:h-[calc(100vh-14rem)] xl:min-h-[480px]">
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

          {/* ───────────── Mobile: tracked branches + list/tree + bottom-sheet details ───────────── */}
          <div className="px-4 pb-8 md:hidden">
            {allTrackedItems.length === 0 ? (
              <div className="pt-4">
                <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 text-center shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
                  <h1 className="text-lg font-bold text-emerald-ink">
                    {t('progress.empty.title')}
                  </h1>
                  <p className="mt-1.5 text-xs leading-relaxed text-foreground/70">
                    {t('progress.empty.description')}
                  </p>
                  <Link
                    to="/map"
                    className="mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-4 py-2 text-xs font-semibold text-surface"
                  >
                    <Compass size={14} {...ICON_STROKE} aria-hidden="true" />
                    <span>{t('progress.empty.openMap')}</span>
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {trackedSubcategories.length > 0 && (
                  <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 scrollbar-none [&::-webkit-scrollbar]:hidden">
                    <ul
                      aria-label={t('progress.cabinet.title')}
                      className="flex w-max snap-x snap-proximity items-center gap-2"
                    >
                      {trackedSubcategories.map(
                        ({ categoryId, subcategory, count }) => {
                          const SubIcon = subcategory.icon;
                          const activeSub =
                            effectiveSubcategoryId === subcategory.id;

                          return (
                            <li key={subcategory.id} className="snap-start">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSelectSubcategoryBranch(
                                    categoryId,
                                    subcategory.id,
                                  )
                                }
                                aria-pressed={activeSub}
                                className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                                  activeSub
                                    ? 'border-teal-ink/35 bg-background/30 font-semibold text-emerald-ink shadow-[0_2px_8px_color-mix(in_srgb,var(--teal-ink)_14%,transparent)]'
                                    : 'border-teal-ink/15 bg-surface font-medium text-foreground/75 shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)] hover:border-teal-ink/30'
                                }`}
                              >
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
                                <span>{subcategory.title}</span>
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none tabular-nums ${
                                    activeSub
                                      ? 'bg-surface/80 text-teal-ink'
                                      : 'bg-background-soft text-foreground/55'
                                  }`}
                                >
                                  {count}
                                </span>
                              </button>
                            </li>
                          );
                        },
                      )}
                    </ul>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h1 className="truncate text-base font-bold text-emerald-ink">
                      {selectedSubcategory?.title ?? t('progress.hero.title')}
                    </h1>
                    <p className="text-xs font-medium text-foreground/65">
                      {mobileInProgressCount} {t('map.status.inProgress')} ·{' '}
                      {mobileCompletedCount} {t('map.status.completed')}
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
                        <LayoutList
                          size={13}
                          {...ICON_STROKE}
                          aria-hidden="true"
                        />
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
                        <GitBranch
                          size={13}
                          {...ICON_STROKE}
                          aria-hidden="true"
                        />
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
                        }
                      }}
                    />
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-3">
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
                            count: mobileInProgressCount,
                          },
                          {
                            key: 'completed' as const,
                            label: t('map.status.completed'),
                            count: mobileCompletedCount,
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
                            <span className="tabular-nums text-teal-ink">
                              {tab.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {mobileVisibleItems.length === 0 ? (
                      <div className="rounded-3xl border border-teal-ink/15 bg-surface p-6 text-center shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent),0_12px_32px_-12px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]">
                        <h2 className="text-base font-bold text-emerald-ink">
                          {subcategoryTrackedItems.length === 0 &&
                          selectedSubcategory
                            ? t('progress.empty.subcategoryTitle', {
                                title: selectedSubcategory.title,
                              })
                            : t('progress.empty.filteredTitle')}
                        </h2>
                        <p className="mt-1.5 text-xs leading-relaxed text-foreground/70">
                          {subcategoryTrackedItems.length === 0
                            ? t('progress.empty.subcategoryDescription')
                            : t('progress.empty.filteredDescription')}
                        </p>
                        <Link
                          to="/map"
                          className="mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-teal-ink/20 bg-teal-ink px-4 py-2 text-xs font-semibold text-surface"
                        >
                          <Compass
                            size={14}
                            {...ICON_STROKE}
                            aria-hidden="true"
                          />
                          <span>{t('progress.empty.openMap')}</span>
                        </Link>
                      </div>
                    ) : (
                      <ul className="flex flex-col gap-3">
                        {mobileVisibleItems.map((item) => {
                          const isCompleted = item.status === 'completed';
                          const formattedDate = formatStepDate(
                            item.updatedAt,
                            i18n.language,
                          );
                          const statusStyle = SERVICE_STATUS_STYLES[item.status];

                          return (
                            <li key={item.service.id}>
                              <div
                                className={`flex w-full items-stretch rounded-2xl border transition-all duration-150 ${
                                  isCompleted
                                    ? 'border-teal-ink/80 bg-teal-ink/75 text-surface shadow-[0_2px_8px_-2px_color-mix(in_srgb,var(--emerald-ink)_20%,transparent)] hover:border-teal-ink hover:bg-teal-ink/90'
                                    : 'border-teal-ink/20 bg-background/20 text-emerald-ink shadow-[0_1px_2px_color-mix(in_srgb,var(--emerald-ink)_4%,transparent)]'
                                }`}
                              >
                                <div className="flex shrink-0 items-start py-4 pl-3.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleChangeStatus(
                                        item.service.id,
                                        isCompleted ? 'in_progress' : 'completed',
                                      )
                                    }
                                    aria-pressed={isCompleted}
                                    aria-label={
                                      isCompleted
                                        ? t('map.details.moveToInProgress')
                                        : t('map.details.markCompleted')
                                    }
                                    title={
                                      isCompleted
                                        ? t('map.details.moveToInProgress')
                                        : t('map.details.markCompleted')
                                    }
                                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${
                                      isCompleted
                                        ? 'border-background bg-background text-emerald-ink hover:bg-surface'
                                        : 'border-teal-ink/45 bg-surface/80 text-transparent hover:border-teal-ink hover:bg-background/35 hover:text-teal-ink'
                                    }`}
                                  >
                                    <Check
                                      size={14}
                                      strokeWidth={isCompleted ? 2.5 : 2.25}
                                      aria-hidden="true"
                                    />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setSelectedNodeId(item.service.id)}
                                  className="flex min-w-0 flex-1 cursor-pointer flex-col rounded-r-2xl py-4 pl-3 pr-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span
                                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                        isCompleted
                                          ? 'border-background/85 bg-background/90 text-emerald-ink'
                                          : statusStyle.chip
                                      }`}
                                    >
                                      <span
                                        aria-hidden="true"
                                        className="h-1.5 w-1.5 rounded-full bg-teal-ink"
                                      />
                                      {t(statusStyle.labelKey)}
                                    </span>
                                    {formattedDate && (
                                      <span
                                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                          isCompleted
                                            ? 'text-surface/80'
                                            : 'text-foreground/55'
                                        }`}
                                      >
                                        <Clock
                                          size={11}
                                          {...ICON_STROKE}
                                          aria-hidden="true"
                                        />
                                        <span>{formattedDate}</span>
                                      </span>
                                    )}
                                  </div>
                                  <span
                                    className={`mt-2.5 line-clamp-2 text-[15px] font-semibold leading-snug ${
                                      isCompleted
                                        ? 'text-surface/75 line-through decoration-background/70 decoration-[1.5px]'
                                        : 'text-emerald-ink'
                                    }`}
                                  >
                                    {item.service.title}
                                  </span>
                                  {item.service.description && (
                                    <span
                                      className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                                        isCompleted
                                          ? 'text-surface/70'
                                          : 'text-foreground/75'
                                      }`}
                                    >
                                      {item.service.description}
                                    </span>
                                  )}
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}

            <AnimatePresence>
              {isMobile &&
                resolvedSelectedNode &&
                selectedStatus &&
                selectedSubcategory && (
                  <ProgressServiceDetails
                    key="mobile-progress-details"
                    node={resolvedSelectedNode}
                    subcategoryTitle={selectedSubcategory.title}
                    status={selectedStatus}
                    updatedAt={selectedUpdatedAt}
                    isLoadingDetails={isLoadingDetails}
                    detailsError={detailsError}
                    isMobile
                    onRetryDetails={() => {
                      setDetailsErrorState(null);
                      setDetailsRetryKey((key) => key + 1);
                    }}
                    onClose={() => setSelectedNodeId(null)}
                    onChangeStepStatus={handleChangeStatus}
                  />
                )}
            </AnimatePresence>
          </div>
        </>
      )}
    </main>
  );
}

export default Dashboard;
