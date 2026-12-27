// Public site API. This module is also distributed with exported sites.
export function parseValue(type, text) {
  if (text === '') return null;
  if (type === 'boolean') {
    if (!['true', 'false'].includes(text)) throw Error('Expected true or false');
    return text === 'true';
  }
  if (type === 'integer' || type === 'number') {
    const n = Number(text);
    if (!text.trim() || !Number.isFinite(n) || (type === 'integer' && !Number.isSafeInteger(n)))
      throw Error('Invalid ' + type);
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
  if (!site) throw Error('Backend disconnected');
  const response = await fetch(dataPath(site, table) + suffix, {
    redirect: 'error',
    credentials: 'omit',
    ...options,
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Flask API unavailable');
  const data = await response.json();
  if (!response.ok) throw Error(response.status + ' · ' + data.error);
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
