'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, Minus, Plus, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from 'react-zoom-pan-pinch';
import type { ServiceCategory, ServiceSubcategory } from './serviceData';
import {
  getServiceStatus,
  getShortServiceTitle,
  ICON_SIZE,
  ICON_STROKE,
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';
import { getLeafCenter, TREE_TOP_PADDING } from './treeLayout';

/** Round node button (stays ≥ 44px on screen at the minimum fitted scale). */
const MOBILE_BUTTON_SIZE = 64;
/** Button + gap + two label lines — edges start below the label, never through it. */
const MOBILE_NODE_BLOCK = MOBILE_BUTTON_SIZE + 8 + 34;
const MOBILE_LEVEL_GAP = 184;
const MOBILE_COLUMN_WIDTH = 124;
const MOBILE_BOTTOM_PADDING = 40;
/** Keeps touch targets usable: below this the map is panned rather than shrunk. */
const MOBILE_MIN_FIT_SCALE = 0.7;

interface MobileServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  onSelectNode: (nodeId: string) => void;
}

const controlButton =
  'flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-emerald-ink transition-colors duration-150 hover:bg-background active:bg-acid-yellow focus-ink';

export function MobileServiceTree({
  category,
  layout,
  completedStepIds,
  onSelectNode,
}: MobileServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 360, height: 460 });

  const graphWidth = Math.max(320, layout.leafCount * MOBILE_COLUMN_WIDTH);
  const graphHeight =
    TREE_TOP_PADDING +
    layout.maxDepth * MOBILE_LEVEL_GAP +
    MOBILE_NODE_BLOCK +
    MOBILE_BOTTOM_PADDING;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateSize = () => {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fittedTransform = useMemo(() => {
    const padding = 24;
    const scaleX = (viewportSize.width - padding) / graphWidth;
    const scaleY = (viewportSize.height - padding - 56) / graphHeight;
    const scale = Math.max(MOBILE_MIN_FIT_SCALE, Math.min(1, scaleX, scaleY));
    // Root is always centred, so centring the graph keeps the entry point in view.
    const x = (viewportSize.width - graphWidth * scale) / 2;
    const y = Math.max(8, (viewportSize.height - 56 - graphHeight * scale) / 2);
    return { scale, x, y };
  }, [viewportSize.width, viewportSize.height, graphWidth, graphHeight]);

  useEffect(() => {
    transformRef.current?.setTransform(
      fittedTransform.x,
      fittedTransform.y,
      fittedTransform.scale,
      0,
    );
  }, [category.id, fittedTransform.x, fittedTransform.y, fittedTransform.scale]);

  const handleReset = () => {
    transformRef.current?.setTransform(
      fittedTransform.x,
      fittedTransform.y,
      fittedTransform.scale,
      prefersReducedMotion ? 0 : 200,
    );
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${category.title} interactive service map`}
      className="relative h-[64dvh] min-h-[420px] max-h-[620px] w-full touch-none overflow-hidden rounded-[var(--radius-card)] border-2 border-teal-ink bg-background-soft"
      style={{ touchAction: 'none' }}
    >
      <TransformWrapper
        ref={transformRef}
        key={category.id}
        initialScale={fittedTransform.scale}
        initialPositionX={fittedTransform.x}
        initialPositionY={fittedTransform.y}
        minScale={0.35}
        maxScale={2.2}
        centerOnInit={false}
        limitToBounds={false}
        panning={{ velocityDisabled: true }}
        pinch={{ step: 5 }}
        doubleClick={{ disabled: true }}
      >
        {({ zoomIn, zoomOut }) => (
          <>
            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%', touchAction: 'none' }}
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
                  levelGap={MOBILE_LEVEL_GAP}
                  nodeBottomOffset={MOBILE_NODE_BLOCK}
                  strokeWidth={3}
                  dashPattern="6 9"
                  className="z-20"
                  prefersReducedMotion={prefersReducedMotion}
                />

                {layout.nodes.map((positionedNode) => {
                  const { node, depth } = positionedNode;
                  const status = getServiceStatus(node, completedStepIds);
                  const statusStyle = SERVICE_STATUS_STYLES[status];
                  const centerX = getLeafCenter(positionedNode, layout.leafCount) * graphWidth;
                  const Icon = node.icon;
                  const isNext = status === 'in_progress' && depth > 0;

                  return (
                    <motion.div
                      key={node.id}
                      {...getTreeNodeMotionProps(depth, prefersReducedMotion)}
                      className="absolute z-10 flex w-[112px] flex-col items-center text-center"
                      style={{
                        left: Math.round(centerX - 56),
                        top: TREE_TOP_PADDING + depth * MOBILE_LEVEL_GAP,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectNode(node.id)}
                        aria-label={`${node.title}. ${statusStyle.label}`}
                        aria-current={isNext ? 'step' : undefined}
                        className={`relative flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-[2.5px] press-ink-sm focus-ink ${statusStyle.node}`}
                      >
                        <Icon size={ICON_SIZE.lg} {...ICON_STROKE} aria-hidden="true" />
                        {status === 'completed' && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-teal-ink bg-background text-emerald-ink">
                            <Check size={14} strokeWidth={3} absoluteStrokeWidth aria-hidden="true" />
                          </span>
                        )}
                        {status === 'attention_required' && (
                          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-teal-ink bg-surface text-emerald-ink">
                            <AlertTriangle size={14} {...ICON_STROKE} aria-hidden="true" />
                          </span>
                        )}
                        {isNext && (
                          <span className="absolute -right-7 -top-2.5 whitespace-nowrap rounded-full border-2 border-teal-ink bg-acid-yellow px-2 py-px text-[10px] font-extrabold uppercase tracking-[0.1em] text-emerald-ink">
                            Next
                          </span>
                        )}
                      </button>

                      <span className="mt-2 line-clamp-2 max-w-full px-1 text-xs font-extrabold leading-[1.35] text-emerald-ink">
                        {getShortServiceTitle(node)}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </TransformComponent>

            <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-between gap-2">
              <span className="pointer-events-none hidden rounded-full border-2 border-teal-ink bg-surface px-3 py-1.5 text-xs font-bold text-teal-ink min-[380px]:inline-flex">
                Pinch · drag to explore
              </span>
              <div
                role="group"
                aria-label="Map zoom controls"
                className="ml-auto flex items-center rounded-full border-2 border-teal-ink bg-surface p-0.5 shadow-ink-sm"
              >
                <button
                  type="button"
                  onClick={() => zoomOut(0.35)}
                  aria-label="Zoom out"
                  className={controlButton}
                >
                  <Minus size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => zoomIn(0.35)}
                  aria-label="Zoom in"
                  className={controlButton}
                >
                  <Plus size={ICON_SIZE.md} {...ICON_STROKE} aria-hidden="true" />
                </button>
                <span className="mx-0.5 h-6 w-0.5 rounded-full bg-teal-ink/25" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset zoom"
                  className={`${controlButton} text-xs font-extrabold uppercase tracking-[0.06em]`}
                >
                  <RotateCcw size={ICON_SIZE.sm} {...ICON_STROKE} aria-hidden="true" />
                  Fit
                </button>
              </div>
            </div>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
