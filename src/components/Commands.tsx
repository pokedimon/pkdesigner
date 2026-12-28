import { ColorPickerInput } from './common/ColorPickerInput';
import { version } from '../../package.json';
import { lazy, Suspense, useLayoutEffect, useState } from 'react';
import { CodeXml, Download, Folder, Plus, RotateCcw, Keyboard, History } from 'lucide-react';
import { useEditor } from '../context/useEditor';
import { Button, Modal, TextDialog } from './common/UI';
import { download, deviceLabel } from '../utils/projects';

const Code = lazy(() => import('./Code'));

const commands = [
  ['copy', 'Copy', 'Копировать', 'Ctrl+C'],
  ['cut', 'Cut', 'Вырезать', 'Ctrl+X'],
  ['paste', 'Paste', 'Вставить', 'Ctrl+V'],
  ['duplicate', 'Duplicate', 'Дублировать', 'Ctrl+D'],
  ['copyStyle', 'Copy styles', 'Скопировать стили', 'Ctrl+Shift+C'],
  ['pasteStyle', 'Paste styles', 'Вставить стили', 'Ctrl+Shift+V'],
  ['rename', 'Rename layer', 'Имя слоя', 'F2'],
  ['group', 'Wrap in container', 'Сгруппировать', 'Ctrl+G'],
  ['ungroup', 'Ungroup', 'Разгруппировать', 'Ctrl+Shift+G'],
  ['parent', 'Select parent', 'Выбрать родителя', '↑'],
  ['child', 'First child', 'Дочерний слой', '↓'],
  ['delete', 'Delete', 'Удалить', 'Delete'],
];
export function Commands({ settings }: { settings: React.ReactNode }) {
  const m = useEditor(),
    { store, t, selected, dialog, show, project: p } = m;
  const close = () => show(null);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || dialog || (e.target instanceof Element && e.target.closest('dialog'))) return;
      const ctrl = e.ctrlKey || e.metaKey,
        k = e.code.replace(/^Key/, '');
      if (e.key === 'Escape') {
        if (m.preview) m.togglePreview();
        else if (m.menu) m.setMenu(null);
        else m.select();
        return;
      }
      if (ctrl && k === 'S') {
        e.preventDefault();
        if (e.target instanceof HTMLElement) e.target.blur();
        store.save();
        return;
      }
      if (
        (e.target instanceof Element && e.target.closest('[role="combobox"]')) ||
        m.preview ||
        /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)
      )
        return;
      const name = commands.find(
        (c) =>
          c[3] ===
          (ctrl ? 'Ctrl+' : '') +
            (e.shiftKey ? 'Shift+' : '') +
            ({ ArrowUp: '↑', ArrowDown: '↓', Backspace: 'Delete' }[k] ?? k),
      )?.[0];
      if (name) {
        e.preventDefault();
        m.command(name);
      } else if (ctrl && ['K', 'Z', 'Y', 'Digit0'].includes(k)) {
        e.preventDefault();
        if (k === 'K') show('commands');
        else if (k === 'Digit0') {
          m.setZoom(0);
          m.centerOn((v) => -Math.abs(v) - 1);
        } else if (k === 'Y' || e.shiftKey) store.redo();
        else store.undo();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [m, store, dialog, show]);
  const title = m.preview
    ? m.shown?.title || m.shown?.name || '404'
    : t('PKDesigner · Visual editor', 'PKDesigner · Визуальный редактор');
  useLayoutEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
  const meta = (
    <>
      {m.preview && <meta name="description" content={m.shown?.description} />}
      {p.googleFonts?.map((font) => (
        <link
          key={font}
          rel="stylesheet"
          href={'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(font) + '&display=swap'}
        />
      ))}
      {p.fonts.map((f) => (
        <style key={f.family}>{'@font-face{font-family:"' + f.family + '";src:url(' + f.src + ')}'}</style>
      ))}
    </>
  );
  return (
    <>
      {meta}
      {m.menu && (
        <div
          className="dismiss"
          onPointerDown={() => m.setMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            m.setMenu(null);
          }}
        >
          <div
            className="popup"
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              left: Math.max(0, Math.min(innerWidth - 265, m.menu.x)),
              top: Math.max(0, Math.min(innerHeight - 506, m.menu.y)),
            }}
          >
            <Actions />
          </div>
        </div>
      )}
      {(dialog === 'commands' || dialog === 'shortcuts') && (
        <Modal title={t('Commands', 'Команды')} close={close}>
          <Actions palette />
        </Modal>
      )}
      {dialog === 'rename' && selected && (
        <TextDialog
          title={t('Rename layer', 'Имя слоя')}
          value={selected.name}
          t={t}
          close={close}
          submit={(name) => m.update(selected.id, { name })}
        />
      )}
      {dialog === 'newPage' && (
        <TextDialog
          title={t('New page', 'Новая страница')}
          t={t}
          close={close}
          submit={(name) => m.addPage(name)}
        />
      )}
      {dialog === 'devices' && (
        <Modal title={t('Canvas & breakpoints', 'Холст и разрешения')} close={close}>
          <Devices />
        </Modal>
      )}
      {dialog === 'code' && (
        <Suspense
          fallback={
            <div role="status" className="toast">
              {t('Loading…', 'Загрузка…')}
            </div>
          }
        >
          <Code />
        </Suspense>
      )}
      {dialog === 'settings' && (
        <Modal title={t('Project settings', 'Настройки проекта')} close={close}>
          <label>
            {t('Project name', 'Имя проекта')}
            <input
              defaultValue={p.name}
              onBlur={(e) => {
                const name = e.target.value.trim();
                if (name) store.edit((project) => ({ ...project, name }));
              }}
            />
          </label>
          <div className="row">
            {settings}
            <div className="spacer" />
            <small>PKDesigner v{version}</small>
          </div>
          <Button onClick={() => show('commands')}>
            <Keyboard />
            {t('Commands', 'Команды')} Ctrl+K
          </Button>
          <Button onClick={() => show('versions')}>
            <History />
            {t('Version history', 'История версий')}
          </Button>
          <Button onClick={() => show('code')}>
            <CodeXml />
            {t('Code & export', 'Код и экспорт')}
          </Button>
          <Button onClick={() => download(p)}>
            <Download />
            {t('Export JSON', 'Экспорт JSON')}
          </Button>
          <Button
            onClick={() => {
              history.replaceState(null, '', location.pathname);
              store.open();
            }}
          >
            <Folder />
            {t('All projects', 'Все проекты')}
          </Button>
        </Modal>
      )}
      {dialog === 'versions' && (
        <Modal title={t('Version history', 'История версий')} close={close}>
          <Button className="primary" onClick={store.snapshot}>
            <Plus />
            {t('Create snapshot', 'Создать снимок')}
          </Button>
          {store.item.versions.map(({ time, project }, i) => (
            <div className="line" key={i}>
              {new Date(time).toLocaleString()}
              <Button
                onClick={() => {
                  store.edit(() => project);
                  m.select();
                  close();
                }}
              >
                <RotateCcw />
                {t('Restore', 'Восстановить')}
              </Button>
            </div>
          ))}
        </Modal>
      )}
      {dialog === 'fonts' && (
        <Modal title={t('Manage fonts', 'Шрифты')} close={close}>
          <Fonts />
        </Modal>
      )}
    </>
  );
}
function Actions({ palette = false }) {
  const m = useEditor(),
    { t } = m;
  const [search, query] = useState('');
  const extra = [
    [
      'fit',
      'Fit to screen',
      'Вписать',
      'Ctrl+0',
      () => {
        m.setZoom(0);
        m.centerOn((v) => -Math.abs(v) - 1);
      },
    ],
    ['center', 'Center selection', 'Центрировать слой', '', () => m.centerOn((v) => Math.abs(v) + 1)],
    ['save', 'Save', 'Сохранить', 'Ctrl+S', m.store.save],
    ['undo', 'Undo', 'Отмена', 'Ctrl+Z', m.store.undo],
    ['redo', 'Redo', 'Повтор', 'Ctrl+Y', m.store.redo],
    [
      'kit',
      'Design library',
      'Библиотека',
      '',
      () => {
        m.setLeft(true);
        m.setPanel('kit');
      },
    ],
    [
      'assets',
      'Assets',
      'Ресурсы',
      '',
      () => {
        m.setLeft(true);
        m.setPanel('assets');
      },
    ],
    [
      'events',
      'Interactions',
      'События',
      '',
      () => {
        m.setRight(true);
        m.setTab('events');
      },
    ],
    ['fonts', 'Manage fonts', 'Управление шрифтами', '', () => m.show('fonts')],
    ['spacing', 'Edit spacing', 'Редактировать отступы', '', () => m.setSpacing(!m.spacing)],
    ['devices', 'Canvas settings', 'Холст', '', () => m.show('devices')],
    ['code', 'Code & export', 'Код и экспорт', '', () => m.show('code')],
    ['versions', 'Versions', 'Версии', '', () => m.show('versions')],
    [
      'insert',
      'Insert',
      'Добавить',
      '',
      () => {
        m.setLeft(true);
        m.setPanel('insert');
      },
    ],
  ] as const;
  const n = m.selected;
  const siblings = m.selectedPath.at(-2)?.children ?? m.nodes;
  const index = n ? siblings.indexOf(n) : -1;
  const locked = m.selectedPath.some((v) => v.isLocked);
  const local = (node: typeof n) => node && !['header', 'footer'].includes(node.tag);
  const contextual =
    !palette && n && m.ids.length === 1
      ? [
          {
            id: 'lock',
            label: n.isLocked ? t('Unlock layer', 'Разблокировать') : t('Lock layer', 'Заблокировать'),
            run: () => m.update(n.id, { isLocked: !n.isLocked }),
            disabled: m.selectedPath.slice(0, -1).some((v) => v.isLocked),
          },
          {
            id: 'hide',
            label: n.isHidden ? t('Show layer', 'Показать') : t('Hide layer', 'Скрыть'),
            run: () => m.update(n.id, { isHidden: !n.isHidden }),
            disabled: locked,
          },
          ...([-1, 1] as const).map((delta) => {
            const neighbor = siblings[index + delta];
            return {
              id: delta < 0 ? 'up' : 'down',
              label: delta < 0 ? t('Move up', 'Переместить выше') : t('Move down', 'Переместить ниже'),
              disabled: locked || !local(n) || !local(neighbor) || neighbor.isLocked,
              run: () => m.insert([n], { id: neighbor.id, where: delta < 0 ? 'before' : 'after' }, true),
            };
          }),
        ]
      : [];
  const actions = [
    ...contextual.map((action) => ({ ...action, key: '' })),
    ...commands.map(([id, en, ru, key]) => ({ id, label: t(en, ru), key, run: () => m.command(id) })),
    ...(palette ? extra.map(([id, en, ru, key, run]) => ({ id, label: t(en, ru), key, run })) : []),
  ].filter((a) => a.label.toLowerCase().includes(search.toLowerCase()));
  return (
    <>
      {palette && (
        <input
          autoFocus
          placeholder={t('Search commands', 'Поиск команд')}
          onChange={(e) => query(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              m.show(null);
              actions[0]?.run();
            }
          }}
        />
      )}
      {!palette && n && (
        <strong>{m.ids.length > 1 ? m.ids.length + t(' selected', ' выбрано') : n.name}</strong>
      )}
      <div className="actions">
        {actions.map((a) => (
          <Button
            key={a.id}
            className={a.id === 'delete' ? 'danger' : ''}
            disabled={
              'disabled' in a
                ? !!a.disabled
                : !palette &&
                  locked &&
                  ['delete', 'cut', 'pasteStyle', 'rename', 'group', 'ungroup'].includes(a.id)
            }
            onClick={() => {
              m.show(null);
              m.setMenu(null);
              a.run();
            }}
          >
            {a.label}
            <kbd>{a.key}</kbd>
          </Button>
        ))}
      </div>
      {palette && (
        <small>
          {t(
            'Hold Space to pan. Hold Alt to measure or adjust spacing. Shift selects multiple layers.',
            'Пробел — перемещение. Alt — расстояния и отступы. Shift — выбор нескольких слоёв.',
          )}
        </small>
      )}
    </>
  );
}
function Devices() {
  const m = useEditor(),
    { t, project: p } = m;
  const [w, set] = useState(m.width),
    [h, change] = useState(m.height);
  return (
    <>
      <Button
        className={m.fluid ? 'active' : ''}
        onClick={() => {
          m.setFluid(true);
          m.setZoom(0);
          m.setCompare(false);
          m.show(null);
        }}
      >
        {t('Fluid · Fill workspace', 'По ширине рабочей области')}
      </Button>
      <div className="deviceList">
        {p.widths.map((width) => (
          <Button key={width} className={w === width ? 'active' : ''} onClick={() => set(width)}>
            {deviceLabel(width, t)} · {width}
          </Button>
        ))}
      </div>
      <div className="row">
        <input
          aria-label={t('Width', 'Ширина')}
          type="number"
          value={w}
          onChange={(e) => set(+e.target.value)}
        />{' '}
        ×{' '}
        <input
          aria-label={t('Min height', 'Мин. высота')}
          type="number"
          value={h}
          onChange={(e) => change(+e.target.value)}
        />
        <Button
          title={t('Rotate', 'Поворот')}
          onClick={() => {
            set(h);
            change(w);
          }}
        >
          <RotateCcw />
        </Button>
      </div>
      <div className="row">
        {t('Workspace', 'Фон')}
        <ColorPickerInput
          label={t('Workspace color', 'Цвет фона рабочей области')}
          value={m.background || '#eef0f4'}
          onChange={m.setBackground}
        />
        <Button onClick={() => m.setBackground('')}>{t('Reset', 'Сбросить')}</Button>
      </div>
      <Button
        className="primary"
        disabled={![w, h].every((v) => Number.isInteger(v) && v >= 240 && v <= 3840)}
        onClick={() => {
          if (!p.widths.includes(w))
            m.store.edit((project) => ({ ...project, widths: [...project.widths, w].sort((a, b) => b - a) }));
          m.setDevice(w);
          m.setHeight(h);
          m.setZoom(0);
          m.show(null);
        }}
      >
        {t('Apply', 'Применить')}
      </Button>
    </>
  );
}
function Fonts() {
  const m = useEditor(),
    t = m.t;
  const [font, rename] = useState('');
  const families = Array.from(
    new Set([...(m.project.googleFonts ?? []), ...m.project.fonts.map((f) => f.family)]),
  );
  return (
    <>
      {families.map((family) => (
        <div key={family} className="line">
          <Button
            style={{ fontFamily: family }}
            disabled={!m.selected}
            onClick={() => {
              m.style({ fontFamily: family }, false);
              m.show(null);
            }}
          >
            {family}
          </Button>
          <Button
            className="danger"
            onClick={() =>
              m.store.edit((p) => ({
                ...p,
                fonts: p.fonts.filter((f) => f.family !== family),
                googleFonts: p.googleFonts?.filter((f) => f !== family),
              }))
            }
          >
            {t('Remove', 'Убрать')}
          </Button>
        </div>
      ))}
      <input
        placeholder={t('Font family', 'Название шрифта')}
        value={font}
        onChange={(e) => rename(e.target.value)}
      />
      <Button
        disabled={!/^[\w -]+$/.test(font)}
        onClick={() => {
          m.store.edit((p) => ({ ...p, googleFonts: Array.from(new Set([...(p.googleFonts ?? []), font])) }));
          if (m.selected) m.style({ fontFamily: font });
          m.show(null);
        }}
      >
        Google Fonts
      </Button>
      <input
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const family = font || file.name.split('.')[0].replace(/[^\w -]/g, '');
          const ext = file.name.split('.').pop()!;
          if (!/^[\w -]+$/.test(family) || !/^(woff2?|ttf|otf)$/.test(ext)) return;
          const reader = new FileReader();
          reader.onload = () => {
            const src = 'data:font/' + ext + ';base64,' + String(reader.result).split(',')[1];
            m.store.edit((p) => ({
              ...p,
              fonts: [...p.fonts.filter((f) => f.family !== family), { family, src }],
            }));
            if (m.selected) m.style({ fontFamily: family });
            m.show(null);
          };
          reader.readAsDataURL(file);
        }}
      />
    </>
  );
}
