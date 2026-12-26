import type { ElementNode } from '../types/editor.ts';
import { generateId } from './elementPresets.ts';

// Recursively searches for an element by ID
export function findNodeById(nodes: ElementNode[], id: string): ElementNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children && node.children.length > 0) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

// Finds the parent node and index of a target element
export function findParentAndIndex(
  nodes: ElementNode[],
  targetId: string,
  parent: ElementNode | null = null,
): { parent: ElementNode | null; index: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i].id === targetId) {
      return { parent, index: i };
    }
    if (nodes[i].children && nodes[i].children!.length > 0) {
      const res = findParentAndIndex(nodes[i].children!, targetId, nodes[i]);
      if (res) return res;
    }
  }
  return null;
}

// Deep clones a node and assigns fresh unique IDs to avoid conflicts
export function cloneNodeWithFreshIds(node: ElementNode, rename = true): ElementNode {
  return {
    ...node,
    id: generateId(),
    name: rename ? `${node.name} (Copy)` : node.name,
    ...(node.children ? { children: node.children.map((child) => cloneNodeWithFreshIds(child, false)) } : {}),
  };
}

// Immutably updates a specific node in the tree
export function updateNodeInTree(
  nodes: ElementNode[],
  id: string,
  updater: (node: ElementNode) => ElementNode,
): ElementNode[] {
  return nodes.map((node) => {
    if (node.id === id) {
      return updater(node);
    }
    if (node.children && node.children.length > 0) {
      return {
        ...node,
        children: updateNodeInTree(node.children, id, updater),
      };
    }
    return node;
  });
}

// Immutably removes a node from anywhere in the tree
export function deleteNodeFromTree(nodes: ElementNode[], id: string): ElementNode[] {
  return nodes
    .filter((node) => node.id !== id)
    .map((node) => {
      if (node.children && node.children.length > 0) {
        return {
          ...node,
          children: deleteNodeFromTree(node.children, id),
        };
      }
      return node;
    });
}

import { isContainer } from '../types/editor.ts';

export function pathTo(nodes: ElementNode[], id: string): ElementNode[] {
  for (const n of nodes) {
    if (n.id === id) return [n];
    const path = pathTo(n.children ?? [], id);
    if (path.length) return [n, ...path];
  }
  return [];
}
export function locked(nodes: ElementNode[], id: string) {
  return pathTo(nodes, id).some((n) => n.isLocked);
}
export function roots(nodes: ElementNode[], ids: string[]): ElementNode[] {
  return nodes.flatMap((n) => (ids.includes(n.id) ? [n] : roots(n.children ?? [], ids)));
}
export type Target = { id: string; where: 'before' | 'after' | 'inside' } | null;
export function place(nodes: ElementNode[], items: ElementNode[], target: Target, moving = false) {
  if (!items.length || items.some((n) => moving && locked(nodes, n.id))) return nodes;
  if (target && (findNodeById(items, target.id) || locked(nodes, target.id))) return nodes;
  const rest = moving ? items.reduce((tree, item) => deleteNodeFromTree(tree, item.id), nodes) : nodes;
  if (!target) return [...rest, ...items];
  const match = findParentAndIndex(rest, target.id);
  if (!match) return nodes;
  if (target.where === 'inside') {
    const parent = findNodeById(rest, target.id)!;
    if (!isContainer(parent)) return nodes;
    return updateNodeInTree(rest, parent.id, (n) => ({ ...n, children: [...(n.children ?? []), ...items] }));
  }
  const index = match.index + (target.where === 'after' ? 1 : 0);
  const insert = (list: ElementNode[]) => [...list.slice(0, index), ...items, ...list.slice(index)];
  return match.parent
    ? updateNodeInTree(rest, match.parent.id, (n) => ({ ...n, children: insert(n.children!) }))
    : insert(rest);
}
