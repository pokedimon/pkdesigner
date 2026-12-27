import { url, type Project, type ElementNode, type Asset, type ElementStyles } from '../types/editor.ts';
import { generateId, ELEMENT_PRESETS } from './elementPresets.ts';
import { updateNodeInTree, locked } from './treeUtils.ts';

export const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export async function readImage(file: File): Promise<Asset> {
  if (!imageTypes.includes(file.type)) throw Error('Unsupported image');
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = src;
  await image.decode();
  return { id: generateId(), src, name: file.name };
}

// Existing projects can reuse images without a database migration.
export function library(project: Project): Asset[] {
  if (project.assets) return project.assets;
  const found = new Map<string, Asset>();
  function add(src: string, name: string) {
    if (!found.has(src) && url.safeParse(src).success)
      found.set(src, { id: 'legacy_' + found.size, src, name });
  }
  function visit(n: ElementNode) {
    if (n.tag === 'img' && n.attributes.src) add(n.attributes.src, n.attributes.alt || n.name);
    function background(css: ElementStyles) {
      if (!css.backgroundImage) return;
      for (const match of css.backgroundImage.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi))
        add(match[2], n.name);
    }
    background(n.styles);
    for (const variants of Object.values(n.variants ?? {})) Object.values(variants).forEach(background);
    n.children?.forEach(visit);
  }
  project.header.forEach(visit);
  project.footer.forEach(visit);
  project.pages.forEach((q) => q.nodes.forEach(visit));
  return [...found.values()];
}
export function addImages(p: Project, assets: Asset[], target?: string) {
  if (!assets.length) return p;
  const unique = new Map(library(p).map((a) => [a.src, a]));
  for (const a of assets) if (!unique.has(a.src)) unique.set(a.src, a);
  const updated = { ...p, assets: [...unique.values()] };
  if (!target) return updated;
  function apply(tree: ElementNode[]) {
    if (locked(tree, target!)) return tree;
    return updateNodeInTree(tree, target!, (n) =>
      n.tag === 'img' ? { ...n, attributes: { ...n.attributes, src: assets[0].src } } : n,
    );
  }
  return {
    ...updated,
    header: apply(p.header),
    footer: apply(p.footer),
    pages: p.pages.map((q) => ({ ...q, nodes: apply(q.nodes) })),
  };
}
export function imageLayer(asset: Asset): ElementNode {
  const node = ELEMENT_PRESETS.find((p) => p.tag === 'img')!.createNode();
  return {
    ...node,
    name: asset.name,
    attributes: { src: asset.src, alt: asset.name.replace(/\.[^.]+$/, '') },
  };
}
