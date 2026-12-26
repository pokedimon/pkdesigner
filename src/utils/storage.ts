import { openDB } from 'idb';
import type { Workspace } from '../types/editor.ts';
import { starter } from './initialElements.ts';
import { entry } from './projects.ts';

const db = openDB('pkdesigner', 1, {
  upgrade(db) {
    db.createObjectStore('workspace');
  },
});
let revision = 0;
let loaded: Workspace | undefined;
export async function load(): Promise<Workspace> {
  const data = await (await db).get('workspace', 'v1');
  if (data) {
    revision = data.revision;
    loaded = data.workspace;
    return data.workspace;
  }
  const project = starter();
  return { entries: [entry(project)], current: project.id, pageId: project.home };
}
// IndexedDB serializes these read/write transactions across tabs.
export async function save(workspace: Workspace) {
  if (workspace === loaded) return;
  const tx = (await db).transaction('workspace', 'readwrite');
  const current = await tx.store.get('v1');
  if ((current?.revision ?? 0) !== revision) throw new Error('conflict');
  await tx.store.put({ workspace, revision: revision + 1 }, 'v1');
  await tx.done;
  loaded = workspace;
  revision++;
}
