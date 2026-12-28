import type { Binding } from '../types/editor.ts';

export type ListBinding = Extract<Binding, { kind: 'list' }>;

export function listSource(b: ListBinding | Extract<Binding, { kind: 'record' }>) {
  if (b.kind === 'record') return { query: b.id ? '/' + b.id : '?limit=1', controls: '' };
  const params = new URLSearchParams({ limit: String(b.limit) });
  if (b.sort) params.set('sort', b.sort);
  if (b.order) params.set('order', b.order);
  if (b.filter) {
    params.set('filter', b.filter.field);
    params.set('eq', b.filter.value);
  }
  const controls = [b.searchable && 'search', b.sortable && 'order', b.paginate && 'page']
    .filter(Boolean)
    .join(' ');
  return { query: '?' + params.toString(), controls };
}
