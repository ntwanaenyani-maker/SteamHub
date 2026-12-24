import React, { useMemo, useState } from 'react';
import { Building2, Plus, ArrowRightLeft, CheckCircle2, PauseCircle } from 'lucide-react';
import type {
  BranchRecord,
  InvoiceRecord,
  OnlineCourse,
  QrAttendanceRecord,
  RegionName,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import { REGIONS } from '../data/seedData';
import { formatZar, isAdminRole, isSuperAdmin, resolveUserBranchId } from '../utils/rbac';

interface BranchesViewProps {
  branches: BranchRecord[];
  activeSchool?: SchoolOrganization | null;
  pricingEnabled?: boolean;
  includedBranches?: number;
  users: UserRecord[];
  invoices: InvoiceRecord[];
  attendanceLogs: QrAttendanceRecord[];
  onlineCourses: OnlineCourse[];
  selectedBranchId: string;
  effectiveRole: RoleKey;
  onSelectBranch: (branchId: string) => void;
  onCreateBranch: (payload: Omit<BranchRecord, 'id' | 'createdAt' | 'status'>) => void;
  onToggleBranchStatus: (branchId: string) => void;
  onAssignUserBranch: (userId: string, branchId: string) => void;
}

export const BranchesView: React.FC<BranchesViewProps> = ({
  branches,
  activeSchool,
  pricingEnabled = false,
  includedBranches = 1,
  users,
  invoices,
  attendanceLogs,
  onlineCourses,
  selectedBranchId,
  effectiveRole,
  onSelectBranch,
  onCreateBranch,
  onToggleBranchStatus,
  onAssignUserBranch,
}) => {
  const canGlobalManage = isSuperAdmin(effectiveRole);
  const canAddBranch = isAdminRole(effectiveRole);
  const scopedBranches = useMemo(() => {
    if (canGlobalManage || !activeSchool) return branches;
    return branches.filter(
      (b) => b.schoolId === activeSchool.id || activeSchool.branchIds.includes(b.id)
    );
  }, [branches, activeSchool, canGlobalManage]);
  const branchLimit = activeSchool ? includedBranches + activeSchool.extraBranchesPurchased : 99;
  const quotaReached = !canGlobalManage && pricingEnabled && activeSchool != null && scopedBranches.length >= branchLimit;
  const [showCreate, setShowCreate] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [region, setRegion] = useState<Exclude<RegionName, 'All Regions'>>('Gauteng North');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [principalName, setPrincipalName] = useState('');

  const [staffAssignUserId, setStaffAssignUserId] = useState(
    users.find((u) => u.role === 'teacher' || u.role === 'admin')?.id || users[0]?.id || ''
  );
  const [staffAssignBranchId, setStaffAssignBranchId] = useState(scopedBranches[0]?.id || branches[0]?.id || '');

  const branchMetrics = useMemo(() => {
    return scopedBranches.map((b) => {
      const bUsers = users.filter((u) => resolveUserBranchId(u) === b.id);
      const learners = bUsers.filter((u) => u.role === 'learner').length;
      const staff = bUsers.filter((u) => ['admin', 'regional_manager', 'teacher', 'billing_officer'].includes(u.role)).length;
      const bInvoices = invoices.filter((i) => (i.branchId || 'br-gn') === b.id);
      const collected = bInvoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amountZar, 0);
      const pending = bInvoices.filter((i) => i.status !== 'paid').reduce((s, i) => s + i.amountZar, 0);
      const attendanceCount = attendanceLogs.filter((a) => a.branchId === b.id).length;
      const courseEnrollments = onlineCourses.reduce(
        (acc, c) => acc + c.enrollments.filter((e) => e.branchId === b.id).length,
        0
      );
      return {
        branch: b,
        learners,
        staff,
        collected,
        pending,
        attendanceCount,
        courseEnrollments,
      };
    });
  }, [scopedBranches, users, invoices, attendanceLogs, onlineCourses]);

  const headOfficeTotals = useMemo(() => {
    const activeBranches = scopedBranches.filter((b) => b.status === 'active').length;
    const totalStudents = users.filter((u) => u.role === 'learner').length;
    const totalCollected = invoices
      .filter((i) => i.status === 'paid')
      .reduce((s, i) => s + i.amountZar, 0);
    const totalOutstanding = invoices
      .filter((i) => i.status !== 'paid')
      .reduce((s, i) => s + i.amountZar, 0);
    return { activeBranches, totalStudents, totalCollected, totalOutstanding };
  }, [scopedBranches, users, invoices]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim() || quotaReached) return;
    onCreateBranch({
      ...(activeSchool ? { schoolId: activeSchool.id } : {}),
      code: code.trim().toUpperCase() || `SH-${Math.floor(10 + Math.random() * 89)}`,
      name: name.trim(),
      region,
      city: city.trim(),
      address: address.trim() || `${city.trim()} Innovation Campus`,
      phone: phone.trim() || '+27 10 500 2000',
      principalName: principalName.trim() || 'Campus Director',
    });
    setCode('');
    setName('');
    setCity('');
    setAddress('');
    setPhone('');
    setPrincipalName('');
    setShowCreate(false);
  };

  const staffUsers = users.filter((u) => u.role !== 'learner' && u.role !== 'parent');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Multi-Branch Head Office Console · {branches.length} campuses registered
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Branches and campuses
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Manage multiple school campuses from one Super Admin installation, switch branches live, and enforce branch-scoped staff access.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canGlobalManage && selectedBranchId !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectBranch('all')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Consolidated Head Office View
            </button>
          )}
          {canAddBranch && (
            <button
              type="button"
              disabled={quotaReached}
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {quotaReached ? `Branch quota full (${scopedBranches.length}/${branchLimit})` : 'Add branch'}
            </button>
          )}
        </div>
      </div>

      {/* Head Office Consolidated KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Active campuses</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {headOfficeTotals.activeBranches} / {scopedBranches.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Centralized management</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Consolidated learners</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {headOfficeTotals.totalStudents}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Across all active regions</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined revenue</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatZar(headOfficeTotals.totalCollected)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Head-office rollup</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Outstanding fees</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">
            {formatZar(headOfficeTotals.totalOutstanding)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Pending + overdue</div>
        </div>
      </div>

      {/* Add Branch Form */}
      {canAddBranch && showCreate && !quotaReached && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <div>
            <label htmlFor="br-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Campus name
            </label>
            <input
              id="br-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sandton Robotics Annex"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="br-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Branch code
            </label>
            <input
              id="br-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="GN-02"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="br-region" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Region
            </label>
            <select
              id="br-region"
              value={region}
              onChange={(e) => setRegion(e.target.value as Exclude<RegionName, 'All Regions'>)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="br-city" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              City
            </label>
            <input
              id="br-city"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Johannesburg"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="br-head" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Principal / Campus head
            </label>
            <input
              id="br-head"
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              placeholder="Nomsa Khumalo"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="br-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Contact phone
            </label>
            <input
              id="br-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+27 11 450 8820"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white cursor-pointer"
            >
              Register branch
            </button>
          </div>
        </form>
      )}

      {/* Branch Operations & Head-Office Comparison Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Branch operations & financial rollup
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch active workspace scope instantly or monitor branch-by-branch performance.
            </p>
          </div>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Branch</th>
              <th className="py-3 px-4">Lead & Location</th>
              <th className="py-3 px-4 text-right">Learners</th>
              <th className="py-3 px-4 text-right">Staff</th>
              <th className="py-3 px-4 text-right">Collected</th>
              <th className="py-3 px-4 text-right">Pending</th>
              <th className="py-3 px-4 text-right">Scans / Course Enrolls</th>
              <th className="py-3 px-4">Status</th>
              {canGlobalManage && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {branchMetrics.map(({ branch, learners, staff, collected, pending, attendanceCount, courseEnrollments }) => {
              const isCurrent = selectedBranchId === branch.id;
              return (
                <tr key={branch.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <Building2 className="w-4 h-4 text-[#3B5BDB] dark:text-[#6384FF] shrink-0" aria-hidden="true" />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {branch.name}
                          {isCurrent && (
                            <span className="ml-2 text-[11px] font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                              · Selected
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {branch.code} · {branch.region}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{branch.principalName}</div>
                    <div>{branch.city} · {branch.phone}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {learners}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {staff}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatZar(collected)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                    {formatZar(pending)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400">
                    {attendanceCount} · {courseEnrollments}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-semibold whitespace-nowrap">
                    <span className={branch.status === 'active' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'}>
                      {branch.status === 'active' ? 'Active' : 'Paused'}
                    </span>
                  </td>
                  {canGlobalManage && (
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onSelectBranch(isCurrent ? 'all' : branch.id)}
                          className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF] hover:underline cursor-pointer"
                        >
                          {isCurrent ? 'Show All' : 'Switch Scope'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBranchStatus(branch.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                        >
                          {branch.status === 'active' ? (
                            <>
                              <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Pause
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Activate
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Branch-Specific Staff Assignment */}
      {canGlobalManage && staffUsers.length > 0 && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Branch-specific staff & admin assignment
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Admins, regional managers, teachers, and billing officers only view students, fees, and attendance from their designated branch.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="assign-staff" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Staff or admin member
              </label>
              <select
                id="assign-staff"
                value={staffAssignUserId}
                onChange={(e) => setStaffAssignUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {staffUsers.map((u) => {
                  const curBranch = branches.find((b) => b.id === resolveUserBranchId(u));
                  return (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ({u.role}) — {curBranch?.name || u.region}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="assign-branch" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Designated campus
              </label>
              <select
                id="assign-branch"
                value={staffAssignBranchId}
                onChange={(e) => setStaffAssignBranchId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (staffAssignUserId && staffAssignBranchId) {
                  onAssignUserBranch(staffAssignUserId, staffAssignBranchId);
                }
              }}
              className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Assign branch access
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
