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

const EDGE_DRAW_EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
const ACTIVE_EDGE_COLOR = 'color-mix(in srgb, var(--peach) 82%, var(--emerald-ink))';
const ACTIVE_EDGE_HALO = 'color-mix(in srgb, var(--peach) 28%, transparent)';
const BASE_EDGE_COLOR = 'color-mix(in srgb, var(--teal-ink) 18%, transparent)';
const DEFAULT_CORNER_RADIUS = 14;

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
 * Builds an orthogonal branch with rounded corners (BranchedMenu-style)
 * between a parent's bottom port and a child's top port.
 */
export function buildEdgePath(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  cornerRadius = DEFAULT_CORNER_RADIUS,
): string {
  const dx = endX - startX;
  const dy = endY - startY;
  if (Math.abs(dx) < 0.5 || dy <= 0) {
    return `M ${q(startX)} ${q(startY)} L ${q(endX)} ${q(endY)}`;
  }

  const midY = startY + dy / 2;
  const r = Math.max(0, Math.min(cornerRadius, dy / 2 - 2, Math.abs(dx) / 2));
  if (r < 0.5) {
    return `M ${q(startX)} ${q(startY)} V ${q(midY)} H ${q(endX)} V ${q(endY)}`;
  }

  const dir = dx > 0 ? 1 : -1;
  const sweep1 = dir > 0 ? 0 : 1;
  const sweep2 = dir > 0 ? 1 : 0;

  return [
    `M ${q(startX)} ${q(startY)}`,
    `V ${q(midY - r)}`,
    `A ${q(r)} ${q(r)} 0 0 ${sweep1} ${q(startX + dir * r)} ${q(midY)}`,
    `H ${q(endX - dir * r)}`,
    `A ${q(r)} ${q(r)} 0 0 ${sweep2} ${q(endX)} ${q(midY + r)}`,
    `V ${q(endY)}`,
  ].join(' ');
}

function getEdgePathLength(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  cornerRadius = DEFAULT_CORNER_RADIUS,
): number {
  const dx = Math.abs(endX - startX);
  const dy = Math.max(0, endY - startY);
  if (dx < 0.5 || dy <= 0) return dy;
  const r = Math.max(0, Math.min(cornerRadius, dy / 2 - 2, dx / 2));
  if (r < 0.5) return dy + dx;
  return dy + dx + (Math.PI - 4) * r;
}

interface ServiceTreeEdgesProps {
  nodes: ServiceTreeLayout['nodes'];
  leafCount: number;
  graphHeight: number;
  /** Fixed pixel width; when omitted the parent element is measured. */
  width?: number;
  completedStepIds: ReadonlySet<string>;
  inProgressStepIds?: ReadonlySet<string>;
  activeNodeId?: string | null;
  levelGap: number;
  nodeBottomOffset: number;
  strokeWidth: number;
  dashPattern: string;
  cornerRadius?: number;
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
  inProgressStepIds,
  activeNodeId = null,
  levelGap,
  nodeBottomOffset,
  strokeWidth,
  dashPattern,
  cornerRadius = DEFAULT_CORNER_RADIUS,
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

  const activeEdgeOrder = new Map<string, number>();
  if (activeNodeId && positionedById.has(activeNodeId)) {
    const chainKeys: string[] = [];
    let cursorId: string | undefined = activeNodeId;
    const seen = new Set<string>();
    while (cursorId && !seen.has(cursorId)) {
      seen.add(cursorId);
      const current = positionedById.get(cursorId);
      const parentId = current?.node.parentId;
      if (!parentId || !positionedById.has(parentId)) break;
      chainKeys.push(`${parentId}->${cursorId}`);
      cursorId = parentId;
    }
    chainKeys.reverse();
    chainKeys.forEach((edgeKey, idx) => {
      activeEdgeOrder.set(edgeKey, idx);
    });
  }
  const activeChainCount = activeEdgeOrder.size;

  const parentPorts = new Map<
    string,
    { x: number; y: number; delay: number; hasCompleted: boolean; hasActive: boolean }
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

