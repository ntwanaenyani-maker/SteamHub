import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  getTiDbConfig,
  hashPassword,
  parseCookieHeader,
  signSessionToken,
  tidbDigestFetch,
  verifyPassword,
  verifySessionToken,
  type SignedSessionPayload,
} from './server/tidbAuth.ts';
import {
  getAllHubAppEntries,
  getHubApp,
  isSafeHttpsUrl,
  listHubApps,
  registerHubApp,
  removeHubApp,
  renderRestrictedNoticeHtml,
} from './server/hubRegistry.ts';
import {
  getTiDbPgError,
  initTiDbPg,
  isTiDbPgReady,
  pgDeleteHubApp,
  pgFindUserByIdentifier,
  pgInsertUser,
  pgIsUserRevoked,
  pgListHubApps,
  pgListUsers,
  pgUpdateUserStatus,
  pgUpsertHubApp,
  pingTiDbPg,
  resolveTiDbPgConfig,
} from './server/tidbPg.ts';
import {
  ROLE_ASSISTANT_POLICIES,
  resolveEffectiveAssistantRole,
} from './server/assistantPolicy.ts';
import { askRoleScopedAssistant, type AssistantChatTurn } from './server/geminiAssistant.ts';
import type { RoleKey } from './src/types/steamhub.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_COOKIE = 'steamhub_tidb_sid';
const isProd = process.env.NODE_ENV === 'production';

type Region = 'Gauteng North' | 'Limpopo' | 'Western Cape' | 'KwaZulu-Natal';

interface ServerUserRecord {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  passwordHash: string;
  role: RoleKey;
  region: Region;
  status: 'active' | 'disabled';
  createdAt: string;
}

const VALID_ROLES = new Set<RoleKey>([
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
]);

const VALID_REGIONS = new Set<Region>([
  'Gauteng North',
  'Limpopo',
  'Western Cape',
  'KwaZulu-Natal',
]);

// Server-side user registry (synced with TiDB Cloud Data Service when endpoint env vars are configured)
const users = new Map<string, ServerUserRecord>();
const revokedSessionIds = new Set<string>();

function seedServerUsers() {
  const defaults: Array<Omit<ServerUserRecord, 'passwordHash' | 'createdAt'> & { pass: string }> = [
    {
      uid: 'u-super',
      username: 'director.steamhub',
      displayName: 'Thandiwe Nkosi',
      email: 'thandiwe@steam4kids.example',
      pass: 'SteamHub2026!',
      role: 'super_admin',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-admin',
      username: 'admin.radebe',
      displayName: 'Kagiso Radebe',
      email: 'kagiso.radebe@steam4kids.example',
      pass: 'Admin2026!',
      role: 'admin',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-reg-limpopo',
      username: 'mgr.mokoena',
      displayName: 'Lindiwe Mokoena',
      email: 'lindiwe.m@steam4kids.example',
      pass: 'Manager2026!',
      role: 'regional_manager',
      region: 'Limpopo',
      status: 'active',
    },
    {
      uid: 'u-teacher-1',
      username: 'mr.dlamini',
      displayName: 'Sipho Dlamini',
      email: 'sipho.dlamini@steam4kids.example',
      pass: 'Teach2026!',
      role: 'teacher',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-learner-1',
      username: 'ava.mokoena',
      displayName: 'Ava Mokoena',
      email: 'ava.mokoena@steam4kids.example',
      pass: 'Learn2026!',
      role: 'learner',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-parent-1',
      username: 'parent.mokoena',
      displayName: 'Palesa Mokoena',
      email: 'palesa.mokoena@steam4kids.example',
      pass: 'Parent2026!',
      role: 'parent',
      region: 'Gauteng North',
      status: 'active',
    },
    {
      uid: 'u-billing-1',
      username: 'finance.naidoo',
      displayName: 'Devika Naidoo',
      email: 'devika.naidoo@steam4kids.example',
      pass: 'Billing2026!',
      role: 'billing_officer',
      region: 'KwaZulu-Natal',
      status: 'active',
    },
  ];
  for (const item of defaults) {
    users.set(item.username, {
      uid: item.uid,
      username: item.username,
      displayName: item.displayName,
      email: item.email,
      passwordHash: hashPassword(item.pass),
      role: item.role,
      region: item.region,
      status: item.status,
      createdAt: new Date().toISOString(),
    });
  }
}

