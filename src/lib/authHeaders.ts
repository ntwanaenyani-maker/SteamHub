import { getSupabaseAccessToken } from './supabase';

/**
 * Builds request headers including a fresh Supabase access token (when signed in)
 * and a same-origin custom header for CSRF protection on API mutations.
 */
export async function getAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SteamHub',
    ...extra,
  };
  try {
    const token = await getSupabaseAccessToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fall back to cookie session if Supabase access token is unavailable
  }
  return headers;
}
