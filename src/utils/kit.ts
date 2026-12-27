import type { ElementNode, ElementStyles, KitItem, Project } from '../types/editor.ts';
import { generateId } from './elementPresets.ts';
import { updateNodes } from './treeUtils.ts';

type Component = Extract<KitItem, { kind: 'component' }>;
type Preset = Extract<KitItem, { kind: 'style' }>;
type Change = (node: ElementNode) => ElementNode;

export function colorVariables(p: Project) {
  return Object.fromEntries(
    (p.kit ?? []).flatMap((item) => (item.kind === 'color' ? [['--pk-' + item.id, item.value]] : [])),
  );
}

// Keep rendered nodes independent from the library so detached copies and exports are self-contained.
function mapTree(nodes: ElementNode[], apply: Change, skipLocked = false): ElementNode[] {
  let result = nodes;
  nodes.forEach((node, i) => {
    if (skipLocked && node.isLocked) return;
    const children = node.children && mapTree(node.children, apply, skipLocked);
    const next = apply(children === node.children ? node : { ...node, children });
    if (next !== node) {
      if (result === nodes) result = nodes.slice();
      result[i] = next;
    }
  });
  return result;
}
function mapProject(p: Project, apply: Change, skipLocked = false): Project {
  const tree = (nodes: ElementNode[]) => mapTree(nodes, apply, skipLocked);
  return {
    ...p,
    header: tree(p.header),
    footer: tree(p.footer),
    pages: p.pages.map((page) => {
      const nodes = tree(page.nodes);
      return nodes === page.nodes ? page : { ...page, nodes };
    }),
  };
}
export function hasComponent(n: ElementNode): boolean {
  return !!n.componentId || !!n.children?.some(hasComponent);
}
function snapshot(n: ElementNode) {
  const used = new Set<string>();
  return mapTree([n], (node) => {
    let partId = node.partId ?? node.id;
    if (used.has(partId)) partId = generateId();
    used.add(partId);
    return { ...node, partId, componentId: undefined };
  })[0];
}

export function instance(item: Component, old?: ElementNode) {
  const known = new Map<string, string>();
  if (old)
    mapTree([old], (node) => {
      if (node.partId) known.set(node.partId, node.id);
      return node;
    });
  const result = mapTree([item.root], (node) => {
    const key = node.partId ?? node.id;
    return { ...node, id: known.get(key) ?? generateId(), partId: key };
  })[0];
  return { ...result, id: old?.id ?? result.id, componentId: item.id };
}

export function saveItem(
  p: Project,
  n: ElementNode,
  kind: 'component' | 'style',
  name: string,
  id: string,
): Project {
  if (kind === 'component' && ['header', 'footer'].includes(n.tag)) return p;
  const item: Component | Preset =
    kind === 'component'
      ? { kind, id, name, root: snapshot(n) }
      : { kind, id, name, styles: n.styles, variants: n.variants };
  const next = mapProject(
    p,
    (node) =>
      node.id !== n.id
        ? node
        : item.kind === 'component'
          ? { ...item.root, componentId: id }
          : { ...node, styleId: id },
    true,
  );
  return { ...next, kit: [...(p.kit ?? []), item] };
}
function styled(n: ElementNode, item: Preset) {
  return { ...n, styles: item.styles, variants: item.variants, styleId: item.id };
}
export function applyStyle(p: Project, item: Preset, selected: ReadonlySet<string>): Project {
  const tree = (nodes: ElementNode[]) => updateNodes(nodes, selected, (n) => styled(n, item));
  return {
    ...p,
    header: tree(p.header),
    footer: tree(p.footer),
    pages: p.pages.map((q) => ({ ...q, nodes: tree(q.nodes) })),
  };
}
export function syncItem(
  p: Project,
  item: Component | Preset,
  source: ElementNode,
  publish: boolean,
): Project {
  const saved = publish
    ? item.kind === 'component'
      ? { ...item, root: snapshot(source) }
      : { ...item, styles: source.styles, variants: source.variants }
    : item;
  const apply = (n: ElementNode) => {
    if (!publish && n.id !== source.id) return n;
    if (saved.kind === 'style') return n.styleId === saved.id ? styled(n, saved) : n;
    if (n.componentId !== saved.id) return n;
    if (publish && n.id === source.id) return { ...saved.root, componentId: saved.id };
    return instance(saved, n);
  };
  const next = mapProject(p, apply, true);
  if (!publish) return next;
  return {
    ...next,
    kit: p.kit?.map((v) =>
      v.id === saved.id
        ? saved
        : v.kind === 'component' && saved.kind === 'style'
          ? { ...v, root: mapTree([v.root], apply, true)[0] }
          : v,
    ),
  };
}
export function detach(n: ElementNode, kind: 'component' | 'style') {
  if (kind === 'style') return { ...n, styleId: undefined };
  return mapTree([n], (node) => ({ ...node, partId: undefined, componentId: undefined }))[0];
}
export function removeItem(p: Project, item: KitItem): Project {
  const token = 'var(--pk-' + item.id + ')';
  function freeze(values: ElementStyles) {
    if (item.kind !== 'color' || !Object.values(values).some((v) => v.includes(token))) return values;
    return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.replaceAll(token, item.value)]));
  }
  function unlink<T extends Pick<ElementNode, 'styles' | 'variants'>>(node: T): T {
    if (item.kind !== 'color') return node;
    const styles = freeze(node.styles);
    const variants =
      node.variants &&
      Object.fromEntries(
        Object.entries(node.variants).map(([w, states]) => [
          w,
          Object.fromEntries(Object.entries(states).map(([state, values]) => [state, freeze(values)])),
        ]),
      );
    return styles === node.styles && !variants ? node : { ...node, styles, variants };
  }
  const apply = (n: ElementNode) =>
    item.kind === 'component' && n.componentId === item.id
      ? detach(n, 'component')
      : item.kind === 'style' && n.styleId === item.id
        ? detach(n, 'style')
        : unlink(n);
  const next = mapProject(p, apply);
  return {
    ...next,
    kit: p.kit
      ?.filter((v) => v.id !== item.id)
      .map((v) =>
        v.kind === 'component'
          ? { ...v, root: mapTree([v.root], apply)[0] }
          : v.kind === 'style'
            ? unlink(v)
            : v,
      ),
  };
}
