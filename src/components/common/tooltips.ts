export function bindTooltips() {
  let target: HTMLElement | null = null,
    tip: HTMLElement | undefined,
    timer = 0;
  function clear() {
    clearTimeout(timer);
    tip?.remove();
    tip = undefined;
    target = null;
  }
  function show(e: Event) {
    if (
      !(e.target instanceof Element) ||
      (e instanceof PointerEvent && (e.pointerType !== 'mouse' || e.buttons))
    )
      return;
    const element = e.target.closest<HTMLElement>('[data-tip],button[aria-label]:not([role])');
    if (element === target) return;
    clear();
    if (
      !element ||
      element.closest('.pk-calendar') ||
      (e.type === 'focusin' && !element.matches(':focus-visible'))
    )
      return;
    const text = element.dataset.tip || element.getAttribute('aria-label');
    if (!text) return;
    target = element;
    timer = window.setTimeout(() => {
      if (!element.isConnected || document.querySelector('.pk-options')) return;
      const rect = element.getBoundingClientRect();
      tip = document.createElement('div');
      tip.className = 'pk-tip';
      tip.setAttribute('role', 'tooltip');
      tip.textContent = text;
      (element.closest('dialog') || document.body).append(tip);
      const { offsetWidth: w, offsetHeight: h } = tip;
      tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, rect.left + (rect.width - w) / 2)) + 'px';
      tip.style.top =
        Math.max(6, rect.bottom + h + 12 > innerHeight ? rect.top - h - 7 : rect.bottom + 7) + 'px';
    }, 400);
  }
  document.addEventListener('pointerover', show);
  document.addEventListener('focusin', show);
  document.addEventListener('pointerout', (e) => {
    if (!(e.relatedTarget instanceof Node && target?.contains(e.relatedTarget))) clear();
  });
  for (const name of ['keydown', 'pointerdown', 'scroll', 'focusout', 'dragstart'])
    document.addEventListener(name, clear, true);
  window.addEventListener('blur', clear);
}
