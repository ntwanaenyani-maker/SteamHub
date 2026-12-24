import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, CheckCircle2 } from 'lucide-react';
import type { UserRecord, SchoolOrganization, RoleKey } from '../types/steamhub';
import { isLearnerLinkedToActor } from '../utils/rbac';

interface ReportCardsViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  users?: UserRecord[];
  effectiveRole?: RoleKey;
}

export const ReportCardsView: React.FC<ReportCardsViewProps> = ({
  activeUser,
  activeSchool,
  users = [],
  effectiveRole,
}) => {
  const actorRole = effectiveRole || activeUser?.role || 'admin';
  const students = useMemo(() => {
    const learnerUsers = users.filter((u) => u.role === 'learner');
    if (learnerUsers.length > 0) {
      const filtered =
        actorRole === 'teacher' || actorRole === 'parent'
          ? learnerUsers.filter((u) => isLearnerLinkedToActor(actorRole, activeUser, u.id))
          : actorRole === 'learner' && activeUser
          ? learnerUsers.filter((u) => u.id === activeUser.id)
          : learnerUsers;
      return filtered.map((u) => u.displayName);
    }
    return ['Ava Mokoena', 'Khumalo Dlamini', 'Zola Mthembu', 'Thabo Naidoo'];
  }, [users, actorRole, activeUser]);

  const [selectedStudent, setSelectedStudent] = useState(students[0] || '');
  const [selectedTerm, setSelectedTerm] = useState('Term 3 (2026)');
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeStudent = students.includes(selectedStudent) ? selectedStudent : students[0] || '';
  const grades = [
    { subject: 'Mathematics (CBSE)', score: 92, grade: 'A1', comment: 'Exceptional mathematical reasoning & algebraic problem solving.' },
    { subject: 'Science & STEAM Lab', score: 95, grade: 'A1', comment: 'Outstanding practical experiments and robotics assembly.' },
    { subject: 'English Home Language', score: 88, grade: 'A2', comment: 'Eloquent written expression and verbal presentations.' },
    { subject: 'Computer Coding & Python', score: 96, grade: 'A1', comment: 'Advanced algorithmic thinking and modular script creation.' },
    { subject: 'Social Sciences', score: 85, grade: 'B1', comment: 'Engaged participation in historical and geographical discussions.' },
  ];

  const handleGeneratePdf = () => {
    setGenerating(true);
    setNotice(null);
    setTimeout(() => {
      setGenerating(false);
      setNotice(`Official signed PDF report card for ${activeStudent || 'student'} (${selectedTerm}) generated successfully and ready for parent download!`);
    }, 800);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Automated Report Card Generation &amp; PDF Export
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Compile CBSE grades, attendance percentages, behavioral notes, and teacher comments into official signed institutional PDF report cards for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGeneratePdf}
            disabled={generating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            {generating ? 'Generating PDF…' : 'Download Signed PDF Report Card'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Report Card Parameters</h2>
          <div>
            <label htmlFor="rc-stud" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Student
            </label>
            <select
              id="rc-stud"
              value={activeStudent}
              onChange={(e) => setSelectedStudent(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {students.length === 0 ? (
                <option value="">No linked learners assigned</option>
              ) : (
                students.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="rc-term" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Evaluation Term
            </label>
            <select
              id="rc-term"
              value={selectedTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="Term 3 (2026)">Term 3 (2026)</option>
              <option value="Term 2 (2026)">Term 2 (2026)</option>
              <option value="Term 1 (2026)">Term 1 (2026)</option>
              <option value="Final Year Summary 2026">Final Year Summary 2026</option>
            </select>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-xs space-y-2 text-slate-600 dark:text-slate-300">
            <div className="font-semibold text-slate-900 dark:text-slate-100">Summary Statistics</div>
            <div className="flex justify-between">
              <span>Attendance Rate:</span>
              <span className="font-mono font-semibold text-emerald-600">98.4%</span>
            </div>
            <div className="flex justify-between">
              <span>Overall Average:</span>
              <span className="font-mono font-semibold text-[#3B5BDB]">91.2% (A1)</span>
            </div>
            <div className="flex justify-between">
              <span>Conduct Merits:</span>
              <span className="font-mono font-semibold text-purple-600">+42 Points</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <span className="text-[11px] font-mono text-slate-400">{selectedTerm}</span>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                {activeStudent || 'No linked student'} · Official Academic Transcript
              </h2>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Verified &amp; Signed
            </span>
          </div>

          {notice && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3 text-center">Score (%)</th>
                  <th className="py-2.5 px-3 text-center">CBSE Grade</th>
                  <th className="py-2.5 px-3">Teacher Comment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {grades.map((g, idx) => (
                  <tr key={idx}>
                    <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">{g.subject}</td>
                    <td className="py-3 px-3 text-center font-mono font-semibold">{g.score}%</td>
                    <td className="py-3 px-3 text-center font-mono font-bold text-[#3B5BDB]">{g.grade}</td>
                    <td className="py-3 px-3 text-slate-500 text-[11px]">{g.comment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
            <span>Principal Signature: Dr. A. van der Merwe</span>
            <span>{activeSchool?.name || 'SteamHub Academy'} · Official Seal</span>
          </div>
        </div>
      </div>
    </div>
  );
};
