// Shared by preview, static pages and exported React apps.
const playing = new WeakMap();
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const frames = {
  fade: [{ opacity: 0 }, {}],
  rise: [{ opacity: 0, translate: '0 32px' }, {}],
  drop: [{ opacity: 0, translate: '0 -32px' }, {}],
  left: [{ opacity: 0, translate: '-42px 0' }, {}],
  right: [{ opacity: 0, translate: '42px 0' }, {}],
  zoom: [{ opacity: 0, scale: '.84' }, {}],
  pulse: [{}, { scale: '1.06' }, {}],
};

export function playMotion(element, motion) {
  playing.get(element)?.cancel();
  if (reduced() || !element.animate || !Object.hasOwn(frames, motion.effect)) return;
  const animation = element.animate(frames[motion.effect], {
    duration: Number(motion.duration),
    delay: Number(motion.delay),
    easing: motion.easing,
    fill: 'backwards',
  });
  playing.set(element, animation);
  return animation;
}

export function bindInteractions(root) {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  const known = new WeakSet();
  const play = (el) => {
    if (el?.dataset.pkEffect && !el.closest('[data-pk-hidden]'))
      playMotion(el, {
        effect: el.dataset.pkEffect,
        duration: el.dataset.pkDuration,
        delay: el.dataset.pkDelay,
        easing: el.dataset.pkEasing,
      });
  };
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          for (const entry of entries) {
            const el = entry.target;
            if (!entry.isIntersecting) {
              if (el.hasAttribute('data-pk-repeat') && !reduced()) el.setAttribute('data-pk-wait', '');
              continue;
            }
            el.removeAttribute('data-pk-wait');
            play(el);
            if (!el.hasAttribute('data-pk-repeat')) observer.unobserve(el);
          }
        });
  // Resolve the nearest matching copy in a repeated list.
  function targetOf(control) {
    const selector = '[data-pk-id="' + control.dataset.pkTarget + '"]';
    for (let parent = control; parent && root.contains(parent); parent = parent.parentElement) {
      if (parent.matches(selector)) return parent;
      const found = parent.querySelector(selector);
      if (found) return found;
    }
  }
  function expanded(control) {
    const target = targetOf(control);
    if (target) control.setAttribute('aria-expanded', String(!target.hasAttribute('data-pk-hidden')));
  }
  function visit(container) {
    if (!(container instanceof Element)) return;
    const selector = '[data-pk-trigger],[data-pk-action]';
    const list = Array.from(container.querySelectorAll(selector));
    if (container.matches(selector)) list.push(container);
    for (const el of list) {
      if (known.has(el)) continue;
      known.add(el);
      if (el.dataset.pkAction === 'toggle') expanded(el);
      const event = el.dataset.pkTrigger;
      if (event === 'view' && observer) {
        if (!reduced()) el.setAttribute('data-pk-wait', '');
        observer.observe(el);
      } else if (event === 'load' || event === 'view') play(el);
    }
  }
  visit(root);
  const changes = new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (!(node instanceof Element)) continue;
        for (const el of [node, ...node.querySelectorAll('[data-pk-trigger]')]) {
          observer?.unobserve(el);
          known.delete(el);
        }
      }
      record.addedNodes.forEach(visit);
    }
  });
  changes.observe(root, { childList: true, subtree: true });
  const closest = (e, selector) => {
    const el = e.target.closest?.(selector);
    if (el && root.contains(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true') return el;
  };
  root.addEventListener(
    'pointerover',
    (e) => {
      const el = closest(e, '[data-pk-trigger="hover"]');
      if (el && (!(e.relatedTarget instanceof Node) || !el.contains(e.relatedTarget))) play(el);
    },
    options,
  );
  root.addEventListener('focusin', (e) => play(closest(e, '[data-pk-trigger="hover"]')), options);
  root.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || !['Enter', ' '].includes(e.key)) return;
      const el = closest(e, '[data-pk-action][role="button"]');
      if (el === e.target) {
        e.preventDefault();
        el.click();
      }
    },
    options,
  );
  root.addEventListener(
    'click',
    (e) => {
      play(closest(e, '[data-pk-trigger="click"]'));
      const control = closest(e, '[data-pk-action]');
      if (!control) return;
      const inner = e.target.closest('a,button,input,textarea,select');
      if (inner && control !== inner && control.contains(inner)) return;
      e.preventDefault();
      const target = targetOf(control);
      if (!target) return;
      const kind = control.dataset.pkAction;
      if (kind === 'scroll') {
        target.scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth', block: 'start' });
      } else if (kind === 'animate') {
        play(target);
      } else {
        const hide = kind === 'hide' || (kind === 'toggle' && !target.hasAttribute('data-pk-hidden'));
        if (target.hasAttribute('data-pk-hidden') === hide) return;
        target.toggleAttribute('data-pk-hidden', hide);
        if (!hide) {
          if (target.dataset.pkTrigger === 'load') play(target);
          target.querySelectorAll('[data-pk-trigger="load"]').forEach(play);
        }
        root.querySelectorAll('[data-pk-action="toggle"]').forEach(expanded);
      }
    },
    options,
  );
  return () => {
    controller.abort();
    observer?.disconnect();
    changes.disconnect();
    root.querySelectorAll('[data-pk-trigger]').forEach((el) => {
      el.removeAttribute('data-pk-wait');
      playing.get(el)?.cancel();
    });
  };
}
