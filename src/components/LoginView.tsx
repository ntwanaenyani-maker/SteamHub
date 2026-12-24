import React, { useState } from 'react';
import { Moon, Sun, ArrowRight, Lock, ChevronDown, ChevronUp } from 'lucide-react';
import type { PlatformSettings, RegionName, RoleKey, UserRecord } from '../types/steamhub';
import { ROLE_LABELS, isAddonEnabled } from '../utils/rbac';
import { REGIONS } from '../data/seedData';
import { createDefaultSiteConfig } from '../data/defaultSiteConfig';
import { signInWithGoogle } from '../lib/firebase';
import { PWAInstallButton } from './PWAControls';
import { WhatsAppWidget } from './WhatsAppWidget';

export interface AuthenticatedServerUser {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleKey;
  region: Exclude<RegionName, 'All Regions'>;
  status: 'active' | 'disabled';
}

interface LoginViewProps {
  theme: 'light' | 'dark';
  siteConfig?: PlatformSettings;
  onToggleTheme: () => void;
  onFirebaseAuthSuccess: (user: UserRecord) => void;
  onServerAuthSuccess: (user: AuthenticatedServerUser) => void;
  onDemoSignIn: (role: RoleKey, displayName?: string) => void;
}

const ROLE_OPTIONS: { role: RoleKey; hint: string; demoUser: string }[] = [
  { role: 'super_admin', hint: 'Full analytics, users, content, audit logs & RBAC', demoUser: 'director.steamhub' },
  { role: 'admin', hint: 'User management, content curation & reporting', demoUser: 'admin.radebe' },
  { role: 'regional_manager', hint: 'Region-scoped cohorts, teachers & progress', demoUser: 'mgr.mokoena' },
  { role: 'teacher', hint: 'Lesson plans, quizzes, marking & parent outreach', demoUser: 'mr.dlamini' },
  { role: 'learner', hint: 'Innovator Hub apps, lessons, streaks & leaderboard', demoUser: 'ava.mokoena' },
  { role: 'parent', hint: 'Linked child progress, meetings & billing', demoUser: 'parent.mokoena' },
  { role: 'billing_officer', hint: 'Invoices, tuition payments & finance reports', demoUser: 'finance.naidoo' },
];

