import { LocalIndexedDbRepository } from '@/repositories/local/indexedDbRepository';
import type { AppRepository } from '@/repositories/types';

let localInstance: LocalIndexedDbRepository | null = null;
let supabaseInstancePromise: Promise<AppRepository> | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

export async function getRepository(): Promise<AppRepository> {
  if (isSupabaseConfigured()) {
    if (!supabaseInstancePromise) {
      supabaseInstancePromise = import('@/repositories/supabase/supabaseRepository').then(
        ({ SupabaseRepository }) => new SupabaseRepository(),
      );
    }
    return supabaseInstancePromise;
  }

  if (!localInstance) {
    localInstance = new LocalIndexedDbRepository();
  }
  return localInstance;
}
