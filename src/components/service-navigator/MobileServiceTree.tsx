'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check } from 'lucide-react';
import type { ServiceCategory, ServiceSubcategory } from './serviceData';
import {
  getServiceStatus,
  getShortServiceTitle,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';
import {
  getLeafCenter,
  TREE_TOP_PADDING,
} from './treeLayout';

const MOBILE_LEVEL_GAP = 160;
const MOBILE_NODE_SIZE = 72;
const MOBILE_BUTTON_SIZE = 68;
const MOBILE_COLUMN_WIDTH = 112;
const MOBILE_BOTTOM_PADDING = 42;

interface MobileServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  onSelectNode: (nodeId: string) => void;
}

export function MobileServiceTree({
  category,
  layout,
  completedStepIds,
  onSelectNode,
}: MobileServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
  const graphHeight =
    TREE_TOP_PADDING +
    layout.maxDepth * MOBILE_LEVEL_GAP +
    MOBILE_NODE_SIZE +
    MOBILE_BOTTOM_PADDING;

  return (
    <div
      role="region"
      aria-label={`${category.title} mobile service path`}
      className="relative overflow-x-auto bg-white px-2"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={category.id}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, transition: { duration: 0.15 } }
          }
          className="relative mx-auto"
          style={{
            width: `max(100%, ${layout.leafCount * MOBILE_COLUMN_WIDTH}px)`,
            height: graphHeight,
          }}
        >
          <ServiceTreeEdges
            nodes={layout.nodes}
            leafCount={layout.leafCount}
            graphHeight={graphHeight}
            completedStepIds={completedStepIds}
            levelGap={MOBILE_LEVEL_GAP}
            nodeBottomOffset={MOBILE_BUTTON_SIZE}
            strokeWidth={3}
            dashPattern="5 8"
            prefersReducedMotion={prefersReducedMotion}
          />

          {layout.nodes.map((positionedNode) => {
            const { node, depth } = positionedNode;
            const status = getServiceStatus(node, completedStepIds);
            const statusStyle = SERVICE_STATUS_STYLES[status];
            const centerX = getLeafCenter(positionedNode, layout.leafCount) * 100;
            const Icon = node.icon;

            return (
              <motion.div
                key={node.id}
                {...getTreeNodeMotionProps(depth, prefersReducedMotion)}
                className="absolute z-10 flex w-[104px] -translate-x-1/2 flex-col items-center text-center"
                style={{
                  left: `${centerX}%`,
                  top: TREE_TOP_PADDING + depth * MOBILE_LEVEL_GAP,
                }}
              >
                {status === 'in_progress' && (
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-black bg-white px-2.5 py-1 text-sm font-bold uppercase tracking-wider text-sky-700">
                    Your next step
                  </span>
                )}
                {status === 'in_progress' && !prefersReducedMotion && (
                  <span
                    className="absolute top-0 h-[72px] w-[72px] animate-ping rounded-full border-2 border-sky-300/60 motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                )}

                <button
                  type="button"
                  onClick={() => onSelectNode(node.id)}
                  aria-label={`${node.title}. ${statusStyle.label}`}
                  aria-current={status === 'in_progress' ? 'step' : undefined}
                  className={`relative z-10 flex h-[68px] w-[68px] items-center justify-center rounded-full border-[3px] transition-transform duration-100 active:translate-y-[4px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black ${
                    statusStyle.button
                  }`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                  {status === 'completed' && (
                    <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-black bg-emerald-300 text-emerald-950">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                  {status === 'attention_required' && (
                    <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-black bg-amber-300 text-amber-950">
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </button>

                <span className="mt-3 line-clamp-2 max-w-[104px] text-sm font-semibold leading-5 text-black">
                  {getShortServiceTitle(node)}
                </span>
              </motion.div>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
