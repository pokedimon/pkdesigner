import type { ElementNode, Step, Motion } from '../types/editor.ts';

// Preserve the single-action project format when there is no sequence.
export function actionsOf(n: ElementNode): Step[] {
  if (!n.action) return [];
  const { steps = [], ...first } = n.action;
  return [first, ...steps];
}
export function sequence([first, ...steps]: Step[]): ElementNode['action'] {
  return steps.length ? { ...first, steps } : first;
}
export function motionsOf(n: ElementNode): Motion[] {
  if (!n.motion) return [];
  const { extra = [], ...first } = n.motion;
  return [first, ...extra];
}
export function animations([first, ...extra]: Motion[]): ElementNode['motion'] {
  return extra.length ? { ...first, extra } : first;
}

export function interactionAttrs(n: ElementNode, includeId = true): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (includeId) attrs['data-pk-id'] = n.id;
  if (n.startHidden) attrs['data-pk-hidden'] = '';
  if (n.motion) {
    const motions = motionsOf(n);
    attrs['data-pk-trigger'] = motions.map((v) => v.trigger).join(' ');
    attrs['data-pk-effect'] = n.motion.effect;
    attrs['data-pk-motions'] = JSON.stringify(motions);
    if (motions.some((v) => v.trigger === 'view' && v.repeat)) attrs['data-pk-repeat'] = '';
  }
  if (n.action && !n.disabled) {
    attrs['data-pk-action'] = n.action.kind;
    attrs['data-pk-steps'] = JSON.stringify(actionsOf(n));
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
