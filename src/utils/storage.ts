import type { AppStateData } from '../types/steamhub';
import { createSeedData } from '../data/seedData';

const STORAGE_KEY = 'steamhub_workspace_v2';
const THEME_KEY = 'steamhub_theme';
const SESSION_USER_KEY = 'steamhub_active_user_id';
const IDB_NAME = 'SteamHubOfflineDB';
const IDB_STORE = 'avatars';

export function loadWorkspaceState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as Partial<AppStateData>;
    const seed = createSeedData();
    return {
      users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : seed.users,
      apps: Array.isArray(parsed.apps) && parsed.apps.length ? parsed.apps : seed.apps,
      content: Array.isArray(parsed.content) ? parsed.content : seed.content,
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : seed.submissions,
      groups: Array.isArray(parsed.groups) ? parsed.groups : seed.groups,
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : seed.invoices,
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : seed.meetings,
      messages: Array.isArray(parsed.messages) ? parsed.messages : seed.messages,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : seed.notifications,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : seed.sessions,
      activityTimeline:
        Array.isArray(parsed.activityTimeline) && parsed.activityTimeline.length
          ? parsed.activityTimeline
          : seed.activityTimeline,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
      offlineQueue: Array.isArray(parsed.offlineQueue) ? parsed.offlineQueue : [],
    };
  } catch {
    return createSeedData();
  }
}

export function saveWorkspaceState(state: AppStateData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadThemePreference(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback light
  }
  return 'light';
}

export function saveThemePreference(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function loadLastUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_USER_KEY);
  } catch {
    return null;
  }
}

export function saveLastUserId(userId: string | null): void {
  try {
    if (userId) localStorage.setItem(SESSION_USER_KEY, userId);
    else localStorage.removeItem(SESSION_USER_KEY);
  } catch {
    // Ignore
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineAvatarDataUrl(userId: string, dataUrl: string): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, userId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Fallback safely when IndexedDB is unavailable
  }
}

export async function loadOfflineAvatarDataUrl(userId: string): Promise<string | null> {
  try {
    const db = await openOfflineDb();
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(userId);
      req.onsuccess = () => {
        db.close();
        resolve(typeof req.result === 'string' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error);
      };
    });
  } catch {
    return null;
  }
}

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffMin = Math.floor((Date.now() - ts) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
