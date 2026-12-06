'use client';

import { motion } from 'framer-motion';
import { useId, useLayoutEffect, useRef, useState } from 'react';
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

/** Rounds to a quarter pixel: crisp strokes, compact path strings. */
const q = (value: number) => Math.round(value * 4) / 4;

/**
 * Builds a vertical S-curve between a parent's bottom port and a child's top port.
 *
 * Geometry:
 *  - Short straight stubs leave the parent and enter the child vertically,
 *    so every sibling edge shares the same "trunk" direction at the port.
 *  - The cubic's control points sit directly below/above the stub ends,
 *    giving vertical tangents at both joins (G1-continuous, no kinks).
 *  - Control distance scales with the vertical run and is capped by
 *    `maxCurve`, so wide fans stay taut instead of bulging sideways.
 */
export function buildEdgePath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  maxCurve = Number.POSITIVE_INFINITY,
): string {
  const dy = endY - startY;
  if (Math.abs(endX - startX) < 0.5 || dy <= 0) {
    return `M ${q(startX)} ${q(startY)} L ${q(endX)} ${q(endY)}`;
  }

  const stub = Math.min(14, dy * 0.14);
  const y1 = startY + stub;
  const y2 = endY - stub;
  const run = y2 - y1;
  const k = Math.min(run * 0.56, maxCurve);

  return [
    `M ${q(startX)} ${q(startY)}`,
    `L ${q(startX)} ${q(y1)}`,
    `C ${q(startX)} ${q(y1 + k)} ${q(endX)} ${q(y2 - k)} ${q(endX)} ${q(y2)}`,
    `L ${q(endX)} ${q(endY)}`,
  ].join(' ');
}

interface ServiceTreeEdgesProps {
  nodes: ServiceTreeLayout['nodes'];
  leafCount: number;
  graphHeight: number;
  /** Fixed pixel width; when omitted the parent element is measured. */
  width?: number;
  completedStepIds: ReadonlySet<string>;
  levelGap: number;
  nodeBottomOffset: number;
  strokeWidth: number;
  dashPattern: string;
  maxCurve?: number;
  /** Small rivets on the connection points; ties edges to the cards. */
  showPorts?: boolean;
  className?: string;
  prefersReducedMotion: boolean | null;
}

