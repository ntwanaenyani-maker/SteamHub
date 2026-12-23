import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessSection,
  canBroadcastNotifications,
  canCreateRole,
  canManageUsers,
  formatZar,
  hasPermission,
  isAdminRole,
} from './rbac';

test('super_admin has wildcard permission and can create any role', () => {
  assert.equal(hasPermission('super_admin', 'users:create'), true);
  assert.equal(hasPermission('super_admin', 'analytics:read'), true);
  assert.equal(canCreateRole('super_admin', 'admin'), true);
  assert.equal(canCreateRole('super_admin', 'super_admin'), true);
  assert.equal(isAdminRole('super_admin'), true);
});

test('admin cannot create another admin or super_admin', () => {
  assert.equal(canManageUsers('admin'), true);
  assert.equal(canCreateRole('admin', 'teacher'), true);
  assert.equal(canCreateRole('admin', 'learner'), true);
  assert.equal(canCreateRole('admin', 'admin'), false);
  assert.equal(canCreateRole('admin', 'super_admin'), false);
});

test('learner and parent cannot access admin analytics or user management', () => {
  assert.equal(canAccessSection('learner', 'analytics'), false);
  assert.equal(canAccessSection('learner', 'users'), false);
  assert.equal(canAccessSection('parent', 'analytics'), false);
  assert.equal(canAccessSection('parent', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'billing'), true);
  assert.equal(canAccessSection('billing_officer', 'hub'), false);
});

test('broadcast notifications restricted to admin, regional manager, and teacher', () => {
  assert.equal(canBroadcastNotifications('super_admin'), true);
  assert.equal(canBroadcastNotifications('admin'), true);
  assert.equal(canBroadcastNotifications('regional_manager'), true);
  assert.equal(canBroadcastNotifications('teacher'), true);
  assert.equal(canBroadcastNotifications('learner'), false);
  assert.equal(canBroadcastNotifications('parent'), false);
});

test('formatZar formats South African Rand cleanly', () => {
  assert.match(formatZar(1250), /^R1[\s,]250$/);
  assert.equal(formatZar(450), 'R450');
});
