import fs from 'node:fs';
import path from 'node:path';
import type {
  AccentThemeKey,
  CustomFormConfig,
  CustomPageBlock,
  CustomPageConfig,
  FormFieldConfig,
  FormFieldType,
  NavSection,
  PlatformSettings,
  RoleKey,
} from '../src/types/steamhub.ts';
import { createDefaultSiteConfig } from '../src/data/defaultSiteConfig.ts';

const SITE_CONFIG_PATH = path.resolve(process.cwd(), 'server', 'site-config.json');

const VALID_ACCENTS = new Set<AccentThemeKey>(['cobalt', 'teal', 'amber', 'crimson']);
const VALID_SECTIONS = new Set<NavSection>([
  'home',
  'overview',
  'analytics',
  'branches',
  'school_portal',
  'hub',
  'content',
  'courses',
  'live_classes',
  'attendance',
  'cbse_exams',
  'behaviour',
  'whatsapp_alerts',
  'ai_lessons',
  'finance_accounting',
  'student_portfolio',
  'report_cards',
  'staff_payroll',
  'parent_booking',
  'transport_tracker',
  'canteen_wallet',
  'smart_timetable',
  'digital_library',
  'alumni_mentorship',
  'tutor_marketplace',
  'mobile_app',
  'pages',
  'forms',
  'groups',
  'users',
  'meetings',
  'messages',
  'billing',
  'leaderboard',
  'notifications',
  'settings',
  'audit',
  'profile',
]);

const VALID_ROLES = new Set<RoleKey>([
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
]);

const VALID_FIELD_TYPES = new Set<FormFieldType>([
  'text',
  'email',
  'phone',
  'textarea',
  'select',
  'checkbox',
  'rating',
]);