export function ServiceTreeEdges({
  nodes,
  leafCount,
  graphHeight,
  width: fixedWidth,
  completedStepIds,
  levelGap,
  nodeBottomOffset,
  strokeWidth,
  dashPattern,
  maxCurve,
  showPorts = true,
  className = '',
  prefersReducedMotion,
}: ServiceTreeEdgesProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const [drawnKey, setDrawnKey] = useState<string | null>(null);
  const treeMaskPrefix = `edge${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useLayoutEffect(() => {
    if (fixedWidth !== undefined) return;
    const parent = svgRef.current?.parentElement;
    if (!parent) return;
    setMeasuredWidth(parent.clientWidth);
    if (typeof ResizeObserver === 'undefined') return;
    // contentRect reports layout size, unaffected by ancestor CSS transforms.
    const observer = new ResizeObserver(([entry]) => {
      const nextWidth = entry.contentRect.width;
      setMeasuredWidth((current) =>
        Math.abs(current - nextWidth) < 0.25 ? current : nextWidth,
      );
    });
    observer.observe(parent);
    return () => observer.disconnect();
  }, [fixedWidth]);

  const width = fixedWidth ?? measuredWidth;
  const structureKey = nodes.map((item) => item.node.id).join('|');
  const useDrawMask = !prefersReducedMotion && drawnKey !== structureKey;
  const positionedById = new Map(nodes.map((item) => [item.node.id, item]));
  const groupEdgeCountByParent = new Map<string, number>();
  const parentPorts = new Map<
    string,
    { x: number; y: number; delay: number; hasCompleted: boolean }
  >();
  const haloWidth = strokeWidth + 6;
  const maskStroke = haloWidth + 8;
  const maskIdFor = (key: string) =>
    `${treeMaskPrefix}-${key.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

  const edges =
    width > 0
      ? nodes.flatMap((positionedNode) => {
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
          const startX = getLeafCenter(parent, leafCount) * width;
          const endX = getLeafCenter(positionedNode, leafCount) * width;
          const startY =
            TREE_TOP_PADDING + parent.depth * levelGap + nodeBottomOffset;
          const endY = TREE_TOP_PADDING + positionedNode.depth * levelGap;
          const pathD = buildEdgePath(startX, startY, endX, endY, maxCurve);

          let edgeDelay = parent.depth * TREE_LEVEL_DELAY + TREE_EDGE_OFFSET;
          if (parent.node.kind === 'group') {
            const siblingIndex = groupEdgeCountByParent.get(parentId) ?? 0;
            groupEdgeCountByParent.set(parentId, siblingIndex + 1);
            edgeDelay = 0.04 + siblingIndex * 0.09;
          }
          const existingPort = parentPorts.get(parentId);
          const isCompletedEdge = edgeStatus === 'completed';
          if (!existingPort) {
            parentPorts.set(parentId, {
              x: startX,
              y: startY,
              delay: edgeDelay,
              hasCompleted: isCompletedEdge,
            });
          } else if (isCompletedEdge && !existingPort.hasCompleted) {
            existingPort.hasCompleted = true;
          }

          return [
            {
              key: `${parentId}->${positionedNode.node.id}`,
              pathD,
              edgeStatus,
              edgeStyle,
              edgeDelay,
              endX,
              endY,
            },
          ];
        })
      : [];

  let lastEdgeKey: string | null = null;
  let maxEdgeDelay = -1;
  for (const edge of edges) {
    if (edge.edgeDelay >= maxEdgeDelay) {
      maxEdgeDelay = edge.edgeDelay;
      lastEdgeKey = edge.key;
    }
  }

  return (
    <svg
      ref={svgRef}
      className={`pointer-events-none absolute left-0 top-0 overflow-visible ${className}`}
      width={width || '100%'}
      height={graphHeight}
      viewBox={width > 0 ? `0 0 ${width} ${graphHeight}` : undefined}
      fill="none"
      aria-hidden="true"
    >
      {useDrawMask && edges.length > 0 && (
        <defs>
          {edges.map(({ key, pathD, edgeDelay }) => (
            <mask
              key={key}
              id={maskIdFor(key)}
              maskUnits="userSpaceOnUse"
              x={-maskStroke}
              y={-maskStroke}
              width={width + maskStroke * 2}
              height={graphHeight + maskStroke * 2}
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
                onAnimationComplete={
                  key === lastEdgeKey ? () => setDrawnKey(structureKey) : undefined
                }
                stroke="white"
                strokeWidth={maskStroke}
                strokeLinecap="round"
              />
            </mask>
          ))}
        </defs>
      )}

      {/* Pass 1 — under-glow for active branches. */}
      <g>
        {edges.map(({ key, pathD, edgeStyle }) =>
          edgeStyle.edgeHalo ? (
            <path
              key={key}
              d={pathD}
              mask={useDrawMask ? `url(#${maskIdFor(key)})` : undefined}
              stroke={edgeStyle.edgeHalo}
              strokeWidth={haloWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-[stroke] duration-300"
            />
          ) : null,
        )}
      </g>

      {/* Pass 2 — ink lines; drawn after every halo so shared trunks stay crisp. */}
      <g>
        {edges.map(({ key, pathD, edgeStatus, edgeStyle }) => {
          const isCompletedEdge = edgeStatus === 'completed';
          return (
            <path
              key={key}
              d={pathD}
              mask={useDrawMask ? `url(#${maskIdFor(key)})` : undefined}
              stroke={edgeStyle.edge}
              strokeWidth={isCompletedEdge ? strokeWidth + 0.75 : strokeWidth}
              strokeOpacity={isCompletedEdge ? 1 : edgeStyle.edgeDash ? 0.22 : 0.32}
              strokeDasharray={edgeStyle.edgeDash ? dashPattern : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="transition-[stroke,stroke-opacity,stroke-width] duration-300"
            />
          );
        })}
      </g>

      {showPorts &&
        edges.map(({ key, endX, endY, edgeStatus, edgeStyle, edgeDelay }) => {
          const isCompletedEdge = edgeStatus === 'completed';
          return (
            <motion.circle
              key={`port-in-${key}`}
              cx={q(endX)}
              cy={q(endY)}
              r={isCompletedEdge ? strokeWidth + 1.25 : strokeWidth + 0.75}
              fill={edgeStyle.edgeDash ? 'var(--surface)' : 'var(--teal-ink)'}
              fillOpacity={isCompletedEdge ? 1 : edgeStyle.edgeDash ? 1 : 0.55}
              stroke="var(--teal-ink)"
              strokeOpacity={isCompletedEdge ? 1 : 0.35}
              strokeWidth={1}
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.2,
                delay: prefersReducedMotion ? 0 : edgeDelay + TREE_EDGE_DURATION * 0.8,
              }}
            />
          );
        })}

      {showPorts &&
        Array.from(parentPorts.entries()).map(([parentId, port]) => (
          <motion.circle
            key={`port-out-${parentId}`}
            cx={q(port.x)}
            cy={q(port.y)}
            r={strokeWidth + 1.25}
            fill="var(--surface)"
            stroke="var(--teal-ink)"
            strokeOpacity={port.hasCompleted ? 0.9 : 0.35}
            strokeWidth={port.hasCompleted ? 1.5 : 1.25}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.2,
              delay: prefersReducedMotion ? 0 : port.delay,
            }}
          />
        ))}
    </svg>
  );
}
