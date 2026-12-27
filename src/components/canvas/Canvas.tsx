import { bindInteractions } from '../../export/motion.js';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { CanvasNode } from './CanvasNode';
import { Selection } from './FloatingContextMenu';
import { useEditor } from '../../context/useEditor';
import { deviceLabel, pageNodes } from '../../utils/projects';
import { Devices, Tools } from '../layout/Header';
import { dropZone } from '../dnd';
import { Button } from '../common/UI';

function Artboard({ width, scale, passive = false }: { width: number; scale: number; passive?: boolean }) {
  const m = useEditor(),
    ref = useRef<HTMLDivElement>(null);
  const Icon = width > 1024 ? Monitor : width > 500 ? Tablet : Smartphone;
  const [size, height] = useState(m.height);
  useLayoutEffect(() => {
    const paper = ref.current!.querySelector('.paper')!;
    const obs = new ResizeObserver(() => height((paper as HTMLElement).offsetHeight));
    obs.observe(paper);
    return () => obs.disconnect();
  }, [m.shown?.id, m.preview]);
  useLayoutEffect(() => {
    if (!m.preview) return;
    const root = ref.current!.querySelector('.paper')!;
    return bindInteractions(root);
  }, [m.preview, m.shown?.id]);
  const nodes = m.preview && m.shown ? pageNodes(m.project, m.shown) : m.nodes;
  return (
    <div className="board" style={{ width: width * scale }}>
      {!m.preview && (
        <div className="boardTitle line">
          <button className="row" onClick={() => (passive ? m.setDevice(width) : m.show('devices'))}>
            <Icon size={15} />
            {deviceLabel(width, m.t)} <span>{width} px</span>
          </button>
          {!passive && <span>{Math.round(scale * 100)}%</span>}
        </div>
      )}
      <div className="frame" ref={ref} style={{ height: size * scale }}>
        <div
          className="paper"
          key={(m.shown?.id ?? '') + (m.preview ? 'play' : 'edit')}
          style={{ width, minHeight: m.height, transform: 'scale(' + scale + ')' }}
          {...(m.preview || passive ? {} : dropZone(m))}
          onClick={() => !m.preview && m.select()}
        >
          {m.shown ? (
            nodes.map((n) => <CanvasNode key={n.id} node={n} width={width} passive={passive} />)
          ) : (
            <h1>404</h1>
          )}
          {!nodes.length && !m.preview && (
            <div className="empty">
              <Button
                onClick={() => {
                  m.setLeft(true);
                  m.setPanel('insert');
                }}
              >
                + {m.t('Insert an element', 'Добавить элемент')}
              </Button>
            </div>
          )}
        </div>
        {!passive && !m.preview && (
          <>
            {m.guides && (
              <div className="rulers" style={{ backgroundSize: 8 * scale + 'px ' + 8 * scale + 'px' }} />
            )}
            <Selection frame={ref} scale={scale} />
          </>
        )}
      </div>
    </div>
  );
}
export function Canvas() {
  const m = useEditor();
  const viewport = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null);
  const { setAvailable, screens, scale } = m;
  const [pan, setPan] = useState(false);
  useLayoutEffect(() => {
    const el = viewport.current!;
    const obs = new ResizeObserver(() => setAvailable(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, [setAvailable]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !(e.target as HTMLElement).closest('input, textarea, select, dialog, button, summary')
      ) {
        e.preventDefault();
        setPan(e.type === 'keydown');
      }
    };
    const reset = () => setPan(false);
    window.addEventListener('keydown', key);
    window.addEventListener('keyup', key);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', key);
      window.removeEventListener('blur', reset);
    };
  }, []);
  useEffect(() => {
    const el = viewport.current!;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const board = el.querySelector('.frame')!;
      const r = board.getBoundingClientRect(),
        x = e.clientX - r.left,
        y = e.clientY - r.top;
      const next = Math.max(10, Math.min(300, Math.round(scale * 100) - Math.sign(e.deltaY) * 5));
      m.setZoom(next);
      requestAnimationFrame(() => {
        const b = board.getBoundingClientRect();
        el.scrollBy(
          b.left + (x * next) / 100 / scale - e.clientX,
          b.top + (y * next) / 100 / scale - e.clientY,
        );
      });
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [m, scale]);
  useEffect(() => {
    const el = viewport.current!;
    if (m.center > 0)
      el.querySelector('[data-selected]')?.scrollIntoView({ block: 'center', inline: 'center' });
    else el.scrollTo(0, 0);
  }, [m.center, m.shown?.id, m.preview, m.width]);
  function start(e: PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget,
      rect = el.getBoundingClientRect(),
      x = e.clientX,
      y = e.clientY;
    if (pan || e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      const left = el.scrollLeft,
        top = el.scrollTop;
      el.setPointerCapture(e.pointerId);
      el.onpointermove = (ev) => el.scrollTo(left + x - ev.clientX, top + y - ev.clientY);
      el.onlostpointercapture = () => {
        el.onpointermove = null;
      };
      return;
    }
    if (
      m.preview ||
      e.button !== 0 ||
      (e.target as HTMLElement).closest('[data-node],button,input,.selection')
    )
      return;
    const b = box.current!;
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (ev) => {
      const left = Math.min(x, ev.clientX),
        top = Math.min(y, ev.clientY);
      const width = Math.abs(ev.clientX - x),
        height = Math.abs(ev.clientY - y);
      Object.assign(b.style, {
        display: 'block',
        left: left - rect.left + 'px',
        top: top - rect.top + 'px',
        width: width + 'px',
        height: height + 'px',
      });
    };
    el.onlostpointercapture = () => {
      if (b.style.display === 'block') {
        const a = b.getBoundingClientRect();
        const ids = Array.from(el.querySelectorAll<HTMLElement>('.board:first-child [data-node]'))
          .filter((n) => {
            const r = n.getBoundingClientRect();
            return (
              r.width && r.left >= a.left && r.right <= a.right && r.top >= a.top && r.bottom <= a.bottom
            );
          })
          .map((n) => n.dataset.node!);
        m.selectIds(ids);
      } else m.select();
      el.onpointermove = null;
      b.style.display = 'none';
    };
  }
  return (
    <div className="canvasArea">
      <Devices />
      <main className={'stage ' + (m.preview ? 'preview' : '')} style={{ backgroundColor: m.background }}>
        <div className={'viewport ' + (pan ? 'pan' : '')} ref={viewport} onPointerDownCapture={start}>
          <div className="boards">
            {screens.map((w, i) => (
              <Artboard key={w} width={w} scale={scale} passive={i > 0} />
            ))}
          </div>
        </div>
        <div className="marquee" ref={box} />
        {!m.preview && <Tools />}
      </main>
    </div>
  );
}
