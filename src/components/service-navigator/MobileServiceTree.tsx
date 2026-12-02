'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';
import type { ServiceCategory, ServiceNode, ServiceSubcategory } from './serviceData';
import { getServiceEdgeStatus, getServiceStatus, SERVICE_STATUS_STYLES } from './servicePresentation';
import { getTreeNodeMotionProps } from './ServiceTreeEdges';
import type { ServiceTreeLayout } from './treeLayout';

interface MobileServiceTreeProps {
  category: ServiceCategory | ServiceSubcategory;
  layout: ServiceTreeLayout;
  completedStepIds: ReadonlySet<string>;
  onSelectNode: (nodeId: string) => void;
}

interface TreeBranchProps {
  node: ServiceNode;
  depth: number;
  childrenById: ReadonlyMap<string, ServiceNode[]>;
  completedStepIds: ReadonlySet<string>;
  prefersReducedMotion: boolean | null;
  onSelectNode: (nodeId: string) => void;
}

function TreeBranch({
  node,
  depth,
  childrenById,
  completedStepIds,
  prefersReducedMotion,
  onSelectNode,
}: TreeBranchProps) {
  const status = getServiceStatus(node, completedStepIds);
  const statusStyle = SERVICE_STATUS_STYLES[status];
  const Icon = node.icon;
  const children = childrenById.get(node.id) ?? [];

  return (
    <motion.div
      {...getTreeNodeMotionProps(depth, prefersReducedMotion)}
      className="w-full"
    >
      <button
        type="button"
        onClick={() => onSelectNode(node.id)}
        aria-label={`${node.title}. ${statusStyle.label}`}
        aria-current={status === 'in_progress' ? 'step' : undefined}
        className="group flex w-full items-start gap-3 rounded-lg border border-black bg-white p-3 text-left text-black transition-colors hover:bg-neutral-50 active:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
      >
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-black bg-white text-black">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
          {status === 'completed' && (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-black bg-emerald-300 text-emerald-950">
              <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
            </span>
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="text-sm font-semibold leading-snug text-black break-words">
              {node.title}
            </span>
            <ChevronRight
              className="mt-0.5 h-4 w-4 shrink-0 text-black transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>

          {node.description && (
            <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-neutral-700">
              {node.description}
            </span>
          )}

          <span className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium">
            <span
              className={`h-1.5 w-1.5 rounded-full ${statusStyle.icon.split(' ')[0]}`}
              aria-hidden="true"
            />
            <span className={statusStyle.text}>{statusStyle.label}</span>
          </span>
        </span>
      </button>

      {children.length > 0 && (
        <div className="relative ml-4 mt-2.5 flex flex-col gap-2.5 pl-4">
          {children.map((child, index) => {
            const isLast = index === children.length - 1;
            const edgeStatus = getServiceEdgeStatus(node, child, completedStepIds);
            const edgeColor = SERVICE_STATUS_STYLES[edgeStatus].edge;

            return (
              <div key={child.id} className="relative w-full">
                {/* Vertical trunk line along the left */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-4 w-[2px]"
                  style={{
                    backgroundColor: edgeColor,
                    top: index === 0 ? '-10px' : '0px',
                    height: isLast
                      ? index === 0
                        ? '34px'
                        : '24px'
                      : index === 0
                        ? 'calc(100% + 20px)'
                        : 'calc(100% + 10px)',
                  }}
                />
                {/* Horizontal branch connector to the child card */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-4 top-[24px] h-[2px] w-4"
                  style={{ backgroundColor: edgeColor }}
                />

                <TreeBranch
                  node={child}
                  depth={depth + 1}
                  childrenById={childrenById}
                  completedStepIds={completedStepIds}
                  prefersReducedMotion={prefersReducedMotion}
                  onSelectNode={onSelectNode}
                />
              </div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}

export function MobileServiceTree({
  category,
  layout,
  completedStepIds,
  onSelectNode,
}: MobileServiceTreeProps) {
  const prefersReducedMotion = useReducedMotion();

  const childrenById = new Map<string, ServiceNode[]>();
  let rootNode: ServiceNode | null = null;

  for (const positioned of layout.nodes) {
    const { node } = positioned;
    if (!node.parentId) {
      rootNode = node;
      continue;
    }
    const siblings = childrenById.get(node.parentId) ?? [];
    siblings.push(node);
    childrenById.set(node.parentId, siblings);
  }

  if (!rootNode) return null;

  return (
    <div
      role="region"
      aria-label={`${category.title} mobile service tree`}
      className="w-full overflow-x-hidden bg-white py-1"
    >
      <TreeBranch
        node={rootNode}
        depth={0}
        childrenById={childrenById}
        completedStepIds={completedStepIds}
        prefersReducedMotion={prefersReducedMotion}
        onSelectNode={onSelectNode}
      />
    </div>
  );
}