seedServerUsers();

function findUserByIdentifier(identifier: string): ServerUserRecord | undefined {
  const norm = identifier.trim().toLowerCase();
  const direct = users.get(norm);
  if (direct) return direct;
  for (const rec of users.values()) {
    if (rec.email.toLowerCase() === norm) return rec;
  }
  return undefined;
}

function publicUser(rec: ServerUserRecord) {
  return {
    uid: rec.uid,
    username: rec.username,
    displayName: rec.displayName,
    email: rec.email,
    role: rec.role,
    region: rec.region,
    status: rec.status,
    createdAt: rec.createdAt,
  };
}

interface AuthedRequest extends Request {
  sessionUser?: SignedSessionPayload;
}

function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    maxAge: 1000 * 60 * 60 * 12,
    path: '/',
  });
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const cookies = parseCookieHeader(req.headers.cookie);
  const authHeader = req.headers.authorization;
  const bearer =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const token = bearer || cookies[SESSION_COOKIE];
  const payload = verifySessionToken(token);
  if (!payload || revokedSessionIds.has(payload.uid)) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (isTiDbPgReady()) {
    try {
      if (await pgIsUserRevoked(payload.uid)) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
    } catch {
      // Allow token verification if DB ping transiently fails
    }
  }
  req.sessionUser = payload;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.sessionUser) return res.status(401).json({ error: 'Authentication required.' });
  if (!['super_admin', 'admin'].includes(req.sessionUser.role)) {
    return res.status(403).json({ error: 'Administrator permission required.' });
  }
  next();
}

