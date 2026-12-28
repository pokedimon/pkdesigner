import { calendarEvent } from './calendar.js';
import { Fragment, useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react';
import { watchRows, sendForm } from './visitor.js';

type Row = Record<string, string | number | boolean | null> & { id: number };
type Source = { site?: string; table: string };
const ru = () => document.documentElement.lang === 'ru';

export function LiveData({
  site,
  table,
  query,
  controls = '',
  children,
}: Source & { query: string; controls?: string; children: (row: Row) => ReactNode }) {
  const [rows, set] = useState<Row[]>(),
    [error, fail] = useState('');
  const toolbar = useRef<HTMLDivElement>(null),
    pager = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      watchRows({
        site,
        table,
        query,
        controls,
        toolbar: toolbar.current,
        pager: pager.current,
        render(result: Row[]) {
          fail('');
          set(result);
        },
        fail,
      }),
    [site, query, table, controls],
  );
  return (
    <>
      {(controls.includes('search') || controls.includes('order')) && (
        <div ref={toolbar} className="pk-list-tools" />
      )}
      {error ? (
        <span role="alert">{error}</span>
      ) : !rows ? (
        <span>{ru() ? 'Загрузка…' : 'Loading…'}</span>
      ) : !rows.length ? (
        <span role="status">{ru() ? 'Нет записей' : 'No records'}</span>
      ) : (
        rows.map((row) => <Fragment key={row.id}>{children(row)}</Fragment>)
      )}
      {controls.includes('page') && <div ref={pager} className="pk-list-pages" />}
    </>
  );
}

export function LiveForm({ site, table, children }: Source & { children: ReactNode }) {
  const [busy, send] = useState(false),
    [error, fail] = useState(''),
    [success, done] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    done(false);
    fail('');
    send(true);
    try {
      await sendForm(site, table, e.currentTarget);
      done(true);
    } catch (err) {
      fail((err as Error).message);
    } finally {
      send(false);
    }
  }
  return (
    <form
      noValidate
      onKeyDownCapture={calendarEvent}
      onClickCapture={calendarEvent}
      style={{ display: 'contents' }}
      onSubmit={submit}
      aria-busy={busy}
    >
      {children}
      {error && <span role="alert">{error}</span>}
      {success && <span role="status">{ru() ? 'Отправлено' : 'Submitted'}</span>}
      {busy && <span role="status">{ru() ? 'Отправка…' : 'Sending…'}</span>}
    </form>
  );
}
