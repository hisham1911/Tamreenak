import { useEffect } from 'react';
import { create } from 'zustand';
import type {
  ClinicianNote,
  Patient,
  PatientAuthSession,
  PatientDoctorSummary,
  PatientPreferences,
  ThemePreference,
} from '@tamreenak/core';
import {
  DEMO_CLINIC_NAME,
  DEMO_CLINICIAN_NAME,
  DEMO_INVITE_CODE,
  DEMO_WHATSAPP_NUMBER,
} from '@tamreenak/content';
import i18n, { applyDocumentDirection } from '@/i18n';
import { patientRepository } from '@/repositories';

export const DEFAULT_PREFERENCES: PatientPreferences = {
  locale: 'ar',
  numeral_style: 'western',
  text_size: 'sm',
  theme: 'light',
  sound_enabled: true,
  voice_enabled: false,
  vibration_enabled: true,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
  pin_hash: null,
};

const DEFAULT_DOCTOR: PatientDoctorSummary = {
  display_name: DEMO_CLINICIAN_NAME,
  clinic_name: DEMO_CLINIC_NAME,
  whatsapp_number: DEMO_WHATSAPP_NUMBER,
};

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

export async function hashPin(pin: string): Promise<string> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be exactly 4 digits');
  }
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const digestHex = await sha256Hex(`${saltHex}:${pin}`);
  return `${saltHex}:${digestHex}`;
}

export async function verifyPin(pin: string, storedPinHash: string): Promise<boolean> {
  if (!isValidPinFormat(pin) || !storedPinHash.includes(':')) return false;
  const [saltHex, expectedHashHex] = storedPinHash.split(':');
  if (!saltHex || !expectedHashHex) return false;
  const actualHashHex = await sha256Hex(`${saltHex}:${pin}`);
  return constantTimeEqual(actualHashHex, expectedHashHex);
}

