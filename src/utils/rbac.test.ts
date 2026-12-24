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
  isAddonEnabled,
  isAdminRole,
  isSafeActionTarget,
} from './rbac';
import type { AddonConfig, UserRecord } from '../types/steamhub';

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
