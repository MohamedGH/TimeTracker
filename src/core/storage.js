const DB_NAME = 'carnet-du-temps';
const STORE_NAME = 'kv';
const BEHAVIOR_STORE_NAME = 'behavior-events';
const DB_VERSION = 3;

let databasePromise = null;

export function resetDatabasePromise() {
  databasePromise = null;
}

export async function closeDatabase() {
  const current = databasePromise;
  resetDatabasePromise();
  if (!current) return;
  try {
    const db = await current;
    db?.close?.();
  } catch {
    // ignore close errors
  }
}

function isDatabaseClosedError(err) {
  return err?.name === 'InvalidStateError'
    || /closing|closed/i.test(String(err?.message || ''));
}

async function withDatabase(operation) {
  const db = await openDatabase();
  try {
    return await operation(db);
  } catch (err) {
    if (isDatabaseClosedError(err)) {
      resetDatabasePromise();
      const reopenedDb = await openDatabase();
      return await operation(reopenedDb);
    }
    throw err;
  }
}

export function openDatabase() {
  if (databasePromise) return databasePromise;

  const pending = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB indisponible dans ce navigateur.'));
      return;
    }

    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Impossible d’ouvrir IndexedDB.'));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(BEHAVIOR_STORE_NAME)) {
        const behaviorStore = db.createObjectStore(BEHAVIOR_STORE_NAME, { keyPath: 'id' });
        behaviorStore.createIndex('bySession', 'sessionId', { unique: false });
        behaviorStore.createIndex('byTimestamp', 'timestamp', { unique: false });
      }
    };

    request.onblocked = () => {
      reject(new Error('Ouverture d’IndexedDB bloquée par un autre onglet.'));
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        if (databasePromise === pending) resetDatabasePromise();
      };
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore close errors
        }
        if (databasePromise === pending) resetDatabasePromise();
      };
      resolve(db);
    };

    request.onerror = () => reject(request.error || new Error('Impossible d’ouvrir IndexedDB.'));
  }).catch((err) => {
    if (databasePromise === pending) {
      resetDatabasePromise();
    }
    throw err;
  });

  databasePromise = pending;
  return pending;
}

export async function getValue(key, fallback = null) {
  return withDatabase((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve(request.result ?? fallback);
    request.onerror = () => reject(request.error || new Error(`Lecture impossible: ${key}`));
    tx.onerror = () => reject(tx.error || new Error(`Transaction lecture impossible: ${key}`));
    tx.onabort = () => reject(tx.error || new Error(`Transaction lecture annulée: ${key}`));
  }));
}

export async function setValue(key, value) {
  return withDatabase((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(value, key);
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => reject(tx.error || new Error(`Écriture impossible: ${key}`));
    tx.onabort = () => reject(tx.error || new Error(`Écriture annulée: ${key}`));
  }));
}

export async function removeValue(key) {
  return withDatabase((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error(`Suppression impossible: ${key}`));
    tx.onabort = () => reject(tx.error || new Error(`Suppression annulée: ${key}`));
  }));
}

