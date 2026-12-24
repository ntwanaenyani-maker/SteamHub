import type { AddonConfig, NavSection, RoleKey, SchoolOrganization, UserRecord } from '../types/steamhub';

export const ROLE_LABELS: Record<RoleKey, string> = {
  super_admin: 'Super Administrator',
  admin: 'Administrator',
  regional_manager: 'Regional Manager',
  teacher: 'Teacher',
  learner: 'Learner',
  parent: 'Parent',
  billing_officer: 'Billing Officer',
};

export const ROLE_SHORT_LABELS: Record<RoleKey, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  regional_manager: 'Regional Mgr',
  teacher: 'Teacher',
  learner: 'Learner',
  parent: 'Parent',
  billing_officer: 'Billing',
};

export const ROLE_PERMISSIONS: Record<RoleKey, string[]> = {
  super_admin: ['*'],
  admin: [
    'analytics:read',
    'users:read',
    'users:create',
    'users:update',
    'users:disable',
    'courses:read',
    'courses:write',
    'reports:read',
    'notifications:send',
    'audit:read',
    'sessions:manage',
    'meetings:manage',
    'billing:read',
    'settings:read',
    'settings:write',
  ],
  regional_manager: [
    'learners:read:region',
    'teachers:read:region',
    'courses:read',
    'progress:read:region',
    'reports:read:region',
    'notifications:send',
    'meetings:manage',
  ],
  teacher: [
    'learners:read:assigned',
    'courses:read:assigned',
    'lessons:write:assigned',
    'assessments:write:assigned',
    'messages:assigned',
    'notifications:send',
    'meetings:manage',
  ],
  learner: [
    'profile:read:self',
    'courses:read:enrolled',
    'assessments:read:self',
    'homework:read:self',
    'hub:launch',
  ],
  parent: [
    'children:read:linked',
    'progress:read:linked',
    'messages:linked',
    'billing:read:linked',
    'meetings:request',
  ],
  billing_officer: [
    'billing:read',
    'billing:write',
    'reports:read:finance',
  ],
};

