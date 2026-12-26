import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
} from 'lucide-react';
import type {
  BranchRecord,
  PlatformSettings,
  RegionName,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { ROLE_LABELS, formatZar, getAllAvailableRegions, isAddonEnabled, isSafeActionTarget } from '../utils/rbac';
import { DEFAULT_BRAND_LOGO, HOME_THEME_EDITORIAL_IMAGE, createDefaultSiteConfig } from '../data/defaultSiteConfig';
import {
  isSupabaseConfigured,
  requestSupabasePasswordReset,
  signInWithSupabaseEmailPassword,
  signInWithSupabaseGoogle,
  signUpWithSupabaseEmailPassword,
  updateSupabasePassword,
} from '../lib/supabase';
import { PWAInstallButton } from './PWAControls';
import { WhatsAppWidget } from './WhatsAppWidget';
import {
  DEFAULT_OFFLINE_PAYMENT_INSTRUCTIONS,
  buildSchoolSignupPaymentState,
} from '../utils/schoolFeatures';

export interface AuthenticatedServerUser {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  role: RoleKey;
  region: Exclude<RegionName, 'All Regions'>;
  schoolId?: string;
  status: 'active' | 'disabled';
}

interface LoginViewProps {
  theme: 'light' | 'dark';
  siteConfig?: PlatformSettings;
  branches?: BranchRecord[];
  onToggleTheme: () => void;
  passwordRecoveryMode?: boolean;
  onPasswordRecoveryComplete?: () => void;
  onFirebaseAuthSuccess?: (user: UserRecord) => void;
  onServerAuthSuccess: (user: AuthenticatedServerUser) => void;
  onDemoSignIn: (role: RoleKey, displayName?: string) => void;
  onSchoolRegistered?: (payload: {
    school: SchoolOrganization;
    primaryBranch: BranchRecord;
    user: UserRecord;
    serverAuthed: boolean;
  }) => void;
}

const ROLE_OPTIONS: { role: RoleKey; hint: string; demoUser: string }[] = [
  { role: 'super_admin', hint: 'Full analytics, users, content, audit logs & RBAC', demoUser: 'director.steamhub' },
  { role: 'admin', hint: 'User management, content curation & reporting', demoUser: 'admin.radebe' },
  { role: 'regional_manager', hint: 'Region-scoped cohorts, teachers & progress', demoUser: 'mgr.mokoena' },
  { role: 'teacher', hint: 'Lesson plans, quizzes, marking & parent outreach', demoUser: 'mr.dlamini' },
  { role: 'learner', hint: 'Innovator Hub apps, lessons, streaks & leaderboard', demoUser: 'ava.mokoena' },
  { role: 'parent', hint: 'Linked child progress, meetings & billing', demoUser: 'parent.mokoena' },
  { role: 'billing_officer', hint: 'Invoices, tuition payments & finance reports', demoUser: 'finance.naidoo' },
  { role: 'driver', hint: 'Bus routes, student clients, invoices, fares & live traffic', demoUser: 'driver.sipho' },
];

export const LoginView: React.FC<LoginViewProps> = ({
  theme,
  siteConfig,
  branches = [],
  onToggleTheme,
  passwordRecoveryMode = false,
  onPasswordRecoveryComplete,
  onFirebaseAuthSuccess,
  onServerAuthSuccess,
  onDemoSignIn,
  onSchoolRegistered,
}) => {
  const effectiveConfig = siteConfig || createDefaultSiteConfig();
  const availableRegions = useMemo(
    () => getAllAvailableRegions(effectiveConfig, branches),
    [effectiveConfig, branches]
  );
  const lp = effectiveConfig.loginPage;
  const pricing = effectiveConfig.pricing;
  const isMidnight = effectiveConfig.homePage.theme === 'midnight';
  const [showLegacyForm, setShowLegacyForm] = useState(false);
  const [showSchoolSignup, setShowSchoolSignup] = useState(false);
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirm, setRecoveryConfirm] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [previewRole, setPreviewRole] = useState<RoleKey>('super_admin');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  // School / Institution Signup & Checkout state
  const [schName, setSchName] = useState('');
  const [schType, setSchType] = useState<SchoolOrganization['schoolType']>('Combined Academy');
  const [schRegion, setSchRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');
  const [schCity, setSchCity] = useState('');
  const [schPhone, setSchPhone] = useState('');
  const [schOwnerName, setSchOwnerName] = useState('');
  const [schUsername, setSchUsername] = useState('');
  const [schEmail, setSchEmail] = useState('');
  const [schPassword, setSchPassword] = useState('');
  const [schCycle, setSchCycle] = useState<'monthly' | 'annual'>(pricing.defaultBillingCycle || 'monthly');
  const [schExtraBranches, setSchExtraBranches] = useState(0);
  const [schSelectedAddons, setSchSelectedAddons] = useState<string[]>([
    'addon-online-courses',
    'addon-qr-attendance',
  ]);
  const [schWebsiteMode, setSchWebsiteMode] = useState<'built_in_homepage' | 'external_link'>(
    'built_in_homepage'
  );
  const [schExternalUrl, setSchExternalUrl] = useState('https://');
  const [schHeadline, setSchHeadline] = useState('');
  const [schPaymentMethod, setSchPaymentMethod] = useState<
    'online' | 'trial' | 'offline_eft' | 'offline_cash'
  >('online');
  const [schOfflineRef, setSchOfflineRef] = useState('');
  const [schPaymentNotes, setSchPaymentNotes] = useState('');
  const [schBusy, setSchBusy] = useState(false);

  const allowTrialOption = pricing.allowTrialSignup !== false;
  const allowOfflineOption = pricing.allowOfflinePaymentSignup !== false;
  const isOfflineMethod = schPaymentMethod === 'offline_eft' || schPaymentMethod === 'offline_cash';
  const trialDays = Math.max(1, pricing.trialDays || 14);

  const enabledAddons = useMemo(
    () => effectiveConfig.addons.filter((a) => a.enabled),
    [effectiveConfig.addons]
  );

  const schoolQuote = useMemo(() => {
    if (!pricing.enabled) {
      return { base: 0, branches: 0, addons: 0, total: 0 };
    }
    const base =
      schCycle === 'annual' ? pricing.baseSystemPriceAnnualZar : pricing.baseSystemPriceMonthlyZar;
    const branchRate =
      schCycle === 'annual' ? pricing.perBranchPriceAnnualZar : pricing.perBranchPriceMonthlyZar;
    const branchesCost = schExtraBranches * branchRate;
    const addonsCost = schSelectedAddons.reduce((sum, id) => {
      const found = enabledAddons.find((a) => a.id === id);
      if (!found) return sum;
      return (
        sum +
        (schCycle === 'annual'
          ? Math.max(0, Number(found.priceAnnualZar ?? 0))
          : Math.max(0, Number(found.priceMonthlyZar ?? 0)))
      );
    }, 0);
    return {
      base,
      branches: branchesCost,
      addons: addonsCost,
      total: base + branchesCost + addonsCost,
    };
  }, [pricing, schCycle, schExtraBranches, schSelectedAddons, enabledAddons]);

  // Two-Factor Verification state
  const [pending2fa, setPending2fa] = useState<{
    challengeToken: string;
    methods: ('totp' | 'email')[];
    maskedEmail: string;
    displayName: string;
  } | null>(null);
  const [twoFaMethod, setTwoFaMethod] = useState<'totp' | 'email'>('email');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [emailOtpNotice, setEmailOtpNotice] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);

  const handleSchoolSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (schWebsiteMode === 'external_link' && !isSafeActionTarget(schExternalUrl)) {
      setError('Enter a valid public HTTPS URL for your existing school website (e.g. https://yourschool.org).');
      return;
    }
    const cleanUser = schUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanUser.length < 3 || schPassword.length < 8) {
      setError('Enter a valid admin username (3+ characters) and password (8+ characters).');
      return;
    }
    const computedPayment = buildSchoolSignupPaymentState({
      method: pricing.enabled ? schPaymentMethod : 'online',
      quotedTotalZar: schoolQuote.total,
      trialDays,
      offlineReference: schOfflineRef,
    });
    setSchBusy(true);
    try {
      const resp = await fetch('/api/schools/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          schoolName: schName.trim(),
          schoolType: schType,
          region: schRegion,
          city: schCity.trim(),
          phone: schPhone.trim(),
          ownerName: schOwnerName.trim(),
          username: cleanUser,
          ownerEmail: schEmail.trim().toLowerCase(),
          password: schPassword,
          billingCycle: schCycle,
          paidAddonIds: schSelectedAddons,
          extraBranchesPurchased: schExtraBranches,
          websiteMode: schWebsiteMode,
          externalWebsiteUrl: schWebsiteMode === 'external_link' ? schExternalUrl.trim() : undefined,
          paymentMethod: computedPayment.paymentMethod,
          offlineReference: isOfflineMethod ? computedPayment.lastPaymentRef : undefined,
          paymentNotes: isOfflineMethod ? schPaymentNotes.trim() : undefined,
          trialEndsAt: computedPayment.trialEndsAt,
          subscriptionStatus: computedPayment.subscriptionStatus,
          customHomePage:
            schWebsiteMode === 'built_in_homepage'
              ? {
                  theme: 'editorial',
                  headline: schHeadline.trim() || `Welcome to ${schName.trim()}`,
                }
              : undefined,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.school && data.user && onSchoolRegistered) {
        const createdUser: UserRecord = {
          id: data.user.uid,
          username: data.user.username,
          displayName: data.user.displayName,
          email: data.user.email,
          role: 'admin',
          status: 'active',
          region: data.user.region,
          branchId: data.primaryBranch.id,
          schoolId: data.school.id,
          avatarEmoji: '🏫',
          points: 0,
          streakDays: 1,
          courseIds: ['Coding Foundations'],
          appIds: ['makecode', 'scratch', 'tinkercad'],
          linkedLearnerIds: [],
          lastActiveAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        const enrichedSchool: SchoolOrganization = {
          ...data.school,
          subscriptionStatus: data.school.subscriptionStatus || computedPayment.subscriptionStatus,
          paymentMethod: data.school.paymentMethod || computedPayment.paymentMethod,
          paymentNotes:
            data.school.paymentNotes || (isOfflineMethod ? schPaymentNotes.trim() || undefined : undefined),
          trialEndsAt: data.school.trialEndsAt || computedPayment.trialEndsAt,
          lastPaymentRef: data.school.lastPaymentRef || computedPayment.lastPaymentRef,
          lastPaymentAmountZar:
            typeof data.school.lastPaymentAmountZar === 'number'
              ? data.school.lastPaymentAmountZar
              : computedPayment.lastPaymentAmountZar,
        };
        onSchoolRegistered({
          school: enrichedSchool,
          primaryBranch: data.primaryBranch,
          user: createdUser,
          serverAuthed: true,
        });
        return;
      }
      if (!resp.ok) {
        setError(data.error || 'Could not register school account.');
        return;
      }
    } catch {
      // Fallback for offline local preview
      if (onSchoolRegistered) {
        const stamp = Date.now().toString(36).toUpperCase();
        const schoolId = `sch-${Date.now().toString(36)}`;
        const branchId = `br-${Date.now().toString(36)}`;
        const userId = `u-${Date.now().toString(36)}`;
        const school: SchoolOrganization = {
          id: schoolId,
          name: schName.trim(),
          code: `SCH-${stamp.slice(-3)}`,
          schoolType: schType,
          ownerUserId: userId,
          ownerName: schOwnerName.trim(),
          ownerEmail: schEmail.trim().toLowerCase(),
          region: schRegion,
          city: schCity.trim(),
          phone: schPhone.trim() || '+27 10 555 0100',
          billingCycle: schCycle,
          paidAddonIds: [...new Set(schSelectedAddons)],
          extraBranchesPurchased: schExtraBranches,
          branchIds: [branchId],
          websiteMode: schWebsiteMode,
          externalWebsiteUrl: schWebsiteMode === 'external_link' ? schExternalUrl.trim() : undefined,
          customHomePage:
            schWebsiteMode === 'built_in_homepage'
              ? {
                  theme: 'editorial',
                  eyebrow: `${schName.trim()} · Portal`,
                  headline: schHeadline.trim() || `Welcome to ${schName.trim()}`,
                  subheadline: 'Connected school portal powered by SteamHub.',
                  primaryCtaLabel: 'Open Courses',
                  heroImageUrl: HOME_THEME_EDITORIAL_IMAGE,
                  footerNote: `${schName.trim()} · School Portal`,
                }
              : undefined,
          subscriptionStatus: computedPayment.subscriptionStatus,
          paymentMethod: computedPayment.paymentMethod,
          paymentNotes: isOfflineMethod ? schPaymentNotes.trim() || undefined : undefined,
          trialEndsAt: computedPayment.trialEndsAt,
          lastPaymentRef: computedPayment.lastPaymentRef,
          lastPaymentAmountZar: computedPayment.lastPaymentAmountZar,
          paidAt: computedPayment.subscriptionStatus === 'active' ? new Date().toISOString() : undefined,
          createdAt: new Date().toISOString(),
        };
        const primaryBranch: BranchRecord = {
          id: branchId,
          schoolId,
          code: `${school.code}-01`,
          name: `${schName.trim()} · Main Campus`,
          region: schRegion,
          city: schCity.trim(),
          address: `${schCity.trim()} Campus`,
          phone: school.phone,
          principalName: schOwnerName.trim(),
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        const user: UserRecord = {
          id: userId,
          username: cleanUser,
          displayName: schOwnerName.trim(),
          email: schEmail.trim().toLowerCase(),
          role: 'admin',
          status: 'active',
          region: schRegion,
          branchId,
          schoolId,
          avatarEmoji: '🏫',
          points: 0,
          streakDays: 1,
          courseIds: ['Coding Foundations'],
          appIds: ['makecode', 'scratch', 'tinkercad'],
          linkedLearnerIds: [],
          lastActiveAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        onSchoolRegistered({ school, primaryBranch, user, serverAuthed: false });
      }
    } finally {
      setSchBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    if (!isSupabaseConfigured()) {
      setError(
        'Supabase Auth is not connected yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in Settings → Secrets, or use a role preview below.'
      );
      return;
    }
    setGoogleBusy(true);
    try {
      await signInWithSupabaseGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        msg || 'Unable to complete Google sign-in with Supabase right now. Try again or use a role preview below.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'register') {
      const cleanName = displayName.trim();
      const cleanUser = username.trim().toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
      const cleanEmail = email.trim().toLowerCase();
      if (cleanName.length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (cleanUser.length < 3) {
        setError('Username must be at least 3 characters (letters, numbers, dots, hyphens, underscores).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
        setError('Please enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setBusy(true);
      try {
        if (isSupabaseConfigured()) {
          const result = await signUpWithSupabaseEmailPassword({
            email: cleanEmail,
            password,
            displayName: cleanName,
            region,
          });
          if (result.user && onFirebaseAuthSuccess) {
            onFirebaseAuthSuccess(result.user);
            return;
          }
          if (result.needsEmailConfirmation) {
            setNotice(
              `Account created for ${cleanEmail}. Check your inbox for the verification link before signing in.`
            );
            setMode('login');
            setIdentifier(cleanEmail);
            setPassword('');
            setConfirmPassword('');
            return;
          }
        }

        const resp = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            displayName: cleanName,
            username: cleanUser,
            email: cleanEmail,
            password,
            region,
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
          setError(data.error || 'Could not create account.');
          return;
        }
        if (data.user) {
          onServerAuthSuccess(data.user as AuthenticatedServerUser);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reach the authentication server.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Login flow
    setBusy(true);
    try {
      const cleanId = identifier.trim();
      if (isSupabaseConfigured() && cleanId.includes('@')) {
        try {
          const sbUser = await signInWithSupabaseEmailPassword(cleanId, password);
          if (onFirebaseAuthSuccess) {
            onFirebaseAuthSuccess(sbUser);
            return;
          }
        } catch {
          // Fall through cleanly to local server account login
        }
      }

      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ identifier: cleanId, password }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Invalid username, email, or password.');
        return;
      }
      if (data.requires2fa && data.challengeToken) {
        const methods = Array.isArray(data.methods) && data.methods.length > 0 ? data.methods : ['email'];
        setPending2fa({
          challengeToken: data.challengeToken,
          methods,
          maskedEmail: data.maskedEmail || 'your email',
          displayName: data.userPreview?.displayName || cleanId,
        });
        setTwoFaMethod(methods.includes('totp') ? 'totp' : 'email');
        setTwoFaCode('');
        setEmailOtpNotice(null);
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

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const target = forgotIdentifier.trim().toLowerCase();
    if (!target) {
      setError('Enter your email address or username.');
      return;
    }
    setBusy(true);
    try {
      let supabaseSent = false;
      if (isSupabaseConfigured() && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(target)) {
        try {
          await requestSupabasePasswordReset(target);
          supabaseSent = true;
        } catch {
          // Continue to local reset check so non-Supabase accounts can still recover
        }
      }

      const resp = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: target, identifier: target }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok && !supabaseSent) {
        setError(data.error || 'Unable to start password reset right now.');
        return;
      }

      if (data.sandboxResetToken) {
        setResetToken(String(data.sandboxResetToken));
        setNotice(
          `Reset code prepared for ${data.maskedEmail || target} (Preview code auto-filled below). Enter your new password.`
        );
        setMode('reset');
        return;
      }

      if (supabaseSent) {
        setNotice(
          `Password reset link sent to ${target}. Check your inbox and spam folder, or enter a reset code below.`
        );
      } else {
        setNotice(
          data.message ||
            'If an active account matches that email or username, password reset instructions have been prepared.'
        );
      }
      setMode('reset');
    } catch {
      setError('Unable to reach the password reset service.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!resetToken.trim()) {
      setError('Enter your password reset code.');
      return;
    }
    if (resetNewPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ token: resetToken.trim(), newPassword: resetNewPassword }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Invalid or expired reset code.');
        return;
      }
      setNotice('Your password has been reset. Sign in with your new password.');
      setMode('login');
      setIdentifier(forgotIdentifier.trim());
      setPassword('');
      setResetToken('');
      setResetNewPassword('');
      setResetConfirmPassword('');
    } catch {
      setError('Unable to reach the password reset service.');
    } finally {
      setBusy(false);
    }
  };

  const handleSupabaseRecoverySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (recoveryPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (recoveryPassword !== recoveryConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await updateSupabasePassword(recoveryPassword);
      setRecoveryPassword('');
      setRecoveryConfirm('');
      setNotice('Your password has been updated. You can now sign in.');
      onPasswordRecoveryComplete?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmailOtp = async () => {
    if (!pending2fa) return;
    setError(null);
    setSendingOtp(true);
    try {
      const resp = await fetch('/api/2fa/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ challengeToken: pending2fa.challengeToken }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Could not send email verification code.');
        return;
      }
      setEmailOtpNotice(
        data.sandboxCode
          ? `Verification code sent to ${data.maskedEmail} (Preview OTP: ${data.sandboxCode}).`
          : `6-digit verification code sent to ${data.maskedEmail}.`
      );
    } catch {
      setError('Unable to reach verification service.');
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerify2faSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending2fa) return;
    setError(null);
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/verify-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          challengeToken: pending2fa.challengeToken,
          method: twoFaMethod,
          code: twoFaCode,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setError(data.error || 'Invalid verification code.');
        return;
      }
      if (data.user) {
        setPending2fa(null);
        onServerAuthSuccess(data.user as AuthenticatedServerUser);
      }
    } catch {
      setError('Unable to complete two-factor verification.');
    } finally {
      setBusy(false);
    }
  };

  const showcaseImage = lp.showcaseImageUrl || effectiveConfig.homePage.heroImageUrl;
  const brandLogo =
    effectiveConfig.loginPageLogoUrl ||
    effectiveConfig.loginPage?.logoUrl ||
    effectiveConfig.brandLogoUrl ||
    DEFAULT_BRAND_LOGO;

  const handleLogoHomeClick = () => {
    setShowSchoolSignup(false);
    setPending2fa(null);
    setShowLegacyForm(false);
    setMode('login');
    setError(null);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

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
          <button
            type="button"
            onClick={handleLogoHomeClick}
            aria-label={`Return to ${effectiveConfig.brandName} Home`}
            className="inline-flex items-center rounded-lg focus:outline-none focus:ring-2 focus:ring-white/40 cursor-pointer"
          >
            <img
              src={brandLogo}
              alt={effectiveConfig.brandName}
              referrerPolicy="no-referrer"
              className="h-14 w-auto object-contain drop-shadow-sm"
            />
          </button>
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
          <button
            type="button"
            onClick={handleLogoHomeClick}
            aria-label={`Return to ${effectiveConfig.brandName} Home`}
            className="lg:hidden inline-flex items-center rounded-lg focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40 cursor-pointer"
          >
            <img
              src={brandLogo}
              alt={effectiveConfig.brandName}
              referrerPolicy="no-referrer"
              className="h-11 w-auto object-contain"
            />
          </button>
          <button
            type="button"
            onClick={handleLogoHomeClick}
            className="hidden lg:block text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-[#3B5BDB] dark:hover:text-[#7493FF] transition-colors cursor-pointer"
          >
            {effectiveConfig.brandName}
          </button>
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
              {lp.subtitle || 'Sign in securely with Supabase Authentication using your Google account.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:text-red-300"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {passwordRecoveryMode ? (
              <form
                onSubmit={handleSupabaseRecoverySubmit}
                className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <KeyRound className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                  Set your new password
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Choose a strong new password (8+ characters) for your SteamHub account.
                </p>
                <div>
                  <label htmlFor="rec-pass" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    New password
                  </label>
                  <input
                    id="rec-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="rec-confirm" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Confirm new password
                  </label>
                  <input
                    id="rec-confirm"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={recoveryConfirm}
                    onChange={(e) => setRecoveryConfirm(e.target.value)}
                    autoComplete="new-password"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Updating password…' : 'Save new password'}
                </button>
              </form>
            ) : pending2fa ? (
              <form
                onSubmit={handleVerify2faSubmit}
                className="mt-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <ShieldCheck className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
                  Two-Factor Verification · {pending2fa.displayName}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Enter the 6-digit verification code from your authenticator app or email ({pending2fa.maskedEmail}).
                </p>

                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    type="button"
                    disabled={!pending2fa.methods.includes('totp')}
                    onClick={() => setTwoFaMethod('totp')}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      twoFaMethod === 'totp'
                        ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                    Authenticator App
                  </button>
                  <button
                    type="button"
                    disabled={!pending2fa.methods.includes('email')}
                    onClick={() => setTwoFaMethod('email')}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                      twoFaMethod === 'email'
                        ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    Email OTP
                  </button>
                </div>

                {twoFaMethod === 'email' && (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => void handleSendEmailOtp()}
                      disabled={sendingOtp}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      {sendingOtp ? 'Sending code…' : `Send 6-digit code to ${pending2fa.maskedEmail}`}
                    </button>
                    {emailOtpNotice && (
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        {emailOtpNotice}
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label htmlFor="otp-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    6-digit verification code
                  </label>
                  <input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={twoFaCode}
                    onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-center font-mono text-lg tracking-widest text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPending2fa(null);
                      setError(null);
                    }}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={busy || twoFaCode.length < 6}
                    className="flex-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? 'Verifying…' : 'Verify & sign in'}
                  </button>
                </div>
              </form>
            ) : (
              <>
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
                <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setShowLegacyForm((v) => !v || mode !== 'login');
                      setMode('login');
                      setError(null);
                      setNotice(null);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Email / username sign in
                    {showLegacyForm && mode === 'login' ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setShowLegacyForm(true);
                        setMode('register');
                        setError(null);
                        setNotice(null);
                      }}
                      className="font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                    >
                      Create account
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowLegacyForm(true);
                        setMode('forgot');
                        setForgotIdentifier(identifier);
                        setError(null);
                        setNotice(null);
                      }}
                      className="font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                </div>

                {showLegacyForm && (
                  <>
                    <div className="mt-3 grid grid-cols-3 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setError(null);
                          setNotice(null);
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
                          setNotice(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          mode === 'register'
                            ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Create account
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setForgotIdentifier(identifier);
                          setError(null);
                          setNotice(null);
                        }}
                        className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          mode === 'forgot' || mode === 'reset'
                            ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Reset
                      </button>
                    </div>

                    {mode === 'forgot' ? (
                      <form onSubmit={handleForgotPasswordSubmit} className="mt-3 space-y-3">
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          Enter your account email or username and we will send or prepare a password reset code.
                        </p>
                        <div>
                          <label
                            htmlFor="forgot-identifier"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Email or username
                          </label>
                          <input
                            id="forgot-identifier"
                            type="text"
                            required
                            value={forgotIdentifier}
                            onChange={(e) => setForgotIdentifier(e.target.value)}
                            placeholder="you@school.org or ava.mokoena"
                            autoComplete="username"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy ? 'Preparing reset…' : 'Send password reset code'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setError(null);
                          }}
                          className="w-full text-center text-xs font-medium text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                        >
                          Already have a reset code? Enter it here
                        </button>
                      </form>
                    ) : mode === 'reset' ? (
                      <form onSubmit={handleResetPasswordSubmit} className="mt-3 space-y-3">
                        <div>
                          <label
                            htmlFor="reset-token"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Reset code
                          </label>
                          <input
                            id="reset-token"
                            type="text"
                            required
                            value={resetToken}
                            onChange={(e) => setResetToken(e.target.value)}
                            placeholder="Paste your reset code"
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label
                              htmlFor="reset-new-password"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              New password (8+)
                            </label>
                            <input
                              id="reset-new-password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={resetNewPassword}
                              onChange={(e) => setResetNewPassword(e.target.value)}
                              autoComplete="new-password"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="reset-confirm-password"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Confirm password
                            </label>
                            <input
                              id="reset-confirm-password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={resetConfirmPassword}
                              onChange={(e) => setResetConfirmPassword(e.target.value)}
                              autoComplete="new-password"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                        </div>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy ? 'Resetting password…' : 'Update password'}
                        </button>
                      </form>
                    ) : (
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
                              placeholder="director.steamhub or you@school.org"
                              autoComplete="username"
                              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                            />
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-1">
                              <label
                                htmlFor="login-password"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                              >
                                Password
                              </label>
                              <button
                                type="button"
                                onClick={() => {
                                  setForgotIdentifier(identifier);
                                  setMode('forgot');
                                  setError(null);
                                  setNotice(null);
                                }}
                                className="text-[11px] font-medium text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                              >
                                Forgot password?
                              </button>
                            </div>
                            <div className="relative">
                              <input
                                id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                autoComplete="current-password"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] pl-3 pr-9 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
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
                                {availableRegions.map((r) => (
                                  <option key={r} value={r}>
                                    {r}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="reg-password"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Password (8+ chars)
                              </label>
                              <div className="relative">
                                <input
                                  id="reg-password"
                                  type={showPassword ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  value={password}
                                  onChange={(e) => setPassword(e.target.value)}
                                  autoComplete="new-password"
                                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] pl-3 pr-9 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword((v) => !v)}
                                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                                >
                                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              </div>
                            </div>
                            <div>
                              <label
                                htmlFor="reg-confirm-password"
                                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Confirm password
                              </label>
                              <input
                                id="reg-confirm-password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                autoComplete="new-password"
                                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/40"
                              />
                            </div>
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
                          ? 'Please wait…'
                          : mode === 'login'
                          ? 'Sign in with password'
                          : 'Create account'}
                      </button>
                    </form>
                    )}
                  </>
                )}
              </>
            )}

            {/* Institutional / School Signup & Paid Features Checkout */}
            {pricing.allowSchoolSelfSignup && onSchoolRegistered && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowSchoolSignup((v) => !v);
                    setError(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#3B5BDB]/30 bg-blue-50/70 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 text-[#3B5BDB] dark:text-[#7493FF] px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {showSchoolSignup ? 'Hide school registration' : 'Register Your School or Institution'}
                </button>

                {showSchoolSignup && (
                  <form
                    onSubmit={handleSchoolSignupSubmit}
                    className="mt-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        School / Institution Onboarding
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {pricing.enabled ? `${formatZar(schoolQuote.total)} / ${schCycle}` : 'Free Plan'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        required
                        value={schName}
                        onChange={(e) => setSchName(e.target.value)}
                        placeholder="School / Institution name"
                        aria-label="School name"
                        className="col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <select
                        aria-label="School type"
                        value={schType}
                        onChange={(e) =>
                          setSchType(e.target.value as SchoolOrganization['schoolType'])
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value="Combined Academy">Combined Academy</option>
                        <option value="Primary School">Primary School</option>
                        <option value="High School">High School</option>
                        <option value="TVET / College">TVET / College</option>
                        <option value="STEM Center">STEM Center</option>
                      </select>
                      <select
                        aria-label="School region"
                        value={schRegion}
                        onChange={(e) =>
                          setSchRegion(e.target.value as Exclude<RegionName, 'All Regions'>)
                        }
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {availableRegions.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      <input
                        required
                        value={schCity}
                        onChange={(e) => setSchCity(e.target.value)}
                        placeholder="City (e.g. Pretoria)"
                        aria-label="School city"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        value={schPhone}
                        onChange={(e) => setSchPhone(e.target.value)}
                        placeholder="Campus phone"
                        aria-label="School phone"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        required
                        value={schOwnerName}
                        onChange={(e) => setSchOwnerName(e.target.value)}
                        placeholder="Admin full name"
                        aria-label="School administrator full name"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        required
                        value={schUsername}
                        onChange={(e) => setSchUsername(e.target.value)}
                        placeholder="Admin username"
                        aria-label="School administrator username"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        required
                        type="email"
                        value={schEmail}
                        onChange={(e) => setSchEmail(e.target.value)}
                        placeholder="admin@school.org"
                        aria-label="School administrator email"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={schPassword}
                        onChange={(e) => setSchPassword(e.target.value)}
                        placeholder="Password (8+ chars)"
                        aria-label="School administrator password"
                        className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    {/* Home Page vs Existing Website */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                      <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        School Website Setup
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                        <button
                          type="button"
                          onClick={() => setSchWebsiteMode('built_in_homepage')}
                          className={`py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            schWebsiteMode === 'built_in_homepage'
                              ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Build Home Page
                        </button>
                        <button
                          type="button"
                          onClick={() => setSchWebsiteMode('external_link')}
                          className={`py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            schWebsiteMode === 'external_link'
                              ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Link Existing Website
                        </button>
                      </div>
                      {schWebsiteMode === 'external_link' ? (
                        <input
                          type="url"
                          required
                          value={schExternalUrl}
                          onChange={(e) => setSchExternalUrl(e.target.value)}
                          placeholder="https://yourschool.org"
                          aria-label="Existing school website URL"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                      ) : (
                        <input
                          value={schHeadline}
                          onChange={(e) => setSchHeadline(e.target.value)}
                          placeholder="School Home Page headline (optional)"
                          aria-label="School Home Page headline"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        />
                      )}
                    </div>

                    {/* Billing & Paid Feature Addons */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="grid grid-cols-2 gap-2 items-center">
                        <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5">
                          <button
                            type="button"
                            onClick={() => setSchCycle('monthly')}
                            className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              schCycle === 'monthly'
                                ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                                : 'text-slate-500'
                            }`}
                          >
                            Monthly
                          </button>
                          <button
                            type="button"
                            onClick={() => setSchCycle('annual')}
                            className={`flex-1 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                              schCycle === 'annual'
                                ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white'
                                : 'text-slate-500'
                            }`}
                          >
                            Annual
                          </button>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          <label htmlFor="sch-extra-br" className="text-[11px] text-slate-600 dark:text-slate-300">
                            Extra branches:
                          </label>
                          <input
                            id="sch-extra-br"
                            type="number"
                            min={0}
                            max={20}
                            value={schExtraBranches}
                            onChange={(e) =>
                              setSchExtraBranches(Math.max(0, Math.min(20, Number(e.target.value) || 0)))
                            }
                            className="w-14 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono text-slate-900 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
                        {enabledAddons.map((addon) => {
                          const price =
                            schCycle === 'annual'
                              ? Number(addon.priceAnnualZar ?? 0)
                              : Number(addon.priceMonthlyZar ?? 0);
                          const checked = schSelectedAddons.includes(addon.id) || (pricing.enabled && price <= 0);
                          return (
                            <label
                              key={addon.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-[11px] cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={pricing.enabled && price <= 0}
                                  onChange={(e) =>
                                    setSchSelectedAddons((prev) =>
                                      e.target.checked
                                        ? [...prev, addon.id]
                                        : prev.filter((id) => id !== addon.id)
                                    )
                                  }
                                  className="w-3.5 h-3.5 accent-[#3B5BDB]"
                                />
                                <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                                  {addon.name}
                                </span>
                              </span>
                              <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                                {!pricing.enabled || price <= 0 ? 'Included' : formatZar(price)}
                              </span>
                            </label>
                          );
                        })}
                      </div>

                      {pricing.enabled && (
                        <div className="rounded-lg bg-slate-50 dark:bg-slate-900 px-3 py-2 text-[11px] flex items-center justify-between text-slate-700 dark:text-slate-300">
                          <span>
                            Base {formatZar(schoolQuote.base)} + Branches {formatZar(schoolQuote.branches)} + Addons {formatZar(schoolQuote.addons)}
                          </span>
                          <strong className="font-mono text-xs text-slate-900 dark:text-white">
                            {formatZar(schoolQuote.total)}
                          </strong>
                        </div>
                      )}

                      {/* Payment Option: Online vs Free Trial vs Offline Payment */}
                      {pricing.enabled && (allowTrialOption || allowOfflineOption) && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <span className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            Activation &amp; Payment Method
                          </span>
                          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                            <button
                              type="button"
                              onClick={() => setSchPaymentMethod('online')}
                              className={`py-1.5 px-1 rounded text-[11px] font-semibold cursor-pointer ${
                                schPaymentMethod === 'online'
                                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              Online Payment
                            </button>
                            {allowTrialOption && (
                              <button
                                type="button"
                                onClick={() => setSchPaymentMethod('trial')}
                                className={`py-1.5 px-1 rounded text-[11px] font-semibold cursor-pointer ${
                                  schPaymentMethod === 'trial'
                                    ? 'bg-white dark:bg-[#131C31] text-emerald-700 dark:text-emerald-300 shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                Free Trial ({trialDays}d)
                              </button>
                            )}
                            {allowOfflineOption && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSchPaymentMethod((prev) =>
                                    prev === 'offline_cash' ? 'offline_cash' : 'offline_eft'
                                  )
                                }
                                className={`py-1.5 px-1 rounded text-[11px] font-semibold cursor-pointer ${
                                  isOfflineMethod
                                    ? 'bg-white dark:bg-[#131C31] text-amber-700 dark:text-amber-300 shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                Offline Payment
                              </button>
                            )}
                          </div>

                          {schPaymentMethod === 'trial' && (
                            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-[11px] text-emerald-800 dark:text-emerald-200">
                              Start immediately with <strong>R0 due today</strong> for {trialDays} days. Full workspace access stays active while you evaluate.
                            </div>
                          )}

                          {isOfflineMethod && (
                            <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2 text-[11px]">
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSchPaymentMethod('offline_eft')}
                                  className={`py-1.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                    schPaymentMethod === 'offline_eft'
                                      ? 'border-amber-500 bg-white dark:bg-[#131C31] text-amber-800 dark:text-amber-200'
                                      : 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  EFT Bank Transfer
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSchPaymentMethod('offline_cash')}
                                  className={`py-1.5 rounded border text-[11px] font-semibold cursor-pointer ${
                                    schPaymentMethod === 'offline_cash'
                                      ? 'border-amber-500 bg-white dark:bg-[#131C31] text-amber-800 dark:text-amber-200'
                                      : 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  Cash / Branch Deposit
                                </button>
                              </div>
                              <p className="text-amber-900 dark:text-amber-200 leading-relaxed">
                                {pricing.offlinePaymentInstructions || DEFAULT_OFFLINE_PAYMENT_INSTRUCTIONS}
                              </p>
                              <input
                                value={schOfflineRef}
                                onChange={(e) => setSchOfflineRef(e.target.value)}
                                placeholder="Payment reference (e.g. SCH-EFT-2027)"
                                aria-label="Offline payment reference"
                                className="w-full rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <input
                                value={schPaymentNotes}
                                onChange={(e) => setSchPaymentNotes(e.target.value)}
                                placeholder="Proof of payment note / deposit branch (optional)"
                                aria-label="Offline payment proof note"
                                className="w-full rounded-md border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                              />
                              <p className="text-[10px] text-amber-800/80 dark:text-amber-300/80">
                                Status will be marked <strong>Pending Payment</strong> until approved by the Super Admin.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={schBusy}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                      {schBusy
                        ? 'Creating school workspace…'
                        : !pricing.enabled
                        ? 'Create School Account & Launch'
                        : schPaymentMethod === 'trial'
                        ? `Start ${trialDays}-Day Free Trial`
                        : isOfflineMethod
                        ? 'Submit Offline Payment Registration'
                        : `Pay ${formatZar(schoolQuote.total)} & Launch School`}
                    </button>
                  </form>
                )}
              </div>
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
              </>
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