// Simple in-memory rate limiter for auth endpoints
const attempts = new Map<string, { count: number; resetAt: number }>();
function rateLimitAuth(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  if (entry.count >= 25) {
    return res.status(429).json({ error: 'Too many authentication attempts. Try again shortly.' });
  }
  entry.count += 1;
  next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Initialize TiDB Cloud Starter (PostgreSQL-compatible) when configured via Secrets
  const pgBoot = await initTiDbPg([...users.values()], getAllHubAppEntries());
  if (pgBoot.connected) {
    console.log(`TiDB Cloud PostgreSQL connected (db: ${pgBoot.database || 'postgres'})`);
    try {
      const savedApps = await pgListHubApps();
      for (const saved of savedApps) {
        if (!getHubApp(saved.id) && isSafeHttpsUrl(saved.url)) {
          registerHubApp(saved);
        }
      }
    } catch {
      // Non-fatal: keep default allowlist
    }
  } else if (resolveTiDbPgConfig().configured) {
    console.warn(`TiDB Cloud PostgreSQL unavailable at boot: ${pgBoot.error || 'connection failed'}`);
  }

  // Health & TiDB Cloud API integration status (never returns keys or passwords!)
  app.get('/api/health', (_req, res) => {
    const cfg = getTiDbConfig();
    const pgCfg = resolveTiDbPgConfig();
    res.json({
      ok: true,
      authProvider: isTiDbPgReady() ? 'tidb-postgresql' : 'tidb-cloud-api',
      tidbConfigured: pgCfg.configured || cfg.configured,
      tidbPostgresConnected: isTiDbPgReady(),
    });
  });

  app.get('/api/tidb/status', async (_req, res) => {
    if (isTiDbPgReady()) {
      const ping = await pingTiDbPg();
      return res.json({
        connected: ping.ok,
        mode: 'tidb-postgresql',
        database: ping.database,
        userCount: ping.userCount,
      });
    }
    const pgCfg = resolveTiDbPgConfig();
    if (pgCfg.configured) {
      return res.json({
        connected: false,
        mode: 'tidb-postgresql',
        message: getTiDbPgError() || 'TiDB Cloud PostgreSQL unreachable; using local server auth store.',
      });
    }
    const cfg = getTiDbConfig();
    if (!cfg.configured) {
      return res.json({
        connected: false,
        mode: 'local-session',
        message:
          'Set TIDB_DATABASE_URL (or TIDB_PG_HOST/USER/PASSWORD) in Secrets to connect live TiDB Cloud PostgreSQL auth.',
      });
    }
    try {
      const check = await tidbDigestFetch('/health');
      return res.json({
        connected: check.ok,
        mode: 'tidb-data-service',
        status: check.status,
      });
    } catch {
      return res.json({
        connected: false,
        mode: 'local-session',
        message: 'TiDB Cloud endpoint unreachable; using local server auth store.',
      });
    }
  });

  // Authenticate via TiDB Cloud Data Service (when configured) or secure scrypt server store
  app.post('/api/auth/login', rateLimitAuth, async (req, res) => {
    const identifier = String(req.body?.identifier || req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!identifier || !password || identifier.length > 160 || password.length > 200) {
      return res.status(400).json({ error: 'Enter your username or email and password.' });
    }

    if (isTiDbPgReady()) {
      try {
        const pgUser = await pgFindUserByIdentifier(identifier);
        if (!pgUser || pgUser.status !== 'active' || !verifyPassword(password, pgUser.passwordHash)) {
          return res.status(401).json({ error: 'Invalid username, email, or password.' });
        }
        revokedSessionIds.delete(pgUser.uid);
        const token = signSessionToken({
          uid: pgUser.uid,
          username: pgUser.username,
          displayName: pgUser.displayName,
          email: pgUser.email,
          role: pgUser.role,
          region: pgUser.region,
        });
        setSessionCookie(res, token);
        return res.json({ user: publicUser(pgUser), source: 'tidb-postgresql' });
      } catch {
        // Fall through cleanly if TiDB connection drops transiently
      }
    }

    const cfg = getTiDbConfig();
    if (cfg.configured) {
      try {
        const remote = await tidbDigestFetch(`/users/by-username?username=${encodeURIComponent(identifier)}`);
        if (remote.ok && remote.data && typeof remote.data === 'object') {
          const rows = (remote.data as { data?: { rows?: Array<Record<string, unknown>> } }).data?.rows || [];
          const row = rows[0];
          if (row && String(row.status) === 'active' && typeof row.password_hash === 'string') {
            if (verifyPassword(password, row.password_hash)) {
              const roleCandidate = String(row.role) as RoleKey;
              const regionCandidate = String(row.region || 'Gauteng North') as Region;
              const user = {
                uid: String(row.id || `tidb-${identifier}`),
                username: String(row.username || identifier),
                displayName: String(row.display_name || identifier),
                email: String(row.email || `${identifier}@steam4kids.example`),
                role: VALID_ROLES.has(roleCandidate) ? roleCandidate : 'learner',
                region: VALID_REGIONS.has(regionCandidate) ? regionCandidate : 'Gauteng North',
                status: 'active' as const,
              };
              const token = signSessionToken(user);
              revokedSessionIds.delete(user.uid);
              setSessionCookie(res, token);
              return res.json({ user, source: 'tidb' });
            }
            return res.status(401).json({ error: 'Invalid credentials.' });
          }
        }
      } catch {
        // Fall through cleanly to local store if remote endpoint is unavailable
      }
    }

    const localUser = findUserByIdentifier(identifier);
    if (!localUser || localUser.status !== 'active' || !verifyPassword(password, localUser.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username, email, or password.' });
    }

    revokedSessionIds.delete(localUser.uid);
    const token = signSessionToken({
      uid: localUser.uid,
      username: localUser.username,
      displayName: localUser.displayName,
      email: localUser.email,
      role: localUser.role,
      region: localUser.region,
    });
    setSessionCookie(res, token);
    return res.json({ user: publicUser(localUser), source: cfg.configured ? 'tidb-fallback' : 'local' });
  });

  // Register a new learner account (public sign-up strictly enforces lowest-privilege learner role)
  app.post('/api/auth/register', rateLimitAuth, async (req, res) => {
    const displayName = String(req.body?.displayName || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const regionRaw = String(req.body?.region || 'Gauteng North') as Region;

    if (
      displayName.length < 2 ||
      displayName.length > 120 ||
      !/^[a-z0-9._-]{3,60}$/.test(username) ||
      !email.includes('@') ||
      password.length < 8 ||
      password.length > 200
    ) {
      return res.status(400).json({
        error: 'Provide a valid name, username (letters/numbers/._-), email, and password (8+ characters).',
      });
    }

    if (findUserByIdentifier(username) || findUserByIdentifier(email)) {
      return res.status(409).json({ error: 'An account with that username or email already exists.' });
    }

    const newUser: ServerUserRecord = {
      uid: `u-${Date.now().toString(36)}`,
      username,
      displayName,
      email,
      passwordHash: hashPassword(password),
      role: 'learner',
      region: VALID_REGIONS.has(regionRaw) ? regionRaw : 'Gauteng North',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    if (isTiDbPgReady()) {
      try {
        const existing =
          (await pgFindUserByIdentifier(username)) || (await pgFindUserByIdentifier(email));
        if (existing) {
          return res.status(409).json({ error: 'An account with that username or email already exists.' });
        }
        await pgInsertUser(newUser);
        users.set(newUser.username, newUser);
        const token = signSessionToken({
          uid: newUser.uid,
          username: newUser.username,
          displayName: newUser.displayName,
          email: newUser.email,
          role: newUser.role,
          region: newUser.region,
        });
        setSessionCookie(res, token);
        return res.status(201).json({ user: publicUser(newUser), source: 'tidb-postgresql' });
      } catch (err) {
        if ((err as { code?: string })?.code === '23505') {
          return res.status(409).json({ error: 'An account with that username or email already exists.' });
        }
        // Fall through to local store on transient error
      }
    }

    users.set(newUser.username, newUser);

    const cfg = getTiDbConfig();
    if (cfg.configured) {
      try {
        await tidbDigestFetch('/users', {
          method: 'POST',
          body: {
            username: newUser.username,
            display_name: newUser.displayName,
            email: newUser.email,
            password_hash: newUser.passwordHash,
            role: newUser.role,
            region: newUser.region,
            status: newUser.status,
          },
        });
      } catch {
        // Account still works in local server registry
      }
    }

    const token = signSessionToken({
      uid: newUser.uid,
      username: newUser.username,
      displayName: newUser.displayName,
      email: newUser.email,
      role: newUser.role,
      region: newUser.region,
    });
    setSessionCookie(res, token);
    return res.status(201).json({ user: publicUser(newUser), source: cfg.configured ? 'tidb' : 'local' });
  });

  // Non-failing session check for initial app boot (avoids 401 console noise when logged out)
  app.get('/api/auth/session', async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = bearer || cookies[SESSION_COOKIE];
    const payload = verifySessionToken(token);
    if (!payload || revokedSessionIds.has(payload.uid)) {
      return res.json({ authenticated: false, user: null });
    }
    if (isTiDbPgReady()) {
      try {
        if (await pgIsUserRevoked(payload.uid)) {
          return res.json({ authenticated: false, user: null });
        }
        const pgUser = await pgFindUserByIdentifier(payload.username);
        return res.json({
          authenticated: true,
          user: pgUser ? publicUser(pgUser) : payload,
        });
      } catch {
        // Fall back to verified token payload on transient error
      }
    }
    const rec = users.get(payload.username);
    return res.json({
      authenticated: true,
      user: rec ? publicUser(rec) : payload,
    });
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    if (isTiDbPgReady()) {
      try {
        const pgUser = await pgFindUserByIdentifier(req.sessionUser!.username);
        if (pgUser) return res.json({ user: publicUser(pgUser) });
      } catch {
        // Fall back to local cache
      }
    }
    const rec = users.get(req.sessionUser!.username);
    if (!rec) {
      return res.json({ user: req.sessionUser });
    }
    return res.json({ user: publicUser(rec) });
  });

  app.post('/api/auth/logout', (_req, res) => {
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
    });
    return res.status(204).end();
  });

  // Admin-only user management endpoints
  app.get('/api/users', requireAuth, requireAdmin, async (_req, res) => {
    if (isTiDbPgReady()) {
      try {
        const rows = await pgListUsers();
        return res.json({ users: rows.map(publicUser), source: 'tidb-postgresql' });
      } catch {
        // Fall back to local cache on transient error
      }
    }
    const list = [...users.values()].map(publicUser);
    return res.json({ users: list, source: 'local' });
  });

  app.post('/api/users', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const displayName = String(req.body?.displayName || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const email = String(req.body?.email || `${username}@steam4kids.example`).trim().toLowerCase();
    const password = String(req.body?.password || 'SteamTemp2026!');
    const role = String(req.body?.role || 'learner') as RoleKey;
    const region = String(req.body?.region || 'Gauteng North') as Region;

    if (!displayName || !/^[a-z0-9._-]{3,60}$/.test(username) || !VALID_ROLES.has(role)) {
      return res.status(400).json({ error: 'Invalid user details.' });
    }
    if ((role === 'admin' || role === 'super_admin') && req.sessionUser!.role !== 'super_admin') {
      return res.status(403).json({ error: 'Only a Super Administrator can create administrator accounts.' });
    }
    if (findUserByIdentifier(username)) {
      return res.status(409).json({ error: 'Username already exists.' });
    }

    const newUser: ServerUserRecord = {
      uid: `u-${Date.now().toString(36)}`,
      username,
      displayName,
      email,
      passwordHash: hashPassword(password),
      role,
      region: VALID_REGIONS.has(region) ? region : 'Gauteng North',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    if (isTiDbPgReady()) {
      try {
        const existing = await pgFindUserByIdentifier(username);
        if (existing) return res.status(409).json({ error: 'Username already exists.' });
        await pgInsertUser(newUser);
      } catch (err) {
        if ((err as { code?: string })?.code === '23505') {
          return res.status(409).json({ error: 'Username or email already exists.' });
        }
        return res.status(500).json({ error: 'Failed to save user to TiDB Cloud.' });
      }
    }
    users.set(newUser.username, newUser);

    return res.status(201).json({ user: publicUser(newUser) });
  });

  app.patch('/api/users/:uid/status', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const status = req.body?.status;
    if (status !== 'active' && status !== 'disabled') {
      return res.status(400).json({ error: 'Status must be active or disabled.' });
    }
    if (req.params.uid === req.sessionUser!.uid) {
      return res.status(400).json({ error: 'You cannot disable your own account.' });
    }
    if (isTiDbPgReady()) {
      try {
        const updated = await pgUpdateUserStatus(req.params.uid, status);
        if (!updated) return res.status(404).json({ error: 'User not found.' });
        if (status === 'disabled') revokedSessionIds.add(updated.uid);
        else revokedSessionIds.delete(updated.uid);
        const localRec = users.get(updated.username);
        if (localRec) localRec.status = status;
        return res.json({ user: publicUser(updated) });
      } catch {
        return res.status(500).json({ error: 'Failed to update user status in TiDB Cloud.' });
      }
    }
    for (const rec of users.values()) {
      if (rec.uid === req.params.uid) {
        rec.status = status;
        if (status === 'disabled') revokedSessionIds.add(rec.uid);
        else revokedSessionIds.delete(rec.uid);
        return res.json({ user: publicUser(rec) });
      }
    }
    return res.status(404).json({ error: 'User not found.' });
  });

  // Innovator Hub allowlisted app links & opaque in-app launcher
  app.get('/api/hub/apps', (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = bearer || cookies[SESSION_COOKIE];
    const payload = verifySessionToken(token);
    const isAdmin =
      !!payload &&
      !revokedSessionIds.has(payload.uid) &&
      (payload.role === 'super_admin' || payload.role === 'admin');
    return res.json({ apps: listHubApps(isAdmin), canViewUrls: isAdmin });
  });

  app.post('/api/hub/apps', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const id = String(req.body?.id || '').trim().toLowerCase();
    const name = String(req.body?.name || '').trim();
    const url = String(req.body?.url || '').trim();
    if (!id || !name || !isSafeHttpsUrl(url)) {
      return res.status(400).json({ error: 'Provide a valid app ID, name, and public HTTPS URL.' });
    }
    try {
      const created = registerHubApp({
        id,
        name,
        url,
        framePolicy: req.body?.framePolicy === 'restricted' ? 'restricted' : 'direct',
      });
      if (isTiDbPgReady()) {
        await pgUpsertHubApp(created).catch(() => undefined);
      }
      return res.status(201).json({ app: created });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid app configuration.' });
    }
  });

  app.delete('/api/hub/apps/:appId', requireAuth, requireAdmin, async (req: AuthedRequest, res) => {
    const appId = String(req.params.appId || '');
    const removed = removeHubApp(appId);
    if (!removed) return res.status(404).json({ error: 'App not found.' });
    if (isTiDbPgReady()) {
      await pgDeleteHubApp(appId).catch(() => undefined);
    }
    return res.status(204).end();
  });

  app.get('/api/hub/launch/:appId', (req, res) => {
    const appId = String(req.params.appId || '').trim().toLowerCase();
    const theme = req.query.theme === 'dark' ? 'dark' : 'light';
    const entry = getHubApp(appId);
    if (!entry) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.status(404).send(renderRestrictedNoticeHtml('Requested tool', theme));
    }
    if (entry.framePolicy === 'builtin') {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(204).end();
    }
    const targetUrl = entry.embedUrl || entry.url;
    if (entry.framePolicy === 'restricted' || !isSafeHttpsUrl(targetUrl)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(renderRestrictedNoticeHtml(entry.name, theme));
    }
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    return res.redirect(302, targetUrl);
  });

  // Role-scoped Gemini Help Assistant (uses server-side GEMINI_API_KEY + gemini-helium free model)
  const assistantAttempts = new Map<string, { count: number; resetAt: number }>();
  function rateLimitAssistant(req: Request, res: Response, next: NextFunction) {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const entry = assistantAttempts.get(key);
    if (!entry || entry.resetAt < now) {
      assistantAttempts.set(key, { count: 1, resetAt: now + 60 * 1000 });
      return next();
    }
    if (entry.count >= 20) {
      return res.status(429).json({ error: 'Too many assistant messages. Please wait a minute.' });
    }
    entry.count += 1;
    next();
  }

  function getVerifiedSessionRole(req: Request): RoleKey | null {
    const cookies = parseCookieHeader(req.headers.cookie);
    const authHeader = req.headers.authorization;
    const bearer =
      authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const token = bearer || cookies[SESSION_COOKIE];
    const payload = verifySessionToken(token);
    if (!payload || revokedSessionIds.has(payload.uid)) return null;
    return payload.role;
  }

  app.get('/api/assistant/policy', (req, res) => {
    const verifiedRole = getVerifiedSessionRole(req);
    const effectiveRole = resolveEffectiveAssistantRole(verifiedRole, req.query.role);
    const policy = ROLE_ASSISTANT_POLICIES[effectiveRole];
    return res.json({
      role: policy.role,
      label: policy.label,
      scopeSummary: policy.scopeSummary,
      starterPrompts: policy.starterPrompts,
    });
  });

  app.post('/api/assistant/chat', rateLimitAssistant, async (req, res) => {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message || message.length > 1200) {
      return res.status(400).json({ error: 'Please enter a question under 1,200 characters.' });
    }
    const verifiedRole = getVerifiedSessionRole(req);
    const effectiveRole = resolveEffectiveAssistantRole(verifiedRole, req.body?.role);
    const history = Array.isArray(req.body?.history)
      ? (req.body.history as AssistantChatTurn[])
      : [];

    const result = await askRoleScopedAssistant({
      role: effectiveRole,
      message,
      history,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    const policy = ROLE_ASSISTANT_POLICIES[effectiveRole];
    return res.json({
      reply: result.reply,
      blocked: Boolean(result.blocked),
      role: policy.role,
      roleLabel: policy.label,
    });
  });

  // Mount Vite middleware in development, static dist in production
  if (!isProd) {
    // Vite 8 still calls transport.connect() inside @vite/client even when hmr/ws are false.
    // Serve a clean no-WebSocket client shim so the app never logs WebSocket errors behind proxies.
    const NO_WS_VITE_CLIENT = `
export class ErrorOverlay extends HTMLElement {}
export function injectQuery(url, queryToInject) {
  if (!url) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + queryToInject;
}
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
`.trim();

    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.send(NO_WS_VITE_CLIENT);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SteamHub server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SteamHub server:', err);
  process.exit(1);
});
