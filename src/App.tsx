import React, { useEffect, useMemo, useState } from 'react';
import {
  Home,
  LayoutDashboard,
  BarChart3,
  Rocket,
  BookOpen,
  Users,
  FolderKanban,
  CalendarDays,
  MessageSquare,
  Receipt,
  Trophy,
  Bell,
  SlidersHorizontal,
  ShieldAlert,
  UserCircle,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  FileText,
  ClipboardList,
} from 'lucide-react';
import type {
  AppStateData,
  ContentItem,
  FormSubmissionRecord,
  HomePageTheme,
  NavSection,
  PlatformSettings,
  RoleKey,
  SteamApp,
  UserRecord,
} from './types/steamhub';
import {
  ROLE_LABELS,
  canUserAccessSection,
  getEffectiveSections,
  isAddonEnabled,
  isAdminRole,
} from './utils/rbac';
import { COURSES } from './data/seedData';
import {
  HOME_THEME_EDITORIAL_IMAGE,
  HOME_THEME_MIDNIGHT_IMAGE,
} from './data/defaultSiteConfig';
import {
  loadLastUserId,
  loadThemePreference,
  loadWorkspaceState,
  saveLastUserId,
  saveThemePreference,
  saveWorkspaceState,
} from './utils/storage';
import { useOnlineStatus, usePushNotifications } from './hooks/usePWA';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, signOutFirebase, syncFirebaseUserProfile } from './lib/firebase';
import { getAuthHeaders } from './lib/authHeaders';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { Avatar } from './components/Avatar';
import { LoginView, type AuthenticatedServerUser } from './components/LoginView';
import { SteamHubAssistant } from './components/SteamHubAssistant';
import { WhatsAppWidget } from './components/WhatsAppWidget';
import { ScreenGuardOverlay } from './components/ScreenGuardOverlay';
import { HomePageView } from './components/HomePageView';
import { CustomPageView } from './components/CustomPageView';
import { FormsDirectoryView } from './components/CustomFormRenderer';
import { AdminSettingsView } from './components/AdminSettingsView';
import { OverviewView } from './components/OverviewView';
import { AdminAnalyticsView } from './components/AdminAnalyticsView';
import { InnovatorHubView } from './components/InnovatorHubView';
import { ContentLibraryView } from './components/ContentLibraryView';
import { UsersAdminView } from './components/UsersAdminView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileView } from './components/ProfileView';
import {
  AuditLogView,
  BillingView,
  GroupsView,
  LeaderboardView,
  MeetingsView,
  MessagesView,
} from './components/SecondaryViews';

const NAV_META: Record<NavSection, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  home: { label: 'Home Page', icon: Home },
  overview: { label: 'Overview', icon: LayoutDashboard },
  analytics: { label: 'Analytics', icon: BarChart3 },
  hub: { label: 'Innovator Hub', icon: Rocket },
  content: { label: 'Content', icon: BookOpen },
  pages: { label: 'Custom Pages', icon: FileText },
  forms: { label: 'Campus Forms', icon: ClipboardList },
  groups: { label: 'Groups', icon: FolderKanban },
  users: { label: 'Users & RBAC', icon: Users },
  meetings: { label: 'Meetings', icon: CalendarDays },
  messages: { label: 'Messages', icon: MessageSquare },
  billing: { label: 'Billing', icon: Receipt },
  leaderboard: { label: 'Leaderboard', icon: Trophy },
  notifications: { label: 'Notifications', icon: Bell },
  settings: { label: 'Settings & Addons', icon: SlidersHorizontal },
  audit: { label: 'Audit log', icon: ShieldAlert },
  profile: { label: 'Profile', icon: UserCircle },
};

