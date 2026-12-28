import { useConfirm } from '../context/confirmation';
import { Choice } from './common/Choice';
import { colorVariables } from '../utils/kit';
import { version } from '../../package.json';
import { useState, useRef } from 'react';
import {
  Plus,
  Star,
  Trash2,
  Folder,
  Copy,
  FileUp,
  Download,
  Pencil,
  RotateCcw,
  Search,
  LayoutGrid,
  Clock,
} from 'lucide-react';
import type { Store } from '../context/workspace';
import { projectSchema, type Project, type Entry } from '../types/editor';
import { newProject, pageNodes, download } from '../utils/projects';
import { generateId } from '../utils/elementPresets';
import { Button, Logo, TextDialog, Status } from './common/UI';
import type { Translate } from '../context/useEditor';
import { Thumbnail } from './canvas/CanvasNode';

export function Dashboard({
  store,
  t,
  notify,
  settings,
}: {
  store: Store;
  t: Translate;
  notify: (m: string) => void;
  settings: React.ReactNode;
}) {
  const {
    data: { entries },
    modify,
    add,
  } = store;
  const ask = useConfirm();
  const [filter, choose] = useState('all'),
    [query, search] = useState(''),
    [sort, order] = useState('updated');
  const [dialog, set] = useState<{ title: string; value?: string; submit: (s: string) => void }>();
  const file = useRef<HTMLInputElement>(null);
  const trash = filter === 'trash';
  const groups = [
    ['all', t('All projects', 'Все проекты'), LayoutGrid],
    ['recent', t('Recent', 'Недавние'), Clock],
    ['star', t('Favorites', 'Избранное'), Star],
    ['trash', t('Trash', 'Корзина'), Trash2],
  ] as const;
  const folders = [...new Set(entries.filter((e) => !e.trashed && e.folder).map((e) => e.folder))];
  const list = entries
    .filter(
      (e) =>
        e.trashed === trash &&
        (filter !== 'star' || e.favorite) &&
        (!filter.startsWith('/') || filter.slice(1) === e.folder) &&
        e.project.name.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      filter === 'recent'
        ? b.opened - a.opened
        : sort === 'updated'
          ? b.updated - a.updated
          : a.project.name.localeCompare(b.project.name),
    );
  function copy(p: Project) {
    add({ ...p, id: generateId(), name: p.name + ' (2)' });
  }
  function card(item: Entry) {
    const { project: p, favorite, folder } = item,
      id = p.id;
    const home = p.pages.find((q) => q.id === p.home)!;
    return (
      <article className="projectCard" key={id}>
        <div
          className="thumb"
          style={colorVariables(p) as React.CSSProperties}
          onClick={() => !trash && store.open(p)}
        >
          <Thumbnail nodes={pageNodes(p, home)} />
        </div>
        <div className="line">
          <Button disabled={trash} onClick={() => store.open(p)}>
            <strong>{p.name}</strong>
          </Button>
          <Button title={t('Favorite', 'В избранное')} onClick={() => modify(id, { favorite: !favorite })}>
            <Star fill={favorite ? 'orange' : 'none'} />
          </Button>
        </div>
        <small>
          {folder} · {new Date(item.updated).toLocaleString()}
        </small>
        <div className="row">
          {trash ? (
            <Button onClick={() => modify(id, { trashed: false })}>
              <RotateCcw />
              {t('Restore', 'Вернуть')}
            </Button>
          ) : (
            <>
              <Button
                title={t('Rename', 'Переименовать')}
                onClick={() =>
                  set({
                    title: t('Project name', 'Имя проекта'),
                    value: p.name,
                    submit: (name) => modify(id, { project: { ...p, name } }),
                  })
                }
              >
                <Pencil />
              </Button>
              <Button title={t('Duplicate', 'Дублировать')} onClick={() => copy(p)}>
                <Copy />
              </Button>
              <Button
                title={t('Move to folder', 'Переместить в папку')}
                onClick={() =>
                  set({
                    title: t('Folder name (/ to clear)', 'Имя папки (/ для сброса)'),
                    value: folder,
                    submit: (v) => {
                      modify(id, { folder: v === '/' ? '' : v });
                      choose('all');
                    },
                  })
                }
              >
                <Folder />
              </Button>
            </>
          )}
          <Button title={t('Export JSON', 'Экспорт JSON')} onClick={() => download(p)}>
            <Download />
          </Button>
          <Button
            title={t('Delete', 'Удалить')}
            onClick={async () => {
              if (!trash) modify(id, { trashed: true });
              else if (
                await ask({
                  title: t('Delete project permanently?', 'Удалить проект навсегда?'),
                  detail: t(
                    'The project “' + p.name + '” and its snapshots will be lost.',
                    'Проект «' + p.name + '» и его снимки будут удалены без возможности восстановления.',
                  ),
                  action: t('Delete forever', 'Удалить навсегда'),
                  danger: true,
                })
              )
                store.purge(id);
            }}
          >
            <Trash2 />
          </Button>
        </div>
      </article>
    );
  }
  return (
    <div className="dashboard">
      <header className="bar">
        <Logo />
        <b>PKDesigner</b> <small className="editorVersion">v{version}</small>
        <div className="spacer" />
        <Status {...store} t={t} />
        {settings}
      </header>
      <aside>
        {groups.map(([id, label, Icon]) => (
          <Button key={id} className={filter === id ? 'active' : ''} onClick={() => choose(id)}>
            <Icon />
            {label}
          </Button>
        ))}
        {folders.map((f) => (
          <Button key={f} className={filter === '/' + f ? 'active' : ''} onClick={() => choose('/' + f)}>
            <Folder />
            {f}
          </Button>
        ))}
      </aside>
      <main>
        <div className="line">
          <h1>{groups.find((g) => g[0] === filter)?.[1] ?? filter.slice(1)}</h1>
          <div className="row">
            <input
              hidden
              type="file"
              accept=".json"
              ref={file}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f)
                  try {
                    const p = projectSchema.parse(JSON.parse(await f.text()));
                    add({ ...p, id: generateId() });
                  } catch {
                    notify(t('Invalid project or unsupported version', 'Неверный проект или версия'));
                  }
              }}
            />
            <Button onClick={() => file.current?.click()}>
              <FileUp />
              {t('Import JSON', 'Импорт JSON')}
            </Button>
            <Button
              className="primary"
              onClick={() =>
                set({
                  title: t('New project', 'Новый проект'),
                  submit: (name) => add(newProject(name, t('Home', 'Главная'))),
                })
              }
            >
              <Plus />
              {t('New project', 'Новый проект')}
            </Button>
          </div>
        </div>
        <div className="row">
          <Search />
          <input
            placeholder={t('Search projects', 'Поиск проектов')}
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {filter !== 'recent' && (
            <Choice
              aria-label={t('Project order', 'Сортировка проектов')}
              value={sort}
              onChange={(next) => order(next)}
            >
              <option value="updated">{t('Last edited', 'По дате')}</option>
              <option value="name">{t('Name', 'По имени')}</option>
            </Choice>
          )}
        </div>
        <div className="cards">{(filter === 'recent' ? list.slice(0, 8) : list).map(card)}</div>
        {!list.length && t('No projects here', 'Здесь нет проектов')}
      </main>
      {dialog && <TextDialog {...dialog} t={t} close={() => set(undefined)} />}
    </div>
  );
}
