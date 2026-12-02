'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { ServiceCategory } from './serviceData';
import {
  getServiceStatus,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';
import {
  getLeafCenter,
  TREE_CARD_HEIGHT,
  TREE_COLUMN_WIDTH,
  TREE_LEVEL_GAP,
  TREE_TOP_PADDING,
} from './treeLayout';

interface DesktopServiceTreeProps {
  category: ServiceCategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  onSelectNode: (nodeId: string) => void;
}

export function DesktopServiceTree({
  category,
  layout,
  completedStepIds,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
  const graphHeight =
    TREE_TOP_PADDING * 2 + layout.maxDepth * TREE_LEVEL_GAP + TREE_CARD_HEIGHT;

  return (
    <div
      role="region"
      aria-label={`${category.title} service tree`}
      className="relative overflow-x-auto bg-white"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={category.id}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, transition: { duration: 0.15 } }
          }
          className="relative"
          style={{
            width: `max(100%, ${layout.leafCount * TREE_COLUMN_WIDTH}px)`,
            height: graphHeight,
          }}
        >
          <ServiceTreeEdges
            nodes={layout.nodes}
            leafCount={layout.leafCount}
            graphHeight={graphHeight}
            completedStepIds={completedStepIds}
            levelGap={TREE_LEVEL_GAP}
            nodeBottomOffset={TREE_CARD_HEIGHT}
            strokeWidth={2}
            dashPattern="5 7"
            maxCurve={42}
            prefersReducedMotion={prefersReducedMotion}
          />

          {layout.nodes.map((positionedNode) => {
            const { node, depth } = positionedNode;
            const status = getServiceStatus(node, completedStepIds);
            const centerX = getLeafCenter(positionedNode, layout.leafCount) * 100;
            const statusStyle = SERVICE_STATUS_STYLES[status];
            const Icon = node.icon;

            return (
              <motion.div
                key={node.id}
                {...getTreeNodeMotionProps(depth, prefersReducedMotion)}
                className="absolute z-10 h-[152px] w-[280px] -translate-x-1/2"
                style={{
                  left: `${centerX}%`,
                  top: TREE_TOP_PADDING + depth * TREE_LEVEL_GAP,
                }}
              >
                <button
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  aria-label={`View ${node.title}. Status: ${statusStyle.label}`}
                  className="group flex h-full w-full items-start gap-3 rounded-lg border border-black bg-white p-3.5 text-left text-black transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black bg-white text-black">
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col self-stretch">
                    <span className="flex min-w-0 items-start justify-between gap-2">
                      <span className="line-clamp-2 text-base font-semibold leading-5 text-black">
                        {node.title}
                      </span>
                      <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-black transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                    <span className="mt-1 line-clamp-2 text-sm leading-relaxed text-black">
                      {node.description}
                    </span>
                    <span className={`mt-auto pt-2 text-sm font-medium ${statusStyle.text}`}>
                      {statusStyle.label}
                    </span>
                  </span>
                </button>
              </motion.div>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
