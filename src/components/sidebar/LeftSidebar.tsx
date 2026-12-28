import { Assets } from './Assets';
import { useState, lazy, Suspense } from 'react';
import {
  Component,
  FoldVertical,
  UnfoldVertical,
  Images,
  Layers,
  Plus,
  Files,
  ChevronRight,
  ChevronDown,
  Search,
  Image,
  Type,
  Link2,
  PanelTop,
  Box,
  LayoutGrid,
  MousePointer2,
  TextCursorInput,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  File,
  House,
  Settings2,
  PanelBottom,
  Columns2,
  Square,
  RectangleHorizontal,
  Heading1,
  Heading2,
  AlignLeft,
  Copy,
  ArrowLeft,
} from 'lucide-react';
import { useEditor, type Panel } from '../../context/useEditor';
import { Button } from '../common/UI';
import { ELEMENT_PRESETS, presetNames as labels } from '../../utils/elementPresets';
import { isText, isContainer, type ElementNode } from '../../types/editor';
import { clearDrop, draggable, dropZone, start } from '../dnd';
const icons = [
  Square,
  LayoutGrid,
  Columns2,
  PanelTop,
  Heading1,
  Heading2,
  AlignLeft,
  Link2,
  MousePointer2,
  RectangleHorizontal,
  TextCursorInput,
  AlignLeft,
  Image,
];
const DesignKit = lazy(() => import('./DesignKit'));

