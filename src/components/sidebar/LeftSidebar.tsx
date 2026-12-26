import { useState } from 'react';
import {
  Layers,
  Plus,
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
  PanelBottom,
  Columns2,
  Square,
  RectangleHorizontal,
  Heading1,
  Heading2,
  AlignLeft,
  ArrowLeft,
} from 'lucide-react';
import { useEditor, type Panel } from '../../context/useEditor';
import { Button } from '../common/UI';
import { ELEMENT_PRESETS } from '../../utils/elementPresets';
import { isText, isContainer, type ElementNode } from '../../types/editor';
import { pathTo } from '../../utils/treeUtils';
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
const labels = [
  'Контейнер',
  'Карточка',
  'Строка',
  'Секция',
  'Заголовок 1',
  'Заголовок 2',
  'Абзац',
  'Ссылка',
  'Кнопка',
  'Вторая кнопка',
  'Поле',
  'Текстовая область',
  'Картинка',
];
export function LeftSidebar() {
  const m = useEditor(),
    { t, panel, setPanel } = m;
  const [search, query] = useState('');
  const tabs: [Panel, string, typeof Plus][] = [['layers', t('Layers', 'Слои'), Layers]];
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
      <div className="sideBody">
        <label className="search">
          <Search size={15} />
          <input
            value={search}
            onChange={(e) => query(e.target.value)}
            placeholder={
              panel === 'layers' ? t('Search layers', 'Найти слой') : t('Search elements', 'Найти элемент')
            }
          />
        </label>
        {panel === 'layers' ? (
          <div className="tree" {...dropZone(m)}>
            <div className="line">
              <strong>{t('Layers', 'Слои')}</strong>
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
              <Layer key={n.id} n={n} depth={0} search={search.toLowerCase()} />
            ))}
            {!m.nodes.length && <p className="hint">{t('Drag elements here', 'Перетащите элементы сюда')}</p>}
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
                          onClick={() => m.insert([preset.createNode()], m.into)}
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
      </div>
    </>
  );
}
function Layer({ n, depth, search }: { n: ElementNode; depth: number; search: string }) {
  const m = useEditor(),
    { t } = m;
  const [fold, toggle] = useState<boolean>();
  const path = m.selected ? pathTo(m.nodes, m.selected.id) : [];
  const has = !!n.children?.length;
  const collapsed =
    !search && (fold ?? ((depth > 0 || n.tag === 'header' || n.tag === 'footer') && !path.includes(n)));
  const Icon =
    n.tag === 'img'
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
    return node.name.toLowerCase().includes(search) || !!node.children?.some(matches);
  }
  if (!matches(n)) return null;
  return (
    <>
      <div
        className={'layer ' + (m.ids.includes(n.id) ? 'active' : m.hover === n.id ? 'over' : '')}
        style={{ paddingLeft: Math.min(depth * 15, 100) }}
        {...draggable(m, n)}
        onMouseEnter={() => m.hoverId(n.id)}
        onMouseLeave={() => m.hoverId('')}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!m.ids.includes(n.id)) m.select(n.id);
          m.setMenu({ x: e.clientX, y: e.clientY });
        }}
      >
        <Button className={has ? '' : 'invisible'} onClick={() => toggle(!collapsed)}>
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </Button>
        <button
          className="name"
          style={{ opacity: n.isHidden ? 0.5 : 1 }}
          onDoubleClick={() => m.show('rename')}
          onClick={(e) => m.select(n.id, e.shiftKey)}
        >
          <Icon />
          {n.name}
        </button>
        <Button
          className={n.isLocked ? '' : 'hide'}
          title={n.isLocked ? t('Unlock layer', 'Разблокировать') : t('Lock layer', 'Заблокировать')}
          onClick={() => m.update(n.id, { isLocked: !n.isLocked })}
        >
          {n.isLocked ? <Lock /> : <Unlock />}
        </Button>
        <Button
          className={n.isHidden ? '' : 'hide'}
          title={n.isHidden ? t('Show layer', 'Показать') : t('Hide layer', 'Скрыть')}
          onClick={() => m.update(n.id, { isHidden: !n.isHidden })}
        >
          {n.isHidden ? <EyeOff /> : <Eye />}
        </Button>
      </div>
      {has &&
        !collapsed &&
        n.children!.map((child) => <Layer key={child.id} n={child} depth={depth + 1} search={search} />)}
    </>
  );
}
