// تخزين محلي بسيط: IndexedDB مع بديل localStorage
const DB_NAME = 'alhaleem';
const STORE = 'kv';
let dbPromise = null;

function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) return reject(new Error('no-idb'));
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
    return dbPromise;
}

function lsGet(key) {
    try {
        const raw = localStorage.getItem('alhaleem:' + key);
        return raw ? JSON.parse(raw) : undefined;
    } catch (e) {
        return undefined;
    }
}

function lsSet(key, value) {
    try {
        localStorage.setItem('alhaleem:' + key, JSON.stringify(value));
    } catch (e) {}
}

export async function get(key, fallback) {
    try {
        const db = await openDB();
        const value = await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readonly');
            const req = tx.objectStore(STORE).get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        if (value === undefined) return fallback;
        return value;
    } catch (e) {
        const value = lsGet(key);
        return value === undefined ? fallback : value;
    }
}

export async function set(key, value) {
    try {
        const db = await openDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put(value, key);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch (e) {
        lsSet(key, value);
    }
}

export async function clearAll() {
    try {
        const db = await openDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch (e) {}
    try {
        Object.keys(localStorage)
            .filter((k) => k.startsWith('alhaleem:'))
            .forEach((k) => localStorage.removeItem(k));
    } catch (e) {}
}