export function LeftSidebar() {
  const m = useEditor(),
    { t, panel, setPanel } = m;
  const [search, query] = useState('');
  const [foldAll, fold] = useState<{ collapsed: boolean; revision: number }>();
  const tabs: [Panel, string, typeof Plus][] = [
    ['layers', t('Layers', 'Слои'), Layers],
    ['pages', t('Pages', 'Страницы'), Files],
  ];
  return (
    <>
      <div className="tabs">
        {tabs.map(([id, label, Icon]) => (
          <Button
            key={id}
            className={panel === id ? 'under' : ''}
            onClick={() => {
              setPanel(id);
              query('');
            }}
          >
            <Icon />
            {label}
          </Button>
        ))}
        <Button
          title={t('Design library', 'Библиотека')}
          className={panel === 'kit' ? 'under' : ''}
          onClick={() => {
            setPanel(panel === 'kit' ? 'layers' : 'kit');
            query('');
          }}
        >
          <Component />
        </Button>
        <Button
          className={panel === 'assets' ? 'under' : ''}
          title={t('Assets', 'Ресурсы')}
          onClick={() => {
            setPanel(panel === 'assets' ? 'layers' : 'assets');
            query('');
          }}
        >
          <Images />
        </Button>
        <Button
          className={'insertBtn ' + (panel === 'insert' ? 'active' : '')}
          title={t('Insert elements', 'Добавить элементы')}
          onClick={() => {
            setPanel(panel === 'insert' ? 'layers' : 'insert');
            query('');
          }}
        >
          {panel === 'insert' ? <ArrowLeft /> : <Plus />}
        </Button>
      </div>
      {panel === 'kit' ? (
        <Suspense
          fallback={
            <div className="hint" role="status">
              {t('Loading…', 'Загрузка…')}
            </div>
          }
        >
          <DesignKit />
        </Suspense>
      ) : panel === 'assets' ? (
        <Assets />
      ) : (
        <div className="sideBody">
          {panel === 'pages' ? (
            <Pages />
          ) : (
            <>
              {panel === 'layers' && (
                <div className="pageRow">
                  <Button onClick={() => setPanel('pages')}>
                    {m.page.id === m.project.home ? <House /> : <File />}
                    {m.page.name}
                    <ChevronDown size={14} />
                  </Button>
                  <Button
                    title={t('Page settings', 'Свойства страницы')}
                    onClick={() => {
                      m.setRight(true);
                      m.setTab('page');
                    }}
                  >
                    <Settings2 />
                  </Button>
                </div>
              )}
              <label className="search">
                <Search size={15} />
                <input
                  value={search}
                  onChange={(e) => query(e.target.value)}
                  placeholder={
                    panel === 'layers'
                      ? t('Search layers', 'Найти слой')
                      : t('Search elements', 'Найти элемент')
                  }
                />
              </label>
              {panel === 'layers' ? (
                <div className="tree" {...dropZone(m)}>
                  <div className="line">
                    <strong>{t('Layers', 'Слои')}</strong>
                    <div className="spacer" />
                    <Button
                      title={t('Expand all', 'Развернуть всё')}
                      onClick={() => fold({ collapsed: false, revision: (foldAll?.revision ?? 0) + 1 })}
                    >
                      <UnfoldVertical />
                    </Button>
                    <Button
                      title={t('Collapse all', 'Свернуть всё')}
                      onClick={() => fold({ collapsed: true, revision: (foldAll?.revision ?? 0) + 1 })}
                    >
                      <FoldVertical />
                    </Button>
                    <Button
                      title={t('Add element', 'Добавить элемент')}
                      onClick={() => {
                        setPanel('insert');
                        query('');
                      }}
                    >
                      <Plus size={15} />
                    </Button>
                  </div>
                  {m.nodes.map((n) => (
                    <Layer
                      key={n.id + (foldAll?.revision ?? 0)}
                      initial={foldAll?.collapsed}
                      n={n}
                      depth={0}
                      search={search.toLowerCase()}
                    />
                  ))}
                  {!m.nodes.length && (
                    <p className="hint">{t('Drag elements here', 'Перетащите элементы сюда')}</p>
                  )}
                </div>
              ) : (
                ['Layout', 'Typography', 'Controls', 'Media'].map((cat, i) => {
                  const items = ELEMENT_PRESETS.map((preset, j) => ({ preset, j })).filter(
                    ({ preset, j }) =>
                      preset.category === cat &&
                      (preset.title + labels[j]).toLowerCase().includes(search.toLowerCase()),
                  );
                  return (
                    !!items.length && (
                      <div className="library" key={cat}>
                        <strong>{t(cat, ['Структура', 'Текст', 'Элементы управления', 'Медиа'][i])}</strong>
                        <div>
                          {items.map(({ preset, j }) => {
                            const Icon = icons[j];
                            return (
                              <Button
                                draggable
                                key={j}
                                onDragStart={(e) => start(e, 'add:' + j)}
                                onDragEnd={clearDrop}
                                onClick={() => m.drop('add:' + j, m.into)}
                              >
                                <Icon />
                                {t(preset.title, labels[j])}
                              </Button>
                            );
                          })}
                        </div>
                      </div>
                    )
                  );
                })
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
function Pages() {
  const m = useEditor(),
    { t, project: p, page, store } = m;
  return (
    <div className="pages">
      <div className="line">
        <b>{t('Site pages', 'Страницы сайта')}</b>
        <Button
          title={t('Add page', 'Добавить страницу')}
          className="active"
          onClick={() => m.show('newPage')}
        >
          <Plus />
        </Button>
      </div>
      {p.pages.map((q) => (
        <div key={q.id} className={'pageItem ' + (q === page ? 'active' : '')}>
          <Button
            onClick={() => {
              m.visit(q.id);
              m.setRight(true);
              m.setTab('page');
            }}
          >
            {q.id === p.home ? <House /> : <File />}
            <span>
              {q.name}
              <small>{q.id === p.home ? '/' : q.path}</small>
            </span>
          </Button>
          <Button
            title={t('Duplicate page', 'Дублировать страницу')}
            onClick={() => m.addPage(q.name + ' (2)', q)}
          >
            <Copy size={14} />
          </Button>
        </div>
      ))}
      {!p.pages.some((q) => q.path === '/404') && (
        <Button onClick={() => m.addPage('404', undefined, '/404')}>
          <Plus />
          404
        </Button>
      )}
      <p className="hint">{t('Shared across pages', 'Общие для всех страниц')}</p>
      {(['header', 'footer'] as const).map((tag) => (
        <Button
          key={tag}
          onClick={() => {
            const old = p[tag][0];
            if (old) {
              m.select(old.id);
              m.setPanel('layers');
              return;
            }
            const node = {
              ...ELEMENT_PRESETS[3].createNode(),
              tag,
              name: tag === 'header' ? t('Header', 'Шапка') : t('Footer', 'Подвал'),
            };
            store.edit((project) => ({ ...project, [tag]: [node] }));
            m.select(node.id);
            m.setPanel('layers');
          }}
        >
          {tag === 'header' ? <PanelTop /> : <PanelBottom />}
          {!p[tag].length && '+ '}
          {t(tag, tag === 'header' ? 'Шапка' : 'Подвал')}
        </Button>
      ))}
    </div>
  );
}
function Layer({
  n,
  depth,
  search,
  initial,
  parentLocked = false,
}: {
  parentLocked?: boolean;
  initial?: boolean;
  n: ElementNode;
  depth: number;
  search: string;
}) {
  const m = useEditor(),
    { t } = m;
  const [fold, toggle] = useState<boolean | undefined>(initial);
  const path = m.selectedPath;
  const has = !!n.children?.length;
  const collapsed =
    !search && (fold ?? ((depth > 0 || n.tag === 'header' || n.tag === 'footer') && !path.includes(n)));
  const Icon = n.componentId
    ? Component
    : n.tag === 'img'
      ? Image
      : n.tag === 'header'
        ? PanelTop
        : n.tag === 'footer'
          ? PanelBottom
          : n.tag === 'a'
            ? Link2
            : n.tag === 'button'
              ? MousePointer2
              : isText(n)
                ? Type
                : isContainer(n)
                  ? Box
                  : TextCursorInput;
  function matches(node: ElementNode): boolean {
    return (
      [node.name, node.tag, node.textContent].some((v) => v?.toLowerCase().includes(search)) ||
      !!node.children?.some(matches)
    );
  }
  if (!matches(n)) return null;
  return (
    <>
      <div
        className={'layer ' + (m.selectedIds.has(n.id) ? 'active' : m.hover === n.id ? 'over' : '')}
        style={{ paddingLeft: Math.min(depth * 15, 100) }}
        {...draggable(m, n, parentLocked || !!n.isLocked)}
        onMouseEnter={() => m.hoverId(n.id)}
        onMouseLeave={() => m.hoverId('')}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!m.selectedIds.has(n.id)) m.select(n.id);
          m.setMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        <Button
          aria-expanded={has ? !collapsed : undefined}
          title={has ? (collapsed ? t('Expand', 'Развернуть') : t('Collapse', 'Свернуть')) : undefined}
          className={has ? '' : 'invisible'}
          onClick={() => toggle(!collapsed)}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </Button>
        <button
          className="name"
          style={{ opacity: n.isHidden ? 0.5 : 1 }}
          onDoubleClick={() => m.show('rename')}
          onClick={(e) => m.select(n.id, e.shiftKey)}
        >
          <Icon />
          <span data-tip={n.name}>{n.name}</span>
        </button>
        <Button
          disabled={parentLocked}
          className={n.isLocked ? '' : 'hide'}
          title={n.isLocked ? t('Unlock layer', 'Разблокировать') : t('Lock layer', 'Заблокировать')}
          onClick={() => m.update(n.id, { isLocked: !n.isLocked })}
        >
          {n.isLocked ? <Lock /> : <Unlock />}
        </Button>
        <Button
          disabled={parentLocked || n.isLocked}
          className={n.isHidden ? '' : 'hide'}
          title={n.isHidden ? t('Show layer', 'Показать') : t('Hide layer', 'Скрыть')}
          onClick={() => m.update(n.id, { isHidden: !n.isHidden })}
        >
          {n.isHidden ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {has &&
        !collapsed &&
        n.children!.map((child) => (
          <Layer
            key={child.id}
            n={child}
            parentLocked={parentLocked || !!n.isLocked}
            initial={initial}
            depth={depth + 1}
            search={search}
          />
        ))}
    </>
  );
}
