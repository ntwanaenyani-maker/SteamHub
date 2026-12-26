import crypto from 'node:crypto';

interface ResetEntry {
  tokenHash: string;
  uid: string;
  email: string;
  expiresAt: number;
  used: boolean;
}

const DEFAULT_TTL_MS = 30 * 60 * 1000; // 30 minutes

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export class PasswordResetStore {
  private entriesByHash = new Map<string, ResetEntry>();
  private ttlMs: number;

  constructor(ttlMs = DEFAULT_TTL_MS) {
    this.ttlMs = ttlMs;
  }

  private pruneExpired(now = Date.now()) {
    for (const [hash, entry] of this.entriesByHash.entries()) {
      if (entry.used || entry.expiresAt <= now) {
        this.entriesByHash.delete(hash);
      }
    }
  }

  issue(uid: string, email: string, now = Date.now()): {
    token: string;
    expiresInSeconds: number;
  } {
    this.pruneExpired(now);

    // Invalidate any prior outstanding reset tokens for this user
    for (const [hash, entry] of this.entriesByHash.entries()) {
      if (entry.uid === uid) {
        this.entriesByHash.delete(hash);
      }
    }

    const token = crypto.randomBytes(24).toString('base64url');
    const tokenHash = hashToken(token);
    this.entriesByHash.set(tokenHash, {
      tokenHash,
      uid,
      email: email.trim().toLowerCase(),
      expiresAt: now + this.ttlMs,
      used: false,
    });

    return {
      token,
      expiresInSeconds: Math.floor(this.ttlMs / 1000),
    };
  }

  consume(rawToken: string, now = Date.now()): {
    ok: true;
    uid: string;
    email: string;
  } | {
    ok: false;
    error: string;
  } {
    this.pruneExpired(now);
    const cleaned = String(rawToken || '').trim();
    if (cleaned.length < 16 || cleaned.length > 200) {
      return { ok: false, error: 'Invalid or expired password reset link.' };
    }

    const candidateHash = hashToken(cleaned);
    const candidateBuf = Buffer.from(candidateHash, 'hex');

    let matched: ResetEntry | null = null;
    for (const entry of this.entriesByHash.values()) {
      const entryBuf = Buffer.from(entry.tokenHash, 'hex');
      if (
        entryBuf.length === candidateBuf.length &&
        crypto.timingSafeEqual(entryBuf, candidateBuf)
      ) {
        matched = entry;
        break;
      }
    }

    if (!matched || matched.used || matched.expiresAt <= now) {
      return { ok: false, error: 'Invalid or expired password reset link.' };
    }

    matched.used = true;
    this.entriesByHash.delete(matched.tokenHash);
    return { ok: true, uid: matched.uid, email: matched.email };
  }
}
