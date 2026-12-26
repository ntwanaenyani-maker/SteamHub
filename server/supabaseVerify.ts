import crypto from 'node:crypto';
import type { PlatformSettings, RoleKey } from '../src/types/steamhub.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'ntwanaenyani@gmail.com';

export interface SupabaseServerConfig {
  url: string;
  publishableKey: string;
  secretKey: string;
  jwtSecret: string;
  configured: boolean;
  hasSecretKey: boolean;
}

export function resolveSupabaseServerConfig(): SupabaseServerConfig {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const secretKey = (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const jwtSecret = (process.env.SUPABASE_JWT_SECRET || '').trim();

  return {
    url,
    publishableKey,
    secretKey,
    jwtSecret,
    configured: Boolean(url && (publishableKey || secretKey || jwtSecret)),
    hasSecretKey: Boolean(url && secretKey),
  };
}

interface JwkEntry {
  kid?: string;
  kty?: string;
  crv?: string;
  x?: string;
  y?: string;
  n?: string;
  e?: string;
  alg?: string;
}

let jwksCache: { keys: JwkEntry[]; expiresAt: number } | null = null;

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm.length % 4 === 0 ? norm : norm + '='.repeat(4 - (norm.length % 4));
    return JSON.parse(Buffer.from(pad, 'base64').toString('utf8')) as T;
  } catch {
    return null;
  }
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const norm = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? norm : norm + '='.repeat(4 - (norm.length % 4));
  return Buffer.from(pad, 'base64');
}

async function getSupabaseJwks(supabaseUrl: string): Promise<JwkEntry[]> {
  if (jwksCache && Date.now() < jwksCache.expiresAt) {
    return jwksCache.keys;
  }
  const resp = await fetch(`${supabaseUrl}/auth/v1/.well-known/jwks.json`);
  if (!resp.ok) {
    return [];
  }
  const body = (await resp.json().catch(() => null)) as { keys?: JwkEntry[] } | null;
  const keys = Array.isArray(body?.keys) ? body.keys : [];
  jwksCache = {
    keys,
    expiresAt: Date.now() + 10 * 60_000,
  };
  return keys;
}

export function verifyHs256JwtPayload(
  token: string,
  jwtSecret: string
): {
  sub?: string;
  email?: string;
  email_verified?: boolean;
  role?: string;
  aud?: string | string[];
  iss?: string;
  exp?: number;
  user_metadata?: Record<string, unknown>;
} | null {
  const parts = token.split('.');
  if (parts.length !== 3 || !jwtSecret) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = decodeBase64UrlJson<{ alg?: string }>(headerSeg);
  if (!header || header.alg !== 'HS256') return null;

  const expected = crypto
    .createHmac('sha256', jwtSecret)
    .update(`${headerSeg}.${payloadSeg}`)
    .digest();
  const actual = decodeBase64UrlBuffer(sigSeg);
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }

  const payload = decodeBase64UrlJson<{
    sub?: string;
    email?: string;
    email_verified?: boolean;
    role?: string;
    aud?: string | string[];
    iss?: string;
    exp?: number;
    user_metadata?: Record<string, unknown>;
  }>(payloadSeg);
  if (!payload || !payload.sub || typeof payload.exp !== 'number') return null;
  if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
  return payload;
}

export interface VerifiedSupabaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  role: RoleKey;
}

function buildVerifiedUser(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
  resolveRoleByEmail?: (email: string) => RoleKey | undefined;
}): VerifiedSupabaseUser {
  const normalizedEmail = params.email.trim().toLowerCase();
  let role: RoleKey = params.resolveRoleByEmail?.(normalizedEmail) || 'learner';
  if (params.emailVerified && normalizedEmail === BOOTSTRAP_ADMIN_EMAIL) {
    role = 'super_admin';
  }
  return {
    uid: params.uid,
    email: normalizedEmail,
    emailVerified: params.emailVerified,
    displayName: params.displayName?.trim() || normalizedEmail.split('@')[0] || 'SteamHub User',
    role,
  };
}

