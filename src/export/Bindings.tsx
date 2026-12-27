import { Fragment, useEffect, useState, type ReactNode, type FormEvent } from 'react';
import { readRows, sendForm } from './visitor.js';

type Row = Record<string, string | number | boolean | null> & { id: number };
type Source = { site?: string; table: string };
const ru = () => document.documentElement.lang === 'ru';

export function LiveData({
  site,
  table,
  query,
  children,
}: Source & { query: string; children: (row: Row) => ReactNode }) {
  const [rows, set] = useState<Row[]>(),
    [error, fail] = useState('');
  useEffect(() => {
    let controller: AbortController;
    function load() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      readRows(site, table, query, signal)
        .then((result) => {
          if (!signal.aborted) {
            fail('');
            set(result);
          }
        })
        .catch((err) => {
          if (!signal.aborted) fail(err.message);
        });
    }
    load();
    function refresh(e: Event) {
      if ((e as CustomEvent).detail === table) load();
    }
    window.addEventListener('pk:submitted', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('pk:submitted', refresh);
    };
  }, [site, query, table]);
  if (!site || error)
    return <span role="alert">{!site && ru() ? 'Бэкенд отключён' : error || 'Backend disconnected'}</span>;
  if (!rows) return <span>{ru() ? 'Загрузка…' : 'Loading…'}</span>;
  if (!rows.length) return <span>{ru() ? 'Нет записей' : 'No records'}</span>;
  return (
    <>
      {rows.map((row) => (
        <Fragment key={row.id}>{children(row)}</Fragment>
      ))}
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
    <form style={{ display: 'contents' }} onSubmit={submit} aria-busy={busy}>
      {children}
      {error && <span role="alert">{error}</span>}
      {success && <span role="status">{ru() ? 'Отправлено' : 'Submitted'}</span>}
      {busy && <span role="status">{ru() ? 'Отправка…' : 'Sending…'}</span>}
    </form>
  );
}
