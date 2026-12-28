// Shared by the editor and exported catalogs. The menu lives outside clipped panels.
let opened;
let serial = 0;

export function closeChoices(anchor) {
  if (opened && opened.anchor === anchor) opened.close(false);
}

export function choiceKey(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return false;
  return (
    ['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) ||
    (event.key.length === 1 && event.key !== ' ')
  );
}

export function openChoices(anchor, items, selected, commit, key = '', editable = false) {
  if (opened?.anchor === anchor) {
    if (!editable) opened.close(true);
    return;
  }
  opened?.close(false);
  const ru = document.documentElement.lang === 'ru';
  const uid = 'pk-options-' + ++serial;
  const controller = new AbortController();
  const events = { signal: controller.signal, capture: true };
  const menu = document.createElement('div');
  menu.className = 'pk-options';
  const list = document.createElement('div');
  list.className = 'pk-option-list';
  list.id = uid;
  list.setAttribute('role', 'listbox');
  const label =
    anchor.getAttribute('aria-label') || anchor.labels?.[0]?.innerText || (ru ? 'Варианты' : 'Options');
  list.setAttribute('aria-label', label);
  const search = !editable && items.length >= 9 ? document.createElement('input') : null;
  const field = search || anchor;
  if (search) {
    search.type = 'text';
    search.className = 'pk-option-search';
    search.placeholder = ru ? 'Найти вариант…' : 'Find an option…';
    search.setAttribute('aria-label', search.placeholder);
    search.setAttribute('role', 'combobox');
    search.setAttribute('aria-expanded', 'true');
    search.setAttribute('aria-controls', uid);
    search.autocomplete = 'off';
    menu.append(search);
  }
  menu.append(list);
  const host = anchor.closest('dialog') || document.body;
  if (menu.showPopover) menu.popover = 'manual';
  host.append(menu);
  menu.showPopover?.();
  anchor.setAttribute('aria-expanded', 'true');
  anchor.setAttribute('aria-controls', uid);
  opened = { anchor, close };
  const rows = items.map((item, i) => {
    const row = document.createElement('div');
    row.id = uid + '-' + i;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(item.value === selected));
    if (item.disabled) row.setAttribute('aria-disabled', 'true');
    row.dataset.value = item.value;
    row.textContent = item.label;
    list.append(row);
    row.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && !item.disabled) highlight(i, false);
    });
    row.addEventListener('mousedown', (e) => e.preventDefault());
    row.addEventListener('click', () => pick(i));
    return row;
  });
  const empty = document.createElement('div');
  empty.className = 'pk-no-options';
  empty.textContent = ru ? 'Нет совпадений' : 'No matches';
  empty.setAttribute('role', 'status');
  list.append(empty);
  let current = -1,
    prefix = '',
    lastKey = 0;
  let visible = [];
  const measure = new ResizeObserver(position);
  measure.observe(anchor);
  measure.observe(menu);
  const removed = new MutationObserver(() => {
    if (!anchor.isConnected || !menu.isConnected) close(false);
  });
  removed.observe(document.body, { subtree: true, childList: true });
  function close(focus) {
    if (controller.signal.aborted) return;
    controller.abort();
    removed.disconnect();
    measure.disconnect();
    menu.remove();
    opened = undefined;
    anchor.removeAttribute('aria-activedescendant');
    anchor.removeAttribute('aria-controls');
    anchor.setAttribute('aria-expanded', 'false');
    if (focus && anchor.isConnected) anchor.focus({ preventScroll: true });
  }
  function position() {
    const rect = anchor.getBoundingClientRect();
    if (!rect.width || rect.bottom < 0 || rect.top > innerHeight) return close(false);
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop || 0,
      left = viewport?.offsetLeft || 0;
    const height = viewport?.height || innerHeight,
      width = viewport?.width || innerWidth;
    const below = height + top - rect.bottom - 14,
      above = rect.top - top - 14;
    const up = below < Math.min(310, menu.scrollHeight + 8) && above > below;
    const maxHeight = Math.max(80, Math.min(344, up ? above : below, height - 16));
    const size = Math.min(
      width - 16,
      Math.max(
        rect.width,
        Math.min(340, Math.max(156, ...items.slice(0, 200).map((i) => 48 + i.label.length * 7))),
      ),
    );
    Object.assign(menu.style, {
      maxHeight: maxHeight + 'px',
      width: size + 'px',
      left: Math.max(left + 8, Math.min(rect.left, left + width - size - 8)) + 'px',
    });
    const h = menu.offsetHeight;
    menu.style.top =
      Math.max(top + 8, Math.min(up ? rect.top - 5 - h : rect.bottom + 5, top + height - h - 8)) + 'px';
  }
  function highlight(i, scroll = true) {
    rows[current]?.classList.remove('pk-current');
    current = i;
    const row = rows[i];
    if (!row) {
      field.removeAttribute('aria-activedescendant');
      return;
    }
    row.classList.add('pk-current');
    field.setAttribute('aria-activedescendant', row.id);
    if (scroll) row.scrollIntoView({ block: 'nearest' });
  }
  function filter(query = '') {
    const term = query.trim().toLowerCase();
    visible = [];
    let any = false;
    items.forEach((v, i) => {
      const match = v.label.toLowerCase().includes(term);
      rows[i].hidden = !match;
      if (match) any = true;
      if (match && !v.disabled) visible.push(i);
    });
    empty.hidden = any;
    position();
    const initial = visible.find((i) => items[i].value === selected);
    highlight(editable ? -1 : ((term ? undefined : initial) ?? visible[0] ?? -1));
  }
  function pick(i) {
    if (!items[i] || items[i].disabled) return;
    close(true);
    commit(items[i].value);
  }
  function navigate(k) {
    if (!visible.length) return;
    const i = visible.indexOf(current);
    if (i === -1 && k === 'ArrowUp') return highlight(visible.at(-1));
    if (k === 'Home' || k === 'End') highlight(k === 'Home' ? visible[0] : visible.at(-1));
    else if (k === 'ArrowDown' || k === 'ArrowUp')
      highlight(visible[(i + (k === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length]);
    else if (k.length === 1 && !search && !editable) {
      const now = Date.now();
      prefix = (now - lastKey > 700 ? '' : prefix) + k.toLowerCase();
      lastKey = now;
      const match = visible.find((i) => items[i].label.toLowerCase().startsWith(prefix));
      if (match !== undefined) highlight(match);
    }
  }
  function outside(e) {
    if (!menu.contains(e.target) && !anchor.contains(e.target)) close(false);
  }
  document.addEventListener('pointerdown', outside, events);
  document.addEventListener('focusin', outside, events);
  window.addEventListener('blur', () => close(false), { signal: controller.signal });
  window.addEventListener('resize', position, events);
  window.visualViewport?.addEventListener('resize', position, events);
  window.addEventListener(
    'scroll',
    (e) => {
      if (!(e.target instanceof Node && menu.contains(e.target))) position();
    },
    events,
  );
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.isComposing) return;
      const k = e.key;
      if (k === 'Tab') {
        close(true);
        return;
      }
      if (
        k === 'Escape' ||
        k === 'Enter' ||
        (k === ' ' && field === anchor && !editable) ||
        ['ArrowUp', 'ArrowDown'].includes(k) ||
        (!search && !editable && choiceKey(e))
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (k === 'Escape') close(true);
        else if (k === 'Enter' || k === ' ') {
          if (current < 0) close(true);
          else pick(current);
        } else navigate(k);
      }
    },
    events,
  );
  if (search || editable) field.addEventListener('input', () => filter(field.value), events);
  if (search && key.length === 1) search.value = key;
  filter(search?.value);
  field.focus({ preventScroll: true });
  if (key && !(search && key.length === 1)) navigate(key);
}
