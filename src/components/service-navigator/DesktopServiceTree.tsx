'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import type { ServiceCategory, ServiceSubcategory } from './serviceData';
import {
  getServiceStatus,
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
  onSelectNode: (nodeId: string) => void;
}

export function DesktopServiceTree({
  category,
  layout,
  completedStepIds,
  onSelectNode,
}: DesktopServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
  const isDenseTree = layout.leafCount > 6;
  const graphHeight =
    TREE_TOP_PADDING * 2 + layout.maxDepth * TREE_LEVEL_GAP + TREE_CARD_HEIGHT;

  return (
    <div
      role="region"
      aria-label={`${category.title} service tree`}
      className="relative w-full overflow-x-hidden bg-background-soft"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={category.id}
          exit={
            prefersReducedMotion
              ? undefined
              : { opacity: 0, transition: { duration: 0.15 } }
          }
          className="relative w-full"
          style={{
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
                className="absolute z-10 h-[152px] -translate-x-1/2"
                style={{
                  left: `${centerX}%`,
                  top: TREE_TOP_PADDING + depth * TREE_LEVEL_GAP,
                  width: `min(280px, calc(${100 / layout.leafCount}% - 12px))`,
                }}
              >
                <motion.button
                  type="button"
                  whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                  whileTap={prefersReducedMotion ? undefined : { y: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  onClick={() => onSelectNode(node.id)}
                  aria-label={`View ${node.title}. Status: ${statusStyle.label}`}
                  style={{
                    backfaceVisibility: 'hidden',
                    WebkitFontSmoothing: 'antialiased',
                  }}
                  className={`group relative flex h-full w-full items-start rounded-lg text-left transition-[background-color,border-color,box-shadow] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${statusStyle.card} ${
                    isDenseTree ? 'gap-2 p-2.5' : 'gap-3 p-3.5'
                  }`}
                >
                  {status === 'in_progress' && !prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-[2px] rounded-lg border-2 border-mint"
                      animate={{ opacity: [0.2, 0.75, 0.2] }}
                      transition={{
                        repeat: Infinity,
                        duration: 2.2,
                        ease: 'easeInOut',
                      }}
                    />
                  )}
                  <span
                    className={`flex shrink-0 items-center justify-center rounded-lg border transition-colors duration-300 ${statusStyle.cardIcon} ${
                      isDenseTree ? 'hidden xl:flex h-8 w-8' : 'h-9 w-9'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col self-stretch">
                    <span className="flex min-w-0 items-start justify-between gap-1.5">
                      <span
                        className={`line-clamp-2 font-semibold transition-colors duration-300 ${statusStyle.cardTitle} ${
                          isDenseTree ? 'text-sm leading-4' : 'text-base leading-5'
                        }`}
                      >
                        {node.title}
                      </span>
                      <ChevronRight
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 transition-all duration-300 group-hover:translate-x-0.5 ${statusStyle.cardChevron}`}
                        aria-hidden="true"
                      />
                    </span>
                    <span
                      className={`mt-1 line-clamp-2 leading-relaxed transition-colors duration-300 ${statusStyle.cardDescription} ${
                        isDenseTree ? 'text-xs' : 'text-sm'
                      }`}
                    >
                      {node.description}
                    </span>
                    <span
                      className={`mt-auto pt-2 ${
                        isDenseTree ? 'text-xs' : 'text-sm'
                      }`}
                    >
                      <span className={`transition-all duration-300 ${statusStyle.cardStatus}`}>
                        {status === 'in_progress' && (
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full bg-mint ${
                              prefersReducedMotion ? '' : 'animate-pulse'
                            }`}
                          />
                        )}
                        {statusStyle.label}
                      </span>
                    </span>
                  </span>
                </motion.button>
              </motion.div>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