export const ROLE_NAVIGATION: Record<RoleKey, NavSection[]> = {
  super_admin: [
    'home',
    'overview',
    'school_portal',
    'branches',
    'analytics',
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
    'notifications',
    'settings',
    'audit',
    'profile',
  ],
  admin: [
    'home',
    'overview',
    'school_portal',
    'branches',
    'analytics',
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
    'notifications',
    'settings',
    'audit',
    'profile',
  ],
  regional_manager: [
    'home',
    'overview',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'pages',
    'forms',
    'groups',
    'users',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  teacher: [
    'home',
    'overview',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'tutor_marketplace',
    'pages',
    'forms',
    'groups',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  learner: [
    'home',
    'overview',
    'mobile_app',
    'hub',
    'content',
    'courses',
    'live_classes',
    'attendance',
    'cbse_exams',
    'behaviour',
    'transport_tracker',
    'tutor_marketplace',
    'pages',
    'forms',
    'groups',
    'leaderboard',
    'messages',
    'notifications',
    'profile',
  ],
  parent: [
    'home',
    'overview',
    'mobile_app',
    'content',
    'courses',
    'cbse_exams',
    'behaviour',
    'transport_tracker',
    'tutor_marketplace',
    'pages',
    'forms',
    'meetings',
    'messages',
    'billing',
    'notifications',
    'profile',
  ],
  billing_officer: [
    'home',
    'overview',
    'pages',
    'billing',
    'messages',
    'notifications',
    'profile',
  ],
};

const SECTION_ADDON_MAP: Partial<Record<NavSection, string>> = {
  branches: 'addon-multi-branch',
  mobile_app: 'addon-mobile-portal',
  courses: 'addon-online-courses',
  attendance: 'addon-qr-attendance',
  cbse_exams: 'addon-cbse-exam',
  behaviour: 'addon-behaviour-records',
  whatsapp_alerts: 'addon-whatsapp-sms',
  ai_lessons: 'addon-ai-lesson-planner',
  finance_accounting: 'addon-advanced-finance',
  student_portfolio: 'addon-student-portfolio',
  report_cards: 'addon-report-cards',
  staff_payroll: 'addon-staff-payroll',
  parent_booking: 'addon-parent-booking',
  transport_tracker: 'addon-loctransie-transport',
  canteen_wallet: 'addon-canteen-wallet',
  smart_timetable: 'addon-smart-timetable',
  digital_library: 'addon-digital-library',
  alumni_mentorship: 'addon-alumni-mentorship',
  tutor_marketplace: 'addon-tutor-marketplace',
  hub: 'addon-innovator-hub',
  pages: 'addon-custom-pages',
  forms: 'addon-custom-forms',
  leaderboard: 'addon-leaderboard',
  billing: 'addon-billing',
};

export const ALL_ASSIGNABLE_SECTIONS: NavSection[] = [
  'home',
  'overview',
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
  'hub',
  'content',
  'courses',
  'live_classes',
  'attendance',
  'cbse_exams',
  'behaviour',
  'pages',
  'forms',
  'groups',
  'leaderboard',
  'meetings',
  'messages',
  'billing',
  'notifications',
  'profile',
];

export function hasPermission(role: RoleKey, permission: string): boolean {
  const granted = ROLE_PERMISSIONS[role] || [];
  return granted.includes('*') || granted.includes(permission);
}

export function canAccessSection(role: RoleKey, section: NavSection): boolean {
  return (ROLE_NAVIGATION[role] || []).includes(section);
}

export function isAddonEnabled(addons: AddonConfig[] | undefined, addonId: string): boolean {
  if (!addons || addons.length === 0) return true;
  const found = addons.find((a) => a.id === addonId);
  return found ? found.enabled : true;
}

export function isAddonAccessibleForSchool(
  addons: AddonConfig[] | undefined,
  addonId: string,
  school?: SchoolOrganization | null,
  pricingEnabled?: boolean
): boolean {
  if (!isAddonEnabled(addons, addonId)) return false;
  if (!pricingEnabled || !school) return true;
  if (school.paidAddonIds.includes(addonId)) return true;
  const addon = addons?.find((a) => a.id === addonId);
  if (!addon) return true;
  const price =
    school.billingCycle === 'annual'
      ? Number(addon.priceAnnualZar ?? 0)
      : Number(addon.priceMonthlyZar ?? 0);
  return price <= 0;
}

export function isSectionEnabledByAddons(
  addons: AddonConfig[] | undefined,
  sec: NavSection,
  school?: SchoolOrganization | null,
  pricingEnabled?: boolean
): boolean {
  if (sec === 'live_classes') {
    return (
      isAddonAccessibleForSchool(addons, 'addon-zoom-live', school, pricingEnabled) ||
      isAddonAccessibleForSchool(addons, 'addon-gmeet-live', school, pricingEnabled)
    );
  }
  const addonId = SECTION_ADDON_MAP[sec];
  if (!addonId) return true;
  return isAddonAccessibleForSchool(addons, addonId, school, pricingEnabled);
}

export function getEffectiveSections(
  effectiveRole: RoleKey,
  user: UserRecord | null,
  addons?: AddonConfig[],
  activeSchool?: SchoolOrganization | null,
  pricingEnabled?: boolean
): NavSection[] {
  const roleAllowed = ROLE_NAVIGATION[effectiveRole] || ['home', 'overview', 'profile'];
  const isPreviewingOtherRole = user ? user.role !== effectiveRole : false;
  const tenantSchool = effectiveRole === 'super_admin' ? null : activeSchool;

  const filteredByAddon = roleAllowed.filter((sec) =>
    isSectionEnabledByAddons(addons, sec, tenantSchool, pricingEnabled)
  );

  if (!user || isPreviewingOtherRole || isAdminRole(effectiveRole)) {
    return filteredByAddon;
  }

  const customAllowed = user.accessPolicy?.allowedSections;
  if (!customAllowed || customAllowed.length === 0) {
    return filteredByAddon;
  }

  const merged = ALL_ASSIGNABLE_SECTIONS.filter(
    (sec) =>
      customAllowed.includes(sec) &&
      isSectionEnabledByAddons(addons, sec, tenantSchool, pricingEnabled)
  );
  // Always ensure user can reach home or overview or profile cleanly
  return merged.length > 0 ? merged : ['home', 'profile'];
}

export function canUserAccessSection(
  effectiveRole: RoleKey,
  section: NavSection,
  user: UserRecord | null,
  addons?: AddonConfig[],
  activeSchool?: SchoolOrganization | null,
  pricingEnabled?: boolean
): boolean {
  return getEffectiveSections(effectiveRole, user, addons, activeSchool, pricingEnabled).includes(section);
}

export function canManageUsers(role: RoleKey): boolean {
  return hasPermission(role, 'users:create') || hasPermission(role, 'users:update');
}

export function canCreateRole(actorRole: RoleKey, targetRole: RoleKey): boolean {
  if (actorRole === 'super_admin') return true;
  if (actorRole === 'admin') {
    return targetRole !== 'super_admin' && targetRole !== 'admin';
  }
  return false;
}

export function isSuperAdmin(role: RoleKey): boolean {
  return role === 'super_admin';
}

export function isAdminRole(role: RoleKey): boolean {
  return role === 'super_admin' || role === 'admin';
}

export const REGION_TO_BRANCH_ID: Record<string, string> = {
  'Gauteng North': 'br-gn',
  Limpopo: 'br-lp',
  'Western Cape': 'br-wc',
  'KwaZulu-Natal': 'br-kzn',
};

export function resolveUserBranchId(user: Pick<UserRecord, 'branchId' | 'region'>): string {
  return user.branchId || REGION_TO_BRANCH_ID[user.region] || 'br-gn';
}

export function resolveScopedBranchId(
  effectiveRole: RoleKey,
  user: UserRecord | null,
  selectedBranchId: string,
  multiBranchEnabled: boolean
): string {
  if (!multiBranchEnabled) return 'all';
  if (effectiveRole === 'super_admin') {
    return selectedBranchId || 'all';
  }
  return user ? resolveUserBranchId(user) : 'br-gn';
}

export function canBroadcastNotifications(role: RoleKey): boolean {
  return hasPermission(role, 'notifications:send');
}

export function formatZar(amount: number): string {
  return `R${amount.toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;
}

/** Validates user-supplied or AI-generated URLs on client views: only https:// or #section:<name>. */
export function isSafeActionTarget(raw: string | undefined): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('#section:')) {
    const sec = trimmed.slice('#section:'.length);
    return /^[a-z_]{2,32}$/.test(sec);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
