import { calendarEvent } from './calendar.js';
// Runs in the exported HTML site, including when opened from a local folder.
import { imageSource, watchRows, sendForm } from './visitor.js';

const site = document.body.dataset.site;
const ru = document.documentElement.lang === 'ru';

for (const template of document.querySelectorAll('template[data-table]')) {
  const { table, query } = template.dataset;
  const output = template.nextElementSibling;
  const controls = template.dataset.controls || '';
  watchRows({
    site,
    table,
    query,
    controls,
    toolbar: template.previousElementSibling,
    pager: output.nextElementSibling,
    render(rows) {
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
    },
    fail(message) {
      output.textContent = message;
    },
  });
}

for (const form of document.querySelectorAll('form[data-table]')) {
  form.addEventListener('click', calendarEvent, true);
  form.addEventListener('keydown', calendarEvent, true);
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
