import {
  Database,
  CodeXml,
  ChevronDown,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Play,
  Square,
  Minus,
  Plus,
  Settings2,
  PanelTop,
  History,
  Maximize,
  Scan,
  Grid2x2,
} from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { Logo, Button, Status } from '../common/UI';
export function Header({ settings, openBackend }: { settings: React.ReactNode; openBackend: () => void }) {
  const m = useEditor();
  const { store, t, width, preview, zoom, setZoom, setDevice } = m;
  return (
    <header className="bar top">
      <div className="row">
        <Button
          className="home"
          title={t('All projects', 'Все проекты')}
          onClick={() => {
            history.replaceState(null, '', location.pathname);
            store.open();
          }}
        >
          <Logo />
        </Button>
        <Button
          className="projectTitle"
          title={t('Project settings', 'Настройки проекта')}
          onClick={() => m.show('settings')}
        >
          <b>{m.project.name}</b>
          <ChevronDown size={14} />
        </Button>
        {!preview && (
          <>
            <i />
            <Button
              disabled={!store.canUndo}
              title={t('Undo (Ctrl+Z)', 'Отменить (Ctrl+Z)')}
              onClick={store.undo}
            >
              <Undo2 />
            </Button>
            <Button
              disabled={!store.canRedo}
              title={t('Redo (Ctrl+Y)', 'Повторить (Ctrl+Y)')}
              onClick={store.redo}
            >
              <Redo2 />
            </Button>
          </>
        )}
      </div>
      <div className="row devices">
        <div className="segment">
          {(
            [
              [1440, Monitor, 'Desktop'],
              [768, Tablet, 'Tablet'],
              [390, Smartphone, 'Mobile'],
            ] as const
          ).map(([w, Icon, name], i) => (
            <Button
              key={w}
              className={
                (i === 0 ? width > 1024 : i === 1 ? width > 500 && width <= 1024 : width <= 500)
                  ? 'chosen'
                  : ''
              }
              title={name}
              onClick={() => {
                setDevice(w);
                setZoom(0);
              }}
            >
              <Icon />
            </Button>
          ))}
        </div>
        <Button title={t('Breakpoints', 'Разрешения')} onClick={() => m.show('devices')}>
          {width} px <ChevronDown size={13} />
        </Button>
        <i />
        <Button title="Zoom out" onClick={() => setZoom(Math.max(10, Math.round(m.scale * 100) - 10))}>
          <Minus size={14} />
        </Button>
        <Button title="Reset zoom to 100%" onClick={() => setZoom(zoom === 100 ? 0 : 100)}>
          {zoom ? zoom + '%' : t('Fit', 'Вписать')}
        </Button>
        <Button title="Zoom in" onClick={() => setZoom(Math.min(300, Math.round(m.scale * 100) + 10))}>
          <Plus size={14} />
        </Button>
      </div>
      <div className="row">
        <Status {...store} t={t} />
        {!preview && (
          <Button title={t('Backend', 'Бэкенд')} className="backendBtn" onClick={openBackend}>
            <Database />
            <span>{t('Backend', 'Бэкенд')}</span>
          </Button>
        )}
        {!preview && (
          <>
            <Button title={t('Code & export', 'Код и экспорт')} onClick={() => m.show('code')}>
              <CodeXml />
            </Button>
            <Button title={t('Version history', 'История версий')} onClick={() => m.show('versions')}>
              <History />
            </Button>
            <i />
          </>
        )}
        <div className="wide row">{settings}</div>
        <Button
          className="primary"
          title={preview ? 'Exit Preview' : 'Live Preview'}
          onClick={m.togglePreview}
        >
          {preview ? <Square /> : <Play fill="currentColor" size={14} />}
          <span>{preview ? t('Exit', 'Выйти') : t('Preview', 'Просмотр')}</span>
        </Button>
      </div>
    </header>
  );
}
export function Tools() {
  const m = useEditor(),
    t = m.t;
  return (
    <div className="tools row">
      <Button
        title={t('Grid & rulers', 'Сетка и линейки')}
        className={m.guides ? 'active' : ''}
        onClick={() => m.setGuides(!m.guides)}
      >
        <Grid2x2 />
      </Button>
      <Button
        title={t('Fit to screen (Ctrl+0)', 'Вписать (Ctrl+0)')}
        onClick={() => {
          m.setZoom(0);
          m.centerOn(-Date.now());
        }}
      >
        <Scan />
      </Button>
      <Button
        title={t('Compare screens', 'Сравнить экраны')}
        className={m.compare ? 'active' : ''}
        onClick={() => {
          m.setCompare(!m.compare);
          m.setZoom(0);
        }}
      >
        <PanelTop />
      </Button>
      <Button title={t('Canvas settings', 'Настройки холста')} onClick={() => m.show('devices')}>
        <Settings2 />
      </Button>
      <Button
        title={t('Full screen', 'На весь экран')}
        onClick={() =>
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        }
      >
        <Maximize />
      </Button>
    </div>
  );
}
