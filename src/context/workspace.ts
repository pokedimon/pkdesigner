import { useEffect, useState, useRef } from 'react';
import type { Workspace, Project, Entry } from '../types/editor.ts';
import { save } from '../utils/storage.ts';
import { entry } from '../utils/projects.ts';

type Session = { data: Workspace; past: Project[]; future: Project[]; key?: string; time?: number };
function session(data: Workspace): Session {
  return { data, past: [], future: [] };
}
function replace(data: Workspace, id: string, updates: Partial<Entry>) {
  return { ...data, entries: data.entries.map((e) => (e.project.id === id ? { ...e, ...updates } : e)) };
}
function active(s: Session) {
  return s.data.entries.find((e) => e.project.id === s.data.current)!;
}
function changed(s: Session, project: Project, time: number) {
  const item = active(s);
  // Keep periodic recovery points alongside explicit snapshots.
  const versions =
    time - (item.versions[0]?.time ?? item.updated) > 300000 || !item.versions.length
      ? [{ project: item.project, time }, ...item.versions].slice(0, 20)
      : item.versions;
  const data = replace(s.data, project.id, { project, updated: time, versions });
  return { ...data, pageId: project.pages.some((q) => q.id === data.pageId) ? data.pageId : project.home };
}
export function useWorkspace(initial: Workspace) {
  const [state, set] = useState(() => session(initial));
  const { data, past, future } = state;
  const [saved, setSaved] = useState<Workspace | null>(null);
  const [error, setError] = useState('');
  const [retry, forceSave] = useState(0);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let alive = true;
    queue.current = queue.current
      .then(() => (alive ? save(data) : undefined))
      .then(() => {
        if (alive) {
          setError('');
          setSaved(data);
        }
      })
      .catch((e) => {
        if (alive) setError(e.message === 'conflict' ? 'conflict' : 'error');
      });
    return () => {
      alive = false;
    };
  }, [data, retry]);
  useEffect(() => {
    if (saved === data && !error) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [data, saved, error]);
  function edit(update: (p: Project) => Project, key?: string) {
    const time = Date.now();
    set((s) => {
      // A file read may finish after the user has left this project.
      if (!s.data.current || s.data.current !== data.current) return s;
      const project = active(s).project;
      const next = update(project);
      if (project === next) return s;
      const merge = key && key === s.key && time - (s.time ?? 0) < 750;
      return {
        data: changed(s, next, time),
        time,
        key,
        past: merge ? s.past : [...s.past, project].slice(-80),
        future: [],
      };
    });
  }
  function step(redo: boolean) {
    const time = Date.now();
    set((s) => {
      const target = (redo ? s.future : s.past).at(-1);
      if (!target) return s;
      const current = active(s).project;
      return {
        data: changed(s, target, time),
        past: redo ? [...s.past, current] : s.past.slice(0, -1),
        future: redo ? s.future.slice(0, -1) : [...s.future, current],
      };
    });
  }
  function open(project?: Project) {
    const opened = Date.now();
    set((s) =>
      session(
        project
          ? { ...replace(s.data, project.id, { opened }), current: project.id, pageId: project.home }
          : { ...s.data, current: null, pageId: null },
      ),
    );
  }
  function add(project: Project) {
    const item = entry(project);
    set((s) => session({ entries: [item, ...s.data.entries], current: project.id, pageId: project.home }));
  }
  function modify(id: string, updates: Partial<Entry>) {
    set((s) => ({ ...s, data: replace(s.data, id, updates) }));
  }
  function purge(id: string) {
    set((s) => session({ ...s.data, entries: s.data.entries.filter((e) => e.project.id !== id) }));
  }
  function snapshot() {
    const time = Date.now();
    set((s) => {
      const { project, versions } = active(s);
      return {
        ...s,
        data: replace(s.data, project.id, { versions: [{ time, project }, ...versions].slice(0, 20) }),
      };
    });
  }
  function navigate(pageId: string) {
    set((s) => ({ ...s, key: undefined, data: { ...s.data, pageId } }));
  }
  return {
    data,
    item: active(state),
    edit,
    undo: () => step(false),
    redo: () => step(true),
    canUndo: !!past.length,
    canRedo: !!future.length,
    open,
    add,
    modify,
    purge,
    snapshot,
    navigate,
    status: error || (saved === data ? 'saved' : 'saving'),
    save: () => forceSave((v) => v + 1),
  };
}
export type Store = ReturnType<typeof useWorkspace>;