export function resolveThemeAttribute(theme: ThemePreference): 'light' | 'dark' {
  if (theme === 'dark') return 'dark';
  if (theme === 'light') return 'light';
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export function applyUserPreferencesToDocument(prefs: PatientPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  applyDocumentDirection(prefs.locale);
  if (i18n.language !== prefs.locale) {
    void i18n.changeLanguage(prefs.locale);
  }
  root.setAttribute('data-text-size', prefs.text_size);
  root.setAttribute('data-theme', resolveThemeAttribute(prefs.theme));
  root.setAttribute('data-theme-mode', prefs.theme);
}

export interface AuthStoreState {
  authSession: PatientAuthSession | null;
  patient: Patient | null;
  doctor: PatientDoctorSummary;
  latestDoctorNotes: ClinicianNote[];
  preferences: PatientPreferences;
  loading: boolean;
  initialized: boolean;
  unlockedInMemory: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  redeemInvite: (token: string) => Promise<void>;
  signInDemoPatient: () => Promise<void>;
  acceptConsent: () => Promise<void>;
  savePreferences: (patch: Partial<PatientPreferences>) => Promise<void>;
  setPin: (pin: string) => Promise<void>;
  clearPin: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  forgotPinAndSignOut: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAllPatientData: () => Promise<void>;
}

let inFlightInitialize: Promise<void> | null = null;

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  authSession: null,
  patient: null,
  doctor: DEFAULT_DOCTOR,
  latestDoctorNotes: [],
  preferences: DEFAULT_PREFERENCES,
  loading: false,
  initialized: false,
  unlockedInMemory: false,
  error: null,

  async initialize() {
    if (get().initialized) return;
    if (inFlightInitialize) return inFlightInitialize;

    inFlightInitialize = (async () => {
      set({ loading: true, error: null });
      try {
        const stored = patientRepository.getStoredSession();
        if (!stored) {
          applyUserPreferencesToDocument(DEFAULT_PREFERENCES);
          set({
            authSession: null,
            patient: null,
            doctor: DEFAULT_DOCTOR,
            latestDoctorNotes: [],
            preferences: DEFAULT_PREFERENCES,
            loading: false,
            initialized: true,
            unlockedInMemory: false,
          });
          return;
        }

        const profile = await patientRepository.getProfileBundle();
        applyUserPreferencesToDocument(profile.preferences);
        set({
          authSession: stored,
          patient: profile.patient,
          doctor: profile.doctor,
          latestDoctorNotes: profile.latest_doctor_notes,
          preferences: profile.preferences,
          loading: false,
          initialized: true,
          unlockedInMemory: profile.preferences.pin_hash === null,
        });
      } catch {
        await patientRepository.signOut();
        applyUserPreferencesToDocument(DEFAULT_PREFERENCES);
        set({
          authSession: null,
          patient: null,
          doctor: DEFAULT_DOCTOR,
          latestDoctorNotes: [],
          preferences: DEFAULT_PREFERENCES,
          loading: false,
          initialized: true,
          unlockedInMemory: false,
        });
      } finally {
        inFlightInitialize = null;
      }
    })();

    return inFlightInitialize;
  },

  async refreshProfile() {
    const stored = get().authSession ?? patientRepository.getStoredSession();
    if (!stored) return;
    const profile = await patientRepository.getProfileBundle();
    applyUserPreferencesToDocument(profile.preferences);
    set({
      patient: profile.patient,
      doctor: profile.doctor,
      latestDoctorNotes: profile.latest_doctor_notes,
      preferences: profile.preferences,
    });
  },

  async redeemInvite(token: string) {
    set({ loading: true, error: null });
    try {
      const { session, profile } = await patientRepository.redeemInvite(token);
      applyUserPreferencesToDocument(profile.preferences);
      set({
        authSession: session,
        patient: profile.patient,
        doctor: profile.doctor,
        latestDoctorNotes: profile.latest_doctor_notes,
        preferences: profile.preferences,
        loading: false,
        initialized: true,
        unlockedInMemory: profile.preferences.pin_hash === null,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'INVITE_ERROR',
      });
      throw err;
    }
  },

  async signInDemoPatient() {
    await get().redeemInvite(DEMO_INVITE_CODE);
  },

  async acceptConsent() {
    const patient = await patientRepository.acceptConsent();
    set({ patient });
  },

  async savePreferences(patch: Partial<PatientPreferences>) {
    const optimistic = { ...get().preferences, ...patch };
    applyUserPreferencesToDocument(optimistic);
    set({ preferences: optimistic });
    const stored = get().authSession ?? patientRepository.getStoredSession();
    if (stored) {
      const saved = await patientRepository.updatePreferences(patch);
      applyUserPreferencesToDocument(saved);
      set({ preferences: saved });
    }
  },

  async setPin(pin: string) {
    const pinHash = await hashPin(pin);
    await get().savePreferences({ pin_hash: pinHash });
    set({ unlockedInMemory: true });
  },

  async clearPin() {
    await get().savePreferences({ pin_hash: null });
    set({ unlockedInMemory: true });
  },

  async unlockWithPin(pin: string) {
    const stored = get().preferences.pin_hash;
    if (!stored) {
      set({ unlockedInMemory: true });
      return true;
    }
    const ok = await verifyPin(pin, stored);
    if (ok) {
      set({ unlockedInMemory: true });
    }
    return ok;
  },

  async forgotPinAndSignOut() {
    await get().signOut();
  },

  async signOut() {
    await patientRepository.signOut();
    applyUserPreferencesToDocument(DEFAULT_PREFERENCES);
    set({
      authSession: null,
      patient: null,
      doctor: DEFAULT_DOCTOR,
      latestDoctorNotes: [],
      preferences: DEFAULT_PREFERENCES,
      unlockedInMemory: false,
      initialized: true,
      loading: false,
      error: null,
    });
  },

  async deleteAllPatientData() {
    await patientRepository.deleteMyData();
    await get().signOut();
  },
}));

export function useSessionAuth() {
  const store = useAuthStore();
  const initialize = store.initialize;
  useEffect(() => {
    void initialize();
  }, [initialize]);
  return store;
}
