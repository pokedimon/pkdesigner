import { useEffect, useState } from 'react';
import { Database, Link2Off } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import { type Binding, type ElementNode, isContainer } from '../../types/editor';
import { locked, pathTo } from '../../utils/treeUtils';
import { admin, connection, type Site, type Field, type Table } from '../../utils/backend';
import { ELEMENT_PRESETS } from '../../utils/elementPresets';
import { Button, Section } from '../common/UI';

function input(field: Field): Binding {
  return { kind: 'input', field: field.name, type: field.type, required: field.required };
}
function template(table: Table, form: boolean, submit: string): ElementNode[] {
  const fields = table.fields.map((f) => {
    const node = ELEMENT_PRESETS[form ? 10 : 6].createNode();
    node.name = f.name;
    if (form) {
      node.attributes.placeholder = f.name + (f.required ? ' *' : '');
      node.binding = input(f);
    } else {
      node.binding = { kind: 'field', field: f.name };
      node.textContent = '{{ ' + f.name + ' }}';
    }
    return node;
  });
  if (form) fields.push({ ...ELEMENT_PRESETS[8].createNode(), textContent: submit });
  return fields;
}
export function DataPanel() {
  const m = useEditor(),
    n = m.selected!,
    t = m.t,
    b = n.binding;
  const auth = connection(m.project.id);
  const [site, set] = useState<Site>(),
    [error, fail] = useState('');
  const [choice, choose] = useState(b && 'table' in b ? b.table : '');
  const [mode, select] = useState(b?.kind === 'form' ? 'form' : 'list');
  const projectId = m.project.id;
  useEffect(() => {
    const credentials = connection(projectId);
    if (!credentials) return;
    const ctrl = new AbortController();
    admin<Site>(credentials, '', 'GET', undefined, ctrl.signal)
      .then((result) => {
        if (!ctrl.signal.aborted) set(result);
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) fail(e.message);
      });
    return () => ctrl.abort();
  }, [projectId]);
  if (locked(m.nodes, n.id))
    return <p className="hint">{t('Unlock this layer first', 'Снимите блокировку слоя')}</p>;
  const scope = pathTo(m.nodes, n.id)
    .slice(0, -1)
    .reverse()
    .find((a) => a.binding?.kind === 'list' || a.binding?.kind === 'form')?.binding;
  const parent = scope?.kind === 'list' || scope?.kind === 'form' ? scope : null;
  const table =
    site?.tables.find((x) => x.name === (parent?.table ?? choice)) ??
    (!choice && !parent ? site?.tables[0] : undefined);
  const container = isContainer(n);
  const control = n.tag === 'input' || n.tag === 'textarea';
  const names = table ? ['id', ...table.fields.map((f) => f.name)] : [];
  const write = (container && mode === 'form') || parent?.kind === 'form';
  function bind(binding?: Binding) {
    m.update(n.id, { binding });
  }
  function connect(table: Table) {
    const form = mode === 'form';
    const binding: Binding = form
      ? { kind: 'form', table: table.name }
      : { kind: 'list', table: table.name, limit: 10 };
    if (!n.children?.length) {
      m.update(n.id, {
        binding,
        children: template(table, form, t('Submit', 'Отправить')),
        styles: { ...n.styles, display: 'flex', flexDirection: 'column', gap: '12px' },
      });
    } else bind(binding);
  }
  return (
    <Section name={t('Site data', 'Данные сайта')} open>
      {b && (
        <Button
          onClick={() => {
            choose('');
            bind();
          }}
        >
          <Link2Off />
          {t('Remove binding', 'Убрать привязку')}
        </Button>
      )}
      {!auth || site?.tables.length === 0 ? (
        <p>{t('Create a table in Backend first.', 'Сначала создайте таблицу в разделе «Бэкенд».')}</p>
      ) : error ? (
        <p className="danger">{error}</p>
      ) : !site ? (
        t('Loading…', 'Загрузка…')
      ) : (
        <>
          {parent ? (
            <div className="row">
              <Database />
              {parent.table}
            </div>
          ) : (
            <label>
              {t('Table', 'Таблица')}
              <select
                aria-label={t('Source table', 'Таблица данных')}
                value={table?.name ?? ''}
                onChange={(e) => choose(e.target.value)}
              >
                {!table && <option value="">—</option>}
                {site.tables.map((x) => (
                  <option key={x.name}>{x.name}</option>
                ))}
              </select>
            </label>
          )}
          {!table ? (
            <p className="danger">{t('Source table not found', 'Таблица не найдена')}</p>
          ) : (
            <>
              {container ? (
                parent ? (
                  <p>
                    {t(
                      'Select a child text, image or input to bind a column.',
                      'Выберите текст, изображение или поле внутри блока для привязки колонки.',
                    )}
                  </p>
                ) : (
                  <>
                    <select
                      aria-label={t('Binding type', 'Тип привязки')}
                      value={mode}
                      onChange={(e) => select(e.target.value)}
                    >
                      <option value="list">
                        {t('Repeat for each record', 'Повторять для каждой записи')}
                      </option>
                      <option value="form">{t('Submit a form', 'Отправлять форму')}</option>
                    </select>
                    {b?.kind === 'list' && mode === 'list' && (
                      <label>
                        {t('Record limit', 'Лимит записей')}
                        <input
                          type="number"
                          min={1}
                          max={100}
                          defaultValue={b.limit}
                          onBlur={(e) => {
                            const limit = Math.min(100, Math.max(1, Math.floor(+e.target.value)));
                            e.target.value = String(limit);
                            bind({ ...b, limit });
                          }}
                        />
                      </label>
                    )}
                    <small>
                      {!n.children?.length
                        ? t(
                            'This empty container will be filled with editable layers.',
                            'В пустой контейнер добавятся редактируемые слои.',
                          )
                        : mode === 'form'
                          ? t(
                              'Map inputs in Data. A button without a page link submits the form.',
                              'Привяжите поля во вкладке «Данные». Кнопка без перехода отправит форму.',
                            )
                          : t(
                              'Map text or images inside this block to columns in Data.',
                              'Привяжите текст и изображения внутри блока к колонкам через «Данные».',
                            )}
                    </small>
                    {(mode !== b?.kind || !('table' in b) || table.name !== b.table) && (
                      <Button className="primary" onClick={() => connect(table)}>
                        {mode === 'form'
                          ? t('Bind form', 'Привязать форму')
                          : t('Bind list', 'Привязать список')}
                      </Button>
                    )}
                  </>
                )
              ) : control ? (
                parent?.kind === 'form' ? (
                  <label>
                    {t('Submit to column', 'Записывать в колонку')}
                    <select
                      aria-label={t('Form column', 'Поле формы')}
                      value={b?.kind === 'input' ? b.field : ''}
                      onChange={(e) => {
                        const field = table.fields.find((f) => f.name === e.target.value);
                        bind(field ? input(field) : undefined);
                      }}
                    >
                      <option value="">—</option>
                      {table.fields.map((f) => (
                        <option key={f.name}>{f.name}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <small>
                    {t(
                      'First bind a parent container as a form.',
                      'Сначала привяжите родительский контейнер как форму.',
                    )}
                  </small>
                )
              ) : parent?.kind === 'form' ? (
                <small>
                  {t(
                    'Use a button without a page link to submit.',
                    'Добавьте кнопку без перехода для отправки.',
                  )}
                </small>
              ) : (
                <>
                  <label>
                    {n.tag === 'img'
                      ? t('Image URL', 'Адрес изображения')
                      : t('Text column', 'Колонка текста')}
                    <select
                      aria-label={t('Source column', 'Поле данных')}
                      value={
                        b?.kind === 'field' || (b?.kind === 'record' && b.table === table.name) ? b.field : ''
                      }
                      onChange={(e) => {
                        const field = e.target.value;
                        bind(
                          !field
                            ? undefined
                            : parent
                              ? { kind: 'field', field }
                              : { kind: 'record', table: table.name, field },
                        );
                      }}
                    >
                      <option value="">—</option>
                      {names.map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                    </select>
                  </label>
                  {!parent && b?.kind === 'record' && b.table === table.name && (
                    <label>
                      {t('Record ID (blank = latest)', 'ID записи (пусто = последняя)')}
                      <input
                        type="number"
                        min={1}
                        value={b.id ?? ''}
                        onChange={(e) => {
                          const id = Number(e.target.value);
                          if (!id || (Number.isSafeInteger(id) && id > 0))
                            bind({ ...b, id: id || undefined });
                        }}
                      />
                    </label>
                  )}
                </>
              )}
              {(!site.enabled || !(write ? table.writable : table.readable)) && (
                <small className="danger">
                  {t('Enable public access in Backend → API', 'Разрешите публичный доступ в Бэкенд → API')} ·{' '}
                  {write ? 'POST' : 'GET'}
                </small>
              )}
              <small>
                {t(
                  'Live data appears in Preview. Form submissions create real records.',
                  'Данные видны в предпросмотре. Отправка формы создаёт настоящую запись.',
                )}
              </small>
            </>
          )}
        </>
      )}
    </Section>
  );
}
