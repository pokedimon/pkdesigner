import { useEffect, useLayoutEffect, useState, type PointerEvent } from 'react';
import { Copy, Trash2, ArrowUp, Ellipsis } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { Button } from '../common/UI';
import { locked } from '../../utils/treeUtils';
import type { ElementStyles } from '../../types/editor';
type Rect = { left: number; top: number; width: number; height: number };
function relative(rect: DOMRect, base: DOMRect) {
  return { left: rect.left - base.left, top: rect.top - base.top, width: rect.width, height: rect.height };
}
export function Selection({
  frame,
  scale,
}: {
  frame: React.RefObject<HTMLDivElement | null>;
  scale: number;
}) {
  const m = useEditor(),
    n = m.selected;
  const [rect, set] = useState<Rect>();
  const [alt, press] = useState(false);
  const [dist, distance] = useState('');
  const [dragging, drag] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => press(e.altKey);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
    };
  }, []);
  useLayoutEffect(() => {
    const base = frame.current;
    const el = base?.querySelector<HTMLElement>('[data-node="' + n?.id + '"]');
    if (!base || !el) {
      const id = requestAnimationFrame(() => set(undefined));
      return () => cancelAnimationFrame(id);
    }
    const measure = () => {
      const box = el.getBoundingClientRect();
      set(relative(box, base.getBoundingClientRect()));
      const other = alt && base.querySelector('[data-node="' + m.hover + '"]')?.getBoundingClientRect();
      distance(
        other
          ? 'Δ ' +
              Math.round(Math.max(0, box.left - other.right, other.left - box.right) / scale) +
              ' × ' +
              Math.round(Math.max(0, box.top - other.bottom, other.top - box.bottom) / scale)
          : '',
      );
    };
    const obs = new ResizeObserver(measure);
    obs.observe(base);
    obs.observe(el);
    const raf = requestAnimationFrame(measure);
    return () => {
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [frame, n, scale, m.project, m.width, m.state, m.hover, alt]);
  if (!n || n.isHidden || !rect || !rect.width || locked(m.nodes, n.id)) return null;
  const title = Math.round(rect.width / scale) + ' × ' + Math.round(rect.height / scale);
  function begin(e: PointerEvent<HTMLButtonElement>, dir: string) {
    const el = frame.current!.querySelector<HTMLElement>('[data-node="' + n!.id + '"]')!;
    if (!el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    const before = el.style.cssText,
      handle = e.currentTarget;
    const bounds = frame.current!.getBoundingClientRect();
    const origin = el.getBoundingClientRect();
    const peers = m.guides
      ? Array.from(el.parentElement!.children)
          .filter((child) => child !== el)
          .map((child) => child.getBoundingClientRect())
      : [];
    const snapAxis = (size: number, axis: 'x' | 'y') => {
      if (!m.guides || !peers.length) return size;
      const end = axis === 'x' ? 'right' : 'bottom';
      const edges = peers.flatMap((box) => [box[axis], box[end]]).concat(bounds[axis], bounds[end]);
      const near = edges.find((pos) => Math.abs(pos - origin[axis] - size * scale) < 5);
      return near === undefined ? size : Math.max(1, Math.round((near - origin[axis]) / scale));
    };
    const computed = getComputedStyle(el);
    const prop = dir === 'pad' ? 'padding' : dir === 'out' ? 'margin' : dir === 'gap' ? 'gap' : null;
    const initial = prop ? parseFloat(computed[prop]) || 0 : 0;
    e.stopPropagation();
    e.preventDefault();
    drag(true);
    let updates: ElementStyles = {};
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = (ev) => {
      const dx = (ev.clientX - e.clientX) / scale,
        dy = (ev.clientY - e.clientY) / scale;
      const snap = (v: number) => Math.round(v / (m.guides ? 8 : 1)) * (m.guides ? 8 : 1);
      if (prop) updates = { [prop]: Math.max(0, snap(initial + dy)) + 'px' };
      else {
        let width = Math.max(1, snap(w / scale + (dir.includes('l') ? -dx : dx))),
          height = Math.max(1, snap(h / scale + (dir.includes('t') ? -dy : dy)));
        if (dir.includes('r')) width = snapAxis(width, 'x');
        if (dir.includes('b')) height = snapAxis(height, 'y');
        if (ev.shiftKey) {
          if (dir === 'b' || dir === 't') width = Math.round((height * w) / h);
          else height = Math.round((width * h) / w);
        }
        if (/[lr]/.test(dir) || ev.shiftKey) updates.width = width + 'px';
        if (/[tb]/.test(dir) || ev.shiftKey) updates.height = height + 'px';
      }
      Object.assign(el.style, updates);
    };
    handle.onlostpointercapture = (ev) => {
      el.style.cssText = before;
      drag(false);
      handle.onpointermove = null;
      handle.onlostpointercapture = null;
      if (ev.type === 'lostpointercapture' && Object.keys(updates).length) m.style(updates, false);
    };
    handle.onpointercancel = () => {
      updates = {};
    };
  }
  return (
    <div className="selection" style={rect}>
      {['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'].map((dir) => (
        <button
          className={'handle ' + dir}
          aria-label={'Resize ' + dir}
          key={dir}
          onPointerDown={(e) => begin(e, dir)}
        />
      ))}
      <span className="dim">{dist || title}</span>
      {!dragging && (
        <div className="float row" style={{ top: rect.top < 85 ? 8 : -80 }}>
          <Button title={m.t('Parent', 'Родитель')} onClick={() => m.command('parent')}>
            <ArrowUp />
          </Button>
          <Button title={m.t('Duplicate', 'Дублировать')} onClick={() => m.command('duplicate')}>
            <Copy />
          </Button>
          <Button title={m.t('Delete', 'Удалить')} onClick={() => m.command('delete')}>
            <Trash2 />
          </Button>
          <Button title={m.t('More', 'Ещё')} onClick={(e) => m.setMenu({ x: e.clientX, y: e.clientY })}>
            <Ellipsis />
          </Button>
        </div>
      )}
      {alt && (
        <div className="spacingHandles">
          {['pad', 'out', 'gap'].map((dir, i) => (
            <button onPointerDown={(e) => begin(e, dir)} key={dir}>
              {['Padding', 'Margin', 'Gap'][i]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
