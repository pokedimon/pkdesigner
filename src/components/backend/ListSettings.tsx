import { Choice } from '../common/Choice';
import { ListFilter, ArrowDownWideNarrow, SlidersHorizontal, Plus, X } from 'lucide-react';
import { useEditor } from '../../context/useEditor';
import type { Table } from '../../utils/backend';
import { calendarEvent } from '../../export/calendar.js';
import { Button } from '../common/UI';
import { filterLimit, type Condition } from '../../types/editor';
import { combine, conditionsOf, type ListBinding } from '../../utils/listSource';
import './listSettings.css';

export function ListSettings({ binding: b, table }: { binding: ListBinding; table: Table }) {
  const { t, selected, update } = useEditor();
  const names = ['id', ...table.fields.map((f) => f.name)];
  const rules = conditionsOf(b);
  const typeOf = (name: string) =>
    name === 'id' ? 'integer' : table.fields.find((f) => f.name === name)?.type;
  const apply = (changes: Partial<ListBinding>, key?: string) =>
    update(selected!.id, { binding: { ...b, ...changes } }, key);
  const options = names.map((name) => <option key={name}>{name}</option>);
  const setRules = (next: Condition[], key?: string) => apply({ filter: combine(next) }, key);
  const initial = (field: string) => ({ field, value: typeOf(field) === 'boolean' ? 'true' : '' });
  const comparisons = {
    eq: t('Equals', 'Равно'),
    ne: t('Does not equal', 'Не равно'),
    contains: t('Contains', 'Содержит'),
    gte: t('At least', 'Не меньше'),
    lte: t('At most', 'Не больше'),
  };
  return (
    <div className="listSettings">
      <strong>
        <ArrowDownWideNarrow />
        {t('Records', 'Записи')}
      </strong>
      <div className="listSort">
        <label>
          {t('Sort column', 'Колонка')}
          <Choice value={b.sort ?? 'id'} onChange={(next) => apply({ sort: next })}>
            {options}
          </Choice>
        </label>
        <label>
          {t('Sort order', 'Порядок')}
          <Choice value={b.order ?? 'desc'} onChange={(next) => apply({ order: next as 'asc' | 'desc' })}>
            <option value="asc">{t('Ascending', 'По возрастанию')}</option>
            <option value="desc">{t('Descending', 'По убыванию')}</option>
          </Choice>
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
      {!rules.length && (
        <label>
          {t('Filter column', 'Колонка фильтра')}
          <Choice
            aria-label={t('Filter column', 'Колонка фильтра')}
            value=""
            onChange={(field) => setRules([initial(field)])}
          >
            <option value="">{t('All records', 'Все записи')}</option>
            {options}
          </Choice>
        </label>
      )}
      {rules.map((rule, i) => {
        const type = typeOf(rule.field);
        const op = rule.op ?? 'eq';
        const numeric = type === 'number' || type === 'integer';
        const operators: Array<keyof typeof comparisons> = ['eq', 'ne'];
        if (numeric || type === 'date') operators.push('gte', 'lte');
        if (type === 'text' || type === 'email') operators.push('contains');
        const invalid =
          !rule.value.trim() ||
          !operators.includes(op) ||
          (type === 'number' && !Number.isFinite(Number(rule.value))) ||
          (type === 'integer' && (!/^-?\d+$/.test(rule.value) || !Number.isSafeInteger(Number(rule.value))));
        const change = (next: Condition, key?: string) =>
          setRules(
            rules.map((r, j) => (i === j ? next : r)),
            key,
          );
        const remove = () => setRules(rules.filter((_, j) => j !== i));
        const suffix = i ? ' ' + (i + 1) : '';
        const valueLabel = i ? t('Filter value', 'Значение фильтра') + suffix : comparisons[op];
        return (
          <div key={i} className="listRule">
            <div className="ruleHead">
              <label>
                {i ? t('And', 'И') : t('Filter column', 'Колонка фильтра')}
                <Choice
                  aria-label={t('Filter column', 'Колонка фильтра') + suffix}
                  value={rule.field}
                  onChange={(field) => (field ? change(initial(field)) : remove())}
                >
                  {rules.length === 1 && <option value="">{t('All records', 'Все записи')}</option>}
                  {options}
                </Choice>
              </label>
              <Button title={t('Remove condition', 'Удалить условие') + ' ' + (i + 1)} onClick={remove}>
                <X size={15} />
              </Button>
            </div>
            <div className="rulePair">
              <Choice
                aria-label={t('Comparison', 'Сравнение') + suffix}
                value={op}
                onChange={(value) => change({ ...rule, op: value as Condition['op'] })}
              >
                {operators.map((key) => (
                  <option key={key} value={key}>
                    {comparisons[key]}
                  </option>
                ))}
              </Choice>
              {type === 'boolean' ? (
                <Choice
                  aria-label={valueLabel}
                  value={rule.value}
                  onChange={(value) => change({ ...rule, value })}
                >
                  <option value="true">{t('Yes', 'Да')}</option>
                  <option value="false">{t('No', 'Нет')}</option>
                </Choice>
              ) : (
                <input
                  key={rule.field}
                  aria-label={valueLabel}
                  placeholder={t('Value', 'Значение')}
                  type={type === 'email' && op !== 'contains' ? 'email' : 'text'}
                  {...(type === 'date'
                    ? {
                        'data-pk-date': '',
                        placeholder: 'YYYY-MM-DD',
                        onClick: calendarEvent,
                        onKeyDown: calendarEvent,
                      }
                    : {})}
                  maxLength={512}
                  inputMode={type === 'integer' ? 'numeric' : type === 'number' ? 'decimal' : undefined}
                  value={rule.value}
                  onChange={(e) =>
                    change(
                      {
                        ...rule,
                        value: type === 'number' ? e.target.value.replace(',', '.') : e.target.value,
                      },
                      'filter:' + i + ':' + rule.field,
                    )
                  }
                />
              )}
            </div>
            {invalid && (
              <small className="danger">
                {t('Enter a valid filter value.', 'Введите корректное значение фильтра.')}
              </small>
            )}
          </div>
        );
      })}
      {!!rules.length && (
        <>
          {rules.length < filterLimit && (
            <Button className="addRule" onClick={() => setRules([...rules, initial('id')])}>
              <Plus size={14} />
              {t('Add condition', 'Добавить условие')}
            </Button>
          )}
          <small>
            {t(
              'This only filters the view. Anyone with public GET can still read the entire table.',
              'Фильтр влияет только на отображение. При открытом GET доступна вся таблица.',
            )}
          </small>
        </>
      )}
      {((b.sort && !names.includes(b.sort)) || rules.some((rule) => !typeOf(rule.field))) && (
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
