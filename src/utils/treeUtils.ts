import { actionsOf, sequence } from './interactions.ts';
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

// Assign IDs before copying actions so forward and sibling references stay inside the copy.
export function cloneBranch(
  nodes: ElementNode[],
  suffix?: string,
  assign: (n: ElementNode) => string = generateId,
) {
  const ids = new Map<string, string>();
  function collect(n: ElementNode) {
    ids.set(n.id, assign(n));
    n.children?.forEach(collect);
  }
  nodes.forEach(collect);
  function copy(n: ElementNode, root = false): ElementNode {
    return {
      ...n,
      id: ids.get(n.id)!,
      name: root && suffix ? n.name + ' (' + suffix + ')' : n.name,
      ...(n.action
        ? {
            action: sequence(
              actionsOf(n).map((step) => ({ ...step, target: ids.get(step.target) ?? step.target })),
            ),
          }
        : {}),
      ...(n.children ? { children: n.children.map((child) => copy(child)) } : {}),
    };
  }
  return nodes.map((n) => copy(n, true));
}
export function cloneNodeWithFreshIds(node: ElementNode, rename = true, suffix = 'Copy'): ElementNode {
  return cloneBranch([node], rename ? suffix : undefined)[0];
}

// Copy only changed branches so undo history can share the untouched subtrees.
export function updateNodes(
  nodes: ElementNode[],
  ids: ReadonlySet<string>,
  updater: (node: ElementNode) => ElementNode,
  respectLocks = true,
): ElementNode[] {
  let result = nodes;
  for (const [i, node] of nodes.entries()) {
    if (respectLocks && node.isLocked) continue;
    const children = node.children && updateNodes(node.children, ids, updater, respectLocks);
    const current = children === node.children ? node : { ...node, children };
    const next = ids.has(node.id) ? updater(current) : current;
    if (next !== node) {
      if (result === nodes) result = nodes.slice();
      result[i] = next;
    }
  }
  return result;
}

export function updateNodeInTree(
  nodes: ElementNode[],
  id: string,
  updater: (node: ElementNode) => ElementNode,
): ElementNode[] {
  return updateNodes(nodes, new Set([id]), updater, false);
}

export function removeNodes(nodes: ElementNode[], ids: ReadonlySet<string>): ElementNode[] {
  let result = nodes;
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (ids.has(node.id)) {
      if (result === nodes) result = nodes.slice();
      result.splice(i, 1);
    } else if (node.children) {
      const children = removeNodes(node.children, ids);
      if (children !== node.children) {
        if (result === nodes) result = nodes.slice();
        result[i] = { ...node, children };
      }
    }
  }
  return result;
}

export function deleteNodeFromTree(nodes: ElementNode[], id: string) {
  return removeNodes(nodes, new Set([id]));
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
  if (!ids.length) return [];
  const selected = new Set(ids);
  const items: ElementNode[] = [];
  function walk(branch: ElementNode[]) {
    for (const n of branch) {
      if (selected.has(n.id)) items.push(n);
      else if (n.children) walk(n.children);
    }
  }
  walk(nodes);
  return items;
}
export type Target = { id: string; where: 'before' | 'after' | 'inside' } | null;
export function place(nodes: ElementNode[], items: ElementNode[], target: Target, moving = false) {
  if (!items.length || items.some((n) => moving && locked(nodes, n.id))) return nodes;
  if (
    target &&
    items.some((n) => n.tag === 'header' || n.tag === 'footer') &&
    (target.where === 'inside' || pathTo(nodes, target.id).length > 1)
  )
    return nodes;
  if (target && (findNodeById(items, target.id) || locked(nodes, target.id))) return nodes;
  const rest = moving ? removeNodes(nodes, new Set(items.map((item) => item.id))) : nodes;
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
