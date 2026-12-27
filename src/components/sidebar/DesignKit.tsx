import { useState, useMemo } from 'react';
import {
  Component,
  ArrowUpFromLine,
  Unlink,
  RotateCcw,
  Plus,
  Trash2,
  Pencil,
  Type,
  PaintBucket,
  SquareDashed,
  Palette,
  PanelsTopLeft,
} from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { type KitItem } from '../../types/editor';
import { hasComponent, applyStyle, detach, removeItem, syncItem, saveItem } from '../../utils/kit';
import { generateId } from '../../utils/elementPresets';
import { sectionNames, createSection } from '../../utils/sections';
import { Button, TextDialog } from '../common/UI';
import { Thumbnail } from '../canvas/CanvasNode';
import { start, clearDrop } from '../dnd';

export default function DesignKit() {
  const m = useEditor(),
    { project: p, t, selected: n, store } = m;
  const [view, choose] = useState<'component' | 'style' | 'section'>(
    n?.styleId && !n.componentId ? 'style' : 'component',
  );
  const [dialog, open] = useState<{ title: string; value: string; submit: (value: string) => void }>();
  const [filter, search] = useState('');
  const ru = t('en', 'ru') === 'ru';
  const sections = useMemo(
    () => sectionNames.map((_, i) => createSection(i, (en, translated) => (ru ? translated : en))),
    [ru],
  );
  const editable = !!n && !m.selectedPath.some((v) => v.isLocked);
  const kit = p.kit ?? [];
  const matches = (name: string) => name.toLowerCase().includes(filter.toLowerCase());
  const items = kit.filter((item) => item.kind === view && matches(item.name));
  const colors = kit.filter((item) => item.kind === 'color');
  const source = m.selectedPath.find((v) => v.componentId);
  const linked = kit.find((item) => item.id === (view === 'component' ? source?.componentId : n?.styleId));
  const active = view === 'component' ? source : n;
  const make =
    view === 'component' ? t('Create component', 'Создать компонент') : t('Save style', 'Сохранить стиль');
  function create(kind: KitItem['kind']) {
    if (kind === 'component' && n && hasComponent(n)) {
      m.notify(t('Detach linked blocks inside this layer first', 'Сначала отвяжите вложенные блоки'));
      return;
    }
    const id = generateId();
    open({
      title: kind === 'color' ? t('New color', 'Новый цвет') : make,
      value: kind === 'color' ? '' : n!.name,
      submit: (name) => {
        store.edit((p) =>
          kind === 'color'
            ? { ...p, kit: [...(p.kit ?? []), { kind, id, name, value: '#554ae6' }] }
            : saveItem(p, n!, kind, name, id),
        );
        search('');
      },
    });
  }
  function controls(item: KitItem) {
    return (
      <>
        <Button
          title={t('Rename', 'Переименовать') + ' · ' + item.name}
          onClick={() =>
            open({
              title: t('Rename', 'Переименовать'),
              value: item.name,
              submit: (name) =>
                store.edit((p) => ({
                  ...p,
                  kit: p.kit?.map((v) => (v.id === item.id ? { ...v, name } : v)),
                })),
            })
          }
        >
          <Pencil />
        </Button>
        <Button
          title={t('Remove', 'Убрать') + ' · ' + item.name}
          onClick={() => store.edit((p) => removeItem(p, item))}
        >
          <Trash2 />
        </Button>
      </>
    );
  }
  return (
    <div className="designKit sideBody">
      <div className="line">
        <strong>{t('Design library', 'Библиотека')}</strong>
        <small>
          {kit.length} {t('saved', 'сохранено')}
        </small>
      </div>
      <div className="segment">
        {(
          [
            ['component', t('Blocks', 'Блоки'), Component],
            ['style', t('Styles', 'Стили'), Palette],
            ['section', t('Sections', 'Секции'), PanelsTopLeft],
          ] as const
        ).map(([v, label, Icon]) => (
          <Button
            key={v}
            className={view === v ? 'chosen' : ''}
            aria-pressed={view === v}
            onClick={() => {
              choose(v);
              search('');
            }}
          >
            <Icon />
            {label}
          </Button>
        ))}
      </div>
      {view !== 'section' && (
        <>
          {active && linked && linked.kind !== 'color' ? (
            <div className="linkedItem">
              <div className="row">
                <Component size={15} />
                <strong>{linked.name}</strong>
              </div>
              <small>
                {t(
                  'Update all replaces local edits in unlocked copies.',
                  'Обновление заменит локальные правки в незаблокированных копиях.',
                )}
              </small>
              <div className="row">
                <Button
                  className="primary"
                  disabled={!editable}
                  onClick={() => {
                    store.edit((p) => syncItem(p, linked, active, true));
                    m.notify(t('Library updated', 'Библиотека обновлена'));
                  }}
                >
                  <ArrowUpFromLine />
                  {t('Update all', 'Обновить все')}
                </Button>
                <Button
                  title={t('Restore from library', 'Вернуть из библиотеки')}
                  disabled={!editable}
                  onClick={() => {
                    store.edit((p) => syncItem(p, linked, active, false));
                    m.select(active.id);
                  }}
                >
                  <RotateCcw />
                </Button>
                <Button
                  title={t('Detach', 'Отвязать')}
                  disabled={!editable}
                  onClick={() => m.update(active.id, detach(active, linked.kind))}
                >
                  <Unlink />
                </Button>
              </div>
            </div>
          ) : (
            <Button
              className="primary"
              disabled={
                !editable ||
                m.ids.length !== 1 ||
                (view === 'component' && ['header', 'footer'].includes(n?.tag ?? ''))
              }
              onClick={() => create(view)}
            >
              <Plus />
              {make}
            </Button>
          )}
          {view === 'style' && (
            <>
              <div className="line">
                <b>{t('Project colors', 'Цвета проекта')}</b>
                <Button title={t('New color', 'Новый цвет')} onClick={() => create('color')}>
                  <Plus />
                </Button>
              </div>
              {colors.map((item) => (
                <div key={item.id} className="kitColor">
                  <div className="row">
                    <input
                      aria-label={t('Edit color', 'Изменить цвет') + ' · ' + item.name}
                      type="color"
                      value={item.value}
                      onChange={(e) => {
                        const value = e.target.value;
                        store.edit(
                          (p) => ({
                            ...p,
                            kit: p.kit?.map((v) =>
                              v.id === item.id && v.kind === 'color' ? { ...v, value } : v,
                            ),
                          }),
                          'color-' + item.id,
                        );
                      }}
                    />
                    <strong className="spacer">{item.name}</strong>
                    {controls(item)}
                  </div>
                  <div className="row">
                    <small className="spacer">{item.value.toUpperCase()}</small>
                    {(
                      [
                        ['color', Type, t('Text color', 'Цвет текста')],
                        ['backgroundColor', PaintBucket, t('Fill', 'Заливка')],
                        ['borderColor', SquareDashed, t('Border color', 'Цвет рамки')],
                      ] as const
                    ).map(([key, Icon, label]) => (
                      <Button
                        key={key}
                        disabled={!editable}
                        title={label + ' · ' + item.name}
                        onClick={() => m.style({ [key]: 'var(--pk-' + item.id + ')' }, false)}
                      >
                        <Icon />
                      </Button>
                    ))}
                  </div>
                </div>
              ))}
              <b>{t('Shared styles', 'Общие стили')}</b>
            </>
          )}
        </>
      )}
      {view === 'section' && (
        <small>
          {t(
            'Insert an editable section. Connect buttons and form data in the inspector.',
            'Вставьте секцию и настройте кнопки и данные формы справа.',
          )}
        </small>
      )}
      {(view === 'section' || kit.filter((v) => v.kind === view).length > 3) && (
        <input
          value={filter}
          onChange={(e) => search(e.target.value)}
          placeholder={t('Search library', 'Найти в библиотеке')}
        />
      )}
      {view === 'section'
        ? sections.map(
            (node, i) =>
              matches(node.name) && (
                <div className="kitCard" key={node.id}>
                  <button
                    className="thumb"
                    title={t('Insert section', 'Вставить секцию') + ' · ' + node.name}
                    draggable
                    onDragStart={(e) => start(e, 'section:' + i)}
                    onDragEnd={clearDrop}
                    onClick={() => m.drop('section:' + i, m.into)}
                  >
                    <Thumbnail nodes={[node]} />
                  </button>
                  <div className="row">
                    <strong className="spacer">{node.name}</strong>
                    <Button
                      title={t('Add', 'Добавить') + ' · ' + node.name}
                      onClick={() => m.drop('section:' + i, m.into)}
                    >
                      <Plus />
                    </Button>
                  </div>
                </div>
              ),
          )
        : items.map(
            (item) =>
              item.kind !== 'color' && (
                <div className="kitCard" key={item.id}>
                  {item.kind === 'component' && (
                    <button
                      className={
                        /^#[c-f]{3,8}$/i.test(item.root.styles.color ?? '') ? 'thumb contrast' : 'thumb'
                      }
                      title={t('Insert component', 'Вставить компонент') + ' · ' + item.name}
                      draggable
                      onDragStart={(e) => start(e, 'component:' + item.id)}
                      onDragEnd={clearDrop}
                      onClick={() =>
                        m.drop('component:' + item.id, source ? { id: source.id, where: 'after' } : m.into)
                      }
                    >
                      <Thumbnail nodes={[item.root]} />
                    </button>
                  )}
                  <div className="row">
                    <strong className="spacer">{item.name}</strong>
                    {item.kind === 'style' ? (
                      <Button
                        className="active"
                        title={t('Apply style', 'Применить стиль') + ' · ' + item.name}
                        disabled={!editable}
                        onClick={() => store.edit((p) => applyStyle(p, item, m.selectedIds))}
                      >
                        {t('Apply', 'Применить')}
                      </Button>
                    ) : (
                      <Button
                        title={t('Add', 'Добавить') + ' · ' + item.name}
                        onClick={() =>
                          m.drop('component:' + item.id, source ? { id: source.id, where: 'after' } : m.into)
                        }
                      >
                        <Plus />
                      </Button>
                    )}
                    {controls(item)}
                  </div>
                </div>
              ),
          )}
      {!items.length && view !== 'section' && (
        <small className="kitEmpty">
          {filter
            ? t('No matches', 'Ничего не найдено')
            : view === 'component'
              ? t(
                  'Select a layer to save a reusable block. Insert a copy here or drag it to the canvas.',
                  'Выберите слой и сохраните его как блок. Копии можно вставлять кликом или перетаскивать на холст.',
                )
              : t(
                  'Save the selected layer’s styles, including breakpoints and states.',
                  'Можно сохранить стили слоя со всеми состояниями и настройками экранов.',
                )}
        </small>
      )}
      {dialog && <TextDialog t={t} close={() => open(undefined)} {...dialog} />}
    </div>
  );
}