function SteamHubApp() {
  const [data, setData] = useState<AppStateData>(() => loadWorkspaceState());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadThemePreference());
  const [activeUserId, setActiveUserId] = useState<string | null>(() => loadLastUserId());
  const [rolePreview, setRolePreview] = useState<RoleKey | null>(null);
  const [section, setSection] = useState<NavSection>('overview');
  const [selectedCustomPageId, setSelectedCustomPageId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasServerAuth, setHasServerAuth] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const { permission: pushPermission, requestPermission, sendNativePushNotification } =
    usePushNotifications();

  // Persist workspace locally for seamless offline support
  useEffect(() => {
    saveWorkspaceState(data);
  }, [data]);

  // Apply Tailwind class-based dark mode cleanly
  useEffect(() => {
    saveThemePreference(theme);
  }, [theme]);

  // Restore Firebase Authentication session when present
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) return;
      try {
        const synced = await syncFirebaseUserProfile(fbUser);
        setData((prev) => {
          const exists = prev.users.find((u) => u.id === synced.id);
          if (exists) {
            return {
              ...prev,
              users: prev.users.map((u) =>
                u.id === synced.id ? { ...u, ...synced, lastActiveAt: new Date().toISOString() } : u
              ),
            };
          }
          return { ...prev, users: [synced, ...prev.users] };
        });
        setActiveUserId(synced.id);
        saveLastUserId(synced.id);
        setHasServerAuth(true);
      } catch {
        // Keep existing local session if Firestore rules reject profile sync
      }
    });
    return unsubscribe;
  }, []);

  // Attempt to restore an active server session on mount
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        const srv = payload?.authenticated ? (payload?.user as AuthenticatedServerUser | undefined) : undefined;
        if (srv && !cancelled) {
          setData((prev) => {
            const exists = prev.users.find((u) => u.id === srv.uid || u.username === srv.username);
            setHasServerAuth(true);
            if (exists) {
              setActiveUserId(exists.id);
              saveLastUserId(exists.id);
              return prev;
            }
            const created: UserRecord = {
              id: srv.uid,
              username: srv.username,
              displayName: srv.displayName,
              email: srv.email,
              role: srv.role,
              status: srv.status,
              region: srv.region,
              avatarEmoji: '🌟',
              points: 0,
              streakDays: 1,
              courseIds: ['Coding Foundations'],
              appIds: ['makecode', 'scratch', 'tinkercad'],
              linkedLearnerIds: [],
              lastActiveAt: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            };
            setActiveUserId(created.id);
            saveLastUserId(created.id);
            return { ...prev, users: [created, ...prev.users] };
          });
        }
      })
      .catch(() => {
        // Offline or no active cookie; keep local session cleanly
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Hydrate shared Home Page & Settings from server when newer
  useEffect(() => {
    let cancelled = false;
    fetch('/api/site-config', { credentials: 'same-origin' })
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        const srvCfg = payload?.config as PlatformSettings | undefined;
        if (srvCfg && !cancelled) {
          setData((prev) => {
            if (!prev.siteConfig?.updatedAt || srvCfg.updatedAt > prev.siteConfig.updatedAt) {
              return { ...prev, siteConfig: srvCfg };
            }
            return prev;
          });
        }
      })
      .catch(() => {
        // Offline or unreachable server; local workspace siteConfig remains active
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const activeUser = useMemo(
    () => data.users.find((u) => u.id === activeUserId) || null,
    [data.users, activeUserId]
  );

  const effectiveRole: RoleKey = useMemo(() => {
    if (!activeUser) return 'learner';
    if (
      isAdminRole(activeUser.role) &&
      data.siteConfig.allowInAppRolePreview !== false &&
      rolePreview
    ) {
      return rolePreview;
    }
    return activeUser.role;
  }, [activeUser, rolePreview, data.siteConfig.allowInAppRolePreview]);

  const navSections = useMemo(
    () => getEffectiveSections(effectiveRole, activeUser, data.siteConfig.addons),
    [effectiveRole, activeUser, data.siteConfig.addons]
  );

  const sidebarPinnedPages = useMemo(() => {
    if (!navSections.includes('pages')) return [];
    return (data.siteConfig.customPages || []).filter((pg) => {
      if (!pg.published || !pg.showInSidebar) return false;
      if (isAdminRole(effectiveRole) || pg.allowedRoles === 'all') return true;
      return pg.allowedRoles.includes(effectiveRole);
    });
  }, [navSections, data.siteConfig.customPages, effectiveRole]);

  // Keep active section allowed for current role, addon config, and per-user access limits
  useEffect(() => {
    if (
      activeUser &&
      !canUserAccessSection(effectiveRole, section, activeUser, data.siteConfig.addons)
    ) {
      setSection(navSections[0] || 'home');
    }
  }, [activeUser, effectiveRole, section, data.siteConfig.addons, navSections]);

  const appendAudit = (action: string, target: string, detail: string) => {
    if (!activeUser) return;
    setData((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `aud-${Date.now()}`,
          actorId: activeUser.id,
          actorName: activeUser.displayName,
          action,
          target,
          detail,
          createdAt: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ].slice(0, 60),
    }));
  };

  const recordOfflineQueue = (
    type: AppStateData['offlineQueue'][number]['type'],
    label: string,
    payload: Record<string, unknown>
  ) => {
    if (isOnline) return;
    setData((prev) => ({
      ...prev,
      offlineQueue: [
        {
          id: `oq-${Date.now()}`,
          type,
          label,
          payload,
          createdAt: new Date().toISOString(),
        },
        ...prev.offlineQueue,
      ],
    }));
  };

  const handleSyncNow = () => {
    if (!isOnline) {
      showToast('Still offline. Changes remain safely stored on this device.');
      return;
    }
    const count = data.offlineQueue.length;
    setData((prev) => ({ ...prev, offlineQueue: [] }));
    showToast(count > 0 ? `Synced ${count} offline change${count === 1 ? '' : 's'}.` : 'All cached content is up to date.');
  };

  const handleServerAuthSuccess = (srv: AuthenticatedServerUser) => {
    setData((prev) => {
      const existing = prev.users.find((u) => u.id === srv.uid || u.username === srv.username);
      if (existing) {
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === existing.id ? { ...u, lastActiveAt: new Date().toISOString() } : u
          ),
        };
      }
      const nextUser: UserRecord = {
        id: srv.uid,
        username: srv.username,
        displayName: srv.displayName,
        email: srv.email,
        role: srv.role,
        status: srv.status,
        region: srv.region,
        avatarEmoji: '🚀',
        points: 0,
        streakDays: 1,
        courseIds: ['Coding Foundations'],
        appIds: ['makecode', 'scratch', 'tinkercad', 'codeorg'],
        linkedLearnerIds: [],
        lastActiveAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      return { ...prev, users: [nextUser, ...prev.users] };
    });
    const matched = data.users.find((u) => u.id === srv.uid || u.username === srv.username);
    const chosenId = matched?.id || srv.uid;
    setActiveUserId(chosenId);
    saveLastUserId(chosenId);
    setHasServerAuth(true);
    setRolePreview(null);
    setSection('overview');
  };

  const handleFirebaseAuthSuccess = (user: UserRecord) => {
    setData((prev) => {
      const existing = prev.users.find((u) => u.id === user.id || u.email === user.email);
      if (existing) {
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === existing.id ? { ...u, ...user, lastActiveAt: new Date().toISOString() } : u
          ),
        };
      }
      return { ...prev, users: [user, ...prev.users] };
    });
    setActiveUserId(user.id);
    saveLastUserId(user.id);
    setHasServerAuth(true);
    setRolePreview(null);
    setSection(isAdminRole(user.role) ? 'analytics' : 'overview');
  };

  const handleDemoSignIn = (role: RoleKey) => {
    const match = data.users.find((u) => u.role === role && u.status === 'active') || data.users[0];
    setActiveUserId(match.id);
    saveLastUserId(match.id);
    setHasServerAuth(false);
    setRolePreview(null);
    setSection(isAdminRole(role) ? 'analytics' : 'overview');
  };

  const handleLogout = async () => {
    await signOutFirebase().catch(() => {});
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    setActiveUserId(null);
    saveLastUserId(null);
    setHasServerAuth(false);
    setRolePreview(null);
    setSection('overview');
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNavigate = (target: NavSection) => {
    setSection(target);
    setMobileMenuOpen(false);
    if (activeUser) {
      setData((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) =>
          s.userId === activeUser.id && s.status !== 'revoked'
            ? { ...s, currentView: NAV_META[target].label, lastActiveAt: new Date().toISOString() }
            : s
        ),
      }));
    }
  };

  const saveSiteConfig = (nextConfig: PlatformSettings, auditLabel: string) => {
    setData((prev) => ({ ...prev, siteConfig: nextConfig }));
    appendAudit('Updated platform settings', auditLabel, 'Saved settings, theme, addons, or capture rules.');
    if (!hasServerAuth && !auth.currentUser) {
      return;
    }
    getAuthHeaders({ 'Content-Type': 'application/json' })
      .then((headers) =>
        fetch('/api/site-config', {
          method: 'PUT',
          headers,
          credentials: 'same-origin',
          body: JSON.stringify(nextConfig),
        })
      )
      .catch(() => {
        // Local storage state stays updated even offline
      });
  };

  const handleQuickSwitchHomeTheme = (nextTheme: HomePageTheme) => {
    const curr = data.siteConfig;
    const swapHero =
      curr.homePage.heroImageUrl === HOME_THEME_EDITORIAL_IMAGE ||
      curr.homePage.heroImageUrl === HOME_THEME_MIDNIGHT_IMAGE;
    const nextConfig: PlatformSettings = {
      ...curr,
      homePage: {
        ...curr.homePage,
        theme: nextTheme,
        heroImageUrl: swapHero
          ? nextTheme === 'midnight'
            ? HOME_THEME_MIDNIGHT_IMAGE
            : HOME_THEME_EDITORIAL_IMAGE
          : curr.homePage.heroImageUrl,
        updatedAt: new Date().toISOString(),
      },
      updatedAt: new Date().toISOString(),
    };
    saveSiteConfig(
      nextConfig,
      `Switched Home theme to ${nextTheme === 'midnight' ? 'Midnight Innovation Lab' : 'Editorial Studio Light'}`
    );
    showToast(`Home Page theme switched to ${nextTheme === 'midnight' ? 'Midnight Lab' : 'Editorial Studio'}.`);
  };

  const guardAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-screen-guard');
  const assistantAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-gemini-assistant');
  const whatsappAddonEnabled = isAddonEnabled(data.siteConfig.addons, 'addon-whatsapp-chat');
  const viewerLabel = activeUser
    ? `${activeUser.displayName} · ${activeUser.email} · ${activeUser.region}`
    : `${data.siteConfig.brandName} Visitor`;

  const recordFormSubmission = (record: FormSubmissionRecord) => {
    setData((prev) => ({
      ...prev,
      formSubmissions: [record, ...prev.formSubmissions].slice(0, 200),
    }));
    appendAudit('Submitted form', record.formTitle, `Recorded submission by ${record.submittedBy}.`);
    showToast(`Submitted "${record.formTitle}".`);
  };

  if (!activeUser) {
    return (
      <>
        <ScreenGuardOverlay
          security={data.siteConfig.security}
          addonEnabled={guardAddonEnabled}
          isAuthenticated={false}
          viewerLabel={viewerLabel}
        />
        <LoginView
          theme={theme}
          siteConfig={data.siteConfig}
          onToggleTheme={handleToggleTheme}
          onFirebaseAuthSuccess={handleFirebaseAuthSuccess}
          onServerAuthSuccess={handleServerAuthSuccess}
          onDemoSignIn={handleDemoSignIn}
        />
      </>
    );
  }

  const unreadNotifCount = data.notifications.filter(
    (n) =>
      (isAdminRole(effectiveRole) || n.targetRole === 'all' || n.targetRole === effectiveRole) &&
      !n.readBy.includes(activeUser.id)
  ).length;
  const canUseAssistant =
    assistantAddonEnabled &&
    (isAdminRole(effectiveRole) ||
      activeUser.role !== effectiveRole ||
      activeUser.accessPolicy?.canUseAssistant !== false);

  return (
    <div className="min-h-screen flex overflow-x-clip bg-[#F6F7FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/steam4kids-logo.png"
              alt="STEAM4Kids"
              className="h-9 w-auto rounded bg-black px-1.5 py-0.5 object-contain border border-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 rounded-lg lg:hidden text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {navSections.map((key) => {
            const meta = NAV_META[key];
            const Icon = meta.icon;
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleNavigate(key)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#3B5BDB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {meta.label}
                </span>
                {key === 'notifications' && unreadNotifCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-white/90' : 'text-[#3B5BDB] dark:text-[#6384FF]'
                    }`}
                  >
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            );
          })}

          {sidebarPinnedPages.length > 0 && (
            <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 space-y-1">
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Pinned Pages
              </div>
              {sidebarPinnedPages.map((pg) => {
                const active = section === 'pages' && selectedCustomPageId === pg.id;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => {
                      setSelectedCustomPageId(pg.id);
                      handleNavigate('pages');
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#3B5BDB]/10 text-[#3B5BDB] dark:text-[#7BA0FF]'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{pg.navLabel || pg.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <button
            type="button"
            onClick={() => handleNavigate('profile')}
            className="w-full flex items-center gap-3 text-left rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Avatar
              name={activeUser.displayName}
              emoji={activeUser.avatarEmoji}
              src={activeUser.avatarUrl}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {activeUser.displayName}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {ROLE_LABELS[activeUser.role]}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 rounded-lg lg:hidden text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {NAV_META[section].label}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdminRole(activeUser.role) && data.siteConfig.allowInAppRolePreview !== false && (
              <select
                aria-label="Preview workspace as role"
                value={effectiveRole}
                onChange={(e) => setRolePreview(e.target.value as RoleKey)}
                className="hidden sm:block rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                {Object.entries(ROLE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    View as: {label}
                  </option>
                ))}
              </select>
            )}

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={() => handleNavigate('notifications')}
              aria-label="Open notifications"
              className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#3B5BDB] text-white text-[10px] font-mono font-semibold flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {data.siteConfig.maintenanceBannerEnabled && data.siteConfig.maintenanceBannerText && (
            <div
              role="note"
              className="mb-5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs font-medium text-amber-950 dark:text-amber-200"
            >
              {data.siteConfig.maintenanceBannerText}
            </div>
          )}

          {section === 'home' && (
            <HomePageView
              siteConfig={data.siteConfig}
              content={data.content}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableSections={navSections}
              onNavigate={handleNavigate}
              onQuickSwitchTheme={isAdminRole(effectiveRole) ? handleQuickSwitchHomeTheme : undefined}
            />
          )}

          {section === 'overview' && (
            <OverviewView
              data={data}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              theme={theme}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'analytics' && isAdminRole(effectiveRole) && (
            <AdminAnalyticsView
              data={data}
              theme={theme}
              onRevokeSession={(sessionId) => {
                const target = data.sessions.find((s) => s.id === sessionId);
                setData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.map((s) =>
                    s.id === sessionId ? { ...s, status: 'revoked' } : s
                  ),
                }));
                if (target) appendAudit('Revoked session', target.userName, `Ended ${target.device} session (${target.browser}).`);
                showToast('Session revoked.');
              }}
              onRestoreSession={(sessionId) => {
                setData((prev) => ({
                  ...prev,
                  sessions: prev.sessions.map((s) =>
                    s.id === sessionId ? { ...s, status: 'active', lastActiveAt: new Date().toISOString() } : s
                  ),
                }));
                showToast('Session restored.');
              }}
            />
          )}

          {section === 'hub' && (
            <InnovatorHubView
              apps={data.apps}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              theme={theme}
              onLaunchApp={(appId) => {
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === appId ? { ...a, launchCount: a.launchCount + 1 } : a
                  ),
                }));
              }}
              onAddApp={(
                payload: Omit<SteamApp, 'id' | 'launchCount' | 'weeklyDelta'>,
                customUrl?: string
              ) => {
                const id = `app-${Date.now().toString(36)}`;
                if (customUrl) {
                  getAuthHeaders({ 'Content-Type': 'application/json' })
                    .then((headers) =>
                      fetch('/api/hub/apps', {
                        method: 'POST',
                        headers,
                        credentials: 'same-origin',
                        body: JSON.stringify({
                          id,
                          name: payload.name,
                          url: customUrl,
                          framePolicy: payload.framePolicy || 'direct',
                        }),
                      })
                    )
                    .catch(() => {});
                }
                setData((prev) => ({
                  ...prev,
                  apps: [
                    {
                      ...payload,
                      id,
                      ...(customUrl ? { url: customUrl } : {}),
                      launchCount: 0,
                      weeklyDelta: 0,
                    },
                    ...prev.apps,
                  ],
                }));
                appendAudit('Added STEAM app', payload.name, `Added ${payload.category} tool to Innovator Hub.`);
                showToast(`Added ${payload.name} to Innovator Hub.`);
              }}
              onToggleApp={(appId) => {
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.map((a) =>
                    a.id === appId ? { ...a, enabled: !a.enabled } : a
                  ),
                }));
              }}
              onDeleteApp={(appId) => {
                const target = data.apps.find((a) => a.id === appId);
                getAuthHeaders()
                  .then((headers) =>
                    fetch(`/api/hub/apps/${encodeURIComponent(appId)}`, {
                      method: 'DELETE',
                      headers,
                      credentials: 'same-origin',
                    })
                  )
                  .catch(() => {});
                setData((prev) => ({
                  ...prev,
                  apps: prev.apps.filter((a) => a.id !== appId),
                }));
                if (target) appendAudit('Deleted STEAM app', target.name, 'Removed tool from launcher.');
                showToast('App removed.');
              }}
            />
          )}

          {section === 'content' && (
            <ContentLibraryView
              content={data.content}
              submissions={data.submissions}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              siteConfig={data.siteConfig}
              onCreateContent={(item: Omit<ContentItem, 'id' | 'views' | 'completions' | 'weeklyDelta' | 'updatedAt'>) => {
                const id = `cnt-${Date.now().toString(36)}`;
                setData((prev) => ({
                  ...prev,
                  content: [
                    { ...item, id, views: 1, completions: 0, weeklyDelta: 0, updatedAt: new Date().toISOString() },
                    ...prev.content,
                  ],
                }));
                appendAudit('Published content', item.title, `Added ${item.kind} to ${item.courseName}.`);
                showToast('Content published.');
              }}
              onToggleOffline={(contentId) => {
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId && !c.noDownload && c.kind !== 'video'
                      ? { ...c, offlineSaved: !c.offlineSaved }
                      : c
                  ),
                }));
                recordOfflineQueue('save_lesson', 'Updated offline lesson cache', { contentId });
                showToast('Offline cache updated.');
              }}
              onToggleStatus={(contentId) => {
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId
                      ? { ...c, status: c.status === 'published' ? 'draft' : 'published' }
                      : c
                  ),
                }));
              }}
              onDeleteContent={(contentId) => {
                const target = data.content.find((c) => c.id === contentId);
                setData((prev) => ({
                  ...prev,
                  content: prev.content.filter((c) => c.id !== contentId),
                }));
                if (target?.videoId) {
                  getAuthHeaders()
                    .then((headers) =>
                      fetch(`/api/videos/${encodeURIComponent(target.videoId!)}`, {
                        method: 'DELETE',
                        headers,
                        credentials: 'same-origin',
                      })
                    )
                    .catch(() => {});
                }
                if (target) appendAudit('Deleted content', target.title, `Removed ${target.kind}.`);
                showToast('Content removed.');
              }}
              onViewContent={(contentId) => {
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId ? { ...c, views: c.views + 1 } : c
                  ),
                }));
              }}
              onSubmitQuiz={(contentId, score, maxScore) => {
                const target = data.content.find((c) => c.id === contentId);
                setData((prev) => ({
                  ...prev,
                  content: prev.content.map((c) =>
                    c.id === contentId ? { ...c, completions: c.completions + 1 } : c
                  ),
                  users: prev.users.map((u) =>
                    u.id === activeUser.id ? { ...u, points: u.points + score * 40 } : u
                  ),
                  submissions: [
                    {
                      id: `sub-${Date.now()}`,
                      contentId,
                      contentTitle: target?.title || 'Quiz',
                      learnerId: activeUser.id,
                      learnerName: activeUser.displayName,
                      score,
                      maxScore,
                      submittedAt: new Date().toISOString(),
                      status: 'graded',
                    },
                    ...prev.submissions,
                  ],
                }));
                recordOfflineQueue('submit_quiz', `Submitted quiz (${score}/${maxScore})`, { contentId, score });
                showToast(`Quiz saved: ${score}/${maxScore}.`);
              }}
              onGradeSubmission={(submissionId, feedback) => {
                setData((prev) => ({
                  ...prev,
                  submissions: prev.submissions.map((s) =>
                    s.id === submissionId ? { ...s, status: 'graded', score: s.maxScore, feedback } : s
                  ),
                }));
                showToast('Submission marked graded.');
              }}
            />
          )}

          {section === 'pages' && (
            <CustomPageView
              pages={data.siteConfig.customPages || []}
              forms={data.siteConfig.customForms || []}
              selectedPageId={selectedCustomPageId}
              onSelectPage={(id) => setSelectedCustomPageId(id)}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              availableSections={navSections}
              whatsappConfig={whatsappAddonEnabled ? data.siteConfig.whatsapp : undefined}
              onRecordSubmission={recordFormSubmission}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'forms' && (
            <FormsDirectoryView
              forms={data.siteConfig.customForms || []}
              submissions={data.formSubmissions}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              whatsappConfig={whatsappAddonEnabled ? data.siteConfig.whatsapp : undefined}
              onRecordSubmission={recordFormSubmission}
              onNavigate={handleNavigate}
            />
          )}

          {section === 'users' && (
            <UsersAdminView
              users={data.users}
              apps={data.apps}
              availableCourses={data.siteConfig.customCourses?.length ? data.siteConfig.customCourses : [...COURSES]}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              onCreateUser={(payload) => {
                const id = `u-${Date.now().toString(36)}`;
                const newUser: UserRecord = {
                  id,
                  username: payload.username,
                  displayName: payload.displayName,
                  email: payload.email,
                  role: payload.role,
                  status: 'active',
                  region: payload.region,
                  avatarEmoji: '🌟',
                  points: 0,
                  streakDays: 0,
                  courseIds: payload.courseIds || [],
                  appIds: payload.appIds || ['makecode', 'scratch', 'tinkercad'],
                  linkedLearnerIds: [],
                  ...(payload.accessPolicy ? { accessPolicy: payload.accessPolicy } : {}),
                  lastActiveAt: new Date().toISOString(),
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => ({ ...prev, users: [newUser, ...prev.users] }));
                appendAudit('Created user', newUser.displayName, `Assigned role ${ROLE_LABELS[newUser.role]} (${newUser.region}).`);
                showToast(`Account created for ${newUser.displayName}.`);
              }}
              onUpdateRole={(userId, role) => {
                const target = data.users.find((u) => u.id === userId);
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
                }));
                if (target) appendAudit('Changed role', target.displayName, `Updated role to ${ROLE_LABELS[role]}.`);
                showToast('User role updated.');
              }}
              onToggleStatus={(userId) => {
                const target = data.users.find((u) => u.id === userId);
                const nextStatus = target?.status === 'active' ? 'disabled' : 'active';
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId ? { ...u, status: nextStatus } : u
                  ),
                }));
                if (target) appendAudit(`${nextStatus === 'disabled' ? 'Disabled' : 'Enabled'} account`, target.displayName, `Account status set to ${nextStatus}.`);
                showToast(`Account ${nextStatus}.`);
              }}
              onUpdateAccessPolicy={(userId, payload) => {
                const target = data.users.find((u) => u.id === userId);
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === userId
                      ? {
                          ...u,
                          courseIds: payload.courseIds,
                          appIds: payload.appIds,
                          accessPolicy: payload.accessPolicy,
                        }
                      : u
                  ),
                }));
                if (target) {
                  appendAudit(
                    'Updated access limits',
                    target.displayName,
                    payload.accessPolicy
                      ? `Allowed ${payload.accessPolicy.allowedSections?.length || 0} sections, ${payload.courseIds.length} courses, videos=${payload.accessPolicy.canViewVideos}.`
                      : 'Reset to standard role permissions.'
                  );
                }
                showToast(`Access limits saved for ${target?.displayName || 'user'}.`);
              }}
            />
          )}

          {section === 'groups' && (
            <GroupsView
              groups={data.groups}
              users={data.users}
              activeUser={activeUser}
              onSaveNotes={(groupId, notes) => {
                setData((prev) => ({
                  ...prev,
                  groups: prev.groups.map((g) => (g.id === groupId ? { ...g, notes } : g)),
                }));
                recordOfflineQueue('group_note', 'Updated project notes', { groupId });
                showToast('Project notes saved.');
              }}
              onSendMessage={(groupId, text) => {
                setData((prev) => ({
                  ...prev,
                  groups: prev.groups.map((g) =>
                    g.id === groupId
                      ? {
                          ...g,
                          messages: [
                            ...g.messages,
                            {
                              id: `gm-${Date.now()}`,
                              senderName: activeUser.displayName,
                              text,
                              sentAt: new Date().toISOString(),
                            },
                          ],
                        }
                      : g
                  ),
                }));
              }}
            />
          )}

          {section === 'meetings' && (
            <MeetingsView
              meetings={data.meetings}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              onRequestMeeting={(payload) => {
                setData((prev) => ({
                  ...prev,
                  meetings: [
                    {
                      id: `mtg-${Date.now()}`,
                      requesterId: activeUser.id,
                      requesterName: activeUser.displayName,
                      learnerName: payload.learnerName,
                      topic: payload.topic,
                      preferredDate: payload.preferredDate,
                      region: payload.region,
                      status: 'requested',
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.meetings,
                  ],
                }));
                showToast('Meeting request submitted.');
              }}
              onRespondMeeting={(id, status) => {
                const target = data.meetings.find((m) => m.id === id);
                setData((prev) => ({
                  ...prev,
                  meetings: prev.meetings.map((m) => (m.id === id ? { ...m, status } : m)),
                  notifications: [
                    {
                      id: `ntf-${Date.now()}`,
                      title: `Meeting ${status}`,
                      body: `${target?.topic || 'Your meeting request'} was ${status} by ${activeUser.displayName}.`,
                      targetRole: 'all',
                      targetRegion: target?.region || 'All Regions',
                      severity: status === 'approved' ? 'success' : 'warning',
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      readBy: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.notifications,
                  ],
                }));
                sendNativePushNotification(`Meeting ${status}`, target?.topic || 'Updated in SteamHub.');
                showToast(`Meeting ${status}.`);
              }}
            />
          )}

          {section === 'messages' && (
            <MessagesView
              messages={data.messages}
              users={data.users}
              activeUser={activeUser}
              onSendMessage={(recipientId, subject, body) => {
                const recipient = data.users.find((u) => u.id === recipientId);
                setData((prev) => ({
                  ...prev,
                  messages: [
                    {
                      id: `msg-${Date.now()}`,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      senderRole: effectiveRole,
                      recipientId,
                      recipientName: recipient?.displayName || 'User',
                      subject,
                      body,
                      read: false,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.messages,
                  ],
                }));
                recordOfflineQueue('send_message', `Message: ${subject}`, { recipientId });
                showToast('Message sent.');
              }}
            />
          )}

          {section === 'billing' && (
            <BillingView
              invoices={data.invoices}
              effectiveRole={effectiveRole}
              onCreateInvoice={(payload) => {
                const id = `inv-${Math.floor(110 + Math.random() * 880)}`;
                setData((prev) => ({
                  ...prev,
                  invoices: [
                    {
                      id,
                      accountCode: `S4K-${Math.floor(100 + Math.random() * 899)}`,
                      learnerId: '',
                      learnerName: payload.learnerName,
                      courseName: payload.courseName,
                      amountZar: payload.amountZar,
                      status: 'pending',
                      dueDate: payload.dueDate,
                    },
                    ...prev.invoices,
                  ],
                }));
                showToast(`Invoice ${id.toUpperCase()} created.`);
              }}
              onMarkPaid={(invoiceId) => {
                setData((prev) => ({
                  ...prev,
                  invoices: prev.invoices.map((i) =>
                    i.id === invoiceId
                      ? { ...i, status: 'paid', paidAt: new Date().toISOString().slice(0, 10) }
                      : i
                  ),
                }));
                showToast('Invoice marked as paid.');
              }}
            />
          )}

          {section === 'leaderboard' && <LeaderboardView users={data.users} />}

          {section === 'notifications' && (
            <NotificationsView
              notifications={data.notifications}
              activeUser={activeUser}
              effectiveRole={effectiveRole}
              pushPermission={pushPermission}
              onEnablePush={requestPermission}
              onTestPush={() =>
                sendNativePushNotification(
                  'SteamHub test alert',
                  'Push notifications are working on this device.'
                )
              }
              onMarkRead={(id) => {
                setData((prev) => ({
                  ...prev,
                  notifications: prev.notifications.map((n) =>
                    n.id === id && !n.readBy.includes(activeUser.id)
                      ? { ...n, readBy: [...n.readBy, activeUser.id] }
                      : n
                  ),
                }));
              }}
              onMarkAllRead={() => {
                setData((prev) => ({
                  ...prev,
                  notifications: prev.notifications.map((n) =>
                    n.readBy.includes(activeUser.id)
                      ? n
                      : { ...n, readBy: [...n.readBy, activeUser.id] }
                  ),
                }));
                showToast('All alerts marked read.');
              }}
              onSendBroadcast={(payload) => {
                setData((prev) => ({
                  ...prev,
                  notifications: [
                    {
                      id: `ntf-${Date.now()}`,
                      title: payload.title,
                      body: payload.body,
                      targetRole: payload.targetRole,
                      targetRegion: payload.targetRegion,
                      severity: payload.severity,
                      senderId: activeUser.id,
                      senderName: activeUser.displayName,
                      readBy: [],
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.notifications,
                  ],
                }));
                appendAudit('Published notification', payload.title, `Audience: ${payload.targetRole} · ${payload.targetRegion}.`);
                sendNativePushNotification(payload.title, payload.body);
              }}
            />
          )}

          {section === 'settings' && isAdminRole(effectiveRole) && (
            <AdminSettingsView
              siteConfig={data.siteConfig}
              formSubmissions={data.formSubmissions}
              hasServerAuth={hasServerAuth}
              onSaveConfig={(nextConfig, auditLabel) => {
                saveSiteConfig(nextConfig, auditLabel);
                showToast(auditLabel);
              }}
              onNavigate={handleNavigate}
              onOpenCustomPage={(pageId) => {
                setSelectedCustomPageId(pageId);
                handleNavigate('pages');
              }}
            />
          )}

          {section === 'audit' && isAdminRole(effectiveRole) && (
            <AuditLogView logs={data.auditLogs} />
          )}

          {section === 'profile' && (
            <ProfileView
              activeUser={activeUser}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              pushPermission={pushPermission}
              onEnablePush={requestPermission}
              offlineQueueCount={data.offlineQueue.length}
              offlineSavedLessonsCount={data.content.filter((c) => c.offlineSaved).length}
              onSyncNow={handleSyncNow}
              onUpdateProfile={(updates) => {
                setData((prev) => ({
                  ...prev,
                  users: prev.users.map((u) =>
                    u.id === activeUser.id ? { ...u, ...updates } : u
                  ),
                }));
                recordOfflineQueue('update_profile', 'Updated user profile', updates);
                showToast('Profile updated.');
              }}
            />
          )}
        </main>
      </div>

      <ScreenGuardOverlay
        security={data.siteConfig.security}
        addonEnabled={guardAddonEnabled}
        isAuthenticated
        viewerLabel={viewerLabel}
      />

      <OfflineIndicator queuedCount={data.offlineQueue.length} onSyncNow={handleSyncNow} />

      {canUseAssistant && (
        <SteamHubAssistant
          effectiveRole={effectiveRole}
          displayName={activeUser.displayName}
        />
      )}

      <WhatsAppWidget
        config={data.siteConfig.whatsapp}
        addonEnabled={whatsappAddonEnabled}
        effectiveRole={effectiveRole}
        stackAboveAssistant={canUseAssistant}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-4 z-50 rounded-lg border border-slate-700 bg-[#0F172A] text-white px-4 py-2.5 text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SteamHubApp />
    </ErrorBoundary>
  );
}
