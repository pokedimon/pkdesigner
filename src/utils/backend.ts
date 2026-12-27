import { apiMessage } from '../export/visitor.js';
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
export const fieldLabels: Record<Field['type'], string> = {
  text: 'Текст',
  integer: 'Целое число',
  number: 'Число',
  boolean: 'Да или нет',
  date: 'Дата',
  email: 'Эл. почта',
};
const managementErrors: Record<string, string> = {
  'A valid site management key is required': 'Укажите действующий ключ управления сайтом',
  'No changes supplied': 'Нет изменений для сохранения',
  'Use application/json': 'Укажите формат application/json',
  'Expected a JSON object with supported fields': 'Передайте объект JSON с поддерживаемыми полями',
  'Invalid pagination': 'Неверные параметры страницы',
  'Limit must be 1–100 and offset must be non-negative':
    'Укажите от 1 до 100 записей и неотрицательное смещение',
  'Invalid sort column or order': 'Проверьте колонку и направление сортировки',
  'Removing or retyping a column requires an empty table':
    'Удалять колонки и менять тип можно в пустой таблице',
  "Use lowercase letters, digits and underscores. Start with a letter. 'id' is reserved.":
    'Начните имя с латинской буквы. Допускаются строчные буквы, цифры и _. Имя id зарезервировано.',
  'Provide 1 to 40 columns': 'Добавьте от 1 до 40 колонок',
  'Invalid column definition': 'Проверьте параметры колонки',
};
function managementMessage(error: string) {
  if (document.documentElement.lang !== 'ru') return error;
  if (Object.hasOwn(managementErrors, error)) return managementErrors[error];
  return apiMessage(error)
    .replace(/^Duplicate column: (.+)$/, 'Колонка «$1» уже есть')
    .replace(/^Fill missing values in (.+) first$/, 'Сначала заполните пропуски в колонке «$1»')
    .replace(/^(.+): unknown column type$/, 'Неизвестный тип колонки «$1»')
    .replace(/^(.+) must be a boolean$/, 'Для «$1» выберите «Да» или «Нет»')
    .replace(/^(.+): invalid (.+) flag$/, 'Проверьте параметр «$2» в колонке «$1»');
}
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
    throw Error(
      document.documentElement.lang === 'ru'
        ? 'Сервер Flask недоступен. Проверьте запуск python -m backend.'
        : 'Flask API unavailable. Check npm run backend.',
    );
  const data = await response.json();
  if (!response.ok) throw Error(response.status + ' · ' + managementMessage(data.error));
  return data;
}
export function admin<T>(auth: Connection, path = '', method = 'GET', body?: unknown, signal?: AbortSignal) {
  return request<T>(sitePath(auth.id) + path, method, body, auth.key, signal);
}
