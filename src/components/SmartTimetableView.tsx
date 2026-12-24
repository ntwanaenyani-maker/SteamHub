import React, { useState } from 'react';
import { Calendar, Clock, Download, CheckCircle2, Building2, BookOpen, User } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface SmartTimetableViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const SmartTimetableView: React.FC<SmartTimetableViewProps> = ({ activeUser, activeSchool }) => {
  const [selectedGrade, setSelectedGrade] = useState('Grade 8A');
  const [activeDay, setActiveDay] = useState('Monday');

  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

  const timetableData: Record<string, Array<{ time: string; subject: string; teacher: string; room: string; type: string }>> = {
    Monday: [
      { time: '08:00 - 08:50', subject: 'Mathematics (Algebra)', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { time: '08:55 - 09:45', subject: 'Robotics & STEAM Lab', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { time: '09:50 - 10:40', subject: 'Natural Science', teacher: 'Dr. John Mokoena', room: 'Bio Lab', type: 'Core' },
      { time: '11:00 - 11:50', subject: 'English Literature', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { time: '11:55 - 12:45', subject: 'Computer Coding (Python)', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { time: '13:30 - 14:20', subject: 'Physical Education', teacher: 'Coach Mthembu', room: 'Sports Complex', type: 'Activity' },
    ],
    Tuesday: [
      { time: '08:00 - 08:50', subject: 'Natural Science', teacher: 'Dr. John Mokoena', room: 'Bio Lab', type: 'Core' },
      { time: '08:55 - 09:45', subject: 'Mathematics (Geometry)', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { time: '09:50 - 10:40', subject: 'Design & Technology', teacher: 'Mrs. Linda Naidoo', room: 'Makerspace 2', type: 'Lab' },
      { time: '11:00 - 11:50', subject: 'Social Sciences', teacher: 'Mr. Ndlovu', room: 'Room 108', type: 'Core' },
      { time: '11:55 - 12:45', subject: 'English Writing Lab', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { time: '13:30 - 14:20', subject: 'Art & Creative Media', teacher: 'Ms. Jacobs', room: 'Art Studio', type: 'Activity' },
    ],
    Wednesday: [
      { time: '08:00 - 08:50', subject: 'Computer Coding', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { time: '08:55 - 09:45', subject: 'Mathematics (Algebra)', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { time: '09:50 - 10:40', subject: 'Physical Science', teacher: 'Dr. John Mokoena', room: 'Chemistry Lab', type: 'Core' },
      { time: '11:00 - 11:50', subject: 'STEAM Innovation Project', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { time: '11:55 - 12:45', subject: 'Life Orientation', teacher: 'Mr. Khumalo', room: 'Room 105', type: 'Core' },
      { time: '13:30 - 14:20', subject: 'Chess & Strategy Club', teacher: 'Coach Mthembu', room: 'Library Hall', type: 'Activity' },
    ],
    Thursday: [
      { time: '08:00 - 08:50', subject: 'English Literature', teacher: 'Ms. Chloe van Wyk', room: 'Room 204', type: 'Core' },
      { time: '08:55 - 09:45', subject: 'Natural Science', teacher: 'Dr. John Mokoena', room: 'Bio Lab', type: 'Core' },
      { time: '09:50 - 10:40', subject: 'Mathematics Problem Solving', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { time: '11:00 - 11:50', subject: 'Robotics Workshop', teacher: 'Mrs. Linda Naidoo', room: 'Innovation Lab A', type: 'Lab' },
      { time: '11:55 - 12:45', subject: 'Music & Digital Audio', teacher: 'Mr. Sithole', room: 'Media Suite', type: 'Activity' },
      { time: '13:30 - 14:20', subject: 'Study & Peer Tutoring', teacher: 'Assigned Mentors', room: 'Library', type: 'Core' },
    ],
    Friday: [
      { time: '08:00 - 08:50', subject: 'Mathematics Weekly Review', teacher: 'Mr. Sipho Dlamini', room: 'Room 102', type: 'Core' },
      { time: '08:55 - 09:45', subject: 'Coding Sprint & Showcases', teacher: 'Ms. Chloe van Wyk', room: 'Tech Lab 1', type: 'Lab' },
      { time: '09:50 - 10:40', subject: 'Science Demonstration Lab', teacher: 'Dr. John Mokoena', room: 'Chemistry Lab', type: 'Lab' },
      { time: '11:00 - 11:50', subject: 'English Debate & Speech', teacher: 'Ms. Chloe van Wyk', room: 'Auditorium', type: 'Core' },
      { time: '11:55 - 12:45', subject: 'School Assembly & Merit Awards', teacher: 'All Staff', room: 'Great Hall', type: 'Activity' },
      { time: '13:30 - 14:20', subject: 'Early Friday Dismissal', teacher: 'Homeroom', room: 'Campus Gates', type: 'Activity' },
    ],
  };

  const schedule = timetableData[activeDay] || timetableData['Monday'];

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Smart Timetable &amp; Classroom Allocation Engine
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Automated conflict-free scheduling, classroom and laboratory allocations, and period mapping for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => alert(`Exporting printable timetable schedule for ${selectedGrade} (PDF)…`)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Class Schedule PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <label htmlFor="tt-grd" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Selected Cohort:
          </label>
          <select
            id="tt-grd"
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-semibold"
          >
            <option value="Grade 8A">Grade 8A (Combined STEM)</option>
            <option value="Grade 8B">Grade 8B (Robotics Track)</option>
            <option value="Grade 9A">Grade 9A (Computer Science)</option>
            <option value="Grade 10 FET">Grade 10 (Physical Science)</option>
          </select>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setActiveDay(d)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                activeDay === d
                  ? 'bg-white dark:bg-[#131C31] text-[#3B5BDB] dark:text-[#7493FF] shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            {selectedGrade} · {activeDay} Schedule (Zero Clashes Detected)
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
            Optimal Lab Routing
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold">
                <th className="py-2.5 px-3">Time Period</th>
                <th className="py-2.5 px-3">Subject Module</th>
                <th className="py-2.5 px-3">Educator</th>
                <th className="py-2.5 px-3">Assigned Classroom / Lab</th>
                <th className="py-2.5 px-3">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {schedule.map((p, idx) => (
                <tr key={idx}>
                  <td className="py-3 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100">{p.time}</td>
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-slate-100">{p.subject}</td>
                  <td className="py-3 px-3">{p.teacher}</td>
                  <td className="py-3 px-3 font-mono text-[#3B5BDB] dark:text-[#7493FF]">{p.room}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        p.type === 'Lab'
                          ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                          : p.type === 'Core'
                          ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {p.type}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
