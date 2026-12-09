import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  ExerciseLog,
  PatientPreferences,
  PatientProfileBundle,
  ProgramBundle,
  RedFlag,
  SessionLog,
} from '@tamreenak/core';

export type OutboxItem =
  | {
      id: string;
      kind: 'session_log';
      createdAt: string;
      payload: Record<string, unknown>;
    }
  | {
      id: string;
      kind: 'exercise_log';
      createdAt: string;
      payload: Record<string, unknown>;
    }
  | {
      id: string;
      kind: 'red_flag';
      createdAt: string;
      payload: Record<string, unknown>;
    }
  | {
      id: string;
      kind: 'preferences';
      createdAt: string;
      payload: Partial<PatientPreferences>;
    }
  | {
      id: string;
      kind: 'consent';
      createdAt: string;
      payload: Record<string, unknown>;
    };

interface PatientOfflineDb extends DBSchema {
  kv: {
    key: string;
    value: {
      key: string;
      value: unknown;
      updatedAt: string;
    };
  };
  outbox: {
    key: string;
    value: OutboxItem;
    indexes: { 'by-createdAt': string };
  };
}

const DB_NAME = 'tamreenak_patient_cache_v1';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PatientOfflineDb>> | null = null;

function getDb(): Promise<IDBPDatabase<PatientOfflineDb>> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!dbPromise) {
    dbPromise = openDB<PatientOfflineDb>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('outbox')) {
          const store = db.createObjectStore('outbox', { keyPath: 'id' });
          store.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

async function kvGet<T>(key: string): Promise<T | null> {
  const promise = getDb();
  if (!promise) return null;
  const db = await promise;
  const row = await db.get('kv', key);
  return row ? (row.value as T) : null;
}

async function kvSet(key: string, value: unknown): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.put('kv', { key, value, updatedAt: new Date().toISOString() });
}

export async function cacheProfileBundle(bundle: PatientProfileBundle): Promise<void> {
  await kvSet('profile_bundle', bundle);
}

export async function getCachedProfileBundle(): Promise<PatientProfileBundle | null> {
  return kvGet<PatientProfileBundle>('profile_bundle');
}

export async function cacheProgramBundle(bundle: ProgramBundle | null): Promise<void> {
  await kvSet('program_bundle', bundle);
}

export async function getCachedProgramBundle(): Promise<ProgramBundle | null> {
  return kvGet<ProgramBundle>('program_bundle');
}

export async function cacheSessionLogs(logs: SessionLog[]): Promise<void> {
  await kvSet('session_logs', logs);
}

export async function getCachedSessionLogs(): Promise<SessionLog[]> {
  return (await kvGet<SessionLog[]>('session_logs')) ?? [];
}

export async function cacheExerciseLogs(logs: ExerciseLog[]): Promise<ExerciseLog[]> {
  await kvSet('exercise_logs', logs);
  return logs;
}

export async function getCachedExerciseLogs(): Promise<ExerciseLog[]> {
  return (await kvGet<ExerciseLog[]>('exercise_logs')) ?? [];
}

export async function appendOutbox(
  item: Omit<OutboxItem, 'id' | 'createdAt'>,
): Promise<OutboxItem> {
  const full: OutboxItem = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  } as OutboxItem;
  const promise = getDb();
  if (promise) {
    const db = await promise;
    await db.put('outbox', full);
  }
  return full;
}

export async function listOutbox(): Promise<OutboxItem[]> {
  const promise = getDb();
  if (!promise) return [];
  const db = await promise;
  return db.getAllFromIndex('outbox', 'by-createdAt');
}

export async function removeOutboxItem(id: string): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.delete('outbox', id);
}

export async function clearPatientOfflineCache(): Promise<void> {
  const promise = getDb();
  if (!promise) return;
  const db = await promise;
  await db.clear('kv');
  await db.clear('outbox');
}

export type LocalOptimisticRedFlag = RedFlag;
