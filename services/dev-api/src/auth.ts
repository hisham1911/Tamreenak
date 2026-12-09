import crypto from 'node:crypto';
import type { Role } from '@tamreenak/core';

export interface AuthTokenClaims {
  sub: string;
  role: Role;
  clinician_id?: string;
  patient_id?: string;
  exp: number;
}

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

export function getAuthSecret(): string {
  return process.env.DEV_API_SECRET || 'tamreenak-dev-api-local-hmac-secret-v2';
}

export function sha256Hex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function signAuthToken(claims: Omit<AuthTokenClaims, 'exp'>): string {
  const payload: AuthTokenClaims = {
    ...claims,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAuthToken(token: string | undefined): AuthTokenClaims | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const encoded = parts[0];
  const providedSig = parts[1];
  if (!encoded || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as AuthTokenClaims;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    if (parsed.role !== 'clinician' && parsed.role !== 'patient') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authHeader: string | undefined): string | undefined {
  if (!authHeader) return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  return match?.[1];
}
