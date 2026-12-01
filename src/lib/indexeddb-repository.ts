import { openDB } from "./db";
import { storable } from "./storage-serializer";

export type SortDirection = "asc" | "desc";

export type Repository<T extends { id: string }> = {
  /** Load a single item by its id. */
  get(id: string): Promise<T | null>;
  /** Insert or update an item. */
  put(item: T): Promise<void>;
  /** Load all items in store insertion order. */
  getAll(): Promise<T[]>;
  /** Load all items via an index, optionally reversed. */
  getAllFromIndex(indexName: string, direction?: SortDirection): Promise<T[]>;
  /** Delete an item by its id. */
  delete(id: string): Promise<void>;
  /** Clear every item in the store. */
  clear(): Promise<void>;
};

/**
 * Creates a generic IndexedDB repository for items with a string `id` keyPath.
 *
 * All writes are serialised through the shared storage serializer so callers
 * do not need to strip Svelte 5 Proxy wrappers themselves.
 */
export function createIndexedDBRepository<T extends { id: string }>(
  storeName: string,
): Repository<T> {
  async function withReadStore<U>(
    fn: (store: IDBObjectStore) => IDBRequest<U>,
  ): Promise<U> {
    const db = await openDB();
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const request = fn(store);
    return new Promise((resolve, reject) => {
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  }

  async function withWriteStore(
    fn: (store: IDBObjectStore) => IDBRequest,
  ): Promise<void> {
    const db = await openDB();
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    fn(store);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error ?? new Error("Transaction aborted"));
      };
    });
  }

  return {
    get: async (id) => {
      const result = await withReadStore((store) => store.get(id));
      return (result as T) ?? null;
    },

    put: (item) => withWriteStore((store) => store.put(storable(item))),

    getAll: () => withReadStore((store) => store.getAll()) as Promise<T[]>,

    getAllFromIndex: async (indexName, direction = "asc") => {
      const items = (await withReadStore((store) =>
        store.index(indexName).getAll(),
      )) as T[];
      return direction === "desc" ? [...items].reverse() : items;
    },

    delete: (id) => withWriteStore((store) => store.delete(id)),

    clear: () => withWriteStore((store) => store.clear()),
  };
}
