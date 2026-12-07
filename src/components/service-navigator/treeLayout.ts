import type { ServiceNode } from './serviceData';

export interface PositionedServiceNode {
  node: ServiceNode;
  depth: number;
  leafStart: number;
  leafEnd: number;
}

export interface ServiceTreeLayout {
  nodes: PositionedServiceNode[];
  leafCount: number;
  maxDepth: number;
}

export const TREE_CARD_HEIGHT = 152;
export const TREE_LEVEL_GAP = 216;
export const TREE_COLUMN_WIDTH = 300;
export const TREE_TOP_PADDING = 40;

export function createServiceTreeLayout(nodes: ServiceNode[]): ServiceTreeLayout {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  if (nodesById.size !== nodes.length) {
    throw new Error('Service tree contains duplicate node IDs.');
  }

  const childrenById = new Map<string, ServiceNode[]>();
  const roots: ServiceNode[] = [];

  for (const node of nodes) {
    if (!node.parentId) {
      roots.push(node);
      continue;
    }

    if (!nodesById.has(node.parentId)) {
      throw new Error(`Service "${node.id}" refers to missing parent "${node.parentId}".`);
    }

    const siblings = childrenById.get(node.parentId) ?? [];
    siblings.push(node);
    childrenById.set(node.parentId, siblings);
  }

  if (roots.length !== 1) {
    throw new Error(`Service category must have exactly one root; found ${roots.length}.`);
  }

  const root = roots[0];
  const hasGroups = nodes.some((node) => node.kind === 'group');
  if (hasGroups) {
    return createGroupedTreeLayout(nodes, root, childrenById);
  }

  const positionedById = new Map<string, PositionedServiceNode>();
  const visited = new Set<string>();
  let nextLeaf = 0;
  let maxDepth = 0;

  const placeNode = (node: ServiceNode, depth: number): { start: number; end: number } => {
    if (visited.has(node.id)) {
      throw new Error(`Service tree contains a cycle at "${node.id}".`);
    }
    visited.add(node.id);
    maxDepth = Math.max(maxDepth, depth);

    const children = childrenById.get(node.id) ?? [];
    let start: number;
    let end: number;

    if (children.length === 0) {
      start = nextLeaf;
      end = nextLeaf;
      nextLeaf += 1;
    } else {
      const childSpans = children.map((child) => placeNode(child, depth + 1));
      start = Math.min(...childSpans.map((span) => span.start));
      end = Math.max(...childSpans.map((span) => span.end));
    }

    positionedById.set(node.id, { node, depth, leafStart: start, leafEnd: end });
    return { start, end };
  };

  placeNode(roots[0], 0);

  if (visited.size !== nodes.length) {
    throw new Error('Service tree contains nodes disconnected from its root.');
  }

  return {
    nodes: nodes.map((node) => {
      const positioned = positionedById.get(node.id);
      if (!positioned) throw new Error(`Service "${node.id}" has no tree position.`);
      return positioned;
    }),
    leafCount: nextLeaf,
    maxDepth,
  };
}

function createGroupedTreeLayout(
  nodes: ServiceNode[],
  root: ServiceNode,
  childrenById: ReadonlyMap<string, ServiceNode[]>,
): ServiceTreeLayout {
  const groupNodes = childrenById.get(root.id) ?? [];
  let maxChildrenInExpandedGroup = 0;

  for (const group of groupNodes) {
    const groupChildren = childrenById.get(group.id) ?? [];
    maxChildrenInExpandedGroup = Math.max(
      maxChildrenInExpandedGroup,
      groupChildren.length,
    );
  }

  const leafCount = Math.max(1, groupNodes.length, maxChildrenInExpandedGroup);
  const positionedById = new Map<string, PositionedServiceNode>();
  let maxDepth = groupNodes.length > 0 ? 1 : 0;

  positionedById.set(root.id, {
    node: root,
    depth: 0,
    leafStart: 0,
    leafEnd: leafCount - 1,
  });

  groupNodes.forEach((group, groupIndex) => {
    positionedById.set(group.id, {
      node: group,
      depth: 1,
      leafStart: groupIndex,
      leafEnd: groupIndex,
    });

    const groupChildren = childrenById.get(group.id) ?? [];
    if (groupChildren.length > 0) {
      maxDepth = Math.max(maxDepth, 2);
      const offset = (leafCount - groupChildren.length) / 2;
      groupChildren.forEach((child, childIndex) => {
        const spanPos = offset + childIndex;
        positionedById.set(child.id, {
          node: child,
          depth: 2,
          leafStart: spanPos,
          leafEnd: spanPos,
        });
      });
    }
  });

  if (positionedById.size !== nodes.length) {
    throw new Error('Grouped service tree contains disconnected or nested nodes.');
  }

  return {
    nodes: nodes.map((node) => {
      const positioned = positionedById.get(node.id);
      if (!positioned) throw new Error(`Service "${node.id}" has no tree position.`);
      return positioned;
    }),
    leafCount,
    maxDepth,
  };
}

export function getLeafCenter(node: PositionedServiceNode, leafCount: number): number {
  return (node.leafStart + node.leafEnd + 1) / (2 * leafCount);
}
