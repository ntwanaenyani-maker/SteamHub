import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessSection,
  canBroadcastNotifications,
  canCreateRole,
  canManageUsers,
  canUserAccessSection,
  formatZar,
  getEffectiveSections,
  hasPermission,
  isAddonAccessibleForSchool,
  isAddonEnabled,
  isAdminRole,
  isSafeActionTarget,
  isSectionEnabledByAddons,
  isSuperAdmin,
  resolveScopedBranchId,
} from './rbac';
import { createDefaultSiteConfig } from '../data/defaultSiteConfig';
import type { AddonConfig, SchoolOrganization, UserRecord } from '../types/steamhub';

test('super_admin has wildcard permission and can create any role', () => {
  assert.equal(hasPermission('super_admin', 'users:create'), true);
  assert.equal(hasPermission('super_admin', 'analytics:read'), true);
  assert.equal(canCreateRole('super_admin', 'admin'), true);
  assert.equal(canCreateRole('super_admin', 'super_admin'), true);
  assert.equal(isAdminRole('super_admin'), true);
  assert.equal(canAccessSection('super_admin', 'settings'), true);
  assert.equal(canAccessSection('super_admin', 'home'), true);
  assert.equal(canAccessSection('super_admin', 'pages'), true);
  assert.equal(canAccessSection('super_admin', 'forms'), true);
});

test('admin cannot create another admin or super_admin', () => {
  assert.equal(canManageUsers('admin'), true);
  assert.equal(canCreateRole('admin', 'teacher'), true);
  assert.equal(canCreateRole('admin', 'learner'), true);
  assert.equal(canCreateRole('admin', 'admin'), false);
  assert.equal(canCreateRole('admin', 'super_admin'), false);
});

test('learner and parent cannot access admin analytics, settings, or user management', () => {
  assert.equal(canAccessSection('learner', 'analytics'), false);
  assert.equal(canAccessSection('learner', 'users'), false);
  assert.equal(canAccessSection('learner', 'settings'), false);
  assert.equal(canAccessSection('parent', 'analytics'), false);
  assert.equal(canAccessSection('parent', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'hub'), false);
});

