import type { PatientRepository } from '@tamreenak/core';
import { HttpPatientRepository } from './httpPatientRepository';
import { LocalDemoRepository } from './localDemoRepository';

export * from './offlineQueue';

export type PatientRepositoryClient = PatientRepository & {
  flushOutbox(): Promise<void>;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

/**
 * Production builds without a configured API run fully in the browser so the
 * deployed demo keeps working without a backend. Local development still talks
 * to the Vite proxy (`VITE_API_ORIGIN`) unless an explicit API base is set.
 */
export const isLocalDemoMode = !import.meta.env.DEV && !apiBaseUrl;

export const patientRepository: PatientRepositoryClient = isLocalDemoMode
  ? new LocalDemoRepository()
  : new HttpPatientRepository();
