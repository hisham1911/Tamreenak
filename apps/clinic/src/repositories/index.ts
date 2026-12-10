import type { ClinicRepository, Exercise } from '@tamreenak/core';
import { HttpClinicRepository } from './httpClinicRepository';
import { LocalDemoClinicRepository, type ExerciseMediaKind } from './localDemoClinicRepository';

export type { ExerciseMediaKind };

export type ClinicRepositoryClient = ClinicRepository & {
  uploadExerciseMedia(code: string, kind: ExerciseMediaKind, dataBase64: string): Promise<Exercise>;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();

/**
 * Production builds without a configured API run fully in the browser so the
 * deployed demo keeps working without a backend. Local development still talks
 * to the Vite proxy (`VITE_API_ORIGIN`) unless an explicit API base is set.
 */
export const isLocalDemoMode = !import.meta.env.DEV && !apiBaseUrl;

export const clinicRepository: ClinicRepositoryClient = isLocalDemoMode
  ? new LocalDemoClinicRepository()
  : new HttpClinicRepository();
