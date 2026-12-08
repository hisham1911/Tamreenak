import { useEffect } from 'react';
import { create } from 'zustand';
import i18n, { applyDocumentDirection } from '@/i18n';
import { getRepository } from '@/repositories';
import type { AuthSession } from '@/repositories/types';
import type { Patient, ThemeMode, UserPreferences } from '@/types/domain';

export const DEFAULT_PREFERENCES: UserPreferences = {
  locale: 'ar',
  numeral_style: 'western',
  text_size: 'sm',
  theme: 'light',
  sound_enabled: true,
  voice_enabled: false,
  vibration_enabled: true,
  pin_hash: null,
  install_guide_dismissed: false,
  quiet_hours_start: '22:00',
  quiet_hours_end: '07:00',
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
  if (!isValidPinFormat(pin) || !storedPinHash.includes(':')) {
    return false;
  }
  const [saltHex, expectedHashHex] = storedPinHash.split(':');
  if (!saltHex || !expectedHashHex) {
    return false;
  }
  const actualHashHex = await sha256Hex(`${saltHex}:${pin}`);
  return constantTimeEqual(actualHashHex, expectedHashHex);
}

export function resolveThemeAttribute(theme: ThemeMode): 'light' | 'dark' {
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

export function applyUserPreferencesToDocument(prefs: UserPreferences): void {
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
  authSession: AuthSession | null;
  patient: Patient | null;
  preferences: UserPreferences;
  loading: boolean;
  initialized: boolean;
  unlockedInMemory: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  refresh: () => Promise<void>;
  signInDemoPatient: () => Promise<AuthSession>;
  redeemInvite: (rawToken: string) => Promise<AuthSession>;
  acceptConsent: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  markUnlockedInMemory: () => void;
  forgotPinAndSignOut: () => Promise<void>;
  signOut: () => Promise<void>;
  savePreferences: (patch: Partial<UserPreferences>) => Promise<UserPreferences>;
  updatePatientSettings: (
    patch: Partial<
      Pick<
        Patient,
        'locale' | 'text_size' | 'numeral_style' | 'quiet_hours_start' | 'quiet_hours_end'
      >
    >,
  ) => Promise<Patient | null>;
  setPin: (pin: string) => Promise<void>;
  clearPin: () => Promise<void>;
  deleteAllPatientData: () => Promise<void>;
}

let initializePromise: Promise<void> | null = null;

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  authSession: null,
  patient: null,
  preferences: { ...DEFAULT_PREFERENCES },
  loading: true,
  initialized: false,
  unlockedInMemory: false,
  error: null,

  initialize: async () => {
    if (get().initialized) return;
    if (!initializePromise) {
      initializePromise = get()
        .refresh()
        .finally(() => {
          initializePromise = null;
        });
    }
    return initializePromise;
  },

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const repo = await getRepository();
      const [authSession, preferences] = await Promise.all([
        repo.getCurrentAuthSession(),
        repo.getUserPreferences(),
      ]);

      let patient: Patient | null = null;
      if (authSession?.patient_id) {
        patient = await repo.getPatient(authSession.patient_id);
      }

      applyUserPreferencesToDocument(preferences);

      set((prev) => ({
        authSession,
        patient,
        preferences,
        loading: false,
        initialized: true,
        unlockedInMemory: preferences.pin_hash === null ? true : prev.unlockedInMemory,
        error: null,
      }));
    } catch (err) {
      set({
        loading: false,
        initialized: true,
        error: err instanceof Error ? err.message : 'Failed to load session',
      });
    }
  },

  signInDemoPatient: async () => {
    const repo = await getRepository();
    const session = await repo.signInWithDemoPatient();
    await get().refresh();
    return session;
  },

  redeemInvite: async (rawToken: string) => {
    const repo = await getRepository();
    const session = await repo.redeemInviteToken(rawToken);
    await get().refresh();
    return session;
  },

  acceptConsent: async () => {
    const patient = get().patient;
    if (!patient) return;
    const repo = await getRepository();
    await repo.acceptConsent(patient.id);
    const updated = await repo.getPatient(patient.id);
    set({ patient: updated });
  },

  unlockWithPin: async (pin: string) => {
    const pinHash = get().preferences.pin_hash;
    if (!pinHash) {
      set({ unlockedInMemory: true });
      return true;
    }
    const valid = await verifyPin(pin, pinHash);
    if (valid) {
      set({ unlockedInMemory: true });
    }
    return valid;
  },

  markUnlockedInMemory: () => {
    set({ unlockedInMemory: true });
  },

  forgotPinAndSignOut: async () => {
    const repo = await getRepository();
    const nextPrefs = await repo.saveUserPreferences({ pin_hash: null });
    await repo.signOut();
    applyUserPreferencesToDocument(nextPrefs);
    set({
      authSession: null,
      patient: null,
      preferences: nextPrefs,
      unlockedInMemory: false,
    });
  },

  signOut: async () => {
    const repo = await getRepository();
    await repo.signOut();
    set({
      authSession: null,
      patient: null,
      unlockedInMemory: get().preferences.pin_hash === null,
    });
  },

  savePreferences: async (patch: Partial<UserPreferences>) => {
    const repo = await getRepository();
    const updated = await repo.saveUserPreferences(patch);
    applyUserPreferencesToDocument(updated);
    set((prev) => ({
      preferences: updated,
      unlockedInMemory: updated.pin_hash === null ? true : prev.unlockedInMemory,
    }));
    return updated;
  },

  updatePatientSettings: async (patch) => {
    const patient = get().patient;
    if (!patient) return null;
    const repo = await getRepository();
    const updated = await repo.updatePatientSettings(patient.id, patch);
    set({ patient: updated });
    return updated;
  },

  setPin: async (pin: string) => {
    const pinHash = await hashPin(pin);
    const repo = await getRepository();
    const updated = await repo.saveUserPreferences({ pin_hash: pinHash });
    set({
      preferences: updated,
      unlockedInMemory: true,
    });
  },

  clearPin: async () => {
    const repo = await getRepository();
    const updated = await repo.saveUserPreferences({ pin_hash: null });
    set({
      preferences: updated,
      unlockedInMemory: true,
    });
  },

  deleteAllPatientData: async () => {
    const patient = get().patient;
    const repo = await getRepository();
    if (patient) {
      await repo.deletePatientData(patient.id);
    } else {
      await repo.signOut();
    }
    const updatedPrefs = await repo.saveUserPreferences({ pin_hash: null });
    applyUserPreferencesToDocument(updatedPrefs);
    set({
      authSession: null,
      patient: null,
      preferences: updatedPrefs,
      unlockedInMemory: false,
    });
  },
}));

export function useSessionAuth(): AuthStoreState {
  const store = useAuthStore();
  const { initialized, initialize, preferences } = store;

  useEffect(() => {
    if (!initialized) {
      void initialize();
    }
  }, [initialized, initialize]);

  useEffect(() => {
    if (
      preferences.theme !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      applyUserPreferencesToDocument(preferences);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [preferences]);

  return store;
}
