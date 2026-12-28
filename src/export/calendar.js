// Local dates stay independent of the visitor's time zone.
export function calendarEvent(event) {
  const field = event.target;
  if (!field.matches?.('input[data-pk-date]') || field.disabled || field.readOnly) return;
  if (event.type === 'keydown' && !(event.key === 'ArrowDown' && event.altKey)) return;
  event.preventDefault();
  const ru = document.documentElement.lang === 'ru';
  const locale = ru ? 'ru-RU' : 'en-GB';
  const format = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (date) =>
    String(date.getFullYear()).padStart(4, '0') + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
  const initial = new Date(field.value + 'T12:00:00');
  const valid = Number.isFinite(initial.valueOf()) && iso(initial) === field.value;
  let selected = valid ? initial : now;
  const dialog = document.createElement('dialog');
  dialog.className = 'pk-calendar';
  dialog.setAttribute('aria-label', ru ? 'Выберите дату' : 'Choose date');
  const box = document.createElement('div');
  const head = document.createElement('header');
  const month = document.createElement('strong');
  month.setAttribute('aria-live', 'polite');
  const grid = document.createElement('div');
  grid.className = 'pk-days';
  const footer = document.createElement('footer');
  function button(label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = fn;
    return b;
  }
  function choose(value) {
    if (field.isConnected) {
      field.setRangeText(value, 0, field.value.length, 'end');
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
    dialog.close();
  }
  const moveMonth = (by) => {
    const next = new Date(selected);
    next.setDate(1);
    next.setMonth(next.getMonth() + by);
    if (next.getFullYear() < 1 || next.getFullYear() > 9999) return;
    selected = next;
    draw();
  };
  const back = button('‹', () => moveMonth(-1)),
    forward = button('›', () => moveMonth(1));
  back.setAttribute('aria-label', ru ? 'Предыдущий месяц' : 'Previous month');
  forward.setAttribute('aria-label', ru ? 'Следующий месяц' : 'Next month');
  head.append(back, month, forward);
  footer.append(
    button(ru ? 'Очистить' : 'Clear', () => choose('')),
    button(ru ? 'Сегодня' : 'Today', () => choose(iso(now))),
    button(ru ? 'Отмена' : 'Cancel', () => dialog.close()),
  );
  box.append(head, grid, footer);
  dialog.append(box);
  function draw() {
    month.textContent = format.format(selected);
    grid.replaceChildren();
    const days = (ru ? 'Пн Вт Ср Чт Пт Сб Вс' : 'Mo Tu We Th Fr Sa Su').split(' ');
    for (const name of days) {
      const day = document.createElement('span');
      day.textContent = name;
      grid.append(day);
    }
    const date = new Date(selected);
    date.setDate(1);
    while (date.getMonth() === selected.getMonth()) {
      const value = iso(date);
      const b = button(String(date.getDate()), () => choose(value));
      b.setAttribute('aria-label', value);
      b.setAttribute('aria-pressed', String(field.value === value));
      if (value === iso(now)) b.setAttribute('aria-current', 'date');
      if (date.getDate() === 1) b.style.gridColumnStart = String(((date.getDay() + 6) % 7) + 1);
      b.tabIndex = value === iso(selected) ? 0 : -1;
      grid.append(b);
      date.setDate(date.getDate() + 1);
    }
    grid.querySelector('[tabindex="0"]').focus();
  }
  grid.onkeydown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const date = new Date(selected);
    date.setDate(date.getDate() + step);
    if (date.getFullYear() < 1 || date.getFullYear() > 9999) return;
    selected = date;
    draw();
  };
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close();
  };
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  draw();
}
