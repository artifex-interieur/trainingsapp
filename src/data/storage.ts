interface KeyValueRecord {
  key: string;
  value: string;
  updatedAt: number;
}

const DB_NAME = 'personal-training-os';
const STORE_NAME = 'values';
let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB is niet beschikbaar'));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Database openen mislukt'));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise!;
}

async function idbGet(key: string): Promise<string | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(key);
    request.onsuccess = () => resolve((request.result as KeyValueRecord | undefined)?.value ?? null);
    request.onerror = () => reject(request.error ?? new Error('Database lezen mislukt'));
  });
}

async function idbSet(key: string, value: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put({ key, value, updatedAt: Date.now() } satisfies KeyValueRecord);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Database opslaan mislukt'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Database-transactie afgebroken'));
  });
}

/** IndexedDB is the primary store. The existing training:v1 localStorage record
 * is migrated automatically on first launch and remains a resilience fallback. */
export async function getStoredValue(key: string): Promise<string | null> {
  try {
    const value = await idbGet(key);
    if (value) return value;
  } catch (error) {
    console.warn('IndexedDB lezen mislukt; probeer lokale fallback.', error);
  }
  try {
    const legacy = localStorage.getItem(key);
    if (legacy) {
      try { await idbSet(key, legacy); } catch { /* localStorage remains available */ }
      return legacy;
    }
  } catch (error) {
    console.error('Lokale trainingsgegevens konden niet worden gelezen.', error);
  }
  return null;
}

export async function setStoredValue(key: string, value: string): Promise<boolean> {
  let saved = false;
  try { await idbSet(key, value); saved = true; }
  catch (error) { console.error('Opslaan in IndexedDB mislukt.', error); }
  try { localStorage.setItem(key, value); saved = true; }
  catch (error) { console.warn('Lokale fallback-opslag mislukt.', error); }
  return saved;
}

export interface TrainingBackup {
  start?: string;
  sessions: Array<{ date: string; workoutId: string; log: Record<string, { sets: unknown[] }> }>;
  active?: unknown;
}

export function isValidTrainingBackup(value: unknown): value is TrainingBackup {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  if (!Array.isArray(candidate.sessions)) return false;
  return candidate.sessions.every((session) => {
    if (!session || typeof session !== 'object') return false;
    const item = session as Record<string, unknown>;
    // Training-ID's: A/B/C (basis), S1–S3 (snowboard); toekomstige programma's volgen hetzelfde patroon.
    if (typeof item.date !== 'string' || typeof item.workoutId !== 'string' || !/^[A-Z][A-Z0-9]{0,7}$/.test(item.workoutId)) return false;
    if (!item.log || typeof item.log !== 'object' || Array.isArray(item.log)) return false;
    return Object.values(item.log as Record<string, unknown>).every((entry) =>
      !!entry && typeof entry === 'object' && Array.isArray((entry as Record<string, unknown>).sets));
  });
}
