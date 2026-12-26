import { createClient, type Session, type SupabaseClient, type User as SupabaseUser } from '@supabase/supabase-js';
import type { PlatformSettings, RoleKey, UserRecord } from '../types/steamhub';

const BOOTSTRAP_ADMIN_EMAIL = 'ntwanaenyani@gmail.com';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  '';

export const supabase: SupabaseClient | null =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      })
    : null;

let cachedAccessToken: string | null = null;
let hasActiveSession = false;

export function isSupabaseConfigured(): boolean {
  return Boolean(supabase);
}

export function hasSupabaseSession(): boolean {
  return hasActiveSession && Boolean(cachedAccessToken);
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token || null;
    cachedAccessToken = token;
    hasActiveSession = Boolean(token);
    return token;
  } catch {
    return cachedAccessToken;
  }
}

export async function getSupabaseSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  cachedAccessToken = data.session?.access_token || null;
  hasActiveSession = Boolean(data.session);
  return data.session;
}

export function onSupabaseAuthStateChange(
  callback: (
    user: SupabaseUser | null,
    session: Session | null,
    event?: string
  ) => void | Promise<void>
): () => void {
  if (!supabase) {
    return () => {};
  }

  // Hydrate initial session once on mount
  void supabase.auth.getSession().then(({ data }) => {
    cachedAccessToken = data.session?.access_token || null;
    hasActiveSession = Boolean(data.session);
    if (data.session?.user) {
      void callback(data.session.user, data.session, 'INITIAL_SESSION');
    }
  });

  const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
    cachedAccessToken = session?.access_token || null;
    hasActiveSession = Boolean(session);
    void callback(session?.user || null, session, event);
  });

  return () => {
    listener.subscription.unsubscribe();
  };
}

export function buildUserRecordFromSupabase(
  sbUser: SupabaseUser,
  existing?: Partial<UserRecord>
): UserRecord {
  const email = (sbUser.email || '').toLowerCase();
  const isVerified = Boolean(sbUser.email_confirmed_at);
  const isBootstrap = isVerified && email === BOOTSTRAP_ADMIN_EMAIL;
  const meta = (sbUser.user_metadata || {}) as Record<string, unknown>;
  const metaName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (typeof meta.display_name === 'string' && meta.display_name) ||
    undefined;
  const metaAvatar =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    undefined;

  const fallbackName = email ? email.split('@')[0].replace(/[._-]+/g, ' ') : 'SteamHub User';
  const usernameBase = (email.split('@')[0] || sbUser.id.slice(0, 12))
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');

  const role: RoleKey = existing?.role || (isBootstrap ? 'super_admin' : 'learner');

  return {
    id: sbUser.id,
    username: existing?.username || usernameBase || sbUser.id.slice(0, 10),
    displayName: (existing?.displayName || metaName || fallbackName).slice(0, 120),
    ...(existing?.nickname ? { nickname: existing.nickname.slice(0, 60) } : {}),
    email,
    role,
    status: existing?.status === 'disabled' ? 'disabled' : 'active',
    region: existing?.region || 'Gauteng North',
    avatarEmoji: existing?.avatarEmoji || (isBootstrap ? '🛡️' : '🚀'),
    avatarUrl: existing?.avatarUrl || metaAvatar,
    bio: existing?.bio,
    points: typeof existing?.points === 'number' ? existing.points : 0,
    streakDays: typeof existing?.streakDays === 'number' ? existing.streakDays : 1,
    courseIds: existing?.courseIds || ['Coding Foundations'],
    appIds: existing?.appIds || ['makecode', 'scratch', 'tinkercad', 'codeorg'],
    linkedLearnerIds: existing?.linkedLearnerIds || [],
    lastActiveAt: new Date().toISOString(),
    createdAt: existing?.createdAt || new Date().toISOString(),
  };
}

