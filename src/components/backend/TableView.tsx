import { useConfirm } from '../../context/confirmation';
import { Choice } from '../common/Choice';
import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Braces,
  ChevronLeft,
  ChevronRight,
  Columns3,
  LockKeyhole,
  Pencil,
  Play,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import {
  admin,
  fieldLabels,
  dataPath,
  type Connection,
  type Table,
  type Row,
  type PageData,
  type Site,
} from '../../utils/backend';
import { Button } from '../common/UI';
import { SchemaEditor, RowEditor } from './Editors';
type Tab = 'rows' | 'schema' | 'api';
type Props = {
  auth: Connection;
  table: Table;
  site: Site;
  tab: Tab;
  setTab: (t: Tab) => void;
  revision: number;
  refresh: (name?: string) => void;
};
const limit = 15;
export function TableView(props: Props) {
  const ask = useConfirm();
  const { auth, table, tab, setTab, refresh, revision } = props;
  const { t } = useEditor();
  const [dialog, show] = useState<'schema' | 'new' | Row>();
  const [error, fail] = useState('');
  const [data, setData] = useState<PageData>();
  const [offset, setOffset] = useState(0),
    [search, query] = useState('');
  const [sort, order] = useState({ sort: 'id', order: 'desc' });
  const params = new URLSearchParams({ q: search, limit: String(limit), offset: String(offset), ...sort });
  const path = '/data/' + table.name + '?' + params;
  useEffect(() => {
    if (tab !== 'rows') return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        admin<PageData>(auth, path, 'GET', undefined, controller.signal)
          .then((d) => {
            if (controller.signal.aborted) return;
            setData(d);
            fail('');
            if (!d.items.length && offset) setOffset(0);
          })
          .catch((err) => {
            if (!controller.signal.aborted) {
              fail(err.message);
              setData(undefined);
            }
          }),
      120,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [auth, path, revision, tab, offset]);
  const close = () => show(undefined);
  async function erase(row?: Row) {
    if (
      !(await ask({
        title: row ? t('Delete record?', 'Удалить запись?') : t('Delete table?', 'Удалить таблицу?'),
        detail: row
          ? t(
              'Record #' + row.id + ' in “' + table.name + '” will be permanently deleted.',
              'Запись №' + row.id + ' из таблицы «' + table.name + '» будет удалена навсегда.',
            )
          : t(
              'The table “' + table.name + '” and all its records will be permanently deleted.',
              'Таблица «' + table.name + '» и все её записи будут удалены навсегда.',
            ),
        action: row ? t('Delete record', 'Удалить запись') : t('Delete table', 'Удалить таблицу'),
        danger: true,
      }))
    )
      return;
    try {
      await admin(auth, row ? '/data/' + table.name + '/' + row.id : '/tables/' + table.name, 'DELETE');
      refresh();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      <div className="line">
        <h1>{table.name}</h1>
        <div className="row">
          <Button onClick={() => show('schema')}>
            <Columns3 />
            {t('Edit schema', 'Изменить схему')}
          </Button>
          <Button title={t('Delete table', 'Удалить таблицу')} onClick={() => erase()}>
            <Trash2 />
          </Button>
        </div>
      </div>
      <div className="tabs">
        {(
          [
            ['rows', t('Records', 'Записи'), Table2],
            ['schema', t('Schema', 'Структура'), Columns3],
            ['api', 'API', Braces],
          ] as const
        ).map(([id, name, Icon]) => (
          <Button
            key={id}
            className={id === tab ? 'under' : ''}
            onClick={() => {
              fail('');
              setTab(id);
            }}
          >
            <Icon />
            {name}
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="apiError">
          {error}
        </p>
      )}
      {tab === 'rows' ? (
        <>
          <div className="line toolbar">
            <label className="search">
              <Search />
              <input
                placeholder={t('Search records', 'Поиск записей')}
                value={search}
                onChange={(e) => {
                  query(e.target.value);
                  setOffset(0);
                }}
              />
            </label>
            <Button className="primary" onClick={() => show('new')}>
              <Plus />
              {t('New record', 'Новая запись')}
            </Button>
          </div>
          <div className="dataGrid">
            <table>
              <thead>
                <tr>
                  {['id', ...table.fields.map((f) => f.name)].map((k) => (
                    <th key={k}>
                      <button
                        className="row"
                        onClick={() => {
                          setOffset(0);
                          order({ sort: k, order: sort.sort === k && sort.order === 'asc' ? 'desc' : 'asc' });
                        }}
                      >
                        {k}
                        {sort.sort === k && (sort.order === 'asc' ? <ArrowUp /> : <ArrowDown />)}
                      </button>
                    </th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {data?.items.map((r) => (
                  <tr key={r.id}>
                    {['id', ...table.fields.map((f) => f.name)].map((k) => (
                      <td key={k} data-tip={String(r[k])}>
                        {r[k] === null ? <small>NULL</small> : String(r[k])}
                      </td>
                    ))}
                    <td>
                      <div className="row">
                        <Button title={t('Edit record', 'Изменить запись')} onClick={() => show(r)}>
                          <Pencil />
                        </Button>
                        <Button title={t('Delete record', 'Удалить запись')} onClick={() => erase(r)}>
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data?.total === 0 && <div className="noData">{t('No matching records', 'Записей нет')}</div>}
          </div>
          <div className="line toolbar">
            <small>
              {data?.total ?? table.count} {t('records', 'записей')}
            </small>
            <div className="row">
              <Button disabled={!offset} onClick={() => setOffset(offset - limit)}>
                <ChevronLeft />
              </Button>
              {offset / limit + 1}
              <Button
                disabled={offset + limit >= (data?.total ?? 0)}
                onClick={() => setOffset(offset + limit)}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
        </>
      ) : tab === 'schema' ? (
        <div className="dataGrid">
          <table>
            <thead>
              <tr>
                {[
                  t('Column', 'Колонка'),
                  t('Type', 'Тип'),
                  t('Required', 'Обязательное'),
                  t('Unique', 'Уникальное'),
                  t('Default', 'Значение'),
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>id</td>
                <td>{t('integer', fieldLabels.integer)}</td>
                <td>✓</td>
                <td>✓</td>
                <td>{t('Auto', 'Авто')}</td>
              </tr>
              {table.fields.map((f) => (
                <tr key={f.name}>
                  <td>{f.name}</td>
                  <td>{t(f.type, fieldLabels[f.type])}</td>
                  <td>{f.required ? '✓' : '—'}</td>
                  <td>{f.unique ? '✓' : '—'}</td>
                  <td>{String(f.default ?? '—')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Api {...props} />
      )}
      {dialog === 'schema' ? (
        <SchemaEditor
          {...{ table, auth, close }}
          refresh={(name) => {
            order({ sort: 'id', order: 'desc' });
            refresh(name);
          }}
        />
      ) : (
        dialog && (
          <RowEditor
            {...{ table, auth, close }}
            row={dialog === 'new' ? undefined : dialog}
            refresh={(name) => {
              if (dialog === 'new') {
                query('');
                setOffset(0);
                order({ sort: 'id', order: 'desc' });
              }
              refresh(name);
            }}
          />
        )
      )}
    </>
  );
}
function Api({ auth, site, table, refresh }: Props) {
  const ask = useConfirm();
  const { t } = useEditor();
  const [method, choose] = useState('GET');
  const [id, setId] = useState('');
  const [body, edit] = useState(() =>
    JSON.stringify(
      Object.fromEntries(
        table.fields.map((f) => [
          f.name,
          f.default ??
            {
              number: 0,
              integer: 0,
              boolean: false,
              date: '2026-01-01',
              text: '',
              email: 'name@example.com',
            }[f.type],
        ]),
      ),
      null,
      2,
    ),
  );
  const [result, display] = useState('');
  const [busy, set] = useState(false);
  const path = dataPath(auth.id, table.name) + (method !== 'POST' && id ? '/' + encodeURIComponent(id) : '');
  async function grant(key: 'readable' | 'writable') {
    if (
      !table[key] &&
      !(await ask({
        title:
          key === 'readable'
            ? t('Allow public reading?', 'Разрешить публичное чтение?')
            : t('Allow public submissions?', 'Разрешить приём записей?'),
        detail:
          key === 'readable'
            ? t(
                'Anyone with the URL can read every column and record in “' +
                  table.name +
                  '”, including filtered records.',
                'По ссылке будут доступны все колонки и записи таблицы «' +
                  table.name +
                  '», включая скрытые фильтрами.',
              )
            : t(
                'Anyone with the URL can add records to “' + table.name + '”.',
                'Любой человек со ссылкой сможет добавлять записи в таблицу «' + table.name + '».',
              ),
        action: key === 'readable' ? t('Allow GET', 'Разрешить GET') : t('Allow POST', 'Разрешить POST'),
      }))
    )
      return;
    set(true);
    try {
      await admin(auth, '/tables/' + table.name, 'PATCH', { [key]: !table[key] });
      refresh();
    } catch (e) {
      display((e as Error).message);
    } finally {
      set(false);
    }
  }
  async function run() {
    if (
      method !== 'GET' &&
      !(await ask({
        title: t('Send request?', 'Отправить запрос?'),
        detail: t(
          'This POST request will create a real record in “' + table.name + '”.',
          'Запрос POST создаст настоящую запись в таблице «' + table.name + '».',
        ),
        action: t('Send POST', 'Отправить POST'),
      }))
    )
      return;
    set(true);
    try {
      const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        redirect: 'error',
        body: method === 'GET' ? undefined : JSON.stringify(JSON.parse(body)),
      });
      display(res.status + ' ' + res.statusText + '\n' + JSON.stringify(await res.json(), null, 2));
      if (res.ok && method === 'POST') refresh();
    } catch (e) {
      display((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="apiPanel">
      <h2 className="row">
        <LockKeyhole />
        {t('Public access', 'Публичный доступ')}
      </h2>
      <p>
        {t(
          'Turn on only what visitors need. Editing and deletion always require the management key.',
          'Включайте только нужные посетителям операции. Изменение и удаление требуют ключа управления.',
        )}
      </p>
      {(['readable', 'writable'] as const).map((k) => (
        <label key={k} className="row">
          <input type="checkbox" disabled={busy} checked={table[k]} onChange={() => grant(k)} />
          {k === 'readable'
            ? t('GET · Read all records', 'GET · Чтение всех записей')
            : t('POST · Submit records', 'POST · Приём записей')}
        </label>
      ))}
      {!site.enabled && <p className="danger">{t('API paused', 'API на паузе')}</p>}
      <h2>{t('Test as visitor', 'Проверить от имени посетителя')}</h2>
      <div className="row">
        <Choice
          aria-label={t('Request method', 'Метод запроса')}
          value={method}
          onChange={(next) => {
            choose(next);
            display('');
          }}
        >
          <option>GET</option>
          <option>POST</option>
        </Choice>
        {method === 'GET' && (
          <input
            aria-label={t('Record ID', 'ID записи')}
            type="number"
            min="1"
            placeholder="id"
            value={id}
            onChange={(e) => setId(e.target.value)}
          />
        )}
        <Button
          className="primary"
          disabled={busy || (!!id && method === 'GET' && !/^[1-9]\d*$/.test(id))}
          onClick={run}
        >
          <Play />
          {t('Send', 'Отправить')}
        </Button>
      </div>
      <code>{path}</code>
      {method === 'POST' && (
        <textarea rows={7} aria-label="JSON" value={body} onChange={(e) => edit(e.target.value)} />
      )}
      {result && <pre>{result}</pre>}
    </div>
  );
}
