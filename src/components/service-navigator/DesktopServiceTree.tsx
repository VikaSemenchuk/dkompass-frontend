'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceCategory, ServiceSubcategory } from './serviceData';
import {
  getServiceStatus,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';
import {
  getLeafCenter,
  TREE_CARD_HEIGHT,
  TREE_LEVEL_GAP,
  TREE_TOP_PADDING,
} from './treeLayout';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 1.3;
const ZOOM_STEP = 0.15;

function clampZoom(value: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value)) * 100) / 100;
}

interface DesktopServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  inProgressStepIds: ReadonlySet<string>;
  selectedNodeId?: string | null;
  expandedGroupIds?: readonly string[];
  minTreeWidth?: number;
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
  minTreeWidth,
  groupStats,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const { t } = useTranslation();
  const prefersReducedMotion = useReducedMotion();
  const regionRef = useRef<HTMLDivElement>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [zoomState, setZoomState] = useState<{
    categoryId: string;
    scale: number;
    smooth: boolean;
  }>({ categoryId: category.id, scale: 1, smooth: true });

  const scale = zoomState.categoryId === category.id ? zoomState.scale : 1;
  const isSmoothZoom =
    zoomState.categoryId === category.id ? zoomState.smooth : true;
  const zoomPercent = Math.round(scale * 100);

  const activeNodeId =
    hoveredNodeId ?? selectedNodeId ?? expandedGroupIds?.at(-1) ?? null;
  const isDenseTree = layout.leafCount > 6;
  const hasGroups = layout.nodes.some((item) => item.node.kind === 'group');
  const depthTwoOrder = new Map(
    layout.nodes
      .filter((item) => item.depth === 2)
      .map((item, index) => [item.node.id, index]),
  );
  const graphHeight =
    TREE_TOP_PADDING * 2 + layout.maxDepth * TREE_LEVEL_GAP + TREE_CARD_HEIGHT;
  
  const cardWidth = `min(296px, calc(${100 / layout.leafCount}% - ${isDenseTree ? 14 : 22}px))`;

  useEffect(() => {
    const el = regionRef.current;
    if (!el) return;

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      setZoomState((prev) => {
        const currentScale = prev.categoryId === category.id ? prev.scale : 1;
        const nextScale = clampZoom(
          currentScale * Math.exp(-event.deltaY * 0.0014),
        );
        if (nextScale === currentScale && prev.categoryId === category.id) {
          return prev;
        }
        return { categoryId: category.id, scale: nextScale, smooth: false };
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [category.id]);

  const setZoom = (next: number, smooth: boolean) => {
    setZoomState({
      categoryId: category.id,
      scale: clampZoom(next),
      smooth,
    });
  };

  const handleZoomIn = () => setZoom(scale + ZOOM_STEP, true);
  const handleZoomOut = () => setZoom(scale - ZOOM_STEP, true);
  const handleZoomReset = () => setZoom(1, true);
  const handleZoomFit = () => {
    const rectTop = regionRef.current?.getBoundingClientRect().top ?? 200;
    const availableHeight = Math.max(
      320,
      window.innerHeight - Math.max(rectTop, 88) - 36,
    );
    const fitScale = Math.min(1, availableHeight / graphHeight);
    setZoom(fitScale, true);
  };

  const scaledHeight = Math.max(
    Math.min(graphHeight, 440),
    Math.ceil(graphHeight * scale),
  );
  const horizontalOffsetPercent = scale < 1 ? ((1 - scale) / 2) * 100 : 0;

  return (
    <div
      ref={regionRef}
      role="region"
      aria-label={t('map.tree.desktopTreeLabel', { title: category.title })}
      className="relative w-full"
    >
      <div className="pointer-events-none sticky top-20 z-25 flex h-0 justify-end">
        <div
          role="group"
          aria-label={t('map.tree.treeZoomControls')}
          className="pointer-events-auto mt-3 flex h-9 items-center gap-0.5 rounded-full border border-teal-ink/15 bg-surface/90 p-1 text-emerald-ink shadow-[0_2px_10px_color-mix(in_srgb,var(--emerald-ink)_8%,transparent)] backdrop-blur-md"
        >
          <button
            type="button"
            onClick={handleZoomOut}
            disabled={scale <= MIN_ZOOM}
            aria-label={t('map.tree.zoomOut')}
            title={t('map.tree.zoomOutTitle')}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-teal-ink transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <Minus size={15} {...ICON_STROKE} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleZoomReset}
            aria-label={t('map.tree.resetZoomFrom', { percent: zoomPercent })}
            title={t('map.tree.resetZoomTitle')}
            className="flex h-7 min-w-11.5 cursor-pointer items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums text-emerald-ink transition-colors duration-150 hover:bg-background-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            onClick={handleZoomIn}
            disabled={scale >= MAX_ZOOM}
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
            onClick={handleZoomFit}
            aria-label={t('map.tree.fitAria')}
            title={t('map.tree.fitTitle')}
            className="flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold text-teal-ink transition-colors duration-150 hover:bg-background-soft hover:text-emerald-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink"
          >
            <RotateCcw size={13} {...ICON_STROKE} aria-hidden="true" />
            <span>{t('map.tree.fit')}</span>
          </button>
        </div>
      </div>

      <div className="scrollbar-ink relative w-full overflow-x-auto overflow-y-hidden">
        <div
          className={`relative ${
            isSmoothZoom && !prefersReducedMotion
              ? 'transition-[height,width] duration-200 ease-out'
              : ''
          }`}
          style={{
            width: scale > 1 ? `${scale * 100}%` : '100%',
            minWidth: minTreeWidth
              ? `${Math.round(minTreeWidth * Math.max(scale, 1))}px`
              : undefined,
            height: scaledHeight,
          }}
        >
          <div
            className={`origin-top-left ${
              isSmoothZoom && !prefersReducedMotion
                ? 'transition-transform duration-200 ease-out'
                : ''
            }`}
            style={{
              width: scale > 1 ? `${100 / scale}%` : '100%',
              height: graphHeight,
              transform: `translateX(${horizontalOffsetPercent}%) scale(${scale})`,
            }}
          >
            <AnimatePresence mode="wait">
        <motion.div
          key={category.id}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, transition: { duration: 0.15 } }
          }
          className="relative w-full transition-[height] duration-300 ease-out"
          style={{ height: graphHeight }}
        >
          <ServiceTreeEdges
            nodes={layout.nodes}
            leafCount={layout.leafCount}
            graphHeight={graphHeight}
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
              const isGroupExpanded = isGroup && Boolean(expandedGroupIds?.includes(node.id));
              const allServiceNodes =
                'nodes' in category
                  ? category.nodes.filter((item) => item.kind === 'service')
                  : layout.nodes
                      .map((item) => item.node)
                      .filter((item) => item.kind === 'service');
              const rootStatus =
                allServiceNodes.length > 0 &&
                allServiceNodes.every((item) => completedStepIds.has(item.id))
                  ? 'completed'
                  : allServiceNodes.some(
                        (item) =>
                          completedStepIds.has(item.id) ||
                          inProgressStepIds.has(item.id),
                      )
                    ? 'in_progress'
                    : 'pending';
              const status = isRoot
                ? rootStatus
                : isGroup && stats
                  ? stats.total > 0 && stats.completed === stats.total
                    ? 'completed'
                    : stats.completed > 0 || stats.inProgress > 0
                      ? 'in_progress'
                      : 'pending'
                  : getServiceStatus(node, completedStepIds, inProgressStepIds);
              const centerX = getLeafCenter(positionedNode, layout.leafCount) * 100;
              const statusStyle = SERVICE_STATUS_STYLES[status];
              const Icon = node.icon;
              const groupProgress =
                stats && stats.total > 0 ? (stats.completed / stats.total) * 100 : 0;

              const baseMotionProps = getTreeNodeMotionProps(depth, prefersReducedMotion);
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
                    left: `calc(${centerX}% - ${cardWidth} / 2)`,
                    top: TREE_TOP_PADDING + depth * TREE_LEVEL_GAP,
                    width: cardWidth,
                    height: TREE_CARD_HEIGHT,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectNode(node.id)}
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
                    <span className={`flex min-w-0 items-start ${isDenseTree ? 'gap-2.5' : 'gap-3'}`}>
                      <span
                        className={`shrink-0 items-center justify-center rounded-xl border ${statusStyle.cardIcon} ${
                          isGroupExpanded ? 'bg-surface! text-teal-ink!' : ''
                        } ${isDenseTree ? 'hidden h-8 w-8 xl:flex' : 'flex h-9 w-9'}`}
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
                          className={`line-clamp-2 font-semibold tracking-[-0.01em] ${
                            isGroupExpanded ? 'text-emerald-ink' : statusStyle.cardTitle
                          } ${isDenseTree ? 'text-[13px] leading-snug' : 'text-[14.5px] leading-snug'}`}
                        >
                          {node.title}
                        </span>
                      </span>
                    </span>

                    <span
                      className={`mt-1.5 font-normal leading-relaxed ${
                        isRoot ? 'line-clamp-1' : 'line-clamp-2'
                      } ${
                        isGroupExpanded ? 'text-foreground/75' : statusStyle.cardDescription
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
                            status === 'completed' ? 'uppercase tracking-[0.06em]' : ''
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
        </motion.div>
      </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
