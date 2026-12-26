import { createContext, useContext, useState, useRef } from 'react';
import type { Store } from './workspace.ts';
import { type ElementNode, type ElementStyles, type State, isContainer } from '../types/editor.ts';
import {
  cloneNodeWithFreshIds,
  findNodeById,
  deleteNodeFromTree,
  updateNodeInTree,
  locked,
  roots,
  place,
  pathTo,
  type Target,
} from '../utils/treeUtils.ts';
import { pageNodes, withTree } from '../utils/projects.ts';
import { ELEMENT_PRESETS } from '../utils/elementPresets.ts';
import { patch } from '../utils/styles.ts';
export type Translate = (en: string, ru: string) => string;
export type Panel = 'layers' | 'insert';
type Dialog = 'commands' | 'devices' | 'settings' | 'shortcuts' | 'rename' | 'fonts' | null;
type Clipboard = { nodes?: ElementNode[]; style?: ElementNode };
export function useModel(store: Store, t: Translate, notify: (message: string) => void) {
  const {
    edit,
    item: { project },
  } = store;
  const page = project.pages.find((q) => q.id === store.data.pageId) ?? project.pages[0];
  const nodes = pageNodes(project, page);
  const [selection, selectIds] = useState<string[]>(() =>
    findNodeById(nodes, 'hero_heading') ? ['hero_heading'] : [],
  );
  const ids = selection.filter((id) => findNodeById(nodes, id));
  const selected = findNodeById(nodes, ids.at(-1) ?? '');
  const [hover, hoverId] = useState('');
  const [panel, setPanel] = useState<Panel>('layers');
  const [right, toggleRight] = useState(() => innerWidth > 720);
  const [left, toggleLeft] = useState(() => innerWidth > 720);
  function setRight(open: boolean) {
    if (open && innerWidth <= 720) toggleLeft(false);
    toggleRight(open);
  }
  function setLeft(open: boolean) {
    if (open && innerWidth <= 720) toggleRight(false);
    toggleLeft(open);
  }
  const [dialog, show] = useState<Dialog>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const clipboard = useRef<Clipboard>({});
  const [zoom, setZoom] = useState(0);
  const [preview, setPreview] = useState(false);
  const [device, chooseDevice] = useState(1440);
  const [fluid, setFluid] = useState(false);
  const [available, setAvailable] = useState(0);
  const fitWidth = Math.max(240, available - (preview ? 0 : 64));
  function setDevice(w: number) {
    chooseDevice(w);
    setFluid(false);
  }
  const width = fluid ? fitWidth : project.widths.includes(device) ? device : 1440;
  const styleWidth = fluid
    ? (project.widths
        .filter((w) => (w <= width && w >= 1440) || (w >= width && w <= 1440))
        .sort((a, b) => Math.abs(a - width) - Math.abs(b - width))[0] ?? 1440)
    : width;
  const [height, setHeight] = useState(900);
  const [compare, setCompare] = useState(false);
  const screens =
    compare && !preview ? [width, ...[768, 390, 1440].filter((w) => w !== width).slice(0, 2)] : [width];
  const fit = Math.min(
    1,
    Math.max(
      0.05,
      (available - (preview ? 0 : 64) - (screens.length - 1) * 32) / screens.reduce((s, v) => s + v),
    ),
  );
  const scale = zoom ? zoom / 100 : fit;
  const [state, setState] = useState<State>('Default');

  const [guides, setGuides] = useState(false);
  const [background, setBackground] = useState('');
  const [center, centerOn] = useState(0);

  function select(id?: string, more = false) {
    selectIds((old) =>
      !id ? [] : more ? (old.includes(id) ? old.filter((i) => i !== id) : [...old, id]) : [id],
    );
    setState('Default');
  }
  function togglePreview() {
    setPreview((value) => !value);
  }
  function change(transform: (tree: ElementNode[]) => ElementNode[], key?: string) {
    if (preview) return;
    edit((p) => {
      const q = p.pages.find((q) => q.id === page.id);
      if (!q) return p;
      const tree = pageNodes(p, q),
        next = transform(tree);
      return next === tree ? p : withTree(p, q, next);
    }, key);
  }
  function update(id: string, values: Partial<ElementNode>, key?: string) {
    if (locked(nodes, id) && values.isLocked === undefined) return;
    change((tree) => updateNodeInTree(tree, id, (n) => ({ ...n, ...values })), key && id + key);
  }
  function each(fn: (n: ElementNode) => ElementNode, key?: string) {
    change((tree) => ids.reduce((a, id) => (locked(tree, id) ? a : updateNodeInTree(a, id, fn)), tree), key);
  }
  function style(values: ElementStyles, merge = true) {
    each(
      (n) => patch(n, styleWidth, state, values),
      merge ? ids.join() + width + state + Object.keys(values).join() : undefined,
    );
  }
  function insert(items: ElementNode[], target: Target, moving = false) {
    if (place(nodes, items, target, moving) === nodes) {
      notify(t('Cannot place elements here', 'Сюда нельзя вставить элементы'));
      return;
    }
    change((tree) => place(tree, items, target, moving));
    selectIds(items.map((n) => n.id));

    setState('Default');
  }
  const current = roots(nodes, ids);
  const after: Target = current.length ? { id: current[current.length - 1].id, where: 'after' } : null;
  const into: Target = selected && isContainer(selected) ? { id: selected.id, where: 'inside' } : after;
  function drop(payload: string, target: Target) {
    if (payload.startsWith('add:')) {
      const preset = ELEMENT_PRESETS[Number(payload.slice(4))];
      if (preset) insert([preset.createNode()], target);
    } else if (payload.startsWith('move:')) insert(roots(nodes, payload.slice(5).split(',')), target, true);
  }
  function remove() {
    if (current.some((n) => locked(nodes, n.id))) return;
    change((tree) => current.reduce((a, n) => deleteNodeFromTree(a, n.id), tree));
    select();
  }
  function command(name: string) {
    const clip = clipboard.current;
    setMenu(null);
    show(null);
    if (name === 'paste' && clip.nodes)
      insert(
        clip.nodes.map((n) => cloneNodeWithFreshIds(n)),
        into,
      );
    if (!selected) return;
    const path = pathTo(nodes, selected.id);
    switch (name) {
      case 'copy':
      case 'cut':
        clipboard.current = { ...clip, nodes: current };
        if (name === 'cut') remove();
        else notify(t('Copied', 'Скопировано'));
        break;
      case 'duplicate':
        insert(
          current.map((n) => cloneNodeWithFreshIds(n)),
          after,
        );
        break;
      case 'delete':
        remove();
        break;
      case 'copyStyle':
        clipboard.current = { ...clip, style: selected };
        notify(t('Styles copied', 'Стили скопированы'));
        break;
      case 'pasteStyle':
        if (clip.style) each((n) => ({ ...n, styles: clip.style!.styles, variants: clip.style!.variants }));
        break;
      case 'rename':
        show('rename');
        break;
      case 'parent':
        select(path.at(-2)?.id);
        break;
      case 'child':
        select(selected.children?.[0]?.id);
        break;
      case 'group': {
        if (current.some((n) => locked(nodes, n.id) || ['header', 'footer'].includes(n.tag))) return;
        const group = ELEMENT_PRESETS[0].createNode();
        group.name = 'Group';
        group.styles = { display: 'block' };
        group.children = current;
        const [first, ...rest] = current;
        change((tree) =>
          updateNodeInTree(
            rest.reduce((a, n) => deleteNodeFromTree(a, n.id), tree),
            first.id,
            () => group,
          ),
        );
        select(group.id);
        break;
      }
      case 'ungroup': {
        if (!selected.children?.length || locked(nodes, selected.id)) return;
        const children = selected.children;
        change((tree) =>
          deleteNodeFromTree(place(tree, children, { id: selected.id, where: 'before' }), selected.id),
        );
        selectIds(children.map((n) => n.id));
        break;
      }
    }
  }
  const shown = page;
  return {
    store,
    t,
    notify,
    project,
    page,
    shown,
    nodes,
    selected,
    ids,
    select,
    selectIds,
    hover,
    hoverId,
    panel,
    setPanel,
    left,
    setLeft,
    right,
    setRight,
    dialog,
    show,
    menu,
    setMenu,
    zoom,
    setZoom,
    width,
    styleWidth,
    scale,
    screens,
    available,
    setAvailable,
    fluid,
    setFluid,
    setDevice,
    height,
    setHeight,
    compare,
    setCompare,
    state,
    setState,
    preview,
    togglePreview,
    guides,
    setGuides,
    background,
    setBackground,
    center,
    centerOn,
    change,
    update,
    style,
    insert,
    into,
    drop,
    command,
  };
}
export type Editor = ReturnType<typeof useModel>;
export const EditorContext = createContext<Editor | null>(null);
export function useEditor() {
  return useContext(EditorContext)!;
}
