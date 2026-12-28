import type { Binding, Condition } from '../types/editor.ts';

export type ListBinding = Extract<Binding, { kind: 'list' }>;

// Keep the original single condition shape for existing projects.
export function conditionsOf(b: ListBinding): Condition[] {
  if (!b.filter) return [];
  const { and = [], ...first } = b.filter;
  return [first, ...and];
}
export function combine([first, ...and]: Condition[]): ListBinding['filter'] {
  return and.length ? { ...first, and } : first;
}

export function listSource(b: ListBinding | Extract<Binding, { kind: 'record' }>) {
  if (b.kind === 'record') return { query: b.id ? '/' + b.id : '?limit=1', controls: '' };
  const params = new URLSearchParams({ limit: String(b.limit) });
  if (b.sort) params.set('sort', b.sort);
  if (b.order) params.set('order', b.order);
  const rules = conditionsOf(b);
  const explicit = rules.some((rule) => rule.op && rule.op !== 'eq');
  for (const rule of rules) {
    params.append('filter', rule.field);
    params.append('eq', rule.value);
    if (explicit) params.append('op', rule.op ?? 'eq');
  }
  const controls = [b.searchable && 'search', b.sortable && 'order', b.paginate && 'page']
    .filter(Boolean)
    .join(' ');
  return { query: '?' + params.toString(), controls };
}
