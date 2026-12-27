import { useEffect, useLayoutEffect, useState, type PointerEvent } from 'react';
import { Copy, Trash2, ArrowUp, Ellipsis } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { Button } from '../common/UI';
import { resolve, sides } from '../../utils/styles';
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
  const [dragging, drag] = useState('');
  const [value, setValue] = useState('');
  const [lines, setLines] = useState<{ x?: number; y?: number }>({});
  const spacing = m.spacing || alt || dragging.includes('-') || dragging === 'gap';
  const edges = ['top', 'right', 'bottom', 'left'];
  useEffect(() => {
    const key = (e: KeyboardEvent) => press(e.altKey);
    const reset = () => press(false);
    window.addEventListener('blur', reset);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    return () => {
      window.removeEventListener('blur', reset);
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
  const toolbar =
    rect.left + rect.width + 140 <= m.width * scale
      ? { top: 0, left: rect.width + 74 }
      : rect.left >= 140
        ? { top: 0, left: -74 }
        : {
            top: rect.top < 85 ? 8 : -80,
            left: Math.max(64 - rect.left, Math.min(rect.width / 2, m.width * scale - rect.left - 64)),
          };
  function begin(e: PointerEvent<HTMLButtonElement>, dir: string) {
    if (e.button !== 0) return;
    const el = frame.current!.querySelector<HTMLElement>('[data-node="' + n!.id + '"]')!;
    if (!el) return;
    const { width: w, height: h } = el.getBoundingClientRect();
    const before = el.style.cssText,
      handle = e.currentTarget;
    const bounds = frame.current!.getBoundingClientRect();
    const origin = el.getBoundingClientRect();
    const [kind, index] = dir.split('-');
    const side = Number(index);
    const prop = kind === 'pad' ? 'padding' : kind === 'out' ? 'margin' : kind === 'gap' ? 'gap' : null;
    const initial = prop
      ? parseFloat(
          getComputedStyle(el).getPropertyValue(prop === 'gap' ? 'row-gap' : prop + '-' + edges[side]),
        ) || 0
      : 0;
    const slots = sides(prop ? resolve(n!, m.project.widths, m.width, m.state)[prop] : undefined);
    const parent = el.parentElement!;
    const peers =
      m.guides && !prop
        ? [parent, ...Array.from(parent.children).filter((child) => child !== el)]
            .map((child) => child.getBoundingClientRect())
            .filter((box) => box.width && box.height)
        : [];
    const marks = (axis: 'x' | 'y') =>
      peers.flatMap((box) => {
        const end = axis === 'x' ? box.right : box.bottom;
        return [box[axis], (end + box[axis]) / 2, end];
      });
    const guides = { x: marks('x'), y: marks('y') };
    const snap = (v: number) => Math.round(v / (m.guides ? 8 : 1)) * (m.guides ? 8 : 1);
    const parentStyle = getComputedStyle(parent);
    const flex = parentStyle.display.includes('flex');
    const column = flex && parentStyle.flexDirection.startsWith('column');
    const centered = {
      x:
        (flex ? (column ? parentStyle.alignItems : parentStyle.justifyContent) : parentStyle.justifyItems) ===
        'center',
      y: (flex && column ? parentStyle.justifyContent : parentStyle.alignItems) === 'center',
    };
    const leading = { x: dir.includes('l'), y: dir.includes('t') };
    const size = (delta: number, axis: 'x' | 'y', line: { x?: number; y?: number }) => {
      const length = axis === 'x' ? w : h;
      const edge = origin[axis] + (leading[axis] ? 0 : length);
      // A centered child expands on both sides when its size changes.
      const factor = (leading[axis] ? -1 : 1) * (centered[axis] ? 2 : 1);
      const pointer = edge + delta * scale;
      let distance = 5;
      for (const mark of guides[axis]) {
        if (Math.abs(mark - pointer) < distance && length + (mark - edge) * factor > 0) {
          distance = Math.abs(mark - pointer);
          line[axis] = mark - bounds[axis];
        }
      }
      const target = line[axis];
      const next =
        target === undefined
          ? snap(length / scale + delta * factor)
          : Math.round((length + (target + bounds[axis] - edge) * factor) / scale);
      return Math.max(1, next);
    };
    e.stopPropagation();
    e.preventDefault();
    drag(dir);
    let updates: ElementStyles = {};
    handle.setPointerCapture(e.pointerId);
    handle.onpointermove = (ev) => {
      const dx = (ev.clientX - e.clientX) / scale,
        dy = (ev.clientY - e.clientY) / scale;
      const line: { x?: number; y?: number } = {};
      if (prop) {
        const delta = prop === 'gap' ? dy : [dy, -dx, -dy, dx][side] * (prop === 'margin' ? -1 : 1);
        const next = snap(initial + delta);
        const label = (prop === 'margin' ? next : Math.max(0, next)) + 'px';
        if (prop !== 'gap') slots[side] = label;
        updates = { [prop]: prop === 'gap' ? label : slots.join(' ') };
        setValue(label);
      } else {
        let width = /[lr]/.test(dir) ? size(dx, 'x', line) : w / scale;
        let height = /[tb]/.test(dir) ? size(dy, 'y', line) : h / scale;
        if (ev.shiftKey) {
          if (dir === 'b' || dir === 't') width = Math.round((height * w) / h);
          else {
            height = Math.round((width * h) / w);
            delete line.y;
          }
        }
        updates = {};
        if (/[lr]/.test(dir) || ev.shiftKey) updates.width = Math.max(1, width) + 'px';
        if (/[tb]/.test(dir) || ev.shiftKey) updates.height = Math.max(1, height) + 'px';
      }
      el.style.cssText = before;
      Object.assign(el.style, updates);
      const box = relative(el.getBoundingClientRect(), frame.current!.getBoundingClientRect());
      if (m.guides && !prop) {
        // Flex shrink and min/max constraints can prevent the requested alignment.
        if (line.x !== undefined && Math.abs(line.x - box.left - (leading.x ? 0 : box.width)) > 1.5)
          delete line.x;
        if (line.y !== undefined && Math.abs(line.y - box.top - (leading.y ? 0 : box.height)) > 1.5)
          delete line.y;
        setLines(line);
      }
      set(box);
    };
    handle.onlostpointercapture = () => {
      el.style.cssText = before;
      drag('');
      setValue('');
      setLines({});
      handle.onpointercancel = null;
      if (frame.current) set(relative(el.getBoundingClientRect(), frame.current.getBoundingClientRect()));
      handle.onpointermove = null;
      handle.onlostpointercapture = null;
      if (Object.keys(updates).length) m.style(updates, false);
    };
    handle.onpointercancel = () => {
      updates = {};
    };
  }
  return (
    <>
      {lines.x !== undefined && <div className="snapLine vertical" style={{ left: lines.x }} />}
      {lines.y !== undefined && <div className="snapLine horizontal" style={{ top: lines.y }} />}
      <div className="selection" style={rect}>
        {['tl', 't', 'tr', 'r', 'br', 'b', 'bl', 'l'].map((dir) => (
          <button
            className={'handle ' + dir}
            aria-label={m.t(
              'Resize ' + dir,
              'Размер ' + { t: '↑', r: '→', b: '↓', l: '←', tl: '↖', tr: '↗', br: '↘', bl: '↙' }[dir],
            )}
            key={dir}
            onPointerDown={(e) => begin(e, dir)}
          />
        ))}
        <span className="dim">{value || dist || title}</span>
        {!dragging && !spacing && (
          <div className="float row" style={toolbar}>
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
        {spacing && (
          <>
            {['pad', 'out'].map((kind) =>
              edges.map((side, i) => {
                const id = kind + '-' + i;
                const name =
                  (kind === 'pad' ? m.t('Padding', 'Внутренний отступ') : m.t('Margin', 'Внешний отступ')) +
                  ' ' +
                  m.t(side, ['сверху', 'справа', 'снизу', 'слева'][i]);
                return (
                  <button
                    key={id}
                    title={name}
                    aria-label={name}
                    className={'spaceHandle ' + kind + ' edge-' + side}
                    onPointerDown={(e) => begin(e, id)}
                  />
                );
              }),
            )}
            {resolve(n, m.project.widths, m.width, m.state).display?.match(/flex|grid/) && (
              <button className="gapHandle" onPointerDown={(e) => begin(e, 'gap')}>
                {m.t('Gap', 'Интервал')}
              </button>
            )}
          </>
        )}
      </div>
    </>
  );
}
