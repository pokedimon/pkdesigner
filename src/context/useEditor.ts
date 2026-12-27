import { createContext, useContext, useState, useMemo, useRef, useEffect } from 'react';
import type { Store } from './workspace.ts';
import { type ElementNode, type ElementStyles, type Page, type State, isContainer } from '../types/editor.ts';
import {
  cloneNodeWithFreshIds,
  updateNodes,
  removeNodes,
  deleteNodeFromTree,
  updateNodeInTree,
  locked,
  roots,
  place,
  pathTo,
  type Target,
} from '../utils/treeUtils.ts';
import { pageNodes, withTree, route, uniquePath, newPage } from '../utils/projects.ts';
import { ELEMENT_PRESETS, createPreset } from '../utils/elementPresets.ts';
import { instance, hasComponent } from '../utils/kit.ts';
import { createSection, sectionNames } from '../utils/sections.ts';
import { imageLayer, library } from '../utils/assets.ts';
import { patch } from '../utils/styles.ts';
export type Translate = (en: string, ru: string) => string;
export type Panel = 'layers' | 'insert' | 'pages' | 'assets' | 'kit';
type Dialog =
  | 'commands'
  | 'code'
  | 'devices'
  | 'versions'
  | 'settings'
  | 'page'
  | 'shortcuts'
  | 'rename'
  | 'fonts'
  | 'newPage'
  | null;
