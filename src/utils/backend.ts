export type Connection = { id: string; key: string };
export const fieldTypes = ['text', 'integer', 'number', 'boolean', 'date', 'email'] as const;
export type Value = string | number | boolean | null;
export type Field = {
  name: string;
  type: (typeof fieldTypes)[number];
  required: boolean;
  unique: boolean;
  default?: Value;
};
export type Table = { name: string; fields: Field[]; readable: boolean; writable: boolean; count: number };
export type Site = { id: string; enabled: boolean; tables: Table[] };
export type Row = Record<string, Value> & { id: number };
export type PageData = { items: Row[]; total: number };

// Management keys never enter project JSON, snapshots, preview bindings or request URLs.
export function connection(projectId: string): Connection | null {
  const raw = localStorage.getItem('pk:site:' + projectId);
  if (!raw) return null;
  const [id, key] = raw.split('.');
  return /^[a-f0-9]{32}$/.test(id) && key ? { id, key } : null;
}
export function remember(projectId: string, auth: Connection | null) {
  const name = 'pk:site:' + projectId;
  if (auth) localStorage.setItem(name, auth.id + '.' + auth.key);
  else localStorage.removeItem(name);
}
export function sitePath(id: string) {
  return '/api/sites/' + encodeURIComponent(id);
}
export { parseValue, dataPath } from '../export/visitor.js';
export async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  key?: string,
  signal?: AbortSignal,
): Promise<T> {
  const headers = new Headers();
  if (key) headers.set('Authorization', 'Bearer ' + key);
  if (method !== 'GET') headers.set('Content-Type', 'application/json');
  const response = await fetch(path, {
    method,
    headers,
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    signal,
    redirect: 'error',
  });
  if (response.status === 204) return undefined as T;
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Flask API unavailable. Check npm run backend.');
  const data = await response.json();
  if (!response.ok) throw Error(response.status + ' · ' + data.error);
  return data;
}
export function admin<T>(auth: Connection, path = '', method = 'GET', body?: unknown, signal?: AbortSignal) {
  return request<T>(sitePath(auth.id) + path, method, body, auth.key, signal);
}
