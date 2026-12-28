import { ListFilter, ArrowDownWideNarrow, SlidersHorizontal } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import type { Table } from '../../utils/backend';
import type { ListBinding } from '../../utils/listSource';
import './listSettings.css';

export function ListSettings({ binding: b, table }: { binding: ListBinding; table: Table }) {
  const { t, selected, update } = useEditor();
  const names = ['id', ...table.fields.map((f) => f.name)];
  const filter = b.filter;
  const typeOf = (name: string) =>
    name === 'id' ? 'integer' : table.fields.find((f) => f.name === name)?.type;
  const type = filter && typeOf(filter.field);
  const apply = (changes: Partial<ListBinding>, key?: string) =>
    update(selected!.id, { binding: { ...b, ...changes } }, key);
  const options = names.map((name) => <option key={name}>{name}</option>);
  const invalid =
    !!filter &&
    (!filter.value.trim() ||
      (type === 'number' && !Number.isFinite(Number(filter.value))) ||
      (type === 'integer' && (!/^-?\d+$/.test(filter.value) || !Number.isSafeInteger(Number(filter.value)))));
  return (
    <div className="listSettings">
      <strong>
        <ArrowDownWideNarrow />
        {t('Records', 'Записи')}
      </strong>
      <div className="listSort">
        <label>
          {t('Sort column', 'Колонка')}
          <select value={b.sort ?? 'id'} onChange={(e) => apply({ sort: e.target.value })}>
            {options}
          </select>
        </label>
        <label>
          {t('Sort order', 'Порядок')}
          <select
            value={b.order ?? 'desc'}
            onChange={(e) => apply({ order: e.target.value as 'asc' | 'desc' })}
          >
            <option value="asc">{t('Ascending', 'По возрастанию')}</option>
            <option value="desc">{t('Descending', 'По убыванию')}</option>
          </select>
        </label>
      </div>
      <label className="listLimit">
        {b.paginate ? t('Records per page', 'Записей на странице') : t('Record limit', 'Лимит записей')}
        <input
          type="number"
          min={1}
          max={100}
          key={b.limit}
          defaultValue={b.limit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const limit = Math.min(100, Math.max(1, Math.floor(+e.target.value)));
            e.target.value = String(limit);
            if (limit !== b.limit) apply({ limit });
          }}
        />
      </label>
      <strong>
        <ListFilter />
        {t('Filter', 'Фильтр')}
      </strong>
      <label>
        {t('Filter column', 'Колонка фильтра')}
        <select
          value={filter?.field ?? ''}
          onChange={(e) => {
            const field = e.target.value;
            apply({
              filter: field ? { field, value: typeOf(field) === 'boolean' ? 'true' : '' } : undefined,
            });
          }}
        >
          <option value="">{t('All records', 'Все записи')}</option>
          {options}
        </select>
      </label>
      {filter && (
        <>
          <label>
            {t('Equals', 'Равно')}
            {type === 'boolean' ? (
              <select
                value={filter.value}
                onChange={(e) => apply({ filter: { ...filter, value: e.target.value } })}
              >
                <option value="true">{t('Yes', 'Да')}</option>
                <option value="false">{t('No', 'Нет')}</option>
              </select>
            ) : (
              <input
                key={filter.field}
                type={type === 'date' ? 'date' : type === 'email' ? 'email' : 'text'}
                maxLength={512}
                inputMode={type === 'integer' ? 'numeric' : type === 'number' ? 'decimal' : undefined}
                value={filter.value}
                onChange={(e) =>
                  apply(
                    {
                      filter: {
                        ...filter,
                        value: type === 'number' ? e.target.value.replace(',', '.') : e.target.value,
                      },
                    },
                    'filter:' + filter.field,
                  )
                }
              />
            )}
          </label>
          {invalid && (
            <small className="danger">
              {t('Enter a valid filter value.', 'Введите корректное значение фильтра.')}
            </small>
          )}
          <small>
            {t(
              'This only filters the view. Anyone with public GET can still read the entire table.',
              'Фильтр влияет только на отображение. При открытом GET доступна вся таблица.',
            )}
          </small>
        </>
      )}
      {((b.sort && !names.includes(b.sort)) || (filter && !type)) && (
        <small className="danger">
          {t('Missing column. Choose another one.', 'Колонка отсутствует. Выберите другую.')}
        </small>
      )}
      <strong>
        <SlidersHorizontal />
        {t('Visitor controls', 'Для посетителей')}
      </strong>
      {(['searchable', 'sortable', 'paginate'] as const).map((key, i) => (
        <label className="row" key={key}>
          <input
            type="checkbox"
            checked={!!b[key]}
            onChange={(e) => apply({ [key]: e.target.checked || undefined })}
          />
          {
            [
              t('Search records', 'Поиск по записям'),
              t('Change sort direction', 'Смена порядка сортировки'),
              t('Pagination', 'Переключение страниц'),
            ][i]
          }
        </label>
      ))}
    </div>
  );
}
