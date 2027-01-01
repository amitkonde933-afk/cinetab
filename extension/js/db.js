// Lightweight IndexedDB storage engineered for 10,000+ bookmarks & custom wallpaper blobs
import { createSeedData } from './config.js';

const DB_NAME = 'cinetab_db';
const DB_VERSION = 1;

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('groups')) {
        const gs = db.createObjectStore('groups', { keyPath: 'id' });
        gs.createIndex('categoryId', 'categoryId', { unique: false });
      }
      if (!db.objectStoreNames.contains('bookmarks')) {
        const bs = db.createObjectStore('bookmarks', { keyPath: 'id' });
        bs.createIndex('groupId', 'groupId', { unique: false });
        bs.createIndex('categoryId', 'categoryId', { unique: false });
      }
      if (!db.objectStoreNames.contains('wallpapers')) {
        db.createObjectStore('wallpapers', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function reqPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function runSeedMigrations(db) {
  const migDone = await reqPromise(
    db.transaction('meta', 'readonly').objectStore('meta').get('mig_jiohotstar_v1')
  );
  if (migDone?.value) return;

  const tx = db.transaction(['groups', 'bookmarks', 'meta'], 'readwrite');
  const group = await reqPromise(tx.objectStore('groups').get('g-streaming'));
  if (group) {
    const existing = await reqPromise(
      tx.objectStore('bookmarks').index('groupId').getAll('g-streaming')
    );
    existing.sort((a, b) => a.order - b.order);
    const hasJioHotstar = existing.some((b) =>
      /hotstar\.com/i.test(b.url || '') || /jiohotstar/i.test(b.title || '')
    );
    if (!hasJioHotstar) {
      const disneyIdx = existing.findIndex((b) =>
        /disneyplus\.com/i.test(b.url || '') || /^disney\+$/i.test((b.title || '').trim())
      );
      const insertAt = disneyIdx >= 0 ? disneyIdx + 1 : existing.length;
      const newEntry = {
        id: 'b-jiohotstar',
        groupId: 'g-streaming',
        categoryId: group.categoryId,
        title: 'JioHotstar',
        url: 'https://www.hotstar.com',
        order: insertAt,
        createdAt: Date.now()
      };
      const updated = existing.map((b, i) => ({
        ...b,
        order: i >= insertAt ? i + 1 : i
      }));
      updated.push(newEntry);
      for (const b of updated) tx.objectStore('bookmarks').put(b);
    }
  }
  tx.objectStore('meta').put({ key: 'mig_jiohotstar_v1', value: true });
  await txDone(tx);
}

export async function ensureSeeded() {
  const db = await openDB();
  const seeded = await reqPromise(
    db.transaction('meta', 'readonly').objectStore('meta').get('seeded')
  );
  if (seeded?.value) {
    await runSeedMigrations(db);
    return false;
  }

  const { categories, groups, bookmarks } = createSeedData();
  const tx = db.transaction(['categories', 'groups', 'bookmarks', 'meta'], 'readwrite');
  categories.forEach((c) => tx.objectStore('categories').put(c));
  groups.forEach((g) => tx.objectStore('groups').put(g));
  bookmarks.forEach((b) => tx.objectStore('bookmarks').put(b));
  tx.objectStore('meta').put({ key: 'seeded', value: true });
  tx.objectStore('meta').put({ key: 'mig_jiohotstar_v1', value: true });
  await txDone(tx);
  return true;
}

export async function loadAllWorkspaceData() {
  const db = await openDB();
  const tx = db.transaction(['categories', 'groups', 'bookmarks', 'wallpapers'], 'readonly');
  const [categories, groups, bookmarks, wallpapers] = await Promise.all([
    reqPromise(tx.objectStore('categories').getAll()),
    reqPromise(tx.objectStore('groups').getAll()),
    reqPromise(tx.objectStore('bookmarks').getAll()),
    reqPromise(tx.objectStore('wallpapers').getAll())
  ]);
  categories.sort((a, b) => a.order - b.order);
  groups.sort((a, b) => a.order - b.order);
  bookmarks.sort((a, b) => a.order - b.order);
  return { categories, groups, bookmarks, wallpapers };
}

export async function putRecord(storeName, record) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(record);
  await txDone(tx);
}

export async function putMany(storeName, records) {
  if (!records.length) return;
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const r of records) store.put(r);
  await txDone(tx);
}

export async function deleteRecord(storeName, id) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(id);
  await txDone(tx);
}

export async function deleteCategoryCascade(categoryId) {
  const db = await openDB();
  const tx = db.transaction(['categories', 'groups', 'bookmarks'], 'readwrite');
  tx.objectStore('categories').delete(categoryId);

  const gKeys = await reqPromise(
    tx.objectStore('groups').index('categoryId').getAllKeys(categoryId)
  );
  for (const k of gKeys) tx.objectStore('groups').delete(k);

  const bKeys = await reqPromise(
    tx.objectStore('bookmarks').index('categoryId').getAllKeys(categoryId)
  );
  for (const k of bKeys) tx.objectStore('bookmarks').delete(k);

  await txDone(tx);
}

export async function deleteGroupCascade(groupId) {
  const db = await openDB();
  const tx = db.transaction(['groups', 'bookmarks'], 'readwrite');
  tx.objectStore('groups').delete(groupId);
  const bKeys = await reqPromise(
    tx.objectStore('bookmarks').index('groupId').getAllKeys(groupId)
  );
  for (const k of bKeys) tx.objectStore('bookmarks').delete(k);
  await txDone(tx);
}

export async function replaceAllData({ categories, groups, bookmarks, wallpapers }) {
  const db = await openDB();
  const stores = ['categories', 'groups', 'bookmarks', 'meta'];
  if (Array.isArray(wallpapers)) stores.push('wallpapers');
  const tx = db.transaction(stores, 'readwrite');
  tx.objectStore('categories').clear();
  tx.objectStore('groups').clear();
  tx.objectStore('bookmarks').clear();
  categories.forEach((c) => tx.objectStore('categories').put(c));
  groups.forEach((g) => tx.objectStore('groups').put(g));
  bookmarks.forEach((b) => tx.objectStore('bookmarks').put(b));
  if (Array.isArray(wallpapers)) {
    tx.objectStore('wallpapers').clear();
    wallpapers.forEach((w) => tx.objectStore('wallpapers').put(w));
  }
  tx.objectStore('meta').put({ key: 'seeded', value: true });
  await txDone(tx);
}

export async function resetWorkspaceToDefault() {
  const { categories, groups, bookmarks } = createSeedData();
  await replaceAllData({ categories, groups, bookmarks });
}

export async function wipeAllLocalData() {
  const db = await openDB();
  const tx = db.transaction(['categories', 'groups', 'bookmarks', 'wallpapers', 'meta'], 'readwrite');
  ['categories', 'groups', 'bookmarks', 'wallpapers', 'meta'].forEach((s) => tx.objectStore(s).clear());
  await txDone(tx);
}
