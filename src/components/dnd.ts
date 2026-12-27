import type { DragEvent } from 'react';
import { isContainer, type ElementNode } from '../types/editor';
import type { Editor } from '../context/useEditor';
import type { Target } from '../utils/treeUtils';

const mime = 'application/pkdesigner';
export function start(e: DragEvent, data: string) {
  e.stopPropagation();
  e.dataTransfer.effectAllowed = data.startsWith('move:') ? 'move' : 'copy';
  e.dataTransfer.setData(mime, data);
}
function target(el: HTMLElement, e: DragEvent, n?: ElementNode): Target {
  if (!n) return null;
  const parent = el.hasAttribute('data-node') ? getComputedStyle(el.parentElement!) : null;
  const flex = parent && parent.display.includes('flex');
  const row =
    (flex && parent.flexDirection.startsWith('row')) ||
    (parent?.display.includes('grid') &&
      !parent.gridAutoFlow.startsWith('column') &&
      parent.gridTemplateColumns.includes(' '));
  const reverse =
    !!(flex && parent.flexDirection.endsWith('reverse')) !== !!(row && parent?.direction === 'rtl');
  const rect = el.getBoundingClientRect();
  const f = row ? (e.clientX - rect.x) / rect.width : (e.clientY - rect.y) / rect.height;
  const where = isContainer(n) && f > 0.22 && f < 0.78 ? 'inside' : f < 0.5 ? 'before' : 'after';
  el.dataset.axis = row ? 'x' : 'y';
  el.dataset.reverse = String(reverse);
  return {
    id: n.id,
    where: !reverse || where === 'inside' ? where : where === 'before' ? 'after' : 'before',
  };
}
export function clearDrop() {
  document.querySelectorAll<HTMLElement>('[data-drop]').forEach((el) => delete el.dataset.drop);
}
export function dropZone(m: Editor, n?: ElementNode, blocked = false) {
  return {
    onDragOver(e: DragEvent<HTMLElement>) {
      if (!e.dataTransfer.types.includes(mime)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = e.currentTarget;
      clearDrop();
      if (blocked) {
        e.dataTransfer.dropEffect = 'none';
        return;
      }
      el.dataset.drop = target(el, e, n)?.where ?? 'inside';
      const area = el.closest('.viewport,.sideBody');
      if (area) {
        const r = area.getBoundingClientRect();
        const delta = (v: number, min: number, max: number) => (v > max - 40 ? 35 : v < min + 40 ? -35 : 0);
        area.scrollBy(delta(e.clientX, r.left, r.right), delta(e.clientY, r.top, r.bottom));
      }
    },
    onDragLeave(e: DragEvent<HTMLElement>) {
      delete e.currentTarget.dataset.drop;
    },
    onDrop(e: DragEvent<HTMLElement>) {
      e.stopPropagation();
      e.preventDefault();
      clearDrop();
      if (blocked) return;
      m.drop(e.dataTransfer.getData(mime), target(e.currentTarget, e, n));
    },
  };
}
export function draggable(m: Editor, n: ElementNode, blocked = !!n.isLocked) {
  return {
    ...dropZone(m, n, blocked),
    draggable: !blocked,
    onDragStart: (e: DragEvent) => start(e, 'move:' + (m.selectedIds.has(n.id) ? m.ids : [n.id]).join(',')),
    onDragEnd: clearDrop,
  };
}
