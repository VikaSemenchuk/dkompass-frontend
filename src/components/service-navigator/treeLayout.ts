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

// Fits a 3-line title, a 2-line description and the status row.
export const TREE_CARD_HEIGHT = 184;
export const TREE_LEVEL_GAP = 248;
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
  const rows: ServiceNode[][] = [[root]];

  while (true) {
    const lastRow = rows[rows.length - 1] ?? [];
    const nextRow = lastRow.flatMap((node) => childrenById.get(node.id) ?? []);
    if (nextRow.length === 0) break;
    rows.push(nextRow);
  }

  const leafCount = Math.max(1, ...rows.map((row) => row.length));
  const positionedById = new Map<string, PositionedServiceNode>();

  rows.forEach((row, depth) => {
    const offset = (leafCount - row.length) / 2;
    row.forEach((node, index) => {
      const position = offset + index;
      positionedById.set(node.id, {
        node,
        depth,
        leafStart: position,
        leafEnd: position,
      });
    });
  });


  positionedById.set(root.id, {
    node: root,
    depth: 0,
    leafStart: 0,
    leafEnd: leafCount - 1,
  });

  if (positionedById.size !== nodes.length) {
    throw new Error('Grouped service tree contains disconnected nodes.');
  }

  return {
    nodes: nodes.map((node) => {
      const positioned = positionedById.get(node.id);
      if (!positioned) throw new Error(`Service "${node.id}" has no tree position.`);
      return positioned;
    }),
    leafCount,
    maxDepth: rows.length - 1,
  };
}

export function getGroupPath(nodes: readonly ServiceNode[], nodeId: string): string[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const path: string[] = [];
  let current = nodesById.get(nodeId);
  let guard = nodes.length;

  while (current && guard-- > 0) {
    if (current.kind === 'group') path.unshift(current.id);
    current = current.parentId ? nodesById.get(current.parentId) : undefined;
  }

  return path;
}

export function getVisibleNodes(
  nodes: readonly ServiceNode[],
  expandedGroupIds: readonly string[],
): ServiceNode[] {
  const nodesById = new Map(nodes.map((node) => [node.id, node]));
  const expanded = new Set(expandedGroupIds);

  return nodes.filter((node) => {
    let parent = node.parentId ? nodesById.get(node.parentId) : undefined;
    let guard = nodes.length;

    while (parent && guard-- > 0) {
      if (parent.kind === 'group' && !expanded.has(parent.id)) return false;
      parent = parent.parentId ? nodesById.get(parent.parentId) : undefined;
    }

    return true;
  });
}

export function getLeafCenter(node: PositionedServiceNode, leafCount: number): number {
  return (node.leafStart + node.leafEnd + 1) / (2 * leafCount);
}
