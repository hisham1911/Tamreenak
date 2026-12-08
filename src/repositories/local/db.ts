import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  Exercise,
  ExerciseLog,
  InviteToken,
  Patient,
  PatientMessage,
  Profile,
  Program,
  PushSubscriptionRecord,
  RedFlag,
  Session,
  SessionItem,
  SessionLog,
  UserPreferences,
} from '@/types/domain';
import type { AuthSession } from '@/repositories/types';

export interface StoredVideoRecord {
  exercise_id: string;
  mime_type: string;
  data_url: string;
  updated_at: string;
}

export type MetaRecord =
  | { key: 'seeded_v1'; value: boolean }
  | { key: 'auth_session'; value: AuthSession | null }
  | { key: 'user_preferences'; value: UserPreferences };

export interface TamreenakDBSchema extends DBSchema {
  profiles: {
    key: string;
    value: Profile;
  };
  patients: {
    key: string;
    value: Patient;
    indexes: { by_therapist: string };
  };
  invite_tokens: {
    key: string;
    value: InviteToken;
    indexes: { by_patient: string; by_token_hash: string };
  };
  exercises: {
    key: string;
    value: Exercise;
    indexes: { by_code: string };
  };
  programs: {
    key: string;
    value: Program;
    indexes: { by_patient: string; by_therapist: string };
  };
  sessions: {
    key: string;
    value: Session;
    indexes: { by_program: string };
  };
  session_items: {
    key: string;
    value: SessionItem;
    indexes: { by_session: string };
  };
  session_logs: {
    key: string;
    value: SessionLog;
    indexes: { by_patient: string; by_session: string };
  };
  exercise_logs: {
    key: string;
    value: ExerciseLog;
    indexes: { by_session_log: string };
  };
  red_flags: {
    key: string;
    value: RedFlag;
    indexes: { by_patient: string };
  };
  push_subscriptions: {
    key: string;
    value: PushSubscriptionRecord;
    indexes: { by_patient: string };
  };
  patient_messages: {
    key: string;
    value: PatientMessage;
    indexes: { by_patient: string };
  };
  videos: {
    key: string;
    value: StoredVideoRecord;
  };
  meta: {
    key: string;
    value: MetaRecord;
  };
}

export const DB_NAME = 'tamreenak-local-db';
export const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<TamreenakDBSchema>> | null = null;

export function getLocalDb(): Promise<IDBPDatabase<TamreenakDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<TamreenakDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('profiles')) {
          db.createObjectStore('profiles', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('patients')) {
          const store = db.createObjectStore('patients', { keyPath: 'id' });
          store.createIndex('by_therapist', 'therapist_id');
        }
        if (!db.objectStoreNames.contains('invite_tokens')) {
          const store = db.createObjectStore('invite_tokens', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
          store.createIndex('by_token_hash', 'token_hash', { unique: true });
        }
        if (!db.objectStoreNames.contains('exercises')) {
          const store = db.createObjectStore('exercises', { keyPath: 'id' });
          store.createIndex('by_code', 'code', { unique: true });
        }
        if (!db.objectStoreNames.contains('programs')) {
          const store = db.createObjectStore('programs', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
          store.createIndex('by_therapist', 'therapist_id');
        }
        if (!db.objectStoreNames.contains('sessions')) {
          const store = db.createObjectStore('sessions', { keyPath: 'id' });
          store.createIndex('by_program', 'program_id');
        }
        if (!db.objectStoreNames.contains('session_items')) {
          const store = db.createObjectStore('session_items', { keyPath: 'id' });
          store.createIndex('by_session', 'session_id');
        }
        if (!db.objectStoreNames.contains('session_logs')) {
          const store = db.createObjectStore('session_logs', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
          store.createIndex('by_session', 'session_id');
        }
        if (!db.objectStoreNames.contains('exercise_logs')) {
          const store = db.createObjectStore('exercise_logs', { keyPath: 'id' });
          store.createIndex('by_session_log', 'session_log_id');
        }
        if (!db.objectStoreNames.contains('red_flags')) {
          const store = db.createObjectStore('red_flags', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
        }
        if (!db.objectStoreNames.contains('push_subscriptions')) {
          const store = db.createObjectStore('push_subscriptions', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
        }
        if (!db.objectStoreNames.contains('patient_messages')) {
          const store = db.createObjectStore('patient_messages', { keyPath: 'id' });
          store.createIndex('by_patient', 'patient_id');
        }
        if (!db.objectStoreNames.contains('videos')) {
          db.createObjectStore('videos', { keyPath: 'exercise_id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function closeLocalDb(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}
