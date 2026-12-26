import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  resolveSupabaseServerConfig,
  verifyHs256JwtPayload,
  verifySupabaseAccessToken,
} from './supabaseVerify.ts';

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function signHs256(payload: Record<string, unknown>, secret: string): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const sig = base64Url(
    crypto.createHmac('sha256', secret).update(`${header}.${body}`).digest()
  );
  return `${header}.${body}.${sig}`;
}

describe('supabaseVerify', () => {
  const secret = 'unit-test-only-hs256-secret-value';

  it('verifies a valid HS256 token payload', () => {
    const exp = Math.floor(Date.now() / 1000) + 300;
    const token = signHs256(
      {
        sub: 'user-123',
        email: 'teacher@steamhub.test',
        email_verified: true,
        exp,
      },
      secret
    );
    const verified = verifyHs256JwtPayload(token, secret);
    assert.ok(verified);
    assert.equal(verified.sub, 'user-123');
    assert.equal(verified.email, 'teacher@steamhub.test');
    assert.equal(verified.email_verified, true);
  });

  it('rejects expired HS256 tokens', () => {
    const exp = Math.floor(Date.now() / 1000) - 60;
    const token = signHs256({ sub: 'user-123', exp }, secret);
    assert.equal(verifyHs256JwtPayload(token, secret), null);
  });

  it('rejects tampered HS256 signatures and wrong secrets', () => {
    const exp = Math.floor(Date.now() / 1000) + 300;
    const token = signHs256({ sub: 'user-123', exp }, secret);
    assert.equal(verifyHs256JwtPayload(token, 'wrong-secret'), null);

    const [h, , s] = token.split('.');
    const tamperedBody = base64Url(JSON.stringify({ sub: 'admin-999', exp }));
    assert.equal(verifyHs256JwtPayload(`${h}.${tamperedBody}.${s}`, secret), null);
  });

  it('rejects malformed tokens and non-HS256 headers', () => {
    assert.equal(verifyHs256JwtPayload('not-a-jwt', secret), null);
    const header = base64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const body = base64Url(JSON.stringify({ sub: 'user-123', exp: Math.floor(Date.now() / 1000) + 300 }));
    assert.equal(verifyHs256JwtPayload(`${header}.${body}.sig`, secret), null);
  });

  it('reports unconfigured when Supabase env vars are missing', () => {
    const saved = {
      SUPABASE_URL: process.env.SUPABASE_URL,
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
      VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
      SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
      SUPABASE_JWT_SECRET: process.env.SUPABASE_JWT_SECRET,
    };

    try {
      for (const key of Object.keys(saved)) {
        delete process.env[key];
      }
      const cfg = resolveSupabaseServerConfig();
      assert.equal(cfg.configured, false);
      assert.equal(cfg.hasSecretKey, false);
    } finally {
      for (const [key, val] of Object.entries(saved)) {
        if (val === undefined) delete process.env[key];
        else process.env[key] = val;
      }
    }
  });

  it('rejects invalid tokens in verifySupabaseAccessToken when unconfigured', async () => {
    const savedUrl = process.env.SUPABASE_URL;
    const savedViteUrl = process.env.VITE_SUPABASE_URL;
    delete process.env.SUPABASE_URL;
    delete process.env.VITE_SUPABASE_URL;
    try {
      assert.equal(await verifySupabaseAccessToken(undefined), null);
      assert.equal(await verifySupabaseAccessToken('bad.token'), null);
      const token = signHs256(
        { sub: 'user-123', exp: Math.floor(Date.now() / 1000) + 300 },
        secret
      );
      assert.equal(await verifySupabaseAccessToken(token), null);
    } finally {
      if (savedUrl !== undefined) process.env.SUPABASE_URL = savedUrl;
      if (savedViteUrl !== undefined) process.env.VITE_SUPABASE_URL = savedViteUrl;
    }
  });
});
