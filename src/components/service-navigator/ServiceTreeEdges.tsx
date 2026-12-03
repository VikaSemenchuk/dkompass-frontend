'use client';

import { motion } from 'framer-motion';
import { useId } from 'react';
import { getServiceEdgeStatus, SERVICE_STATUS_STYLES } from './servicePresentation';
import type { ServiceTreeLayout } from './treeLayout';
import { getLeafCenter, TREE_TOP_PADDING } from './treeLayout';

export const TREE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const TREE_CARD_DURATION = 0.35;
export const TREE_EDGE_DURATION = 0.3;
export const TREE_LEVEL_DELAY = 0.25;
export const TREE_EDGE_OFFSET = 0.15;

export function getTreeNodeMotionProps(
  depth: number,
  prefersReducedMotion: boolean | null,
) {
  return {
    initial: prefersReducedMotion
      ? (false as const)
      : { opacity: 0, y: -12, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: {
      duration: prefersReducedMotion ? 0 : TREE_CARD_DURATION,
      delay: prefersReducedMotion ? 0 : depth * TREE_LEVEL_DELAY,
      ease: TREE_EASE,
    },
  };
}

interface ServiceTreeEdgesProps {
  nodes: ServiceTreeLayout['nodes'];
  leafCount: number;
  graphHeight: number;
  completedStepIds: ReadonlySet<string>;
  levelGap: number;
  nodeBottomOffset: number;
  strokeWidth: number;
  dashPattern: string;
  maxCurve?: number;
  prefersReducedMotion: boolean | null;
}

export function ServiceTreeEdges({
  nodes,
  leafCount,
  graphHeight,
  completedStepIds,
  levelGap,
  nodeBottomOffset,
  strokeWidth,
  dashPattern,
  maxCurve: _maxCurve,
  prefersReducedMotion,
}: ServiceTreeEdgesProps) {
  const treeMaskPrefix = useId().replace(/:/g, '');
  const positionedById = new Map(nodes.map((item) => [item.node.id, item]));
  const groupEdgeCountByParent = new Map<string, number>();

  return (
    <svg
      className="pointer-events-none absolute left-0 top-0 w-full"
      style={{ height: graphHeight }}
      viewBox={`0 0 1000 ${graphHeight}`}
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      {nodes.flatMap((positionedNode) => {
        const parentId = positionedNode.node.parentId;
        if (!parentId) return [];

        const parent = positionedById.get(parentId);
        if (!parent) {
          throw new Error(`Tree layout is missing parent "${parentId}".`);
        }

        const edgeStatus = getServiceEdgeStatus(
          parent.node,
          positionedNode.node,
          completedStepIds,
        );
        const edgeStyle = SERVICE_STATUS_STYLES[edgeStatus];
        const startX = getLeafCenter(parent, leafCount) * 1000;
        const endX = getLeafCenter(positionedNode, leafCount) * 1000;
        const startY =
          TREE_TOP_PADDING + parent.depth * levelGap + nodeBottomOffset;
        const endY = TREE_TOP_PADDING + positionedNode.depth * levelGap;
        const cy1 = startY + (endY - startY) * 0.5;
        const cy2 = endY - (endY - startY) * 0.5;
        const pathD = `M ${startX} ${startY} C ${startX} ${cy1}, ${endX} ${cy2}, ${endX} ${endY}`;

        if (prefersReducedMotion) {
          return (
            <path
              key={`${parentId}->${positionedNode.node.id}`}
              d={pathD}
              stroke={edgeStyle.edge}
              strokeWidth={strokeWidth}
              vectorEffect="non-scaling-stroke"
              className="transition-colors duration-300"
              strokeDasharray={edgeStyle.edgeDash ? dashPattern : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        }

        const edgeKey = `${parentId}-${positionedNode.node.id}`;
        const maskId = `${treeMaskPrefix}-${edgeKey}`;
        let edgeDelay = parent.depth * TREE_LEVEL_DELAY + TREE_EDGE_OFFSET;
        if (parent.node.kind === 'group') {
          const siblingIndex = groupEdgeCountByParent.get(parentId) ?? 0;
          groupEdgeCountByParent.set(parentId, siblingIndex + 1);
          edgeDelay = 0.04 + siblingIndex * 0.09;
        }

        return (
          <g key={`${parentId}->${positionedNode.node.id}`}>
            <defs>
              <mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                x="-20"
                y="-20"
                width="1040"
                height={graphHeight + 40}
              >
                <motion.path
                  d={pathD}
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{
                    duration: TREE_EDGE_DURATION,
                    delay: edgeDelay,
                    ease: TREE_EASE,
                  }}
                  stroke="white"
                  strokeWidth={strokeWidth + 8}
                  strokeLinecap="butt"
                />
              </mask>
            </defs>
            <path
              d={pathD}
              mask={`url(#${maskId})`}
              stroke={edgeStyle.edge}
              strokeWidth={strokeWidth}
              vectorEffect="non-scaling-stroke"
              className="transition-colors duration-300"
              strokeDasharray={edgeStyle.edgeDash ? dashPattern : undefined}
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </svg>
  );
}
