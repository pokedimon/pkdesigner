import { generateId } from './elementPresets.ts';
import type { Project, ElementNode, Page, Entry } from '../types/editor.ts';
export const devices: Record<number, string> = {
  1920: 'Large desktop',
  1440: 'Desktop',
  1280: 'Laptop',
  1024: 'Landscape',
  768: 'Tablet',
  390: 'Mobile',
  320: 'Small mobile',
};
export function newPage(name: string, path: string, nodes: ElementNode[] = []): Page {
  return { id: generateId(), name, path, nodes, title: '', description: '' };
}
export function newProject(name: string): Project {
  const home = newPage('Home', '/home');
  return {
    version: 1,
    id: generateId(),
    name,
    home: home.id,
    pages: [home],
    header: [],
    footer: [],
    fonts: [],
    widths: Object.keys(devices).map(Number).reverse(),
  };
}
export function entry(project: Project): Entry {
  return {
    project,
    folder: '',
    favorite: false,
    trashed: false,
    updated: Date.now(),
    opened: Date.now(),
    versions: [],
  };
}
export function pageNodes(p: Project, page: Page) {
  return [...p.header, ...page.nodes, ...p.footer];
}
export function withTree(p: Project, page: Page, nodes: ElementNode[]): Project {
  return {
    ...p,
    header: nodes.filter((n) => n.tag === 'header'),
    footer: nodes.filter((n) => n.tag === 'footer'),
    pages: p.pages.map((q) =>
      q.id === page.id ? { ...q, nodes: nodes.filter((n) => n.tag !== 'header' && n.tag !== 'footer') } : q,
    ),
  };
}
