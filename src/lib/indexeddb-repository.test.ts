import { describe, it, expect, beforeEach, afterEach } from "vitest";
import "fake-indexeddb/auto";
import {
  openDB,
  DB_NAME,
  STORE_SESSIONS,
  STORE_TEMPLATES,
} from "./db";
import { createIndexedDBRepository } from "./indexeddb-repository";

type Item = {
  id: string;
  name: string;
  order: number;
  tags?: string[];
  nested?: { value: number };
};

describe("indexeddb-repository", () => {
  beforeEach(async () => {
    indexedDB.deleteDatabase(DB_NAME);
  });

  afterEach(() => {
    indexedDB.deleteDatabase(DB_NAME);
  });

  async function seedSessionStore() {
    const db = await openDB();
    const tx = db.transaction(STORE_SESSIONS, "readwrite");
    const store = tx.objectStore(STORE_SESSIONS);
    store.add({ id: "a", name: "Alpha", order: 1 });
    store.add({ id: "b", name: "Beta", order: 2 });
    store.add({ id: "c", name: "Charlie", order: 3 });
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    });
  }

  describe("sessions store", () => {
    it("gets an item by id", async () => {
      await seedSessionStore();
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      const item = await repo.get("b");
      expect(item).toEqual({ id: "b", name: "Beta", order: 2 });
    });

    it("returns null for a missing id", async () => {
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      const item = await repo.get("missing");
      expect(item).toBeNull();
    });

    it("puts a new item and retrieves it", async () => {
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      await repo.put({ id: "x", name: "X-ray", order: 99 });
      const item = await repo.get("x");
      expect(item).toEqual({ id: "x", name: "X-ray", order: 99 });
    });

    it("overwrites an existing item", async () => {
      await seedSessionStore();
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      await repo.put({ id: "a", name: "Alpha Updated", order: 10 });
      const item = await repo.get("a");
      expect(item?.name).toBe("Alpha Updated");
    });

    it("deletes an item", async () => {
      await seedSessionStore();
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      await repo.delete("b");
      const item = await repo.get("b");
      expect(item).toBeNull();
    });

    it("lists all items", async () => {
      await seedSessionStore();
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      const items = await repo.getAll();
      expect(items).toHaveLength(3);
      expect(items.map((i) => i.id)).toEqual(["a", "b", "c"]);
    });

    it("clears all items", async () => {
      await seedSessionStore();
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      await repo.clear();
      const items = await repo.getAll();
      expect(items).toEqual([]);
    });
  });

  describe("index reads", () => {
    it("returns items in ascending index order by default", async () => {
      const db = await openDB();
      const tx = db.transaction(STORE_TEMPLATES, "readwrite");
      const store = tx.objectStore(STORE_TEMPLATES);
      store.add({ id: "t1", name: "T1", order: 3, lastUsedAt: "2024-01-03T00:00:00Z" });
      store.add({ id: "t2", name: "T2", order: 1, lastUsedAt: "2024-01-01T00:00:00Z" });
      store.add({ id: "t3", name: "T3", order: 2, lastUsedAt: "2024-01-02T00:00:00Z" });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      });

      const repo = createIndexedDBRepository<Item>(STORE_TEMPLATES);
      const items = await repo.getAllFromIndex("lastUsedAt");
      expect(items.map((i) => i.id)).toEqual(["t2", "t3", "t1"]);
    });

    it("reverses items when direction is desc", async () => {
      const db = await openDB();
      const tx = db.transaction(STORE_TEMPLATES, "readwrite");
      const store = tx.objectStore(STORE_TEMPLATES);
      store.add({ id: "t1", name: "T1", order: 3, lastUsedAt: "2024-01-03T00:00:00Z" });
      store.add({ id: "t2", name: "T2", order: 1, lastUsedAt: "2024-01-01T00:00:00Z" });
      store.add({ id: "t3", name: "T3", order: 2, lastUsedAt: "2024-01-02T00:00:00Z" });
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      });

      const repo = createIndexedDBRepository<Item>(STORE_TEMPLATES);
      const items = await repo.getAllFromIndex("lastUsedAt", "desc");
      expect(items.map((i) => i.id)).toEqual(["t1", "t3", "t2"]);
    });
  });

  describe("serialization", () => {
    it("strips Proxy wrappers from the top-level object before writing", async () => {
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      const proxy = new Proxy(
        { id: "proxy", name: "Proxy Item", order: 1 },
        {},
      );
      await expect(repo.put(proxy as Item)).resolves.not.toThrow();
      const item = await repo.get("proxy");
      expect(item?.name).toBe("Proxy Item");
    });

    it("strips deep, nested Proxy wrappers (Svelte $state object graphs)", async () => {
      const repo = createIndexedDBRepository<Item>(STORE_SESSIONS);
      const plain: Item = {
        id: "deep-proxy",
        name: "Deep Proxy Item",
        order: 2,
        tags: ["a", "b"],
        nested: { value: 42 },
      };
      const proxy = new Proxy(
        {
          ...plain,
          tags: new Proxy(plain.tags!, {}),
          nested: new Proxy(plain.nested!, {}),
        },
        {},
      );

      await expect(repo.put(proxy)).resolves.not.toThrow();

      const item = await repo.get("deep-proxy");
      expect(item).toEqual(plain);
    });
  });
});
