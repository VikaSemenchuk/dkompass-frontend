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
  SERVICE_STATUS_STYLES,
} from './servicePresentation';
import { getTreeNodeMotionProps, ServiceTreeEdges } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';
import { getLeafCenter, TREE_TOP_PADDING } from './treeLayout';

const MOBILE_LEVEL_GAP = 160;
const MOBILE_NODE_SIZE = 72;
const MOBILE_BUTTON_SIZE = 68;
const MOBILE_COLUMN_WIDTH = 120;
const MOBILE_BOTTOM_PADDING = 52;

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
  const containerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 360, height: 440 });

  const graphWidth = Math.max(320, layout.leafCount * MOBILE_COLUMN_WIDTH);
  const graphHeight =
    TREE_TOP_PADDING +
    layout.maxDepth * MOBILE_LEVEL_GAP +
    MOBILE_NODE_SIZE +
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
    const padding = 20;
    const scaleX = (viewportSize.width - padding) / graphWidth;
    const scaleY = (viewportSize.height - padding) / graphHeight;
    const scale = Math.max(0.22, Math.min(1, scaleX, scaleY));
    const x = (viewportSize.width - graphWidth * scale) / 2;
    const y = Math.max(8, (viewportSize.height - graphHeight * scale) / 2);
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
      200,
    );
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={`${category.title} interactive service map`}
      className="relative h-[62dvh] min-h-[380px] max-h-[560px] w-full touch-none overflow-hidden rounded-xl border border-black/15 bg-background-soft"
      style={{ touchAction: 'none' }}
    >
      <TransformWrapper
        ref={transformRef}
        key={category.id}
        initialScale={fittedTransform.scale}
        initialPositionX={fittedTransform.x}
        initialPositionY={fittedTransform.y}
        minScale={0.2}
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
                      className="absolute z-10 flex w-[108px] -translate-x-1/2 flex-col items-center text-center"
                      style={{
                        left: `${centerX}%`,
                        top: TREE_TOP_PADDING + depth * MOBILE_LEVEL_GAP,
                      }}
                    >
                      {status === 'in_progress' && depth > 0 && (
                        <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg border border-black bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700">
                          Your next step
                        </span>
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

                      <span className="mt-2.5 line-clamp-2 text-xs font-semibold leading-tight text-black">
                        {getShortServiceTitle(node)}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </TransformComponent>

            <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1 rounded-xl border border-black/20 bg-white/85 p-1 shadow-sm backdrop-blur-sm">
              <button
                type="button"
                onClick={() => zoomIn(0.35)}
                aria-label="Zoom in"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-black transition-colors hover:bg-neutral-100 active:bg-neutral-200"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => zoomOut(0.35)}
                aria-label="Zoom out"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-black transition-colors hover:bg-neutral-100 active:bg-neutral-200"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="h-4 w-px bg-black/15" aria-hidden="true" />
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset zoom"
                className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-black transition-colors hover:bg-neutral-100 active:bg-neutral-200"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          </>
        )}
      </TransformWrapper>
    </div>
  );
}