export async function verifySupabaseAccessToken(
  token: string | undefined,
  resolveRoleByEmail?: (email: string) => RoleKey | undefined
): Promise<VerifiedSupabaseUser | null> {
  if (!token || token.split('.').length !== 3) return null;
  const cfg = resolveSupabaseServerConfig();
  if (!cfg.configured) return null;

  const [headerSeg, payloadSeg, sigSeg] = token.split('.');
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    sub?: string;
    email?: string;
    email_verified?: boolean;
    iss?: string;
    exp?: number;
    user_metadata?: Record<string, unknown>;
  }>(payloadSeg);
  if (!header || !payload || !payload.sub) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return null;
  }

  // 1. Asymmetric JWT verification via Supabase JWKS (supports ES256 ECC P-256 & RS256)
  if (cfg.url && (header.alg === 'ES256' || header.alg === 'RS256')) {
    if (payload.iss && payload.iss !== `${cfg.url}/auth/v1`) {
      return null;
    }
    try {
      const keys = await getSupabaseJwks(cfg.url);
      const jwk = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];
      if (jwk) {
        const publicKey = crypto.createPublicKey({ key: jwk as crypto.JsonWebKey, format: 'jwk' });
        const sigBuf = decodeBase64UrlBuffer(sigSeg);
        const verifyAlg = header.alg === 'ES256' ? 'SHA256' : 'RSA-SHA256';
        const verified = crypto.verify(
          verifyAlg,
          Buffer.from(`${headerSeg}.${payloadSeg}`),
          header.alg === 'ES256' ? { key: publicKey, dsaEncoding: 'ieee-p1363' } : publicKey,
          sigBuf
        );
        if (verified) {
          const meta = payload.user_metadata || {};
          const name =
            (typeof meta.full_name === 'string' && meta.full_name) ||
            (typeof meta.display_name === 'string' && meta.display_name) ||
            (typeof meta.name === 'string' && meta.name) ||
            undefined;
          return buildVerifiedUser({
            uid: payload.sub,
            email: payload.email || '',
            emailVerified: Boolean(payload.email_verified),
            displayName: name,
            resolveRoleByEmail,
          });
        }
      }
    } catch {
      // Fall through to authoritative Auth API check or legacy HS256 secret
    }
  }

  // 2. Legacy HS256 shared secret verification (when configured in SUPABASE_JWT_SECRET)
  if (cfg.jwtSecret && header.alg === 'HS256') {
    const verifiedPayload = verifyHs256JwtPayload(token, cfg.jwtSecret);
    if (verifiedPayload?.sub) {
      if (cfg.url && verifiedPayload.iss && verifiedPayload.iss !== `${cfg.url}/auth/v1`) {
        return null;
      }
      const meta = verifiedPayload.user_metadata || {};
      const name =
        (typeof meta.full_name === 'string' && meta.full_name) ||
        (typeof meta.display_name === 'string' && meta.display_name) ||
        (typeof meta.name === 'string' && meta.name) ||
        undefined;
      return buildVerifiedUser({
        uid: verifiedPayload.sub,
        email: verifiedPayload.email || '',
        emailVerified: Boolean(verifiedPayload.email_verified),
        displayName: name,
        resolveRoleByEmail,
      });
    }
    return null;
  }

  // 3. Authoritative fallback via Supabase Auth /user endpoint
  const apiKey = cfg.publishableKey || cfg.secretKey;
  if (cfg.url && apiKey) {
    try {
      const resp = await fetch(`${cfg.url}/auth/v1/user`, {
        headers: {
          apikey: apiKey,
          Authorization: `Bearer ${token}`,
        },
      });
      if (!resp.ok) return null;
      const userData = (await resp.json().catch(() => null)) as {
        id?: string;
        email?: string;
        email_confirmed_at?: string | null;
        user_metadata?: Record<string, unknown>;
      } | null;
      if (!userData?.id) return null;
      const meta = userData.user_metadata || {};
      const name =
        (typeof meta.full_name === 'string' && meta.full_name) ||
        (typeof meta.display_name === 'string' && meta.display_name) ||
        (typeof meta.name === 'string' && meta.name) ||
        undefined;
      return buildVerifiedUser({
        uid: userData.id,
        email: userData.email || '',
        emailVerified: Boolean(userData.email_confirmed_at),
        displayName: name,
        resolveRoleByEmail,
      });
    } catch {
      return null;
    }
  }

  return null;
}

export async function loadSiteConfigFromSupabaseServer(): Promise<PlatformSettings | null> {
  const cfg = resolveSupabaseServerConfig();
  if (!cfg.hasSecretKey) return null;
  try {
    const resp = await fetch(
      `${cfg.url}/rest/v1/steamhub_site_config?id=eq.default&select=config`,
      {
        headers: {
          apikey: cfg.secretKey,
          Authorization: `Bearer ${cfg.secretKey}`,
        },
      }
    );
    if (!resp.ok) return null;
    const rows = (await resp.json().catch(() => [])) as Array<{ config?: PlatformSettings }>;
    return rows[0]?.config || null;
  } catch {
    return null;
  }
}

export async function saveSiteConfigToSupabaseServer(config: PlatformSettings): Promise<boolean> {
  const cfg = resolveSupabaseServerConfig();
  if (!cfg.hasSecretKey) return false;
  try {
    const resp = await fetch(`${cfg.url}/rest/v1/steamhub_site_config?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify([
        {
          id: 'default',
          config,
          updated_at: new Date().toISOString(),
        },
      ]),
    });
    return resp.ok;
  } catch {
    return false;
  }
}