export async function syncSupabaseUserProfile(sbUser: SupabaseUser): Promise<UserRecord> {
  if (!supabase) {
    return buildUserRecordFromSupabase(sbUser);
  }

  let existingData: Partial<UserRecord> | undefined;
  try {
    const { data, error } = await supabase
      .from('steamhub_profiles')
      .select(
        'id, display_name, nickname, role, status, region, avatar_emoji, avatar_url, bio, points, streak_days, course_ids, app_ids, linked_learner_ids, created_at'
      )
      .eq('id', sbUser.id)
      .maybeSingle();

    if (!error && data) {
      existingData = {
        displayName: typeof data.display_name === 'string' ? data.display_name : undefined,
        nickname: typeof data.nickname === 'string' ? data.nickname : undefined,
        role: typeof data.role === 'string' ? (data.role as RoleKey) : undefined,
        status: data.status === 'disabled' ? 'disabled' : 'active',
        region: typeof data.region === 'string' ? (data.region as UserRecord['region']) : undefined,
        avatarEmoji: typeof data.avatar_emoji === 'string' ? data.avatar_emoji : undefined,
        avatarUrl: typeof data.avatar_url === 'string' ? data.avatar_url : undefined,
        bio: typeof data.bio === 'string' ? data.bio : undefined,
        points: typeof data.points === 'number' ? data.points : undefined,
        streakDays: typeof data.streak_days === 'number' ? data.streak_days : undefined,
        courseIds: Array.isArray(data.course_ids) ? (data.course_ids as string[]) : undefined,
        appIds: Array.isArray(data.app_ids) ? (data.app_ids as string[]) : undefined,
        linkedLearnerIds: Array.isArray(data.linked_learner_ids)
          ? (data.linked_learner_ids as string[])
          : undefined,
        createdAt: typeof data.created_at === 'string' ? data.created_at : undefined,
      };
    }
  } catch {
    // Allow sign-in to proceed even before SQL schema tables are created
  }

  const record = buildUserRecordFromSupabase(sbUser, existingData);

  if (!existingData) {
    try {
      // RLS enforces role = 'learner' on self-insert; bootstrap admin elevation is verified server-side.
      await supabase.from('steamhub_profiles').insert({
        id: record.id,
        email: record.email.slice(0, 160),
        display_name: record.displayName.slice(0, 120),
        role: 'learner',
        status: 'active',
        region: record.region,
        avatar_emoji: (record.avatarEmoji || '🚀').slice(0, 16),
        avatar_url: record.avatarUrl ? record.avatarUrl.slice(0, 500) : null,
        points: record.points,
        streak_days: record.streakDays,
        course_ids: record.courseIds.slice(0, 30),
        app_ids: record.appIds.slice(0, 30),
        linked_learner_ids: record.linkedLearnerIds.slice(0, 15),
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Ignore table-missing, duplicate key, or RLS errors until schema.sql is applied
    }
  }

  return record;
}

export async function signInWithSupabaseGoogle(): Promise<void> {
  if (!supabase) {
    throw new Error(
      'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings -> Secrets.'
    );
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) {
    throw new Error(error.message || 'Unable to start Google sign-in with Supabase.');
  }
}

export async function signInWithSupabaseEmailPassword(
  email: string,
  password: string
): Promise<UserRecord> {
  if (!supabase) {
    throw new Error(
      'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings -> Secrets.'
    );
  }
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error || !data.user) {
    throw new Error(error?.message || 'Invalid email or password.');
  }
  cachedAccessToken = data.session?.access_token || null;
  hasActiveSession = Boolean(data.session);
  return syncSupabaseUserProfile(data.user);
}

export async function signUpWithSupabaseEmailPassword(params: {
  email: string;
  password: string;
  displayName: string;
  region?: string;
}): Promise<{ user: UserRecord | null; needsEmailConfirmation: boolean }> {
  if (!supabase) {
    throw new Error(
      'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings -> Secrets.'
    );
  }
  const { data, error } = await supabase.auth.signUp({
    email: params.email.trim(),
    password: params.password,
    options: {
      emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      data: {
        display_name: params.displayName.trim().slice(0, 120),
        full_name: params.displayName.trim().slice(0, 120),
        region: params.region || 'Gauteng North',
      },
    },
  });
  if (error) {
    throw new Error(error.message || 'Unable to register account with Supabase.');
  }
  if (!data.user) {
    return { user: null, needsEmailConfirmation: true };
  }
  if (!data.session) {
    return { user: null, needsEmailConfirmation: true };
  }
  cachedAccessToken = data.session.access_token;
  hasActiveSession = true;
  const user = await syncSupabaseUserProfile(data.user);
  return { user, needsEmailConfirmation: false };
}

export async function requestSupabasePasswordReset(email: string): Promise<void> {
  if (!supabase) {
    throw new Error(
      'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings -> Secrets.'
    );
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
  if (error) {
    throw new Error(error.message || 'Unable to send password reset email.');
  }
}

export async function updateSupabasePassword(newPassword: string): Promise<void> {
  if (!supabase) {
    throw new Error(
      'Supabase Auth is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings -> Secrets.'
    );
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    throw new Error(error.message || 'Unable to update password.');
  }
}

export async function signOutSupabase(): Promise<void> {
  cachedAccessToken = null;
  hasActiveSession = false;
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function fetchSiteConfigFromSupabase(): Promise<PlatformSettings | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase
      .from('steamhub_site_config')
      .select('config')
      .eq('id', 'default')
      .maybeSingle();
    if (error || !data?.config) return null;
    return data.config as PlatformSettings;
  } catch {
    return null;
  }
}

export async function saveSiteConfigToSupabase(config: PlatformSettings): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from('steamhub_site_config').upsert(
      {
        id: 'default',
        config,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}
