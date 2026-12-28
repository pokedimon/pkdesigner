import { Confirmations } from './components/common/Confirmations';
import { colorVariables } from './utils/kit';
import { version } from '../package.json';

import { lazy, Suspense, useEffect, useState, useRef, type ReactNode } from 'react';
import {
  Moon,
  Sun,
  PanelLeft,
  PanelRight,
  ChevronRight,
  Lock,
  GripHorizontal,
  Pin,
  PanelLeftClose,
  PanelRightClose,
} from 'lucide-react';
import { EditorContext, useEditor, useModel, type Translate } from './context/useEditor';
import { useWorkspace, type Store } from './context/workspace';
import { Dashboard } from './components/Dashboard';
import { Header } from './components/layout/Header';
import { LeftSidebar } from './components/sidebar/LeftSidebar';
import { RightSidebar } from './components/sidebar/RightSidebar';
import { Canvas } from './components/canvas/Canvas';
import { Commands } from './components/Commands';
import { Button } from './components/common/UI';
import type { Workspace } from './types/editor';
import { locked } from './utils/treeUtils';

const Backend = lazy(() => import('./components/backend/Backend'));
function usePreference(key: string, initial: string) {
  const [value, set] = useState(() => localStorage.getItem('pk:' + key) ?? initial);
  return [
    value,
    (v: string) => {
      localStorage.setItem('pk:' + key, v);
      set(v);
    },
  ] as const;
}
export default function App({ initial }: { initial: Workspace }) {
  const store = useWorkspace(initial);
  const [theme, setTheme] = usePreference('theme', 'light'),
    [lang, setLang] = usePreference('lang', 'en');
  const [message, setMessage] = useState('');
  const timer = useRef(0);
  const t: Translate = (en, ru) => (lang === 'en' ? en : ru);
  function notify(m: string) {
    setMessage(m);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(''), 3000);
  }
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme, lang]);
  const dark = theme === 'dark';
  const settings = (
    <>
      <Button
        title={dark ? t('Switch to Light Theme', 'Светлая тема') : t('Switch to Dark Theme', 'Тёмная тема')}
        onClick={() => setTheme(dark ? 'light' : 'dark')}
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
      <Button title={t('Language', 'Язык')} onClick={() => setLang(t('ru', 'en'))}>
        {lang.toUpperCase()}
      </Button>
    </>
  );
  const props = { store, t, notify, settings };
  return (
    <Confirmations t={t}>
      {store.item ? <Editor key={store.item.project.id} {...props} /> : <Dashboard {...props} />}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </Confirmations>
  );
}
function Editor({
  store,
  t,
  notify,
  settings,
}: {
  store: Store;
  t: Translate;
  notify: (m: string) => void;
  settings: ReactNode;
}) {
  const m = useModel(store, t, notify);
  const [backend, openBackend] = useState(false);
  return (
    <EditorContext.Provider value={m}>
      {backend ? (
        <Suspense
          fallback={
            <div className="toast" role="status">
              {t('Loading…', 'Загрузка…')}
            </div>
          }
        >
          <Backend close={() => openBackend(false)} />
        </Suspense>
      ) : (
        <div className="app" style={colorVariables(m.project) as React.CSSProperties}>
          <Header settings={settings} openBackend={() => openBackend(true)} />
          <div className="work">
            {!m.preview && m.left && (
              <Panel side="left">
                <LeftSidebar />
              </Panel>
            )}
            <Canvas />
            {!m.preview && m.right && (
              <Panel side="right">
                <RightSidebar />
              </Panel>
            )}
          </div>
          {!m.preview && (
            <footer className="bar foot">
              <Button title={t('Toggle layers', 'Панель слоёв')} onClick={() => m.setLeft(!m.left)}>
                <PanelLeft />
              </Button>
              <Button onClick={() => m.select()}>{t('Body', 'Документ')}</Button>
              {m.selected &&
                m.selectedPath.map((n) => (
                  <span className="row" key={n.id}>
                    <ChevronRight size={13} />
                    <Button onClick={() => m.select(n.id)}>{n.name}</Button>
                  </span>
                ))}
              {m.selected && locked(m.nodes, m.selected.id) && <Lock />}
              <div className="spacer" />
              <small className="editorVersion">v{version}</small>
              <Button onClick={() => m.show('commands')}>
                {t('Commands', 'Команды')} <kbd>Ctrl K</kbd>
              </Button>
              <Button title={t('Toggle properties', 'Панель свойств')} onClick={() => m.setRight(!m.right)}>
                <PanelRight />
              </Button>
            </footer>
          )}
          <Commands settings={settings} />
        </div>
      )}
    </EditorContext.Provider>
  );
}
function Panel({ side, children }: { side: 'left' | 'right'; children: ReactNode }) {
  const m = useEditor(),
    t = m.t;
  const [size, resize] = usePreference(side, '');
  const [position, move] = usePreference(side + '-position', '');
  const [x, y] = position.split(',').map(Number);
  const isLeft = side === 'left';
  const close = () => (isLeft ? m.setLeft(false) : m.setRight(false));
  const label = isLeft ? t('Workspace', 'Рабочая область') : t('Inspector', 'Свойства');
  const [offset, setOffset] = useState<{ left: number; top: number }>();
  const floating = !!position || !!offset;
  const coords = offset ?? (position ? { left: x, top: y } : undefined);
  return (
    <aside
      aria-label={label}
      className={'panel ' + side + (floating ? ' floating' : '')}
      style={
        {
          width: size ? Number(size) : undefined,
          '--panel-width': size
            ? size + 'px'
            : side === 'left'
              ? 'clamp(244px,19.5vw,290px)'
              : 'clamp(288px,22vw,342px)',
          '--panel-x': coords?.left + 'px',
          '--panel-y': coords?.top + 'px',
        } as React.CSSProperties
      }
    >
      <div className="dockStrip row">
        <button
          className="panelGrip row"
          aria-label={t(
            'Drag panel · Double click to dock',
            'Перетащите панель · Двойной щелчок для закрепления',
          )}
          onDoubleClick={() => move('')}
          onPointerDown={(e) => {
            if (e.button !== 0 || innerWidth <= 940) return;
            const grip = e.currentTarget,
              panel = grip.parentElement!.parentElement!;
            const box = panel.getBoundingClientRect();
            let pos: { left: number; top: number } | undefined;
            grip.setPointerCapture(e.pointerId);
            grip.onpointermove = (ev) => {
              if (!pos && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
              pos = {
                left: Math.max(4, Math.min(innerWidth - box.width - 4, box.left + ev.clientX - e.clientX)),
                top: Math.max(59, Math.min(innerHeight - 240, box.top + ev.clientY - e.clientY)),
              };
              setOffset(pos);
            };
            grip.onpointercancel = () => {
              pos = undefined;
            };
            grip.onlostpointercapture = () => {
              if (pos) move([pos.left, pos.top].join(','));
              setOffset(undefined);
              grip.onpointermove = grip.onlostpointercapture = grip.onpointercancel = null;
            };
          }}
        >
          <GripHorizontal />
          {label}
        </button>
        {floating && (
          <Button title={t('Dock panel', 'Закрепить панель')} onClick={() => move('')}>
            <Pin />
          </Button>
        )}
        <Button
          title={
            isLeft
              ? t('Collapse workspace', 'Свернуть рабочую область')
              : t('Collapse inspector', 'Свернуть свойства')
          }
          onClick={close}
        >
          {isLeft ? <PanelLeftClose /> : <PanelRightClose />}
        </Button>
      </div>
      {children}
      <div
        className="split"
        onDoubleClick={() => resize('')}
        onPointerDown={(e) => {
          const start = e.currentTarget.parentElement!.offsetWidth,
            x = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
          const handle = e.currentTarget;
          handle.onpointermove = (ev) =>
            resize(
              String(
                Math.max(
                  side === 'left' ? 204 : 256,
                  Math.min(460, start + (ev.clientX - x) * (side === 'left' ? 1 : -1)),
                ),
              ),
            );
          e.currentTarget.onlostpointercapture = () => {
            handle.onpointermove = null;
          };
        }}
      />
    </aside>
  );
}
