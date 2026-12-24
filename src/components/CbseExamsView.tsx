import React, { useMemo, useState } from 'react';
import { Award, Plus, Printer, Save } from 'lucide-react';
import type {
  CbseExamRecord,
  CbseGrade,
  CbseSubjectScore,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { isAdminRole, isLearnerLinkedToActor } from '../utils/rbac';

interface CbseExamsViewProps {
  exams: CbseExamRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId: string;
  onUpdateExam: (record: CbseExamRecord) => void;
}

export function calculateCbseGrade(percentage: number): { grade: CbseGrade; gradePoint: string } {
  if (percentage >= 91) return { grade: 'A1', gradePoint: '10.0' };
  if (percentage >= 81) return { grade: 'A2', gradePoint: '9.0' };
  if (percentage >= 71) return { grade: 'B1', gradePoint: '8.0' };
  if (percentage >= 61) return { grade: 'B2', gradePoint: '7.0' };
  if (percentage >= 51) return { grade: 'C1', gradePoint: '6.0' };
  if (percentage >= 41) return { grade: 'C2', gradePoint: '5.0' };
  if (percentage >= 33) return { grade: 'D', gradePoint: '4.0' };
  return { grade: 'E', gradePoint: 'Needs Improvement' };
}

export const CbseExamsView: React.FC<CbseExamsViewProps> = ({
  exams,
  activeUser,
  effectiveRole,
  scopedBranchId,
  onUpdateExam,
}) => {
  const canEdit = isAdminRole(effectiveRole) || effectiveRole === 'teacher';

  const visibleExams = useMemo(() => {
    return exams.filter((ex) => {
      if (effectiveRole === 'learner') return ex.learnerId === activeUser.id;
      if (effectiveRole === 'teacher' || effectiveRole === 'parent') {
        return isLearnerLinkedToActor(effectiveRole, activeUser, ex.learnerId);
      }
      if (scopedBranchId !== 'all' && ex.branchId !== scopedBranchId) return false;
      return true;
    });
  }, [exams, effectiveRole, activeUser, scopedBranchId]);

  const [selectedId, setSelectedId] = useState(visibleExams[0]?.id || '');
  const selected = visibleExams.find((e) => e.id === selectedId) || visibleExams[0] || null;
  const [editing, setEditing] = useState<CbseExamRecord | null>(null);
  const [newSubjectName, setNewSubjectName] = useState('');

  const activeCard = editing && editing.id === selected?.id ? editing : selected;

  const summary = useMemo(() => {
    if (!activeCard || activeCard.subjects.length === 0) {
      return { totalMarks: 0, maxMarks: 0, pct: 0, grade: 'E' as CbseGrade, gradePoint: '0.0' };
    }
    const totalMarks = activeCard.subjects.reduce(
      (s, sub) => s + sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80,
      0
    );
    const maxMarks = activeCard.subjects.length * 100;
    const pct = Math.round((totalMarks / maxMarks) * 1000) / 10;
    const { grade, gradePoint } = calculateCbseGrade(pct);
    return { totalMarks, maxMarks, pct, grade, gradePoint };
  }, [activeCard]);

  const updateSubjectScore = (subId: string, field: keyof Omit<CbseSubjectScore, 'id' | 'subject'>, maxVal: number, raw: string) => {
    if (!activeCard) return;
    const base = editing || activeCard;
    const val = Math.max(0, Math.min(maxVal, Number(raw) || 0));
    setEditing({
      ...base,
      subjects: base.subjects.map((s) => (s.id === subId ? { ...s, [field]: val } : s)),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            CBSE Examination Framework · 9-Point Scholastic & Co-Scholastic Grading
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            CBSE exams & report cards
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Multi-term weightage, Periodic Test (10), Notebook (5), Subject Enrichment (5), Term Exam (80), teacher notes, and printable progress cards.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
        >
          <Printer className="w-3.5 h-3.5" aria-hidden="true" />
          Print CBSE report card
        </button>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Student / Term Selector */}
        <div className="lg:col-span-4 space-y-3 no-print">
          {visibleExams.map((ex) => {
            const total = ex.subjects.reduce(
              (s, sub) => s + sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80,
              0
            );
            const pct = ex.subjects.length ? Math.round((total / (ex.subjects.length * 100)) * 100) : 0;
            const { grade } = calculateCbseGrade(pct);
            const active = activeCard?.id === ex.id;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => {
                  setSelectedId(ex.id);
                  setEditing(null);
                }}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] bg-white dark:bg-[#131C31]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    Roll #{ex.rollNumber} · {ex.term} ({ex.termWeightPct}%)
                  </span>
                  <span className="font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">
                    Grade {grade}
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  {ex.learnerName}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {ex.gradeSection} · Attendance {ex.attendancePct}% · {pct}% aggregate
                </div>
              </button>
            );
          })}
        </div>

        {/* Formatted CBSE Progress Card */}
        <div className="lg:col-span-8">
          {!activeCard ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
              No CBSE exam records found for the current branch or learner filter.
            </div>
          ) : (
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
              {/* Report Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#3B5BDB] dark:text-[#7493FF]">
                    Academic Progress Card · CBSE Framework
                  </div>
                  <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeCard.learnerName}
                  </h2>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                    Roll No: {activeCard.rollNumber} · Class: {activeCard.gradeSection} · {activeCard.term} (Weightage {activeCard.termWeightPct}%)
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Overall Grade</div>
                  <div className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1.5">
                    <Award className="w-5 h-5" aria-hidden="true" />
                    {summary.grade} · {summary.pct}%
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Co-Scholastic: {activeCard.coScholasticGrade} · Attendance: {activeCard.attendancePct}%
                  </div>
                </div>
              </div>

              {/* Scholastic Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-3">Scholastic Area</th>
                      <th className="py-2.5 px-2 text-right">PT (10)</th>
                      <th className="py-2.5 px-2 text-right">NB (5)</th>
                      <th className="py-2.5 px-2 text-right">SE (5)</th>
                      <th className="py-2.5 px-2 text-right">Term (80)</th>
                      <th className="py-2.5 px-2 text-right">Total (100)</th>
                      <th className="py-2.5 pl-3 text-right">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {activeCard.subjects.map((sub) => {
                      const total = sub.periodicTest10 + sub.notebook5 + sub.enrichment5 + sub.termExam80;
                      const { grade } = calculateCbseGrade(total);
                      return (
                        <tr key={sub.id}>
                          <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-slate-100">
                            {sub.subject}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={10}
                                aria-label={`${sub.subject} Periodic Test`}
                                value={sub.periodicTest10}
                                onChange={(e) => updateSubjectScore(sub.id, 'periodicTest10', 10, e.target.value)}
                                className="w-14 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                              />
                            ) : (
                              sub.periodicTest10
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={5}
                                aria-label={`${sub.subject} Notebook`}
                                value={sub.notebook5}
                                onChange={(e) => updateSubjectScore(sub.id, 'notebook5', 5, e.target.value)}
                                className="w-14 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                              />
                            ) : (
                              sub.notebook5
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={5}
                                aria-label={`${sub.subject} Subject Enrichment`}
                                value={sub.enrichment5}
                                onChange={(e) => updateSubjectScore(sub.id, 'enrichment5', 5, e.target.value)}
                                className="w-14 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                              />
                            ) : (
                              sub.enrichment5
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                            {canEdit ? (
                              <input
                                type="number"
                                min={0}
                                max={80}
                                aria-label={`${sub.subject} Term Exam`}
                                value={sub.termExam80}
                                onChange={(e) => updateSubjectScore(sub.id, 'termExam80', 80, e.target.value)}
                                className="w-16 text-right rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-xs"
                              />
                            ) : (
                              sub.termExam80
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {total}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono font-bold text-[#3B5BDB] dark:text-[#7493FF]">
                            {grade}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <input
                    value={newSubjectName}
                    onChange={(e) => setNewSubjectName(e.target.value)}
                    placeholder="Add CBSE subject (e.g. Hindi / Robotics)…"
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSubjectName.trim()) return;
                      const base = editing || activeCard;
                      setEditing({
                        ...base,
                        subjects: [
                          ...base.subjects,
                          {
                            id: `sub-${Date.now().toString(36)}`,
                            subject: newSubjectName.trim(),
                            periodicTest10: 8,
                            notebook5: 5,
                            enrichment5: 5,
                            termExam80: 68,
                          },
                        ],
                      });
                      setNewSubjectName('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Add subject
                  </button>
                </div>
              )}

              {/* Teacher Remarks & Co-Scholastic */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="cbse-remarks" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Class Teacher Notes & Observation
                    </label>
                    {canEdit ? (
                      <textarea
                        id="cbse-remarks"
                        rows={2}
                        value={activeCard.teacherRemarks}
                        onChange={(e) => {
                          const base = editing || activeCard;
                          setEditing({ ...base, teacherRemarks: e.target.value });
                        }}
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      />
                    ) : (
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        {activeCard.teacherRemarks}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="cbse-coschol" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Co-Scholastic & Weightage
                    </label>
                    {canEdit ? (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          id="cbse-coschol"
                          value={activeCard.coScholasticGrade}
                          onChange={(e) => {
                            const base = editing || activeCard;
                            setEditing({
                              ...base,
                              coScholasticGrade: e.target.value as CbseExamRecord['coScholasticGrade'],
                            });
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs"
                        >
                          <option value="A">Grade A</option>
                          <option value="B">Grade B</option>
                          <option value="C">Grade C</option>
                        </select>
                        <input
                          type="number"
                          min={10}
                          max={100}
                          aria-label="Term weightage percentage"
                          value={activeCard.termWeightPct}
                          onChange={(e) => {
                            const base = editing || activeCard;
                            setEditing({
                              ...base,
                              termWeightPct: Math.max(10, Math.min(100, Number(e.target.value) || 50)),
                            });
                          }}
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-mono"
                        />
                      </div>
                    ) : (
                      <div className="text-xs font-mono text-slate-700 dark:text-slate-300">
                        Co-Scholastic {activeCard.coScholasticGrade} · {activeCard.termWeightPct}% weightage
                      </div>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="flex justify-end no-print">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateExam({
                          ...(editing || activeCard),
                          updatedAt: new Date().toISOString(),
                        });
                        setEditing(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      Save CBSE evaluation
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