export const LoginView: React.FC<LoginViewProps> = ({
  theme,
  siteConfig,
  onToggleTheme,
  onFirebaseAuthSuccess,
  onServerAuthSuccess,
  onDemoSignIn,
}) => {
  const effectiveConfig = siteConfig || createDefaultSiteConfig();
  const lp = effectiveConfig.loginPage;
  const isMidnight = effectiveConfig.homePage.theme === 'midnight';
  const [showLegacyForm, setShowLegacyForm] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');
  const [previewRole, setPreviewRole] = useState<RoleKey>('super_admin');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      const user = await signInWithGoogle();
      onFirebaseAuthSuccess(user);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/popup-closed-by-user/i.test(msg)) {
        setError('Google sign-in popup was closed before completing.');
      } else if (/popup-blocked/i.test(msg)) {
        setError('Please allow popups in your browser to sign in with Google.');
      } else {
        setError('Unable to complete Google sign-in right now. Try again or use a role preview below.');
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { identifier, password }
          : { displayName, username, email, password, region };
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      if (data.user) {
        onServerAuthSuccess(data.user as AuthenticatedServerUser);
      }
    } catch {
      setError('Unable to reach the authentication server.');
    } finally {
      setBusy(false);
    }
  };

  const showcaseImage = lp.showcaseImageUrl || effectiveConfig.homePage.heroImageUrl;

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F6F7FA] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
      {/* Left editable Login Showcase */}
      <div
        className={`relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between overflow-hidden ${
          isMidnight ? 'bg-[#070D19]' : 'bg-[#0F172A]'
        }`}
      >
        <img
          src={showcaseImage}
          alt="Students collaborating on robotics and coding projects in a STEAM innovation lab"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className={`absolute inset-0 ${
            isMidnight
              ? 'bg-gradient-to-t from-[#050914]/98 via-[#070D19]/75 to-[#070D19]/45'
              : 'bg-gradient-to-t from-[#0B1120]/95 via-[#0B1120]/55 to-[#0B1120]/35'
          }`}
          aria-hidden="true"
        />

        <div className="relative z-10 p-10 flex items-center justify-between">
          <img
            src="/steam4kids-logo.png"
            alt="STEAM4Kids"
            className="h-10 w-auto rounded-md bg-black px-2 py-1 object-contain"
          />
          <span className="text-xs font-medium text-slate-200">
            {effectiveConfig.organizationTagline}
          </span>
        </div>

        <div className="relative z-10 p-10 max-w-2xl">
          <p className="text-xs font-semibold tracking-wider text-sky-300">
            {lp.eyebrow || effectiveConfig.homePage.eyebrow}
          </p>
          <h1
            className="mt-3 text-3xl xl:text-[42px] font-bold leading-[1.12] tracking-tight text-white"
            style={{ textWrap: 'balance' }}
          >
            {lp.showcaseHeadline || effectiveConfig.homePage.headline}
          </h1>
          <p className="mt-4 text-sm xl:text-base text-slate-200 leading-relaxed">
            {lp.showcaseBody || effectiveConfig.homePage.subheadline}
          </p>
          <div className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-6 border-t border-white/15 pt-6 text-white">
            {effectiveConfig.homePage.stats.slice(0, 4).map((st, idx) => (
              <div key={`${st.label}-${idx}`}>
                <div className="font-mono text-2xl font-semibold tabular-nums">{st.value}</div>
                <div className="mt-1 text-xs text-slate-300">{st.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right sign-in panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col">
        <div className="flex items-center justify-between px-6 py-5 sm:px-10">
          <img
            src="/steam4kids-logo.png"
            alt="STEAM4Kids"
            className="h-9 w-auto lg:hidden rounded bg-black px-1.5 py-0.5 object-contain border border-slate-800"
          />
          <div className="hidden lg:block text-sm font-semibold text-slate-900 dark:text-slate-100">
            {effectiveConfig.brandName}
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex-1 flex items-center justify-center px-6 pb-10 sm:px-10">
          <div className="w-full max-w-md">
            {lp.noticeBanner && (
              <div
                role="note"
                className="mb-4 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-950 dark:text-amber-200"
              >
                {lp.noticeBanner}
              </div>
            )}

            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {lp.title || 'Sign in to SteamHub'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              {lp.subtitle || 'Sign in securely with Firebase Authentication using your Google account.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={googleBusy}
              className="mt-5 w-full inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.4z"
                />
                <path
                  fill="currentColor"
                  d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.8 8.1 22 12 22z"
                />
                <path
                  fill="currentColor"
                  d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3C2.4 8.9 2 10.4 2 12s.4 3.1 1 4.5l3.3-2.6z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.5l3.3 2.6C7.1 7.7 9.3 5.9 12 5.9z"
                />
              </svg>
              {googleBusy ? 'Connecting with Google…' : lp.googleButtonLabel || 'Continue with Google'}
            </button>

            {lp.showStaffLogin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowLegacyForm((v) => !v)}
                  className="mt-3 w-full inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Use staff username &amp; password
                  {showLegacyForm ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {showLegacyForm && (
                  <>
                    <div className="mt-3 grid grid-cols-2 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          mode === 'login'
                            ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Sign in
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setError(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          mode === 'register'
                            ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Create account
                      </button>
                    </div>

                    <form onSubmit={handleAuthSubmit} className="mt-3 space-y-3">
                      {mode === 'login' ? (
                        <>
                          <div>
                            <label
                              htmlFor="login-identifier"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Username or email
                            </label>
                            <input
                              id="login-identifier"
                              type="text"
                              required
                              value={identifier}
                              onChange={(e) => setIdentifier(e.target.value)}
                              placeholder="director.steamhub"
                              autoComplete="username"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="login-password"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Password
                            </label>
                            <input
                              id="login-password"
                              type="password"
                              required
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="Enter your password"
                              autoComplete="current-password"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="reg-name"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Full name
                              </label>
                              <input
                                id="reg-name"
                                type="text"
                                required
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                placeholder="Sam Nkosi"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="reg-username"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Username
                              </label>
                              <input
                                id="reg-username"
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="sam.nkosi"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="reg-email"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Email
                              </label>
                              <input
                                id="reg-email"
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="sam@school.org"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              />
                            </div>
                            <div>
                              <label
                                htmlFor="reg-region"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Region
                              </label>
                              <select
                                id="reg-region"
                                value={region}
                                onChange={(e) =>
                                  setRegion(e.target.value as Exclude<RegionName, 'All Regions'>)
                                }
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              >
                                {REGIONS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div>
                            <label
                              htmlFor="reg-password"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Password (8+ characters)
                            </label>
                            <input
                              id="reg-password"
                              type="password"
                              required
                              minLength={8}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              autoComplete="new-password"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                        </>
                      )}

                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                        {busy
                          ? 'Authenticating…'
                          : mode === 'login'
                          ? 'Sign in with password'
                          : 'Create learner account'}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}

            {/* Admin-toggleable Quick Role Preview */}
            {lp.showDemoPreview && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Or quick-preview any role
                  </span>
                  <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>

                <div className="space-y-2.5">
                  <select
                    aria-label="Choose role to preview"
                    value={previewRole}
                    onChange={(e) => setPreviewRole(e.target.value as RoleKey)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.role} value={opt.role}>
                        {ROLE_LABELS[opt.role]}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {ROLE_OPTIONS.find((o) => o.role === previewRole)?.hint}
                  </p>
                  <button
                    type="button"
                    onClick={() => onDemoSignIn(previewRole)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 px-4 py-2 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    Preview {ROLE_LABELS[previewRole]}
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}

            {lp.footerSupportText && (
              <p className="mt-6 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 text-center">
                {lp.footerSupportText}
              </p>
            )}
          </div>
        </div>
      </div>

      <WhatsAppWidget
        isLoginPage
        config={effectiveConfig.whatsapp}
        addonEnabled={isAddonEnabled(effectiveConfig.addons, 'addon-whatsapp-chat')}
      />
    </div>
  );
};
