import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEMO_INVITE_TOKEN,
  DEMO_PATIENT,
  DEMO_PATIENT_PROFILE,
  DEMO_PROGRAMS,
  DEMO_SESSIONS,
  DEMO_SESSION_ITEMS,
  DEMO_THERAPIST_ID,
  DEMO_THERAPIST_PROFILE,
  EXERCISES_SEED,
} from '../src/data/catalog/exercises.seed';

async function ensureAuthUser(
  supabase: SupabaseClient,
  id: string,
  email: string,
  name: string,
): Promise<void> {
  const { data: existing } = await supabase.auth.admin.getUserById(id);
  if (existing?.user) {
    return;
  }
  const { error } = await supabase.auth.admin.createUser({
    id,
    email,
    email_confirm: true,
    user_metadata: { name },
  });
  if (error) {
    throw error;
  }
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY environment variables.',
    );
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  await ensureAuthUser(
    supabase,
    DEMO_THERAPIST_PROFILE.id,
    'therapist-demo@tamreenak.local',
    DEMO_THERAPIST_PROFILE.name,
  );
  await ensureAuthUser(
    supabase,
    DEMO_PATIENT_PROFILE.id,
    `patient-${DEMO_PATIENT.id}@tamreenak.local`,
    DEMO_PATIENT_PROFILE.name,
  );

  const { error: profilesError } = await supabase
    .from('profiles')
    .upsert([DEMO_THERAPIST_PROFILE, DEMO_PATIENT_PROFILE], { onConflict: 'id' });
  if (profilesError) throw profilesError;

  const { error: patientError } = await supabase
    .from('patients')
    .upsert([DEMO_PATIENT], { onConflict: 'id' });
  if (patientError) throw patientError;

  const { preview_token: _ignoredPreview, ...inviteDbRow } = DEMO_INVITE_TOKEN;
  const { error: inviteError } = await supabase
    .from('invite_tokens')
    .upsert([inviteDbRow], { onConflict: 'id' });
  if (inviteError) throw inviteError;

  const exerciseRows = EXERCISES_SEED.map((ex) => ({
    ...ex,
    created_by: DEMO_THERAPIST_ID,
    animation_json: JSON.parse(ex.animation_json) as Record<string, unknown>,
  }));
  const { error: exercisesError } = await supabase
    .from('exercises')
    .upsert(exerciseRows, { onConflict: 'id' });
  if (exercisesError) throw exercisesError;

  const { error: programsError } = await supabase
    .from('programs')
    .upsert(DEMO_PROGRAMS, { onConflict: 'id' });
  if (programsError) throw programsError;

  const { error: sessionsError } = await supabase
    .from('sessions')
    .upsert(DEMO_SESSIONS, { onConflict: 'id' });
  if (sessionsError) throw sessionsError;

  const { error: itemsError } = await supabase
    .from('session_items')
    .upsert(DEMO_SESSION_ITEMS, { onConflict: 'id' });
  if (itemsError) throw itemsError;

  console.info(
    `Seeded ${exerciseRows.length} exercises, ${DEMO_PROGRAMS.length} programs, ${DEMO_SESSIONS.length} sessions, and demo patient ${DEMO_PATIENT.id}.`,
  );
}

main().catch((err: unknown) => {
  console.error('Failed to seed Supabase:', err);
  process.exitCode = 1;
});
