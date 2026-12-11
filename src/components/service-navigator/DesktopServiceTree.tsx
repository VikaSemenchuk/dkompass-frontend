'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import type { ServiceCategory, ServiceSubcategory } from './serviceData';
import {
  getServiceStatus,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import { getDescriptionClamp } from './treeCardText';
import type { ServiceTreeLayout } from './treeLayout';
import {
  getLeafCenter,
  TREE_CARD_HEIGHT,
  TREE_LEVEL_GAP,
  TREE_TOP_PADDING,
} from './treeLayout';

// Same canvas model as the profile page: fixed-size cards on a pannable,
// zoomable canvas (react-zoom-pan-pinch).
const CARD_WIDTH = 276;
const COLUMN_WIDTH = 304;
const FIT_MIN_SCALE = 0.55;
const FIT_MAX_SCALE = 0.9;
const MIN_SCALE = 0.3;
const MAX_SCALE = 1.4;

interface DesktopServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  inProgressStepIds: ReadonlySet<string>;
  selectedNodeId?: string | null;
  expandedGroupIds?: readonly string[];
  groupStats?: ReadonlyMap<
    string,
    { total: number; completed: number; inProgress: number }
  >;
  onSelectNode: (nodeId: string) => void;
}

export function DesktopServiceTree({
  category,
  layout,
  completedStepIds,
  inProgressStepIds,
  selectedNodeId,
  expandedGroupIds,
  groupStats,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const didPanRef = useRef(false);

  const [viewportSize, setViewportSize] = useState({ width: 640, height: 520 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const graphWidth = Math.max(COLUMN_WIDTH, layout.leafCount * COLUMN_WIDTH);
  const graphHeight =
    TREE_TOP_PADDING * 2 + layout.maxDepth * TREE_LEVEL_GAP + TREE_CARD_HEIGHT;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateSize = () => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (width > 0 && height > 0) {
        setViewportSize((prev) =>
          prev.width === width && prev.height === height
            ? prev
            : { width, height },
        );
      }
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The tree is fitted to the window WIDTH. If it is taller than the box,
  // the user scrolls it down by dragging; the first level always stays visible.
  const fittedTransform = useMemo(() => {
    const availWidth = Math.max(120, viewportSize.width - 48);
    const scale =
      Math.round(
        Math.max(FIT_MIN_SCALE, Math.min(FIT_MAX_SCALE, availWidth / graphWidth)) *
          100,
      ) / 100;
    const scaledWidth = graphWidth * scale;
    // Centered when it fits; a wider tree is centered on its root, so the
    // first level is always visible and the user scrolls sideways.
    const rootNode = layout.nodes.find((item) => item.depth === 0);
    const rootCenter = rootNode
      ? getLeafCenter(rootNode, layout.leafCount) * graphWidth * scale
      : scaledWidth / 2;
    const x =
      scaledWidth <= viewportSize.width
        ? (viewportSize.width - scaledWidth) / 2
        : viewportSize.width / 2 - rootCenter;
    const y = Math.round(Math.max(12, 52 - TREE_TOP_PADDING * scale));
    return { scale, x, y };
  }, [viewportSize.width, graphWidth, layout.nodes, layout.leafCount]);

  const fitKey = `${category.id}:${viewportSize.width}:${graphWidth}`;
  const [zoomState, setZoomState] = useState<{ key: string; scale: number } | null>(
    null,
  );

  // Mouse wheel / trackpad scrolls the tree; Ctrl or Cmd + wheel zooms it.
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return; // zoom is handled by the library
      const ref = transformRef.current;
      if (!ref) return;
      event.preventDefault();
      const { positionX, positionY, scale } = ref.state;
      ref.setTransform(
        positionX - event.deltaX,
        positionY - event.deltaY,
        scale,
        0,
      );
    };

    element.addEventListener('wheel', handleWheel, { passive: false });
    return () => element.removeEventListener('wheel', handleWheel);
  }, []);

  useEffect(() => {
    transformRef.current?.setTransform(
      fittedTransform.x,
      fittedTransform.y,
      fittedTransform.scale,
      0,
    );
  }, [category.id, fittedTransform.x, fittedTransform.y, fittedTransform.scale]);

  const currentScale =
    zoomState?.key === fitKey ? zoomState.scale : fittedTransform.scale;
  const zoomPercent = Math.round(currentScale * 100);
  const animMs = prefersReducedMotion ? 0 : 200;
  const activeNodeId = hoveredNodeId ?? selectedNodeId ?? expandedGroupIds?.at(-1) ?? null;
  const isDenseTree = layout.leafCount > 6;
  const hasGroups = layout.nodes.some((item) => item.node.kind === 'group');
  const depthTwoOrder = useMemo(
    () =>
      new Map(
        layout.nodes
          .filter((item) => item.depth === 2)
          .map((item, index) => [item.node.id, index]),
      ),
    [layout.nodes],
  );

  const allServiceNodes = useMemo(
    () =>
      'nodes' in category
        ? category.nodes.filter((item) => item.kind === 'service')
        : layout.nodes
            .map((item) => item.node)
            .filter((item) => item.kind === 'service'),
    [category, layout.nodes],
  );

  const rootStatus = useMemo(
    () =>
      allServiceNodes.length > 0 &&
      allServiceNodes.every((item) => completedStepIds.has(item.id))
        ? 'completed'
        : allServiceNodes.some(
              (item) =>
                completedStepIds.has(item.id) || inProgressStepIds.has(item.id),
            )
          ? 'in_progress'
          : 'pending',
    [allServiceNodes, completedStepIds, inProgressStepIds],
  );

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={t('map.tree.desktopTreeLabel', { title: category.title })}
      onPointerDownCapture={(event) => {
        pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
        didPanRef.current = false;
      }}
      onPointerMoveCapture={(event) => {
        const start = pointerDownPosRef.current;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.hypot(dx, dy) > 6) {
          didPanRef.current = true;
        }
      }}
      className={`relative h-[calc(100vh-17rem)] min-h-[480px] w-full overflow-hidden ${
        isPanning ? 'cursor-grabbing select-none' : 'cursor-grab'
      }`}
    >
      <TransformWrapper
        ref={transformRef}
        key={category.id}
        initialScale={fittedTransform.scale}
        initialPositionX={fittedTransform.x}
        initialPositionY={fittedTransform.y}
        minScale={MIN_SCALE}
        maxScale={MAX_SCALE}
        centerOnInit={false}
        limitToBounds={false}
        panning={{ velocityDisabled: true }}
        wheel={{ step: 0.0012, activationKeys: ['Control', 'Meta'] }}
        doubleClick={{ disabled: true }}
        onInit={(ref) => {
          ref.setTransform(
            fittedTransform.x,
            fittedTransform.y,
            fittedTransform.scale,
            0,
          );
        }}
        onPanningStart={() => setIsPanning(true)}
        onPanningStop={() => setIsPanning(false)}
        onTransform={(_, state) => {
          setZoomState({ key: fitKey, scale: state.scale });
        }}
      >
        {({ zoomIn, zoomOut, setTransform }) => (
          <>
            <div className="pointer-events-none absolute right-3 top-3 z-25">
              <div
                role="group"
                aria-label={t('map.tree.treeZoomControls')}
                className="pointer-events-auto flex h-9 items-center gap-0.5 rounded-full border border-teal-ink/15 bg-surface/90 p-1 text-emerald-ink shadow-[0_2px_10px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)]"
              >
                <button
                  type="button"
                  onClick={() => zoomOut(0.15, animMs)}
                  disabled={currentScale <= MIN_SCALE + 0.01}
                  aria-label={t('map.tree.zoomOut')}
                  title={t('map.tree.zoomOutTitle')}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-teal-ink transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  <Minus size={15} {...ICON_STROKE} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTransform(
                      (viewportSize.width - graphWidth) / 2,
                      Math.round(Math.max(12, 52 - TREE_TOP_PADDING)),
                      1,
                      animMs,
                    )
                  }
                  aria-label={t('map.tree.resetZoomFrom', {
                    percent: zoomPercent,
                  })}
                  title={t('map.tree.resetZoomTitle')}
                  className="flex h-7 min-w-11.5 cursor-pointer items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums text-emerald-ink transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  {zoomPercent}%
                </button>
                <button
                  type="button"
                  onClick={() => zoomIn(0.15, animMs)}
                  disabled={currentScale >= MAX_SCALE - 0.01}
                  aria-label={t('map.tree.zoomIn')}
                  title={t('map.tree.zoomInTitle')}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-teal-ink transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  <Plus size={15} {...ICON_STROKE} aria-hidden="true" />
                </button>
                <span
                  className="mx-0.5 h-4 w-px bg-teal-ink/15"
                  aria-hidden="true"
                />
                <button
                  type="button"
                  onClick={() =>
                    setTransform(
                      fittedTransform.x,
                      fittedTransform.y,
                      fittedTransform.scale,
                      animMs,
                    )
                  }
                  aria-label={t('map.tree.fitAria')}
                  title={t('map.tree.fitTitle')}
                  className="flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold text-teal-ink transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
                >
                  <RotateCcw size={13} {...ICON_STROKE} aria-hidden="true" />
                  <span>{t('map.tree.fit')}</span>
                </button>
              </div>
            </div>

            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%' }}
              contentStyle={{ width: graphWidth, height: graphHeight }}
            >
              <div
                className="relative"
                style={{ width: graphWidth, height: graphHeight }}
              >
                <ServiceTreeEdges
                  nodes={layout.nodes}
                  leafCount={layout.leafCount}
                  graphHeight={graphHeight}
                  width={graphWidth}
                  completedStepIds={completedStepIds}
                  inProgressStepIds={inProgressStepIds}
                  activeNodeId={activeNodeId}
                  levelGap={TREE_LEVEL_GAP}
                  nodeBottomOffset={TREE_CARD_HEIGHT}
                  strokeWidth={1.5}
                  dashPattern="4 6"
                  cornerRadius={14}
                  className="z-20"
                  prefersReducedMotion={prefersReducedMotion}
                />

                <AnimatePresence>
                  {layout.nodes.map((positionedNode) => {
                    const { node, depth } = positionedNode;
                    const isGroup = node.kind === 'group';
                    const isSelected = !isGroup && selectedNodeId === node.id;
                    const isRoot = depth === 0;
                    const stats = isGroup ? groupStats?.get(node.id) : undefined;
                    const isGroupExpanded =
                      isGroup && Boolean(expandedGroupIds?.includes(node.id));
                    const status = isRoot
                      ? rootStatus
                      : isGroup && stats
                        ? stats.total > 0 && stats.completed === stats.total
                          ? 'completed'
                          : stats.completed > 0 || stats.inProgress > 0
                            ? 'in_progress'
                            : 'pending'
                        : getServiceStatus(node, completedStepIds, inProgressStepIds);
                    const centerX =
                      getLeafCenter(positionedNode, layout.leafCount) * graphWidth;
                    const statusStyle = SERVICE_STATUS_STYLES[status];
                    const Icon = node.icon;
                    const groupProgress =
                      stats && stats.total > 0
                        ? (stats.completed / stats.total) * 100
                        : 0;

                    const baseMotionProps = getTreeNodeMotionProps(
                      depth,
                      prefersReducedMotion,
                    );
                    const depthTwoIndex = depthTwoOrder.get(node.id) ?? 0;
                    const motionProps =
                      hasGroups && depth === 2 && !prefersReducedMotion
                        ? {
                            ...baseMotionProps,
                            transition: {
                              ...baseMotionProps.transition,
                              delay: 0.12 + depthTwoIndex * 0.09,
                            },
                          }
                        : baseMotionProps;

                    return (
                      <motion.div
                        key={node.id}
                        {...motionProps}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, y: -8, transition: { duration: 0.15 } }
                        }
                        className="absolute z-10"
                        style={{
                          left: Math.round(centerX - CARD_WIDTH / 2),
                          top: TREE_TOP_PADDING + depth * TREE_LEVEL_GAP,
                          width: CARD_WIDTH,
                          height: TREE_CARD_HEIGHT,
                        }}
                      >
                        <button
                          type="button"
                          title={node.title}
                          onClick={() => {
                            // A drag that ends on a card must not select it.
                            if (didPanRef.current) {
                              didPanRef.current = false;
                              return;
                            }
                            onSelectNode(node.id);
                          }}
                          onMouseEnter={() => setHoveredNodeId(node.id)}
                          onMouseLeave={() =>
                            setHoveredNodeId((current) =>
                              current === node.id ? null : current,
                            )
                          }
                          onFocus={() => setHoveredNodeId(node.id)}
                          onBlur={() =>
                            setHoveredNodeId((current) =>
                              current === node.id ? null : current,
                            )
                          }
                          aria-expanded={isGroup ? isGroupExpanded : undefined}
                          aria-pressed={!isGroup ? isSelected : undefined}
                          aria-label={
                            isGroup
                              ? isGroupExpanded
                                ? t('map.tree.collapseGroup', {
                                    title: node.title,
                                    completed: stats?.completed ?? 0,
                                    total: stats?.total ?? 0,
                                  })
                                : t('map.tree.expandGroup', {
                                    title: node.title,
                                    completed: stats?.completed ?? 0,
                                    total: stats?.total ?? 0,
                                  })
                              : t('map.tree.viewService', {
                                  title: node.title,
                                  status: t(statusStyle.labelKey),
                                })
                          }
                          className={`group relative flex h-full w-full cursor-pointer flex-col rounded-2xl border text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${statusStyle.card} ${
                            isGroupExpanded
                              ? 'border-teal-ink/30! bg-background/30! text-emerald-ink'
                              : ''
                          } ${
                            isSelected
                              ? 'ring-2 ring-teal-ink/50 ring-offset-2 ring-offset-surface'
                              : ''
                          } ${isDenseTree ? 'p-3' : 'p-4'}`}
                        >
                          <span
                            className={`flex min-w-0 items-start ${
                              isDenseTree ? 'gap-2.5' : 'gap-3'
                            }`}
                          >
                            <span
                              className={`shrink-0 items-center justify-center rounded-xl border ${statusStyle.cardIcon} ${
                                isGroupExpanded ? 'bg-surface! text-teal-ink!' : ''
                              } ${
                                isDenseTree
                                  ? 'hidden h-8 w-8 xl:flex'
                                  : 'flex h-9 w-9'
                              }`}
                            >
                              <Icon
                                size={isDenseTree ? ICON_SIZE.sm : ICON_SIZE.md}
                                {...ICON_STROKE}
                                aria-hidden="true"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              {isRoot && (
                                <span className="mb-0.5 block text-[11px] font-semibold tracking-[0.04em] text-teal-ink/70">
                                  {t('map.tree.start')}
                                </span>
                              )}
                              <span
                                className={`line-clamp-3 break-words font-semibold tracking-[-0.01em] ${
                                  isGroupExpanded
                                    ? 'text-emerald-ink'
                                    : statusStyle.cardTitle
                                } ${
                                  isDenseTree
                                    ? 'text-[13px] leading-snug'
                                    : 'text-[14.5px] leading-snug'
                                }`}
                              >
                                {node.title}
                              </span>
                            </span>
                          </span>

                          <span
                            className={`mt-1.5 font-normal leading-relaxed ${
                              getDescriptionClamp(node.title, isDenseTree, isRoot)
                            } ${
                              isGroupExpanded
                                ? 'text-foreground/75'
                                : statusStyle.cardDescription
                            } ${isDenseTree ? 'text-xs' : 'text-[12.5px]'}`}
                          >
                            {node.description}
                          </span>

                          <span className="mt-auto flex items-center justify-between gap-2 pt-2">
                            {isGroup ? (
                              <>
                                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <span
                                    className={`shrink-0 text-xs font-semibold tabular-nums ${
                                      status === 'completed' && !isGroupExpanded
                                        ? 'text-surface'
                                        : 'text-teal-ink'
                                    }`}
                                  >
                                    {stats?.completed ?? 0}/{stats?.total ?? 0}
                                  </span>
                                  <span
                                    className={`relative h-1 min-w-0 flex-1 overflow-hidden rounded-full ${statusStyle.cardTrack}`}
                                    aria-hidden="true"
                                  >
                                    <span
                                      className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ${statusStyle.cardFill}`}
                                      style={{ width: `${groupProgress}%` }}
                                    />
                                  </span>
                                </span>
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-transform duration-200 ${
                                    status === 'completed' && !isGroupExpanded
                                      ? 'border-surface/20 bg-surface/15 text-surface'
                                      : 'border-teal-ink/15 bg-surface text-teal-ink'
                                  } ${isGroupExpanded ? 'rotate-180' : ''}`}
                                  aria-hidden="true"
                                >
                                  <ChevronDown size={14} {...ICON_STROKE} />
                                </span>
                              </>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  status === 'completed'
                                    ? 'uppercase tracking-[0.06em]'
                                    : ''
                                } ${statusStyle.chip}`}
                              >
                                {status === 'completed' ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-1.5 rounded-full bg-emerald-ink"
                                  />
                                ) : status === 'in_progress' ? (
                                  <span
                                    aria-hidden="true"
                                    className={`h-1.5 w-1.5 rounded-full bg-teal-ink ${
                                      prefersReducedMotion ? '' : 'animate-pulse'
                                    }`}
                                  />
                                ) : (
                                  <span
                                    aria-hidden="true"
                                    className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`}
                                  />
                                )}
                                {t(statusStyle.labelKey)}
                              </span>
                            )}
                          </span>
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </TransformComponent>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
