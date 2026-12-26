import { useLayoutEffect, useRef, useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { CanvasNode } from './CanvasNode';

import { useEditor } from '../../context/useEditor';
import { devices, pageNodes } from '../../utils/projects';
import { Tools } from '../layout/Header';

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
  }, [m.shown?.id]);
  const nodes = m.preview && m.shown ? pageNodes(m.project, m.shown) : m.nodes;
  return (
    <div className="board" style={{ width: width * scale }}>
      {!m.preview && (
        <div className="boardTitle line">
          <button className="row" onClick={() => (passive ? m.setDevice(width) : m.show('devices'))}>
            <Icon size={15} />
            {devices[width] ?? m.t('Custom', 'Свой экран')} <span>{width} px</span>
          </button>
          {!passive && <span>{Math.round(scale * 100)}%</span>}
        </div>
      )}
      <div className="frame" ref={ref} style={{ height: size * scale }}>
        <div
          className="paper"
          key={m.shown?.id}
          style={{ width, minHeight: m.height, transform: 'scale(' + scale + ')' }}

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
      </div>
    </div>
  );
}
export function Canvas() {
  const m = useEditor();
  const viewport = useRef<HTMLDivElement>(null);
  const { setAvailable, screens, scale } = m;

  useLayoutEffect(() => {
    const el = viewport.current!;
    const obs = new ResizeObserver(() => setAvailable(el.clientWidth));
    obs.observe(el);
    return () => obs.disconnect();
  }, [setAvailable]);
  return (
    <main className={'stage ' + (m.preview ? 'preview' : '')} style={{ backgroundColor: m.background }}>
      <div className="viewport" ref={viewport}>
        <div className="boards">
          {screens.map((w, i) => (
            <Artboard key={w} width={w} scale={scale} passive={i > 0} />
          ))}
        </div>
      </div>

      {!m.preview && <Tools />}
    </main>
  );
}
