import type { ElementNode } from '../types/editor.ts';

export function interactionAttrs(n: ElementNode, includeId = true): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (includeId) attrs['data-pk-id'] = n.id;
  if (n.startHidden) attrs['data-pk-hidden'] = '';
  if (n.motion) {
    const { trigger, effect, duration, delay, easing, repeat } = n.motion;
    Object.assign(attrs, {
      'data-pk-trigger': trigger,
      'data-pk-effect': effect,
      'data-pk-duration': String(duration),
      'data-pk-delay': String(delay),
      'data-pk-easing': easing,
    });
    if (repeat && trigger === 'view') attrs['data-pk-repeat'] = '';
  }
  if (n.action && !n.disabled) {
    attrs['data-pk-action'] = n.action.kind;
    attrs['data-pk-target'] = n.action.target;
    if (!['button', 'input', 'textarea'].includes(n.tag)) attrs.role = 'button';
  }
  return attrs;
}
export function targets(nodes: ElementNode[]) {
  const result: { id: string; name: string; node: ElementNode }[] = [];
  function visit(n: ElementNode, path: string) {
    if (n.isHidden) return;
    const name = path + n.name;
    result.push({ id: n.id, name, node: n });
    n.children?.forEach((child) => visit(child, name + ' / '));
  }
  nodes.forEach((n) => visit(n, ''));
  return result;
}