function isSafeImageSrc(url: string): boolean {
  if (url.startsWith('/src/assets/') || url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeActionTarget(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('#section:')) {
    const sec = trimmed.slice('#section:'.length) as NavSection;
    return VALID_SECTIONS.has(sec) ? trimmed : undefined;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' ? trimmed.slice(0, 300) : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeAllowedRoles(raw: unknown): 'all' | RoleKey[] {
  if (raw === 'all' || !Array.isArray(raw)) return 'all';
  const filtered = raw.filter((r): r is RoleKey => VALID_ROLES.has(r as RoleKey));
  return filtered.length > 0 ? filtered : 'all';
}

function sanitizeCustomForms(incoming: unknown, fallback: CustomFormConfig[]): CustomFormConfig[] {
  if (!Array.isArray(incoming)) return fallback;
  return incoming.slice(0, 20).map((f, idx) => {
    const fields: FormFieldConfig[] = Array.isArray(f?.fields)
      ? f.fields.slice(0, 20).map((fld: Partial<FormFieldConfig>, fIdx: number) => ({
          id: String(fld?.id || `fld-${idx}-${fIdx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `fld-${fIdx}`,
          label: String(fld?.label || 'Field').trim().slice(0, 100),
          type: VALID_FIELD_TYPES.has(fld?.type as FormFieldType)
            ? (fld.type as FormFieldType)
            : 'text',
          required: Boolean(fld?.required),
          placeholder: fld?.placeholder ? String(fld.placeholder).trim().slice(0, 120) : undefined,
          options: Array.isArray(fld?.options)
            ? fld.options.map((o) => String(o).trim().slice(0, 80)).filter(Boolean).slice(0, 16)
            : undefined,
        }))
      : [];
    return {
      id:
        String(f?.id || `form-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
        `form-${idx + 1}`,
      title: String(f?.title || 'Untitled Form').trim().slice(0, 100),
      description: String(f?.description || '').trim().slice(0, 320),
      submitLabel: String(f?.submitLabel || 'Submit').trim().slice(0, 48),
      successMessage: String(f?.successMessage || 'Submission recorded.').trim().slice(0, 240),
      published: f?.published !== false,
      sendToWhatsApp: Boolean(f?.sendToWhatsApp),
      fields,
      updatedAt: new Date().toISOString(),
    };
  });
}

function sanitizeCustomPages(incoming: unknown, fallback: CustomPageConfig[]): CustomPageConfig[] {
  if (!Array.isArray(incoming)) return fallback;
  return incoming.slice(0, 24).map((p, idx) => {
    const blocks: CustomPageBlock[] = Array.isArray(p?.blocks)
      ? p.blocks.slice(0, 16).map((b: Partial<CustomPageBlock>, bIdx: number) => ({
          id: String(b?.id || `blk-${idx}-${bIdx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || `blk-${bIdx}`,
          kind: ['hero', 'text', 'callout', 'faq', 'links', 'form'].includes(String(b?.kind))
            ? (b.kind as CustomPageBlock['kind'])
            : 'text',
          title: String(b?.title || '').trim().slice(0, 120),
          body: String(b?.body || '').trim().slice(0, 1200),
          items: Array.isArray(b?.items)
            ? b.items.slice(0, 12).map((it) => ({
                label: String(it?.label || '').trim().slice(0, 140),
                value:
                  b?.kind === 'links'
                    ? sanitizeActionTarget(it?.value) || '#section:overview'
                    : String(it?.value || '').trim().slice(0, 600),
              }))
            : undefined,
          formId: b?.formId ? String(b.formId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) : undefined,
          ctaLabel: b?.ctaLabel ? String(b.ctaLabel).trim().slice(0, 50) : undefined,
          ctaTarget: sanitizeActionTarget(b?.ctaTarget),
        }))
      : [];
    const slugRaw = String(p?.slug || `page-${idx + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    return {
      id:
        String(p?.id || `page-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) ||
        `page-${idx + 1}`,
      slug: slugRaw || `page-${idx + 1}`,
      title: String(p?.title || 'Untitled Page').trim().slice(0, 100),
      subtitle: String(p?.subtitle || '').trim().slice(0, 240),
      navLabel: String(p?.navLabel || p?.title || 'Custom Page').trim().slice(0, 32),
      published: p?.published !== false,
      showInSidebar: Boolean(p?.showInSidebar),
      allowedRoles: sanitizeAllowedRoles(p?.allowedRoles),
      blocks,
      updatedAt: new Date().toISOString(),
    };
  });
}

export function sanitizePlatformSettings(incoming: Partial<PlatformSettings>): PlatformSettings {
  const base = createDefaultSiteConfig();
  const sec = incoming.security || base.security;
  const hp = incoming.homePage || base.homePage;
  const lp = incoming.loginPage || base.loginPage;
  const wa = incoming.whatsapp || base.whatsapp;

  return {
    brandName: String(incoming.brandName || base.brandName).trim().slice(0, 60) || base.brandName,
    organizationTagline:
      String(incoming.organizationTagline || base.organizationTagline).trim().slice(0, 100) ||
      base.organizationTagline,
    accentColor: VALID_ACCENTS.has(incoming.accentColor as AccentThemeKey)
      ? (incoming.accentColor as AccentThemeKey)
      : base.accentColor,
    defaultColorMode: incoming.defaultColorMode === 'dark' ? 'dark' : 'light',
    supportEmail: String(incoming.supportEmail || base.supportEmail).trim().slice(0, 160),
    maintenanceBannerEnabled: Boolean(incoming.maintenanceBannerEnabled),
    maintenanceBannerText: String(incoming.maintenanceBannerText || base.maintenanceBannerText)
      .trim()
      .slice(0, 240),
    onboardingChecklistEnabled:
      typeof incoming.onboardingChecklistEnabled === 'boolean'
        ? incoming.onboardingChecklistEnabled
        : base.onboardingChecklistEnabled,
    quickSupportLinksEnabled:
      typeof incoming.quickSupportLinksEnabled === 'boolean'
        ? incoming.quickSupportLinksEnabled
        : base.quickSupportLinksEnabled,
    allowInAppRolePreview:
      typeof incoming.allowInAppRolePreview === 'boolean'
        ? incoming.allowInAppRolePreview
        : base.allowInAppRolePreview,
    customCourses: Array.isArray(incoming.customCourses)
      ? incoming.customCourses
          .map((c) => String(c).trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 24)
      : base.customCourses,
    security: {
      screenshotProtection:
        typeof sec.screenshotProtection === 'boolean'
          ? sec.screenshotProtection
          : base.security.screenshotProtection,
      blurOnAppSwitch:
        typeof sec.blurOnAppSwitch === 'boolean'
          ? sec.blurOnAppSwitch
          : base.security.blurOnAppSwitch,
      blockContextMenuAndSelection:
        typeof sec.blockContextMenuAndSelection === 'boolean'
          ? sec.blockContextMenuAndSelection
          : base.security.blockContextMenuAndSelection,
      watermarkVideosAndPages:
        typeof sec.watermarkVideosAndPages === 'boolean'
          ? sec.watermarkVideosAndPages
          : base.security.watermarkVideosAndPages,
      blockPrinting:
        typeof sec.blockPrinting === 'boolean'
          ? sec.blockPrinting
          : base.security.blockPrinting,
      sessionTimeoutMinutes:
        typeof sec.sessionTimeoutMinutes === 'number' &&
        sec.sessionTimeoutMinutes >= 5 &&
        sec.sessionTimeoutMinutes <= 1440
          ? Math.round(sec.sessionTimeoutMinutes)
          : base.security.sessionTimeoutMinutes,
    },
    twoFactor: {
      enforcement:
        incoming.twoFactor?.enforcement === 'all_roles' ||
        incoming.twoFactor?.enforcement === 'staff_and_admin'
          ? incoming.twoFactor.enforcement
          : 'optional',
      allowTotp:
        typeof incoming.twoFactor?.allowTotp === 'boolean'
          ? incoming.twoFactor.allowTotp
          : base.twoFactor.allowTotp,
      allowEmailOtp:
        typeof incoming.twoFactor?.allowEmailOtp === 'boolean'
          ? incoming.twoFactor.allowEmailOtp
          : base.twoFactor.allowEmailOtp,
      issuerName:
        String(incoming.twoFactor?.issuerName || base.twoFactor.issuerName)
          .trim()
          .slice(0, 40) || base.twoFactor.issuerName,
    },
    pricing: (() => {
      const pr = incoming.pricing || base.pricing;
      const clampPrice = (v: unknown, fb: number) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? Math.round(n) : fb;
      };
      const incBranches = Number(pr.includedBranches);
      const trialDays = Number(pr.trialDays);
      return {
        enabled: typeof pr.enabled === 'boolean' ? pr.enabled : base.pricing.enabled,
        currency: 'ZAR' as const,
        defaultBillingCycle: pr.defaultBillingCycle === 'annual' ? 'annual' : 'monthly',
        baseSystemPriceMonthlyZar: clampPrice(
          pr.baseSystemPriceMonthlyZar,
          base.pricing.baseSystemPriceMonthlyZar
        ),
        baseSystemPriceAnnualZar: clampPrice(
          pr.baseSystemPriceAnnualZar,
          base.pricing.baseSystemPriceAnnualZar
        ),
        perBranchPriceMonthlyZar: clampPrice(
          pr.perBranchPriceMonthlyZar,
          base.pricing.perBranchPriceMonthlyZar
        ),
        perBranchPriceAnnualZar: clampPrice(
          pr.perBranchPriceAnnualZar,
          base.pricing.perBranchPriceAnnualZar
        ),
        includedBranches:
          Number.isFinite(incBranches) && incBranches >= 1 && incBranches <= 100
            ? Math.round(incBranches)
            : base.pricing.includedBranches,
        trialDays:
          Number.isFinite(trialDays) && trialDays >= 0 && trialDays <= 90
            ? Math.round(trialDays)
            : base.pricing.trialDays,
        allowSchoolSelfSignup:
          typeof pr.allowSchoolSelfSignup === 'boolean'
            ? pr.allowSchoolSelfSignup
            : base.pricing.allowSchoolSelfSignup,
        paymentGatewayLabel:
          String(pr.paymentGatewayLabel || base.pricing.paymentGatewayLabel)
            .trim()
            .slice(0, 80) || base.pricing.paymentGatewayLabel,
      };
    })(),
    homePage: {
      theme: hp.theme === 'midnight' ? 'midnight' : 'editorial',
      eyebrow: String(hp.eyebrow || base.homePage.eyebrow).trim().slice(0, 60),
      headline: String(hp.headline || base.homePage.headline).trim().slice(0, 160),
      subheadline: String(hp.subheadline || base.homePage.subheadline).trim().slice(0, 400),
      primaryCtaLabel: String(hp.primaryCtaLabel || base.homePage.primaryCtaLabel)
        .trim()
        .slice(0, 40),
      primaryCtaTarget: VALID_SECTIONS.has(hp.primaryCtaTarget) ? hp.primaryCtaTarget : 'hub',
      secondaryCtaLabel: String(hp.secondaryCtaLabel || base.homePage.secondaryCtaLabel)
        .trim()
        .slice(0, 40),
      secondaryCtaTarget: VALID_SECTIONS.has(hp.secondaryCtaTarget)
        ? hp.secondaryCtaTarget
        : 'content',
      heroImageUrl: isSafeImageSrc(String(hp.heroImageUrl || ''))
        ? String(hp.heroImageUrl)
        : base.homePage.heroImageUrl,
      stats: Array.isArray(hp.stats)
        ? hp.stats.slice(0, 6).map((st) => ({
            label: String(st?.label || '').trim().slice(0, 50),
            value: String(st?.value || '').trim().slice(0, 20),
          }))
        : base.homePage.stats,
      sections: Array.isArray(hp.sections)
        ? hp.sections.slice(0, 12).map((s) => ({
            id: String(s?.id || `hs-${Date.now()}`).slice(0, 60),
            kind: ['highlight', 'announcement', 'video_spotlight', 'callout'].includes(s?.kind)
              ? s.kind
              : 'highlight',
            title: String(s?.title || '').trim().slice(0, 120),
            body: String(s?.body || '').trim().slice(0, 500),
            badge: String(s?.badge || '').trim().slice(0, 40),
            ctaLabel: s?.ctaLabel ? String(s.ctaLabel).trim().slice(0, 40) : undefined,
            ctaTarget:
              s?.ctaTarget && VALID_SECTIONS.has(s.ctaTarget) ? s.ctaTarget : undefined,
            visible: s?.visible !== false,
          }))
        : base.homePage.sections,
      footerNote: String(hp.footerNote || base.homePage.footerNote).trim().slice(0, 180),
      updatedAt: new Date().toISOString(),
    },
    loginPage: {
      eyebrow: String(lp.eyebrow ?? base.loginPage.eyebrow).trim().slice(0, 60),
      title: String(lp.title || base.loginPage.title).trim().slice(0, 100),
      subtitle: String(lp.subtitle || base.loginPage.subtitle).trim().slice(0, 240),
      showcaseHeadline: String(lp.showcaseHeadline || base.loginPage.showcaseHeadline)
        .trim()
        .slice(0, 160),
      showcaseBody: String(lp.showcaseBody || base.loginPage.showcaseBody).trim().slice(0, 400),
      showcaseImageUrl: isSafeImageSrc(String(lp.showcaseImageUrl || ''))
        ? String(lp.showcaseImageUrl)
        : base.loginPage.showcaseImageUrl,
      googleButtonLabel: String(lp.googleButtonLabel || base.loginPage.googleButtonLabel)
        .trim()
        .slice(0, 60),
      showStaffLogin:
        typeof lp.showStaffLogin === 'boolean' ? lp.showStaffLogin : base.loginPage.showStaffLogin,
      showDemoPreview:
        typeof lp.showDemoPreview === 'boolean'
          ? lp.showDemoPreview
          : base.loginPage.showDemoPreview,
      noticeBanner: String(lp.noticeBanner ?? base.loginPage.noticeBanner).trim().slice(0, 240),
      footerSupportText: String(lp.footerSupportText ?? base.loginPage.footerSupportText)
        .trim()
        .slice(0, 200),
    },
    whatsapp: {
      enabled: typeof wa.enabled === 'boolean' ? wa.enabled : base.whatsapp.enabled,
      phoneNumber: String(wa.phoneNumber || base.whatsapp.phoneNumber).trim().slice(0, 32),
      displayName: String(wa.displayName || base.whatsapp.displayName).trim().slice(0, 64),
      welcomeMessage: String(wa.welcomeMessage || base.whatsapp.welcomeMessage).trim().slice(0, 240),
      prefillTemplate: String(wa.prefillTemplate ?? base.whatsapp.prefillTemplate)
        .trim()
        .slice(0, 240),
      buttonLabel: String(wa.buttonLabel || base.whatsapp.buttonLabel).trim().slice(0, 40),
      allowedRoles: sanitizeAllowedRoles(wa.allowedRoles),
      showOnLoginPage:
        typeof wa.showOnLoginPage === 'boolean'
          ? wa.showOnLoginPage
          : base.whatsapp.showOnLoginPage,
    },
    customPages: sanitizeCustomPages(incoming.customPages, base.customPages),
    customForms: sanitizeCustomForms(incoming.customForms, base.customForms),
    addons: Array.isArray(incoming.addons)
      ? (() => {
          const baseMap = new Map(base.addons.map((a) => [a.id, a]));
          const sanitizedIncoming = incoming.addons.slice(0, 40).map((a) => {
            const def = baseMap.get(String(a?.id || ''));
            const mPrice = Number(a?.priceMonthlyZar);
            const yPrice = Number(a?.priceAnnualZar);
            return {
              id: String(a?.id || `addon-${Date.now()}`).slice(0, 64),
              name: String(a?.name || '').trim().slice(0, 80),
              description: String(a?.description || '').trim().slice(0, 240),
              category: ['AI', 'Security', 'Media', 'Learning', 'Operations', 'Custom'].includes(
                a?.category
              )
                ? a.category
                : 'Custom',
              enabled: Boolean(a?.enabled),
              builtin: Boolean(a?.builtin),
              superAdminOnly: Boolean(a?.superAdminOnly),
              priceMonthlyZar:
                Number.isFinite(mPrice) && mPrice >= 0 && mPrice <= 500_000
                  ? Math.round(mPrice)
                  : def?.priceMonthlyZar ?? 0,
              priceAnnualZar:
                Number.isFinite(yPrice) && yPrice >= 0 && yPrice <= 5_000_000
                  ? Math.round(yPrice)
                  : def?.priceAnnualZar ?? 0,
              configSummary: a?.configSummary ? String(a.configSummary).trim().slice(0, 100) : undefined,
            };
          });
          const existingIds = new Set(sanitizedIncoming.map((a) => a.id));
          const missingDefaults = base.addons.filter((a) => !existingIds.has(a.id));
          return [...sanitizedIncoming, ...missingDefaults];
        })()
      : base.addons,
    updatedAt: new Date().toISOString(),
  };
}

export function loadServerSiteConfig(): PlatformSettings {
  try {
    if (fs.existsSync(SITE_CONFIG_PATH)) {
      const raw = JSON.parse(fs.readFileSync(SITE_CONFIG_PATH, 'utf8')) as Partial<PlatformSettings>;
      return sanitizePlatformSettings(raw);
    }
  } catch {
    // Fallback cleanly to default config
  }
  return createDefaultSiteConfig();
}

export function saveServerSiteConfig(incoming: Partial<PlatformSettings>): PlatformSettings {
  const sanitized = sanitizePlatformSettings(incoming);
  fs.writeFileSync(SITE_CONFIG_PATH, JSON.stringify(sanitized, null, 2), 'utf8');
  return sanitized;
}
