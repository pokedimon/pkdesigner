// Public site API. This module is also distributed with exported sites.
const russian = () => typeof document !== 'undefined' && document.documentElement.lang === 'ru';

const messages = new Map([
  ['Backend disconnected', 'Бэкенд отключён'],
  ['Flask API unavailable', 'Сервер Flask недоступен'],
  ['Site API is paused', 'API сайта приостановлен'],
  ['Site not found', 'Сайт не найден'],
  ['Table access denied', 'Нет доступа к таблице'],
  ['Table not found', 'Таблица не найдена'],
  ['Record not found', 'Запись не найдена'],
  ['Duplicate table name or unique column value', 'Имя таблицы или уникальное значение уже занято'],
  ['Unknown or read-only column', 'Колонка отсутствует или доступна только для чтения'],
  ['Expected true or false', 'Выберите «Да» или «Нет»'],
  ['Invalid integer', 'Введите целое число'],
  ['Invalid number', 'Введите число'],
]);
export function apiMessage(text) {
  if (!russian()) return text;
  if (messages.has(text)) return messages.get(text);
  return text
    .replace(/^([a-z0-9_]+) is required$/, 'Заполните поле «$1»')
    .replace(/^([a-z0-9_]+): invalid [a-z]+ value$/, 'Проверьте значение поля «$1»');
}

export function parseValue(type, text) {
  if (text === '') return null;
  if (type === 'boolean') {
    if (!['true', 'false'].includes(text)) throw Error(apiMessage('Expected true or false'));
    return text === 'true';
  }
  if (type === 'integer' || type === 'number') {
    const n = Number(text);
    if (!text.trim() || !Number.isFinite(n) || (type === 'integer' && !Number.isSafeInteger(n)))
      throw Error(apiMessage('Invalid ' + type));
    return n;
  }
  return text;
}

export function imageSource(value) {
  return /^(https?:\/\/|[/.]|data:image\/(png|jpeg|webp|gif);base64,)/i.test(value) ? value : undefined;
}

export function dataPath(id, name) {
  return '/api/sites/' + encodeURIComponent(id) + '/data/' + encodeURIComponent(name);
}

async function visit(site, table, suffix, options) {
  if (!site) throw Error(apiMessage('Backend disconnected'));
  const response = await fetch(dataPath(site, table) + suffix, {
    redirect: 'error',
    credentials: 'omit',
    ...options,
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error(apiMessage('Flask API unavailable'));
  const data = await response.json();
  if (!response.ok) throw Error(response.status + ' · ' + apiMessage(data.error));
  return data;
}

export async function readRows(site, table, query, signal) {
  const result = await visit(site, table, query, { signal });
  return query.startsWith('/') ? [result] : result.items;
}

export async function sendForm(site, table, form) {
  const values = {};
  const ru = document.documentElement.lang === 'ru';
  for (const input of form.querySelectorAll('[data-column]')) {
    if (input.disabled) continue;
    const key = input.dataset.column;
    if (Object.hasOwn(values, key)) throw Error((ru ? 'Повтор колонки: ' : 'Duplicate column: ') + key);
    if (input.value !== '') values[key] = parseValue(input.dataset.kind, input.value);
  }
  if (!Object.keys(values).length)
    throw Error(ru ? 'Заполните хотя бы одно связанное поле' : 'Fill in at least one linked field');
  await visit(site, table, '', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  form.reset();
  window.dispatchEvent(new CustomEvent('pk:submitted', { detail: table }));
}
