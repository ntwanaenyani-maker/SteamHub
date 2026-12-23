import type { NavSection, RoleKey } from '../types/steamhub';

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
    'overview',
    'analytics',
    'hub',
    'content',
    'groups',
    'users',
    'meetings',
    'messages',
    'billing',
    'notifications',
    'audit',
    'profile',
  ],
  admin: [
    'overview',
    'analytics',
    'hub',
    'content',
    'groups',
    'users',
    'meetings',
    'messages',
    'billing',
    'notifications',
    'audit',
    'profile',
  ],
  regional_manager: [
    'overview',
    'hub',
    'content',
    'groups',
    'users',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  teacher: [
    'overview',
    'hub',
    'content',
    'groups',
    'meetings',
    'messages',
    'leaderboard',
    'notifications',
    'profile',
  ],
  learner: [
    'overview',
    'hub',
    'content',
    'groups',
    'leaderboard',
    'messages',
    'notifications',
    'profile',
  ],
  parent: [
    'overview',
    'content',
    'meetings',
    'messages',
    'billing',
    'notifications',
    'profile',
  ],
  billing_officer: [
    'overview',
    'billing',
    'messages',
    'notifications',
    'profile',
  ],
};

export function hasPermission(role: RoleKey, permission: string): boolean {
  const granted = ROLE_PERMISSIONS[role] || [];
  return granted.includes('*') || granted.includes(permission);
}

export function canAccessSection(role: RoleKey, section: NavSection): boolean {
  return (ROLE_NAVIGATION[role] || []).includes(section);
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

export function isAdminRole(role: RoleKey): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function canBroadcastNotifications(role: RoleKey): boolean {
  return hasPermission(role, 'notifications:send');
}

export function formatZar(amount: number): string {
  return `R${amount.toLocaleString('en-ZA', { maximumFractionDigits: 0 })}`;
}
