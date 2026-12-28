import { openChoices, closeChoices, choiceKey } from './choices.js';
// Public site API. This module is also distributed with exported sites.
const russian = () => typeof document !== 'undefined' && document.documentElement.lang === 'ru';

const messages = new Map([
  ['Invalid filter conditions', 'Проверьте колонки и условия фильтра'],
  ['Invalid filter operator', 'Выберите подходящее сравнение для колонки'],
  ['Invalid filter value', 'Проверьте значение фильтра'],
  ['Invalid sort column or order', 'Проверьте колонку и направление сортировки'],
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

// The same controls and request lifecycle are used by preview, HTML and React.
export function watchRows({ site, table, query, controls, toolbar, pager, render, fail }) {
  const language = russian();
  const labels = (en, ru) => (language ? ru : en);
  const options = new Set(controls.split(' '));
  const single = query.startsWith('/');
  const params = new URLSearchParams(single ? '' : query);
  const limit = Number(params.get('limit')) || 1;
  let page = 0,
    request,
    timer,
    previous,
    next,
    status;
  function button(label, change) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = change;
    return element;
  }
  function restart() {
    page = 0;
    load();
  }
  if (options.has('search')) {
    const search = document.createElement('input');
    search.type = 'search';
    search.maxLength = 200;
    search.placeholder = labels('Search records', 'Поиск по записям');
    search.setAttribute('aria-label', search.placeholder);
    search.oninput = () => {
      clearTimeout(timer);
      request?.abort();
      if (status) previous.disabled = next.disabled = true;
      const value = search.value.trim();
      if (value) params.set('q', value);
      else params.delete('q');
      timer = setTimeout(restart, 250);
    };
    search.onkeydown = (event) => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        restart();
      }
    };
    toolbar.append(search);
  }
  let sortButton;
  if (options.has('order')) {
    const column = params.get('sort') || 'id';
    const items = ['asc', 'desc'].map((value, i) => ({
      value,
      label:
        column + ' · ' + (i ? labels('Descending', 'По убыванию') : labels('Ascending', 'По возрастанию')),
    }));
    const selected = () => params.get('order') || 'desc';
    function open(key = '') {
      openChoices(
        sortButton,
        items,
        selected(),
        (value) => {
          params.set('order', value);
          sortButton.firstChild.textContent = items.find((v) => v.value === value).label;
          restart();
        },
        key,
      );
    }
    sortButton = button('', () => open());
    sortButton.className = 'pk-choice';
    sortButton.setAttribute('role', 'combobox');
    sortButton.setAttribute('aria-haspopup', 'listbox');
    sortButton.setAttribute('aria-expanded', 'false');
    sortButton.setAttribute('aria-label', labels('Sort by ', 'Сортировать по ') + column);
    const caption = document.createElement('span');
    caption.textContent = items.find((v) => v.value === selected()).label;
    sortButton.append(caption);
    sortButton.onkeydown = (e) => {
      if (choiceKey(e)) {
        e.preventDefault();
        open(e.key);
      }
    };
    toolbar.append(sortButton);
  }
  if (options.has('page')) {
    previous = button(labels('Previous', 'Назад'), () => {
      page--;
      load();
    });
    next = button(labels('Next', 'Далее'), () => {
      page++;
      load();
    });
    status = document.createElement('span');
    status.setAttribute('aria-live', 'polite');
    pager.append(previous, status, next);
    pager.hidden = true;
  }
  async function load() {
    clearTimeout(timer);
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    if (status) {
      previous.disabled = next.disabled = true;
      if (page) params.set('offset', String(page * limit));
      else params.delete('offset');
    }
    try {
      const result = await visit(site, table, single ? query : '?' + params.toString(), { signal });
      if (signal.aborted) return;
      if (status) {
        const pages = Math.ceil(result.total / limit);
        // A deletion on another device can remove the last page.
        if (page && page >= pages) {
          page = Math.max(0, pages - 1);
          return load();
        }
        pager.hidden = !pages;
        previous.disabled = !page;
        next.disabled = page + 1 >= pages;
        status.textContent = labels('Page ', 'Страница ') + (page + 1) + ' / ' + pages + ' · ' + result.total;
      }
      render(single ? [result] : result.items);
    } catch (error) {
      if (signal.aborted) return;
      if (status) pager.hidden = true;
      fail(error.message);
    }
  }
  function refresh(e) {
    if (e.detail === table) restart();
  }
  load();
  window.addEventListener('pk:submitted', refresh);
  return () => {
    clearTimeout(timer);
    request.abort();
    window.removeEventListener('pk:submitted', refresh);
    if (sortButton) closeChoices(sortButton);
    toolbar?.replaceChildren();
    pager?.replaceChildren();
  };
}

export async function sendForm(site, table, form) {
  const values = {};
  const ru = document.documentElement.lang === 'ru';
  for (const input of form.querySelectorAll('[data-column]')) {
    if (input.disabled) continue;
    const key = input.dataset.column;
    if (!input.validity.valid) {
      input.focus();
      const reason = input.validity.valueMissing
        ? ru
          ? 'Заполните поле'
          : 'Required field'
        : ru
          ? 'Проверьте значение'
          : 'Invalid value';
      throw Error(reason + ' · ' + key);
    }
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
