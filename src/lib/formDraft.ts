// Unsaved form work kept in this browser (IndexedDB, since product images are too big for
// localStorage), so a reload or restart brings the form back where it was left.
// Every call fails quietly: autosave is a convenience, never a reason to block the form.

export interface FormDraft<T> {
  data: T;
  at: number;
  scrollY: number;
  // What the form started from. A draft is only brought back while that is unchanged, so an
  // old draft never undoes changes saved since (by another admin, another tab, or a fix).
  base?: string;
}

const DB = 'opc-form-drafts';
const STORE = 'drafts';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<R>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<R>): Promise<R | undefined> {
  try {
    const db = await open();
    return await new Promise<R>((resolve, reject) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).finally(() => db.close());
  } catch {
    return undefined;
  }
}

export const loadDraft = <T>(key: string) => run<FormDraft<T> | undefined>('readonly', (s) => s.get(key));
export const saveDraft = <T>(key: string, draft: FormDraft<T>) => run('readwrite', (s) => s.put(draft, key));
export const clearDraft = (key: string) => run('readwrite', (s) => s.delete(key));
