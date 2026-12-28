import { useConfirm } from '../../context/confirmation';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Braces,
  ChevronRight,
  CloudOff,
  Database,
  KeyRound,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
} from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { admin, connection, remember, request, type Connection, type Site } from '../../utils/backend';
import { Button, Logo, Modal } from '../common/UI';
import { SchemaEditor } from './Editors';
import { TableView } from './TableView';
import '../../css/backend.css';

export default function Backend({ close }: { close: () => void }) {
  const { t, project } = useEditor();
  const ask = useConfirm();
  const [auth, setAuth] = useState(() => connection(project.id));
  const [site, setSite] = useState<Site>();
  const [error, setError] = useState('');
  const [visible, reveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, reload] = useState(0);
  const [selected, select] = useState('');
  const [dialog, show] = useState<'new' | 'connection' | 'restore' | null>(null);
  const [tab, setTab] = useState<'rows' | 'schema' | 'api'>('rows');
  const table = site?.tables.find((x) => x.name === selected) ?? site?.tables[0];
  function refresh(name?: string) {
    if (name) select(name);
    setError('');
    reload((v) => v + 1);
  }
  useEffect(() => {
    if (!auth) return;
    const ctrl = new AbortController();
    admin<Site>(auth, '', 'GET', undefined, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted) setSite(result);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) setError(e.message);
      });
    return () => ctrl.abort();
  }, [auth, revision]);
  async function perform(fn: () => Promise<void>) {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function attach(next: Connection | null) {
    remember(project.id, next);
    reveal(false);
    setSite(undefined);
    setAuth(next);
    show(null);
    select('');
    setTab('rows');
    setError('');
  }
  function create() {
    perform(async () => {
      const result = await request<Connection>('/api/sites', 'POST');
      attach(result);
    });
  }
  const dismissed = () => {
    show(null);
    reveal(false);
  };
  return (
    <div className="backend">
      <header className="bar">
        <Logo />
        <Button onClick={close}>
          <ArrowLeft />
          {t('Editor', 'Редактор')}
        </Button>
        <i />
        <strong>{project.name}</strong>
        <ChevronRight size={14} />
        <b>{t('Backend', 'Бэкенд')}</b>
        <div className="spacer" />
        {auth && (
          <>
            {site && (
              <>
                <span className={'health ' + (site.enabled ? '' : 'paused')}>
                  {site.enabled ? t('API online', 'API активен') : t('API paused', 'API на паузе')}
                </span>
                <Button
                  disabled={busy}
                  onClick={() =>
                    perform(async () => {
                      await admin(auth, '', 'PATCH', { enabled: !site.enabled });
                      refresh();
                    })
                  }
                >
                  {site.enabled ? <Pause /> : <Play />}
                  {site.enabled ? t('Pause API', 'Остановить API') : t('Resume API', 'Запустить API')}
                </Button>
              </>
            )}
            <Button title={t('Refresh', 'Обновить')} onClick={() => refresh()}>
              <RefreshCw />
            </Button>
            <Button title={t('Connection', 'Подключение')} onClick={() => show('connection')}>
              <KeyRound />
            </Button>
          </>
        )}
      </header>
      {error && dialog !== 'restore' && (
        <div className="apiError" role="alert">
          <CloudOff />
          {error}
          <Button onClick={() => refresh()}>{t('Retry', 'Повторить')}</Button>
        </div>
      )}
      {!auth ? (
        <div className="intro">
          <span className="dbIcon">
            <Database size={30} />
          </span>
          <h1>{t('Create a site backend', 'Создайте бэкенд сайта')}</h1>
          <p>
            {t(
              'Run your own tables and JSON API on Flask. Data stays in a local SQLite database. New tables are private.',
              'Создавайте таблицы и JSON API на Flask. Данные хранятся в локальной базе SQLite. Новые таблицы закрыты для посетителей.',
            )}
          </p>
          <Button className="primary" disabled={busy} onClick={create}>
            <Plus />
            {t('Create backend', 'Создать бэкенд')}
          </Button>
          <Button
            onClick={() => {
              setError('');
              show('restore');
            }}
          >
            {t('Connect existing backend', 'Подключить существующий бэкенд')}
          </Button>
        </div>
      ) : !site ? (
        !error && (
          <div className="intro">
            <LoaderCircle />
            {t('Connecting…', 'Подключение…')}
          </div>
        )
      ) : (
        <div className="dbBody">
          <aside>
            <div className="line">
              <strong>{t('Tables', 'Таблицы')}</strong>
              <Button title={t('New table', 'Новая таблица')} className="active" onClick={() => show('new')}>
                <Plus />
              </Button>
            </div>
            {site.tables.map((x) => (
              <Button
                key={x.name}
                className={x === table ? 'active' : ''}
                onClick={() => {
                  select(x.name);
                  setTab('rows');
                }}
              >
                <Table2 />
                <span>{x.name}</span>
                <small>{x.count}</small>
              </Button>
            ))}
            <div className="spacer" />
            <small>Flask · SQLite</small>
          </aside>
          <main>
            {table ? (
              <TableView key={table.name} {...{ auth, table, refresh, tab, setTab, revision, site }} />
            ) : (
              <div className="intro">
                <span className="dbIcon">
                  <Table2 />
                </span>
                <h2>{t('Add your first table', 'Добавьте первую таблицу')}</h2>
                <p>
                  {t(
                    'Define columns for products, articles or form submissions. Each table gets its own API.',
                    'Опишите поля товаров, статей или заявок с сайта. Каждая таблица получит свой API.',
                  )}
                </p>
                <Button className="primary" onClick={() => show('new')}>
                  <Plus />
                  {t('Create table', 'Создать таблицу')}
                </Button>
              </div>
            )}
          </main>
        </div>
      )}
      {dialog === 'new' && auth && (
        <SchemaEditor
          auth={auth}
          close={dismissed}
          refresh={(name) => {
            setTab('rows');
            refresh(name);
          }}
        />
      )}
      {dialog === 'connection' && auth && (
        <Modal title={t('Connection', 'Подключение')} close={dismissed}>
          <small>
            {t(
              'Keep this private. Save a copy before clearing browser storage. Project JSON excludes both the key and database.',
              'Сохраните данные доступа перед очисткой браузера. JSON проекта не содержит ключа и базы данных. Никому не передавайте ключ.',
            )}
          </small>
          <label>
            {t('Site ID', 'ID сайта')}
            <input readOnly value={auth.id} onFocus={(e) => e.target.select()} />
          </label>
          <label>
            {t('Management key', 'Ключ управления')}
            <input
              type={visible ? 'text' : 'password'}
              readOnly
              value={auth.key}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <Button onClick={() => reveal(!visible)}>
            {visible ? t('Hide key', 'Скрыть ключ') : t('Show key', 'Показать ключ')}
          </Button>
          <Button
            onClick={async () => {
              if (
                await ask({
                  title: t('Disconnect backend?', 'Отключить бэкенд?'),
                  detail: t(
                    'Save the site ID and management key before disconnecting. You will need both to reconnect.',
                    'Сохраните ID сайта и ключ управления. Они понадобятся для повторного подключения.',
                  ),
                  action: t('Disconnect', 'Отключить'),
                })
              )
                attach(null);
            }}
          >
            <Braces />
            {t('Disconnect', 'Отключить')}
          </Button>
          {site && (
            <Button
              className="danger"
              disabled={busy}
              onClick={async () => {
                if (
                  await ask({
                    title: t('Delete backend?', 'Удалить бэкенд?'),
                    detail: t(
                      'All tables and records for “' +
                        project.name +
                        '” will be permanently deleted. Connected sites will lose access.',
                      'Все таблицы и записи бэкенда проекта «' +
                        project.name +
                        '» будут удалены навсегда. Подключённые сайты потеряют доступ.',
                    ),
                    action: t('Delete backend', 'Удалить бэкенд'),
                    danger: true,
                  })
                ) {
                  show(null);
                  perform(async () => {
                    await admin(auth, '', 'DELETE');
                    attach(null);
                  });
                }
              }}
            >
              <Trash2 />
              {t('Delete backend', 'Удалить бэкенд')}
            </Button>
          )}
        </Modal>
      )}
      {dialog === 'restore' && (
        <Modal title={t('Connect existing backend', 'Подключить бэкенд')} close={dismissed}>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const next = { id: String(form.get('id')).trim(), key: String(form.get('key')).trim() };
              perform(async () => {
                await admin(next);
                attach(next);
              });
            }}
          >
            <label>
              {t('Site ID', 'ID сайта')}
              <input required name="id" pattern="[a-f0-9]{32}" />
            </label>
            <label>
              {t('Management key', 'Ключ управления')}
              <input required type="password" name="key" autoComplete="off" />
            </label>
            {error && (
              <p role="alert" className="danger">
                {error}
              </p>
            )}
            <button className="btn primary" disabled={busy}>
              {t('Connect', 'Подключить')}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