export async function clearAllData() {
  return withDatabase((db) => new Promise((resolve, reject) => {
    const storeNames = db.objectStoreNames.contains(BEHAVIOR_STORE_NAME)
      ? [STORE_NAME, BEHAVIOR_STORE_NAME]
      : [STORE_NAME];
    const tx = db.transaction(storeNames, 'readwrite');
    for (const storeName of storeNames) {
      tx.objectStore(storeName).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Impossible d’effacer toutes les données.'));
    tx.onabort = () => reject(tx.error || new Error('Effacement annulé.'));
  }));
}

export const STORAGE_KEYS = Object.freeze({
  entries: 'time-entries',
  activities: 'time-activities',
  categories: 'time-categories',
  tags: 'time-tags',
  milestones: 'time-milestones',
  activityTemplates: 'time-activity-templates',
  activeTemplateRun: 'time-active-template-run',
  // Legacy key kept readable for one-way migration.
  subcategories: 'time-subcategories',
  activeTimer: 'time-active-timer',
  pausedTimers: 'time-paused-timers',
  activeAsyncTimers: 'time-active-async-timers',
  timerUpdatedAt: 'time-active-timer-updated-at',
  geoTrackingEnabled: 'time-geo-tracking-enabled',
  appUsageConfig: 'time-app-usage-config',
  appUsageSession: 'time-app-usage-session',
  quickTilesConfig: 'time-quick-tiles-config',
  authSession: 'time-auth-session',
  syncMeta: 'time-sync-meta',
  syncTombstones: 'time-sync-tombstones',
  trash: 'time-trash',
  uiState: 'time-ui-state',
  suggestionFeedback: 'time-suggestion-feedback',
  schemaVersion: 'time-schema-version',
});

export const STORAGE_SCHEMA_VERSION = 2;

export async function loadCategoryData() {
  const [categories, legacySubcategories] = await Promise.all([
    getValue(STORAGE_KEYS.categories, []),
    getValue(STORAGE_KEYS.subcategories, []),
  ]);

  return {
    categories: Array.isArray(categories) ? categories : [],
    legacySubcategories: Array.isArray(legacySubcategories) ? legacySubcategories : [],
  };
}

export async function migrateCategoryStorage(migrate) {
  const current = await loadCategoryData();
  const migrated = migrate(current.categories, current.legacySubcategories);

  await setValue(STORAGE_KEYS.categories, migrated);
  await setValue(STORAGE_KEYS.schemaVersion, STORAGE_SCHEMA_VERSION);

  return migrated;
}

/**
 * Append-only store for behavior/semantic events (src/core/behavior).
 * Deliberately separate from the single-key `kv` store above: events are
 * inserted one at a time and queried by session/time range, never read or
 * replaced as a single blob.
 */
export async function appendBehaviorEvent(event) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BEHAVIOR_STORE_NAME, 'readwrite');
    tx.objectStore(BEHAVIOR_STORE_NAME).put(event);
    tx.oncomplete = () => resolve(event);
    tx.onerror = () => reject(tx.error || new Error('Écriture d’un événement comportemental impossible.'));
    tx.onabort = () => reject(tx.error || new Error('Écriture d’un événement comportemental annulée.'));
  });
}

export async function listBehaviorEvents({ sessionId = null, limit = null } = {}) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BEHAVIOR_STORE_NAME, 'readonly');
    const store = tx.objectStore(BEHAVIOR_STORE_NAME);
    const source = sessionId ? store.index('bySession').openCursor(IDBKeyRange.only(sessionId)) : store.openCursor();
    const results = [];
    source.onsuccess = () => {
      const cursor = source.result;
      if (cursor && (!limit || results.length < limit)) {
        results.push(cursor.value);
        cursor.continue();
      } else {
        resolve(results.sort((a, b) => a.timestamp - b.timestamp));
      }
    };
    source.onerror = () => reject(source.error || new Error('Lecture des événements comportementaux impossible.'));
    tx.onerror = () => reject(tx.error || new Error('Transaction lecture des événements impossible.'));
    tx.onabort = () => reject(tx.error || new Error('Transaction lecture des événements annulée.'));
  });
}

export async function countBehaviorEvents() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BEHAVIOR_STORE_NAME, 'readonly');
    const request = tx.objectStore(BEHAVIOR_STORE_NAME).count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Comptage des événements comportementaux impossible.'));
    tx.onerror = () => reject(tx.error || new Error('Transaction comptage des événements impossible.'));
    tx.onabort = () => reject(tx.error || new Error('Transaction comptage des événements annulée.'));
  });
}

/** Keeps only the most recent `maxEvents` behavior events (unbounded local growth guard). */
export async function pruneBehaviorEvents(maxEvents) {
  const db = await openDatabase();
  const total = await countBehaviorEvents();
  if (total <= maxEvents) return 0;

  const toDelete = total - maxEvents;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BEHAVIOR_STORE_NAME, 'readwrite');
    const index = tx.objectStore(BEHAVIOR_STORE_NAME).index('byTimestamp');
    const request = index.openCursor();
    let deleted = 0;
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor && deleted < toDelete) {
        cursor.delete();
        deleted += 1;
        cursor.continue();
      }
    };
    request.onerror = () => reject(request.error || new Error('Purge des événements comportementaux impossible.'));
    tx.oncomplete = () => resolve(deleted);
    tx.onerror = () => reject(tx.error || new Error('Purge des événements comportementaux impossible.'));
    tx.onabort = () => reject(tx.error || new Error('Purge des événements comportementaux annulée.'));
  });
}

export async function clearBehaviorEvents() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BEHAVIOR_STORE_NAME, 'readwrite');
    tx.objectStore(BEHAVIOR_STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Effacement des événements comportementaux impossible.'));
    tx.onabort = () => reject(tx.error || new Error('Effacement des événements comportementaux annulé.'));
  });
}