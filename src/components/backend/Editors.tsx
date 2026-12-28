import { calendarEvent } from '../../export/calendar.js';
import { Choice } from '../common/Choice';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Modal } from '../common/UI';
import { useEditor } from '../../context/useEditor';
import {
  admin,
  fieldTypes,
  fieldLabels,
  parseValue,
  type Connection,
  type Row,
  type Field,
  type Table,
} from '../../utils/backend';

function EditForm({
  title,
  children,
  close,
  submit,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  submit: (data: FormData) => Promise<void>;
}) {
  const { t } = useEditor();
  const [busy, setBusy] = useState(false),
    [error, fail] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const missing = e.currentTarget.querySelector<HTMLButtonElement>(
      '.pk-choice[aria-required="true"][value=""]',
    );
    if (missing) {
      missing.focus();
      fail(
        t('Fill in the required field', 'Заполните обязательное поле') +
          ' · ' +
          missing.getAttribute('aria-label'),
      );
      return;
    }
    setBusy(true);
    fail('');
    try {
      await submit(new FormData(e.currentTarget));
      close();
    } catch (err) {
      fail((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal
      title={title}
      close={() => {
        if (!busy) close();
      }}
    >
      <form className="fields" autoComplete="off" onSubmit={save}>
        {children}
        {error && (
          <p role="alert" className="danger">
            {error}
          </p>
        )}
        <div className="row editFooter">
          <Button onClick={close} disabled={busy}>
            {t('Cancel', 'Отмена')}
          </Button>
          <button className="btn primary" disabled={busy}>
            {t('Save', 'Сохранить')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function ValueInput({
  field,
  name,
  value,
  required = false,
}: {
  field: Field;
  name: string;
  value: string;
  required?: boolean;
}) {
  const { t } = useEditor();
  if (field.type === 'boolean')
    return (
      <Choice aria-label={name} name={name} required={required} defaultValue={value}>
        <option value="">—</option>
        <option value="true">{t('true', 'Да')}</option>
        <option value="false">{t('false', 'Нет')}</option>
      </Choice>
    );
  const type = field.type === 'integer' ? 'number' : field.type;
  return (
    <input
      name={name}
      aria-label={name}
      required={required}
      type={type === 'date' ? 'text' : type}
      {...(type === 'date'
        ? {
            'data-pk-date': '',
            placeholder: 'YYYY-MM-DD',
            onClick: calendarEvent,
            onKeyDown: calendarEvent,
            pattern: '[0-9]{4}-[0-9]{2}-[0-9]{2}',
          }
        : {})}
      step={type === 'number' && field.type === 'number' ? 'any' : undefined}
      defaultValue={value}
      maxLength={10000}
    />
  );
}
type Props = { auth: Connection; close: () => void; refresh: (name: string) => void };
export function SchemaEditor({ auth, table, close, refresh }: { table?: Table } & Props) {
  const { t } = useEditor();
  const [fields, setFields] = useState(() =>
    (table?.fields ?? [{ name: '', type: 'text', required: true, unique: false }]).map((f, i) => ({
      ...f,
      id: i,
    })),
  );
  function update(i: number, values: Partial<Field>) {
    setFields(fields.map((f, j) => (i === j ? { ...f, ...values } : f)));
  }
  return (
    <EditForm
      title={table ? t('Edit schema', 'Изменить схему') : t('Create table', 'Создать таблицу')}
      close={close}
      submit={async (form) => {
        const name = String(form.get('table'));
        const columns = fields.map((f, i) => {
          const value = parseValue(f.type, String(form.get('default-' + i)));
          return {
            name: f.name,
            type: f.type,
            required: f.required,
            unique: f.unique,
            default: value ?? undefined,
          };
        });
        await admin(auth, '/tables' + (table ? '/' + table.name : ''), table ? 'PATCH' : 'POST', {
          name,
          fields: columns,
        });
        refresh(name);
      }}
    >
      <label>
        {t('Table name', 'Имя таблицы')}
        <input
          required
          autoFocus
          name="table"
          placeholder="products"
          pattern="[a-z][a-z0-9_]{0,47}"
          defaultValue={table?.name}
        />
      </label>
      <small>
        {t(
          'Lowercase Latin letters, digits and underscores. Integer id is automatic.',
          'Строчные латинские буквы, цифры и _. Поле id добавляется автоматически.',
        )}
      </small>
      <div className="columnHead">
        <span>{t('Column', 'Колонка')}</span>
        <span>{t('Type', 'Тип')}</span>
        <span>{t('Default', 'Значение')}</span>
      </div>
      {fields.map((f, i) => {
        const fixed = !!table?.count && f.id < table.fields.length;
        return (
          <div key={f.id} className="columnEdit">
            <div className="columnHead">
              <input
                aria-label={t('Column ', 'Колонка ') + (i + 1)}
                required
                pattern="[a-z][a-z0-9_]{0,47}"
                placeholder="title"
                value={f.name}
                disabled={fixed}
                onChange={(e) => update(i, { name: e.target.value })}
              />
              <Choice
                aria-label={t('Type ', 'Тип ') + (i + 1)}
                disabled={fixed}
                value={f.type}
                onChange={(next) => update(i, { type: next as Field['type'], default: undefined })}
              >
                {fieldTypes.map((type) => (
                  <option key={type} value={type}>
                    {t(type, fieldLabels[type])}
                  </option>
                ))}
              </Choice>
              <ValueInput key={f.type} name={'default-' + i} field={f} value={String(f.default ?? '')} />
              <Button
                title={t('Remove column', 'Удалить колонку')}
                disabled={fixed || fields.length === 1}
                onClick={() => setFields(fields.filter((g) => g !== f))}
              >
                <Trash2 />
              </Button>
            </div>
            <div className="row">
              {(['required', 'unique'] as const).map((k) => (
                <label key={k} className="row">
                  <input
                    type="checkbox"
                    checked={f[k]}
                    onChange={(e) => update(i, { [k]: e.target.checked })}
                  />
                  {k === 'required' ? t('Required', 'Обязательное') : t('Unique', 'Уникальное')}
                </label>
              ))}
            </div>
          </div>
        );
      })}
      <Button
        className="active"
        disabled={fields.length >= 40}
        onClick={() =>
          setFields([
            ...fields,
            {
              id: Math.max(...fields.map((f) => f.id)) + 1,
              name: '',
              type: 'text',
              required: false,
              unique: false,
            },
          ])
        }
      >
        <Plus />
        {t('Add column', 'Добавить колонку')}
      </Button>
      {!!table?.count && (
        <small>
          {t(
            'Existing columns are protected while the table has records.',
            'Имена и типы колонок защищены, пока в таблице есть данные.',
          )}
        </small>
      )}
    </EditForm>
  );
}
export function RowEditor({ auth, table, row, close, refresh }: Props & { table: Table; row?: Row }) {
  const { t } = useEditor();
  return (
    <EditForm
      title={row ? t('Edit record', 'Изменить запись') : t('New record', 'Новая запись')}
      close={close}
      submit={async (form) => {
        const data = Object.fromEntries(
          table.fields.map((f) => [f.name, parseValue(f.type, String(form.get(f.name)))]),
        );
        await admin(auth, '/data/' + table.name + (row ? '/' + row.id : ''), row ? 'PUT' : 'POST', data);
        refresh(table.name);
      }}
    >
      {table.fields.map((f) => (
        <label key={f.name}>
          {f.name}
          {f.required ? ' *' : ''} · {t(f.type, fieldLabels[f.type])}
          <ValueInput
            field={f}
            name={f.name}
            required={f.required}
            value={String((row ? row[f.name] : f.default) ?? '')}
          />
        </label>
      ))}
    </EditForm>
  );
}