test('per-user accessPolicy and addon toggles restrict available navigation sections', () => {
  const addons: AddonConfig[] = [
    {
      id: 'addon-leaderboard',
      name: 'Leaderboard',
      description: 'Points',
      category: 'Learning',
      enabled: false,
      builtin: true,
    },
    {
      id: 'addon-innovator-hub',
      name: 'Hub',
      description: 'Tools',
      category: 'Learning',
      enabled: true,
      builtin: true,
    },
  ];
  const learner: UserRecord = {
    id: 'u-test',
    username: 'test.learner',
    displayName: 'Test Learner',
    email: 'test@steam4kids.example',
    role: 'learner',
    status: 'active',
    region: 'Gauteng North',
    avatarEmoji: '🚀',
    points: 0,
    streakDays: 1,
    courseIds: ['Coding Foundations'],
    appIds: ['makecode'],
    linkedLearnerIds: [],
    accessPolicy: {
      allowedSections: ['home', 'content', 'leaderboard', 'profile'],
      canViewVideos: true,
      canUseAssistant: false,
      canSaveOffline: false,
      canEditProfile: false,
    },
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(isAddonEnabled(addons, 'addon-leaderboard'), false);
  const sections = getEffectiveSections('learner', learner, addons);
  assert.deepEqual(sections, ['home', 'content', 'profile']);
  assert.equal(canUserAccessSection('learner', 'hub', learner, addons), false);
  assert.equal(canUserAccessSection('learner', 'content', learner, addons), true);
});

test('broadcast notifications restricted to admin, regional manager, and teacher', () => {
  assert.equal(canBroadcastNotifications('super_admin'), true);
  assert.equal(canBroadcastNotifications('admin'), true);
  assert.equal(canBroadcastNotifications('regional_manager'), true);
  assert.equal(canBroadcastNotifications('teacher'), true);
  assert.equal(canBroadcastNotifications('learner'), false);
  assert.equal(canBroadcastNotifications('parent'), false);
});

test('formatZar formats South African Rand cleanly and isSafeActionTarget blocks unsafe schemes', () => {
  assert.match(formatZar(1250), /^R1[\s,]250$/);
  assert.equal(formatZar(450), 'R450');
  assert.equal(isSafeActionTarget('#section:hub'), true);
  assert.equal(isSafeActionTarget('https://steam4kids.example/guide'), true);
  assert.equal(isSafeActionTarget('javascript:alert(1)'), false);
  assert.equal(isSafeActionTarget('data:text/html,<script>'), false);
});

test('Super Admin role check, Multi Branch scoping, and Smart School feature switches work properly', () => {
  assert.equal(isSuperAdmin('super_admin'), true);
  assert.equal(isSuperAdmin('admin'), false);
  assert.equal(isSuperAdmin('teacher'), false);

  const staffUser: UserRecord = {
    id: 'u-staff-lp',
    username: 'staff.lp',
    displayName: 'Staff Limpopo',
    email: 'staff@steam4kids.example',
    role: 'admin',
    status: 'active',
    region: 'Limpopo',
    branchId: 'br-lp',
    avatarEmoji: '🧭',
    points: 0,
    streakDays: 1,
    courseIds: [],
    appIds: [],
    linkedLearnerIds: [],
    lastActiveAt: '2026-12-23T00:00:00Z',
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(resolveScopedBranchId('super_admin', staffUser, 'all', true), 'all');
  assert.equal(resolveScopedBranchId('super_admin', staffUser, 'br-wc', true), 'br-wc');
  assert.equal(resolveScopedBranchId('admin', staffUser, 'all', true), 'br-lp');
  assert.equal(resolveScopedBranchId('admin', staffUser, 'br-wc', false), 'all');

  const baseAddons = createDefaultSiteConfig().addons;
  const smartAddons = baseAddons.filter((a) => a.superAdminOnly);
  assert.equal(smartAddons.length, 21);

  // Zoom OR Gmeet enables live_classes; disabling both removes live_classes
  const zoomOffOnly = baseAddons.map((a) =>
    a.id === 'addon-zoom-live' ? { ...a, enabled: false } : a
  );
  assert.equal(isSectionEnabledByAddons(zoomOffOnly, 'live_classes'), true);

  const bothLiveOff = zoomOffOnly.map((a) =>
    a.id === 'addon-gmeet-live' ? { ...a, enabled: false } : a
  );
  assert.equal(isSectionEnabledByAddons(bothLiveOff, 'live_classes'), false);

  const coursesOff = baseAddons.map((a) =>
    a.id === 'addon-online-courses' ? { ...a, enabled: false } : a
  );
  assert.equal(canUserAccessSection('super_admin', 'courses', null, coursesOff), false);
});

test('multi-school paid addon gating restricts unpaid school sections unless pricing is disabled or actor is super_admin', () => {
  const cfg = createDefaultSiteConfig();
  const tenantSchool: SchoolOrganization = {
    id: 'sch-pilot',
    name: 'Pilot School',
    code: 'PLT-01',
    schoolType: 'High School',
    ownerUserId: 'u-pilot-admin',
    ownerName: 'Nomsa Dube',
    ownerEmail: 'nomsa@pilot.org',
    region: 'Western Cape',
    city: 'Cape Town',
    phone: '+27 21 555 0101',
    billingCycle: 'monthly',
    paidAddonIds: ['addon-online-courses'],
    extraBranchesPurchased: 0,
    branchIds: ['br-pilot-1'],
    websiteMode: 'built_in_homepage',
    subscriptionStatus: 'active',
    lastPaymentAmountZar: 1698,
    createdAt: '2026-12-23T00:00:00Z',
  };

  assert.equal(
    isAddonAccessibleForSchool(cfg.addons, 'addon-online-courses', tenantSchool, true),
    true
  );
  assert.equal(
    isAddonAccessibleForSchool(cfg.addons, 'addon-qr-attendance', tenantSchool, true),
    false
  );
  assert.equal(canUserAccessSection('admin', 'courses', null, cfg.addons, tenantSchool, true), true);
  assert.equal(
    canUserAccessSection('admin', 'attendance', null, cfg.addons, tenantSchool, true),
    false
  );
  // Disabling optional pricing unlocks globally enabled features for all schools
  assert.equal(
    canUserAccessSection('admin', 'attendance', null, cfg.addons, tenantSchool, false),
    true
  );
  // Super Admin retains global inspection access regardless of individual tenant selection
  assert.equal(
    canUserAccessSection('super_admin', 'attendance', null, cfg.addons, tenantSchool, true),
    true
  );
});

