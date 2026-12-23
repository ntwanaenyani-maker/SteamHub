import React, { useMemo, useState } from 'react';
import { Plus, Search, Download, UserCheck, UserX } from 'lucide-react';
import type { RegionName, RoleKey, UserRecord } from '../types/steamhub';
import { ROLE_LABELS, canCreateRole, isAdminRole } from '../utils/rbac';
import { toCsvString } from '../utils/analytics';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';
import { REGIONS } from '../data/seedData';
import { Avatar } from './Avatar';

interface UsersAdminViewProps {
  users: UserRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  onCreateUser: (payload: {
    displayName: string;
    username: string;
    email: string;
    role: RoleKey;
    region: Exclude<RegionName, 'All Regions'>;
  }) => void;
  onUpdateRole: (userId: string, role: RoleKey) => void;
  onToggleStatus: (userId: string) => void;
}

const ALL_ROLES: RoleKey[] = [
  'super_admin',
  'admin',
  'regional_manager',
  'teacher',
  'learner',
  'parent',
  'billing_officer',
];

export const UsersAdminView: React.FC<UsersAdminViewProps> = ({
  users,
  activeUser,
  effectiveRole,
  onCreateUser,
  onUpdateRole,
  onToggleStatus,
}) => {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | RoleKey>('all');
  const [regionFilter, setRegionFilter] = useState<RegionName>('All Regions');
  const [showCreate, setShowCreate] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleKey>('learner');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');

  const canAdmin = isAdminRole(effectiveRole);

  const visibleUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (!canAdmin && effectiveRole === 'regional_manager' && u.region !== activeUser.region) {
        return false;
      }
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (regionFilter !== 'All Regions' && u.region !== regionFilter) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.region.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, regionFilter, canAdmin, effectiveRole, activeUser.region]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim() || !username.trim()) return;
    onCreateUser({
      displayName: displayName.trim(),
      username: username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ''),
      email: email.trim() || `${username.trim().toLowerCase()}@steam4kids.example`,
      role,
      region,
    });
    setDisplayName('');
    setUsername('');
    setEmail('');
    setRole('learner');
    setShowCreate(false);
  };

  const handleExport = () => {
    const headers = ['Name', 'Username', 'Email', 'Role', 'Region', 'Status', 'Points'];
    const rows = visibleUsers.map((u) => [
      u.displayName,
      u.username,
      u.email,
      ROLE_LABELS[u.role],
      u.region,
      u.status,
      u.points,
    ]);
    downloadCsvFile('steamhub-users.csv', toCsvString(headers, rows));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Role-based access control · {visibleUsers.length} account{visibleUsers.length === 1 ? '' : 's'}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Users and permissions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Create accounts, assign roles and regional hubs, and control access status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canAdmin && (
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add user
            </button>
          )}
        </div>
      </div>

      {canAdmin && showCreate && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-2 lg:grid-cols-5 gap-4"
        >
          <div>
            <label htmlFor="usr-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full name
            </label>
            <input
              id="usr-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Karabo Sithole"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-handle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Username
            </label>
            <input
              id="usr-handle"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="karabo.sithole"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              id="usr-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="karabo@steam4kids.example"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="usr-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Role
            </label>
            <select
              id="usr-role"
              value={role}
              onChange={(e) => setRole(e.target.value as RoleKey)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {ALL_ROLES.filter((r) => canCreateRole(effectiveRole, r)).map((r) => (
                <option key={r} value={r}>{ROLE_LABELS[r]}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="usr-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Region
            </label>
            <select
              id="usr-region"
              value={region}
              onChange={(e) => setRegion(e.target.value as Exclude<RegionName, 'All Regions'>)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] text-white hover:bg-[#324FC4] cursor-pointer"
            >
              Create account
            </button>
          </div>
        </form>
      )}

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, username, email…"
            aria-label="Search users"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
        <select
          aria-label="Filter users by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | RoleKey)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
        >
          <option value="all">All roles</option>
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>{ROLE_LABELS[r]}</option>
          ))}
        </select>
        {canAdmin && (
          <select
            aria-label="Filter users by region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value as RegionName)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-sm text-slate-800 dark:text-slate-200"
          >
            <option value="All Regions">All regions</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        )}
      </div>

      {/* Users table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Region</th>
              <th className="py-3 px-4">Last active</th>
              <th className="py-3 px-4">Status</th>
              {canAdmin && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {visibleUsers.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-3 px-4 whitespace-nowrap">
                  <div className="flex items-center gap-3">
                    <Avatar name={u.displayName} emoji={u.avatarEmoji} src={u.avatarUrl} size="sm" />
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{u.displayName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{u.username} · {u.email}</div>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  {canAdmin && u.id !== activeUser.id ? (
                    <select
                      aria-label={`Change role for ${u.displayName}`}
                      value={u.role}
                      onChange={(e) => onUpdateRole(u.id, e.target.value as RoleKey)}
                      className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
                    >
                      {ALL_ROLES.map((r) => (
                        <option key={r} value={r} disabled={!canCreateRole(effectiveRole, r) && r !== u.role}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {ROLE_LABELS[u.role]}
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {u.region}
                </td>
                <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatRelativeTime(u.lastActiveAt)}
                </td>
                <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                  <span
                    className={
                      u.status === 'active'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }
                  >
                    {u.status === 'active' ? 'Active' : 'Disabled'}
                  </span>
                </td>
                {canAdmin && (
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {u.id !== activeUser.id && (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(u.id)}
                        className={`inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer ${
                          u.status === 'active'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {u.status === 'active' ? (
                          <>
                            <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                            Disable
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Enable
                          </>
                        )}
                      </button>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
