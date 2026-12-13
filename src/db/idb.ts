/** Tiny promise wrapper around IndexedDB with an in-memory fallback. */
export const STORES = ['people', 'jobs', 'holidays', 'kv'] as const;
export type StoreName = (typeof STORES)[number];
type Row = { id: string };

let dbPromise: Promise<IDBDatabase> | null = null;
let memory: Record<StoreName, Map<string, Row>> | null = null;
export const isMemoryOnly = () => memory !== null;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('age-calculator', 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      req.result.onversionchange = () => { req.result.close(); dbPromise = null; };
      req.result.onclose = () => { dbPromise = null; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Database is blocked by another tab'));
  });
  return dbPromise;
}

export async function init(): Promise<void> {
  try {
    await open();
  } catch {
    memory = { people: new Map(), jobs: new Map(), holidays: new Map(), kv: new Map() };
  }
}

function attempt(stores: StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => void): Promise<void> {
  return open().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    tx.oncomplete = () => resolve();
    tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Storage transaction failed'));
    work(tx);
  }));
}

/** iOS can drop the connection while the app is in the background: reopen once. */
function run(stores: StoreName[], mode: IDBTransactionMode, work: (tx: IDBTransaction) => void): Promise<void> {
  return attempt(stores, mode, work).catch((err: DOMException) => {
    if (err?.name !== 'InvalidStateError' && err?.name !== 'UnknownError') throw err;
    dbPromise = null;
    return attempt(stores, mode, work);
  });
}

export async function getAll<T extends Row>(store: StoreName): Promise<T[]> {
  if (memory) return [...memory[store].values()] as T[];
  let req!: IDBRequest;
  await run([store], 'readonly', (tx) => { req = tx.objectStore(store).getAll(); });
  return req.result as T[];
}

export async function put(store: StoreName, row: Row): Promise<void> {
  if (memory) { memory[store].set(row.id, row); return; }
  await run([store], 'readwrite', (tx) => { tx.objectStore(store).put(row); });
}

export async function remove(store: StoreName, id: string): Promise<void> {
  if (memory) { memory[store].delete(id); return; }
  await run([store], 'readwrite', (tx) => { tx.objectStore(store).delete(id); });
}

/** Replaces the contents of several stores atomically: all or nothing. */
export async function replaceAll(data: Partial<Record<StoreName, Row[]>>): Promise<void> {
  const names = Object.keys(data) as StoreName[];
  if (memory) {
    for (const n of names) memory[n] = new Map(data[n]!.map((r) => [r.id, r]));
    return;
  }
  await run(names, 'readwrite', (tx) => {
    for (const n of names) {
      const store = tx.objectStore(n);
      store.clear();
      for (const row of data[n]!) store.put(row);
    }
  });
}
