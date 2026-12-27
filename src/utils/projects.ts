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
const russianDevices: Record<number, string> = {
  1920: 'Большой экран',
  1440: 'Компьютер',
  1280: 'Ноутбук',
  1024: 'Альбомный',
  768: 'Планшет',
  390: 'Телефон',
  320: 'Малый телефон',
};
export function deviceLabel(width: number, t: (en: string, ru: string) => string) {
  return t(devices[width] ?? 'Custom', russianDevices[width] ?? 'Свой экран');
}
export function newPage(name: string, path: string, nodes: ElementNode[] = []): Page {
  return { id: generateId(), name, path, nodes, title: '', description: '' };
}
export function newProject(name: string, homeName = 'Home'): Project {
  const home = newPage(homeName, '/home');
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
export function route(p: Project, path: string) {
  return (
    p.pages.find((q) => (path === '/' ? p.home === q.id : q.path === path)) ??
    p.pages.find((q) => q.path === '/404')
  );
}
export function uniquePath(p: Project, name: string) {
  const slug =
    '/' +
    (name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'page');
  let path = slug;
  for (let i = 2; p.pages.some((q) => q.path === path); i++) path = slug + '-' + i;
  return path;
}
export function download(project: Project) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' }));
  link.download = project.name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
