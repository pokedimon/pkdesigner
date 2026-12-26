import { useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { useEditor } from '../../context/useEditor';
import type { Binding } from '../../types/editor';
import { connection, dataPath, request, parseValue, type PageData, type Row } from '../../utils/backend';

export function LiveData({
  binding,
  children,
}: {
  binding: Extract<Binding, { kind: 'record' | 'list' }>;
  children: (row: Row) => ReactNode;
}) {
  const { t, project } = useEditor();
  const site = connection(project.id)?.id;
  const [rows, set] = useState<Row[]>(),
    [error, fail] = useState('');
  const id = binding.kind === 'record' ? binding.id : undefined;
  const limit = binding.kind === 'list' ? binding.limit : 1;
  const path = site ? dataPath(site, binding.table) + (id ? '/' + id : '?limit=' + limit) : '';
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const load = () =>
      request<PageData | Row>(path, 'GET', undefined, undefined, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted) {
            fail('');
            set(id ? [result as Row] : (result as PageData).items);
          }
        })
        .catch((err) => {
          if (!controller.signal.aborted) fail(err.message);
        });
    load();
    function refresh(e: Event) {
      if ((e as CustomEvent).detail === binding.table) load();
    }
    window.addEventListener('pk:submitted', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('pk:submitted', refresh);
    };
  }, [path, id, binding.table]);
  if (!site || error)
    return <span role="alert">{error || t('Backend disconnected', 'Бэкенд отключён')}</span>;
  if (!rows) return <span>{t('Loading…', 'Загрузка…')}</span>;
  if (!rows.length) return <span>{t('No records', 'Нет записей')}</span>;
  return <>{rows.map(children)}</>;
}
export function LiveForm({ table, children }: { table: string; children: ReactNode }) {
  const { t, project } = useEditor();
  const [busy, send] = useState(false),
    [error, fail] = useState(''),
    [success, done] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const auth = connection(project.id);
    done(false);
    fail('');
    send(true);
    try {
      if (!auth) throw Error(t('Backend disconnected', 'Бэкенд отключён'));
      const values: Record<string, unknown> = {};
      for (const input of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-column]')) {
        const key = input.dataset.column!;
        if (input.disabled) continue;
        if (Object.hasOwn(values, key)) throw Error(t('Duplicate column: ', 'Повтор колонки: ') + key);
        if (input.value !== '')
          values[key] = parseValue(
            input.dataset.kind as Extract<Binding, { kind: 'input' }>['type'],
            input.value,
          );
      }
      if (!Object.keys(values).length)
        throw Error(t('Fill in at least one linked field', 'Заполните хотя бы одно связанное поле'));
      await request(dataPath(auth.id, table), 'POST', values);
      form.reset();
      done(true);
      window.dispatchEvent(new CustomEvent('pk:submitted', { detail: table }));
    } catch (err) {
      fail((err as Error).message);
    } finally {
      send(false);
    }
  }
  return (
    <form style={{ display: 'contents' }} onSubmit={submit} aria-busy={busy}>
      {children}
      {error && <span role="alert">{error}</span>}
      {success && <span role="status">{t('Submitted', 'Отправлено')}</span>}
      {busy && <span role="status">{t('Sending…', 'Отправка…')}</span>}
    </form>
  );
}
