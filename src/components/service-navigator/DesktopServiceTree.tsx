'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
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

interface DesktopServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  selectedNodeId?: string | null;
  expandedGroupId?: string | null;
  groupStats?: ReadonlyMap<string, { total: number; completed: number }>;
  onSelectNode: (nodeId: string) => void;
}

export function DesktopServiceTree({
  category,
  layout,
  completedStepIds,
  selectedNodeId,
  expandedGroupId,
  groupStats,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const activeNodeId = hoveredNodeId ?? selectedNodeId ?? expandedGroupId ?? null;
  const isDenseTree = layout.leafCount > 6;
  const hasGroups = layout.nodes.some((item) => item.node.kind === 'group');
  const depthTwoOrder = new Map(
    layout.nodes
      .filter((item) => item.depth === 2)
      .map((item, index) => [item.node.id, index]),
  );
  const graphHeight =
    TREE_TOP_PADDING * 2 + layout.maxDepth * TREE_LEVEL_GAP + TREE_CARD_HEIGHT;
  // Card width shared by every column; positioned with `left` (not a
  // -50% transform) so text always sits on whole pixels and stays sharp.
  const cardWidth = `min(296px, calc(${100 / layout.leafCount}% - ${isDenseTree ? 14 : 22}px))`;

  return (
    <div
      role="region"
      aria-label={`${category.title} service tree`}
      className="relative w-full"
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
              const isRoot = depth === 0;
              const stats = isGroup ? groupStats?.get(node.id) : undefined;
              const isGroupExpanded = isGroup && expandedGroupId === node.id;
              const status =
                isGroup && stats && stats.total > 0 && stats.completed === stats.total
                  ? 'completed'
                  : getServiceStatus(node, completedStepIds);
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
                    aria-label={
                      isGroup
                        ? `${isGroupExpanded ? 'Collapse' : 'Expand'} ${node.title}. ${stats?.completed ?? 0} of ${stats?.total ?? 0} complete`
                        : `View ${node.title}. Status: ${statusStyle.label}`
                    }
                    className={`group relative flex h-full w-full cursor-pointer flex-col rounded-2xl border text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-ink ${statusStyle.card} ${
                      isGroupExpanded
                        ? '!border-teal-ink/30 !bg-background/30 text-emerald-ink'
                        : ''
                    } ${isDenseTree ? 'p-3' : 'p-4'}`}
                  >
                    <span className={`flex min-w-0 items-start ${isDenseTree ? 'gap-2.5' : 'gap-3'}`}>
                      <span
                        className={`shrink-0 items-center justify-center rounded-xl border ${statusStyle.cardIcon} ${
                          isGroupExpanded ? '!bg-surface !text-teal-ink' : ''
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
                            Start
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
                          {statusStyle.label}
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
  );
}
