// Runs in the exported HTML site, including when opened from a local folder.
import { imageSource, readRows, sendForm } from './visitor.js';

const site = document.body.dataset.site;
const ru = document.documentElement.lang === 'ru';

for (const template of document.querySelectorAll('template[data-table]')) {
  const { table, query } = template.dataset;
  const output = template.nextElementSibling;
  let controller;
  async function load() {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    try {
      const rows = await readRows(site, table, query, signal);
      if (signal.aborted) return;
      const list = document.createDocumentFragment();
      for (const row of rows) {
        const item = template.content.cloneNode(true);
        for (const el of item.querySelectorAll('[data-field]')) {
          const field = el.dataset.field;
          if (!Object.hasOwn(row, field)) continue;
          const text = String(row[field] ?? '');
          if (el.tagName !== 'IMG') el.textContent = text;
          else if (imageSource(text)) el.src = text;
          else el.removeAttribute('src');
        }
        list.append(item);
      }
      output.replaceChildren(rows.length ? list : ru ? 'Нет записей' : 'No records');
    } catch (error) {
      if (!signal.aborted) output.textContent = error.message;
    }
  }
  load();
  window.addEventListener('pk:submitted', (e) => {
    if (e.detail === table) load();
  });
}

for (const form of document.querySelectorAll('form[data-table]')) {
  const status = form.querySelector('[role=status]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (form.getAttribute('aria-busy') === 'true') return;
    form.setAttribute('aria-busy', 'true');
    status.textContent = ru ? 'Отправка…' : 'Sending…';
    try {
      await sendForm(site, form.dataset.table, form);
      status.textContent = ru ? 'Отправлено' : 'Submitted';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      form.setAttribute('aria-busy', 'false');
    }
  });
}
