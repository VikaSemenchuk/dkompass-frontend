'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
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
  expandedGroupId?: string | null;
  groupStats?: ReadonlyMap<string, { total: number; completed: number }>;
  onSelectNode: (nodeId: string) => void;
}

export function DesktopServiceTree({
  category,
  layout,
  completedStepIds,
  expandedGroupId,
  groupStats,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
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
            levelGap={TREE_LEVEL_GAP}
            nodeBottomOffset={TREE_CARD_HEIGHT}
            strokeWidth={2.5}
            dashPattern="6 8"
            maxCurve={42}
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
                    aria-expanded={isGroup ? isGroupExpanded : undefined}
                    aria-label={
                      isGroup
                        ? `${isGroupExpanded ? 'Collapse' : 'Expand'} ${node.title}. ${stats?.completed ?? 0} of ${stats?.total ?? 0} complete`
                        : `View ${node.title}. Status: ${statusStyle.label}`
                    }
                    className={`group relative flex h-full w-full cursor-pointer flex-col rounded-[var(--radius-drawer)] border-2 text-left press-ink focus-ink ${statusStyle.card} ${
                      isGroupExpanded ? '!bg-acid-yellow !text-emerald-ink' : ''
                    } ${isDenseTree ? 'p-2.5' : 'p-3.5'}`}
                  >
                    <span className={`flex min-w-0 items-start ${isDenseTree ? 'gap-2' : 'gap-3'}`}>
                      <span
                        className={`shrink-0 items-center justify-center rounded-xl border-2 ${statusStyle.cardIcon} ${
                          isGroupExpanded ? '!bg-surface !text-teal-ink' : ''
                        } ${isDenseTree ? 'hidden h-8 w-8 xl:flex' : 'flex h-10 w-10'}`}
                      >
                        <Icon
                          size={isDenseTree ? ICON_SIZE.sm : ICON_SIZE.md}
                          {...ICON_STROKE}
                          aria-hidden="true"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        {isRoot && (
                          <span className="mb-0.5 block text-[11px] font-extrabold uppercase tracking-[0.16em] opacity-80">
                            Start
                          </span>
                        )}
                        <span
                          className={`line-clamp-2 font-extrabold tracking-[-0.01em] ${
                            isGroupExpanded ? 'text-emerald-ink' : statusStyle.cardTitle
                          } ${isDenseTree ? 'text-[13px] leading-[1.2]' : 'text-[15px] leading-[1.25]'}`}
                        >
                          {node.title}
                        </span>
                      </span>
                    </span>

                    <span
                      className={`mt-1.5 font-semibold leading-snug ${
                        isRoot ? 'line-clamp-1' : 'line-clamp-2'
                      } ${
                        isGroupExpanded ? 'text-foreground' : statusStyle.cardDescription
                      } ${isDenseTree ? 'text-xs' : 'text-[13px]'}`}
                    >
                      {node.description}
                    </span>

                    <span className="mt-auto flex items-center justify-between gap-2 pt-2">
                      {isGroup ? (
                        <>
                          <span className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="shrink-0 text-xs font-extrabold tabular-nums">
                              {stats?.completed ?? 0}/{stats?.total ?? 0}
                            </span>
                            <span
                              className={`relative h-2 min-w-0 flex-1 overflow-hidden rounded-full border-[1.5px] ${statusStyle.cardTrack}`}
                              aria-hidden="true"
                            >
                              <span
                                className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 ${statusStyle.cardFill}`}
                                style={{ width: `${groupProgress}%` }}
                              />
                            </span>
                          </span>
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-teal-ink bg-surface text-teal-ink transition-transform duration-200 ${
                              isGroupExpanded ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          >
                            <ChevronDown size={ICON_SIZE.sm} {...ICON_STROKE} />
                          </span>
                        </>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em] ${statusStyle.chip}`}
                        >
                          {status === 'in_progress' && (
                            <span
                              aria-hidden="true"
                              className={`h-1.5 w-1.5 rounded-full bg-background ${
                                prefersReducedMotion ? '' : 'animate-pulse'
                              }`}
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