          const edgeKey = `${parentId}->${positionedNode.node.id}`;
          const edgeStatus = getServiceEdgeStatus(
            parent.node,
            positionedNode.node,
            completedStepIds,
            inProgressStepIds,
          );
          const edgeStyle = SERVICE_STATUS_STYLES[edgeStatus];
          const startX = getLeafCenter(parent, leafCount) * width;
          const endX = getLeafCenter(positionedNode, leafCount) * width;
          const startY =
            TREE_TOP_PADDING + parent.depth * levelGap + nodeBottomOffset;
          const endY = TREE_TOP_PADDING + positionedNode.depth * levelGap;
          const pathD = buildEdgePath(startX, startY, endX, endY, cornerRadius);
          const pathLength = getEdgePathLength(
            startX,
            startY,
            endX,
            endY,
            cornerRadius,
          );
          const activeOrder = activeEdgeOrder.get(edgeKey) ?? -1;
          const isActiveEdge = activeOrder >= 0;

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
              hasActive: isActiveEdge,
            });
          } else {
            if (isCompletedEdge && !existingPort.hasCompleted) {
              existingPort.hasCompleted = true;
            }
            if (isActiveEdge && !existingPort.hasActive) {
              existingPort.hasActive = true;
            }
          }

          return [
            {
              key: edgeKey,
              pathD,
              pathLength,
              activeOrder,
              isActiveEdge,
              isCompletedEdge,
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

      {/* Pass 1 — base skeleton branches. */}
      <g>
        {edges.map(({ key, pathD, edgeStyle }) => (
          <path
            key={`base-${key}`}
            d={pathD}
            mask={useDrawMask ? `url(#${maskIdFor(key)})` : undefined}
            stroke={BASE_EDGE_COLOR}
            strokeWidth={strokeWidth}
            strokeOpacity={edgeStyle.edgeDash ? 0.85 : 1}
            strokeDasharray={edgeStyle.edgeDash ? dashPattern : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </g>

      {/* Pass 2 — completed branches (animated teal-ink draw/retract). */}
      <g>
        {edges.map(({ key, pathD, pathLength, isCompletedEdge }) => (
          <path
            key={`completed-${key}`}
            d={pathD}
            mask={useDrawMask ? `url(#${maskIdFor(key)})` : undefined}
            stroke="var(--teal-ink)"
            strokeWidth={strokeWidth + 0.65}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: `${pathLength} ${pathLength + 4}`,
              strokeDashoffset: isCompletedEdge ? 0 : pathLength + 2,
              transition: prefersReducedMotion
                ? 'none'
                : `stroke-dashoffset 400ms ${EDGE_DRAW_EASE}`,
            }}
          />
        ))}
      </g>

      {/* Pass 3 — active hover/selected route beam from root to target node. */}
      <g>
        {edges.map(({ key, pathD, pathLength, activeOrder, isActiveEdge }) => {
          const drawDuration = activeChainCount > 1 ? 280 : 400;
          const drawDelay = isActiveEdge ? activeOrder * 130 : 0;
          const beamTransition = prefersReducedMotion
            ? 'none'
            : `stroke-dashoffset ${isActiveEdge ? drawDuration : 260}ms ${EDGE_DRAW_EASE} ${drawDelay}ms`;
          const beamStyle = {
            strokeDasharray: `${pathLength} ${pathLength + 4}`,
            strokeDashoffset: isActiveEdge ? 0 : pathLength + 2,
            transition: beamTransition,
          };

          return (
            <g
              key={`active-${key}`}
              mask={useDrawMask ? `url(#${maskIdFor(key)})` : undefined}
            >
              <path
                d={pathD}
                stroke={ACTIVE_EDGE_HALO}
                strokeWidth={strokeWidth + 4.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={beamStyle}
              />
              <path
                d={pathD}
                stroke={ACTIVE_EDGE_COLOR}
                strokeWidth={strokeWidth + 0.85}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={beamStyle}
              />
            </g>
          );
        })}
      </g>

      {showPorts &&
        edges.map(
          ({
            key,
            endX,
            endY,
            isActiveEdge,
            isCompletedEdge,
            edgeStyle,
            edgeDelay,
          }) => (
            <motion.circle
              key={`port-in-${key}`}
              cx={q(endX)}
              cy={q(endY)}
              r={
                isActiveEdge
                  ? strokeWidth + 1.4
                  : isCompletedEdge
                    ? strokeWidth + 1.25
                    : strokeWidth + 0.75
              }
              fill={
                isActiveEdge
                  ? ACTIVE_EDGE_COLOR
                  : isCompletedEdge
                    ? 'var(--teal-ink)'
                    : edgeStyle.edgeDash
                      ? 'var(--surface)'
                      : 'var(--teal-ink)'
              }
              fillOpacity={
                isActiveEdge || isCompletedEdge || edgeStyle.edgeDash ? 1 : 0.55
              }
              stroke={isActiveEdge ? ACTIVE_EDGE_COLOR : 'var(--teal-ink)'}
              strokeOpacity={isActiveEdge || isCompletedEdge ? 1 : 0.35}
              strokeWidth={1}
              className="transition-[fill,stroke,fill-opacity,stroke-opacity] duration-300"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.2,
                delay: prefersReducedMotion ? 0 : edgeDelay + TREE_EDGE_DURATION * 0.8,
              }}
            />
          ),
        )}

      {showPorts &&
        Array.from(parentPorts.entries()).map(([parentId, port]) => (
          <motion.circle
            key={`port-out-${parentId}`}
            cx={q(port.x)}
            cy={q(port.y)}
            r={strokeWidth + 1.25}
            fill="var(--surface)"
            stroke={port.hasActive ? ACTIVE_EDGE_COLOR : 'var(--teal-ink)'}
            strokeOpacity={port.hasActive ? 1 : port.hasCompleted ? 0.9 : 0.35}
            strokeWidth={port.hasActive ? 1.75 : port.hasCompleted ? 1.5 : 1.25}
            className="transition-[stroke,stroke-opacity,stroke-width] duration-300"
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
