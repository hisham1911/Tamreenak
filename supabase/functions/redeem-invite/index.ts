import { createClient } from 'npm:@supabase/supabase-js@2';

interface InviteTokenRow {
  id: string;
  patient_id: string;
  therapist_id: string;
  token_hash: string;
  expires_at: string;
  revoked_at: string | null;
  redeemed_at: string | null;
  attempts: number;
  last_attempt_at: string | null;
}

interface PatientRow {
  id: string;
  profile_id: string | null;
  name: string;
  phone: string | null;
  locale: 'ar' | 'en';
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_IP_REQUESTS_PER_WINDOW = 10;
const MAX_TOKEN_ATTEMPTS_PER_WINDOW = 5;
const MAX_IP_BUCKETS = 2000;

const ipAttemptLog = new Map<string, number[]>();

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const cfIp = req.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function checkIpSlidingWindow(ip: string, nowMs: number): boolean {
  if (ipAttemptLog.size > MAX_IP_BUCKETS) {
    for (const [key, timestamps] of ipAttemptLog.entries()) {
      const fresh = timestamps.filter((t) => nowMs - t < RATE_WINDOW_MS);
      if (fresh.length === 0) {
        ipAttemptLog.delete(key);
      } else {
        ipAttemptLog.set(key, fresh);
      }
    }
  }

  const existing = ipAttemptLog.get(ip) ?? [];
  const recent = existing.filter((ts) => nowMs - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_IP_REQUESTS_PER_WINDOW) {
    ipAttemptLog.set(ip, recent);
    return false;
  }
  recent.push(nowMs);
  ipAttemptLog.set(ip, recent);
  return true;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function isWithinSlidingWindow(isoTimestamp: string | null, nowMs: number): boolean {
  if (!isoTimestamp) return false;
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return false;
  return nowMs - parsed < RATE_WINDOW_MS;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, 405);
  }

  const nowMs = Date.now();
  const clientIp = getClientIp(req);
  if (!checkIpSlidingWindow(clientIp, nowMs)) {
    return jsonResponse({ error: 'TOO_MANY_REQUESTS' }, 429);
  }

  let rawToken = '';
  try {
    const payload = (await req.json()) as { token?: unknown };
    if (typeof payload?.token === 'string') {
      rawToken = payload.token.trim();
    }
  } catch {
    return jsonResponse({ error: 'INVALID_OR_EXPIRED_INVITE' }, 401);
  }

  if (!rawToken) {
    return jsonResponse({ error: 'INVALID_OR_EXPIRED_INVITE' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'SERVER_MISCONFIGURED' }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const tokenHash = await sha256Hex(rawToken);
  const { data: inviteData, error: inviteError } = await supabase
    .from('invite_tokens')
    .select(
      'id, patient_id, therapist_id, token_hash, expires_at, revoked_at, redeemed_at, attempts, last_attempt_at',
    )
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (inviteError) {
    return jsonResponse({ error: 'INTERNAL_ERROR' }, 500);
  }

  const invite = inviteData as InviteTokenRow | null;
  if (!invite) {
    return jsonResponse({ error: 'INVALID_OR_EXPIRED_INVITE' }, 401);
  }

  const withinWindow = isWithinSlidingWindow(invite.last_attempt_at, nowMs);
  if (withinWindow && invite.attempts >= MAX_TOKEN_ATTEMPTS_PER_WINDOW) {
    return jsonResponse({ error: 'TOO_MANY_ATTEMPTS' }, 429);
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextAttempts = withinWindow ? invite.attempts + 1 : 1;

  await supabase
    .from('invite_tokens')
    .update({ attempts: nextAttempts, last_attempt_at: nowIso })
    .eq('id', invite.id);

  const expiresAtMs = Date.parse(invite.expires_at);
  if (invite.revoked_at !== null || Number.isNaN(expiresAtMs) || expiresAtMs <= nowMs) {
    return jsonResponse({ error: 'INVALID_OR_EXPIRED_INVITE' }, 401);
  }

  const { data: patientData, error: patientError } = await supabase
    .from('patients')
    .select('id, profile_id, name, phone, locale')
    .eq('id', invite.patient_id)
    .maybeSingle();

  if (patientError || !patientData) {
    return jsonResponse({ error: 'INVALID_OR_EXPIRED_INVITE' }, 401);
  }

  const patient = patientData as PatientRow;
  let email = `patient-${patient.id}@tamreenak.local`;

  if (patient.profile_id === null) {
    const { data: createdUserData, error: createUserError } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        role: 'patient',
        patient_id: patient.id,
      },
    });

    let authUserId = createdUserData?.user?.id ?? null;

    if (createUserError || !authUserId) {
      const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase(),
      );
      if (!existingUser) {
        return jsonResponse({ error: 'AUTH_PROVISION_FAILED' }, 500);
      }
      authUserId = existingUser.id;
    }

    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: authUserId,
        role: 'patient',
        name: patient.name,
        phone: patient.phone,
        locale: patient.locale,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      return jsonResponse({ error: 'PROFILE_PROVISION_FAILED' }, 500);
    }

    const { error: linkPatientError } = await supabase
      .from('patients')
      .update({ profile_id: authUserId })
      .eq('id', patient.id);

    if (linkPatientError) {
      return jsonResponse({ error: 'PATIENT_LINK_FAILED' }, 500);
    }
  } else {
    const { data: userLookup } = await supabase.auth.admin.getUserById(patient.profile_id);
    if (userLookup?.user?.email) {
      email = userLookup.user.email;
    }
  }

  await supabase
    .from('invite_tokens')
    .update({ redeemed_at: nowIso, attempts: 0 })
    .eq('id', invite.id);

  const { data: linkData, error: linkError } = await supabase.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });

  const hashedToken = linkData?.properties?.hashed_token ?? '';
  if (linkError || !hashedToken) {
    return jsonResponse({ error: 'MAGICLINK_GENERATION_FAILED' }, 500);
  }

  return jsonResponse(
    {
      token_hash: hashedToken,
      email,
      patient_id: patient.id,
    },
    200,
  );
});
