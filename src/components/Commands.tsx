import { useLayoutEffect, useState } from 'react';
import { Keyboard } from 'lucide-react';
import { useEditor } from '../context/useEditor';
import { Button, Modal, TextDialog } from './common/UI';
import { devices } from '../utils/projects';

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
      if (dialog) return;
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
      if (m.preview || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName)) return;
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
  const title = m.preview ? m.shown?.title || m.shown?.name || '404' : 'pkdesigner - Visual Frontend Editor';
  useLayoutEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
  const meta = <>{m.preview && <meta name="description" content={m.shown?.description} />}</>;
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
              top: Math.max(0, Math.min(innerHeight - 425, m.menu.y)),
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
      {dialog === 'devices' && (
        <Modal title={t('Canvas size', 'Размер холста')} close={close}>
          <Devices />
        </Modal>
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
          <div className="row">{settings}</div>
          <Button onClick={() => show('commands')}>
            <Keyboard />
            {t('Commands', 'Команды')} Ctrl+K
          </Button>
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
    ['devices', 'Canvas settings', 'Холст', '', () => m.show('devices')],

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
  const actions = [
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
      <div className="actions">
        {actions.map((a) => (
          <Button
            key={a.id}
            onClick={() => {
              m.show(null);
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
  const [w, set] = useState(m.width);
  const h = m.height;
  return (
    <>
      <div className="deviceList">
        {p.widths.map((width) => (
          <Button key={width} className={w === width ? 'active' : ''} onClick={() => set(width)}>
            {devices[width] ?? 'Custom'} · {width}
          </Button>
        ))}
      </div>
      <label className="row">
        {t('Workspace', 'Фон')}
        <input
          type="color"
          value={m.background || '#eef0f4'}
          onChange={(e) => m.setBackground(e.target.value)}
        />
        <Button onClick={() => m.setBackground('')}>Reset</Button>
      </label>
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