type Clipboard = { nodes?: ElementNode[]; style?: ElementNode };
export function useModel(store: Store, t: Translate, notify: (message: string) => void) {
  const {
    edit,
    item: { project },
    navigate,
  } = store;
  const page = project.pages.find((q) => q.id === store.data.pageId) ?? project.pages[0];
  const nodes = useMemo(() => pageNodes(project, page), [project, page]);
  const byId = useMemo(() => {
    const map = new Map<string, ElementNode>();
    function walk(branch: ElementNode[]) {
      for (const n of branch) {
        map.set(n.id, n);
        if (n.children) walk(n.children);
      }
    }
    walk(nodes);
    return map;
  }, [nodes]);
  const [selection, selectIds] = useState<string[]>(() => (byId.has('hero_heading') ? ['hero_heading'] : []));
  const ids = useMemo(() => selection.filter((id) => byId.has(id)), [selection, byId]);
  const selectedIds = useMemo(() => new Set(ids), [ids]);
  const selected = byId.get(ids.at(-1) ?? '') ?? null;
  const selectedPath = useMemo(() => (selected ? pathTo(nodes, selected.id) : []), [nodes, selected]);
  const [hover, hoverId] = useState('');
  const [panel, setPanel] = useState<Panel>('layers');
  const [right, toggleRight] = useState(() => innerWidth > 720);
  const [left, toggleLeft] = useState(() => innerWidth > 720);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 720px)');
    function adjust() {
      toggleLeft(!mobile.matches);
      toggleRight(!mobile.matches);
    }
    mobile.addEventListener('change', adjust);
    return () => mobile.removeEventListener('change', adjust);
  }, []);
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
  const [preview, setPreview] = useState(location.hash.startsWith('#/'));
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

  const [url, setUrl] = useState(location.hash.slice(1));
  const [spacing, setSpacing] = useState(false);
  const [guides, setGuides] = useState(false);
  const [background, setBackground] = useState('');
  const [center, centerOn] = useState(0);
  const [tab, setTab] = useState<'design' | 'data' | 'page'>('design');
  function select(id?: string, more = false) {
    selectIds((old) =>
      !id ? [] : more ? (old.includes(id) ? old.filter((i) => i !== id) : [...old, id]) : [id],
    );
    setState('Default');
    setTab('design');
  }
  function visit(id: string) {
    navigate(id);
    select();
    setMenu(null);
  }
  function previewPage(q: Page) {
    const path = q.id === project.home ? '/' : q.path;
    location.hash = path;
    setUrl(path);
    setPreview(true);
  }
  function togglePreview() {
    if (!preview) previewPage(page);
    else {
      history.replaceState(null, '', location.pathname + location.search);
      setPreview(false);
    }
  }
  useEffect(() => {
    const change = () => {
      setUrl(location.hash.slice(1));
      setPreview(location.hash.startsWith('#/'));
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  function updatePage(changes: Partial<Page>, key?: string) {
    edit((p) => ({ ...p, pages: p.pages.map((q) => (q.id === page.id ? { ...q, ...changes } : q)) }), key);
  }
  function addPage(name: string, copy?: Page, path = uniquePath(project, name)) {
    const next = copy
      ? {
          ...copy,
          ...newPage(
            name,
            path,
            copy.nodes.map((n) => cloneNodeWithFreshIds(n, false)),
          ),
          title: copy.title,
          description: copy.description,
        }
      : newPage(name, path);
    edit((p) => ({ ...p, pages: [...p.pages, next] }));
    visit(next.id);
    show(null);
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
    change((tree) => updateNodes(tree, selectedIds, fn), key);
  }
  function style(values: ElementStyles, merge = true) {
    each(
      (n) => patch(n, styleWidth, state, values),
      merge ? ids.join() + width + state + Object.keys(values).join() : undefined,
    );
  }
  function insert(items: ElementNode[], target: Target, moving = false) {
    if (target && items.some(hasComponent)) {
      const path = pathTo(nodes, target.id);
      if ((target.where === 'inside' ? path : path.slice(0, -1)).some((n) => n.componentId)) {
        notify(t('Detach the outer component first', 'Сначала отвяжите внешний компонент'));
        return;
      }
    }
    if (place(nodes, items, target, moving) === nodes) {
      notify(t('Cannot place elements here', 'Сюда нельзя вставить элементы'));
      return;
    }
    change((tree) => place(tree, items, target, moving));
    selectIds(items.map((n) => n.id));
    setTab('design');
    setState('Default');
  }
  const current = useMemo(() => roots(nodes, ids), [nodes, ids]);
  const after: Target = current.length ? { id: current[current.length - 1].id, where: 'after' } : null;
  const into: Target = selected && isContainer(selected) ? { id: selected.id, where: 'inside' } : after;
  function drop(payload: string, target: Target) {
    if (payload.startsWith('component:')) {
      const item = project.kit?.find((v) => v.id === payload.slice(10));
      if (item?.kind === 'component') insert([instance(item)], target);
    } else if (payload.startsWith('section:')) {
      const index = Number(payload.slice(8));
      if (sectionNames[index]) insert([createSection(index, t)], target);
    } else if (payload.startsWith('asset:')) {
      const asset = library(project).find((a) => a.id === payload.slice(6));
      if (asset) insert([imageLayer(asset)], target);
    } else if (payload.startsWith('add:')) {
      const index = Number(payload.slice(4));
      if (ELEMENT_PRESETS[index]) insert([createPreset(index, t)], target);
    } else if (payload.startsWith('move:')) insert(roots(nodes, payload.slice(5).split(',')), target, true);
  }
  function remove() {
    if (current.some((n) => locked(nodes, n.id))) return;
    change((tree) => removeNodes(tree, selectedIds));
    select();
  }
  function command(name: string) {
    const clip = clipboard.current;
    setMenu(null);
    show(null);
    if (name === 'paste' && clip.nodes)
      insert(
        clip.nodes.map((n) => cloneNodeWithFreshIds(n, true, t('Copy', 'Копия'))),
        into,
      );
    if (!selected) return;
    const path = selectedPath;
    switch (name) {
      case 'copy':
      case 'cut':
        clipboard.current = { ...clip, nodes: current };
        if (name === 'cut') remove();
        else notify(t('Copied', 'Скопировано'));
        break;
      case 'duplicate':
        insert(
          current.map((n) => cloneNodeWithFreshIds(n, true, t('Copy', 'Копия'))),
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
        group.name = t('Group', 'Группа');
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
        if (
          !selected.children?.length ||
          locked(nodes, selected.id) ||
          ['header', 'footer'].includes(selected.tag)
        )
          return;
        const children = selected.children;
        change((tree) =>
          deleteNodeFromTree(place(tree, children, { id: selected.id, where: 'before' }), selected.id),
        );
        selectIds(children.map((n) => n.id));
        break;
      }
    }
  }
  const shown = preview ? route(project, url) : page;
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
    selectedIds,
    selectedPath,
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
    previewPage,
    togglePreview,
    spacing,
    setSpacing,
    guides,
    setGuides,
    background,
    setBackground,
    center,
    centerOn,
    tab,
    setTab,
    visit,
    updatePage,
    addPage,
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
