import React, { useState } from 'react';
import { Download, Plus, Send, Check, X, Trophy } from 'lucide-react';
import type {
  AuditLogEntry,
  DirectMessage,
  GroupProject,
  InvoiceRecord,
  MeetingRecord,
  RegionName,
  RoleKey,
  UserRecord,
} from '../types/steamhub';
import { ROLE_LABELS, formatZar, isAdminRole } from '../utils/rbac';
import { toCsvString } from '../utils/analytics';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';
import { COURSES, REGIONS } from '../data/seedData';
import { Avatar } from './Avatar';

/* ---------- GROUPS & COLLABORATION ---------- */
export const GroupsView: React.FC<{
  groups: GroupProject[];
  users: UserRecord[];
  activeUser: UserRecord;
  scopedBranchId?: string;
  onSaveNotes: (groupId: string, notes: string) => void;
  onSendMessage: (groupId: string, text: string) => void;
}> = ({ groups: rawGroups, users, activeUser, scopedBranchId = 'all', onSaveNotes, onSendMessage }) => {
  const groups = scopedBranchId === 'all' ? rawGroups : rawGroups.filter((g) => (g.branchId || 'br-gn') === scopedBranchId);
  const [selectedId, setSelectedId] = useState(groups[0]?.id || '');
  const selected = groups.find((g) => g.id === selectedId) || groups[0];
  const [notesDraft, setNotesDraft] = useState(selected?.notes || '');
  const [chatText, setChatText] = useState('');

  const handleSelect = (g: GroupProject) => {
    setSelectedId(g.id);
    setNotesDraft(g.notes);
  };

  if (!selected) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-10 text-center text-sm text-slate-500">
        No project groups have been assigned yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Collaboration</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Projects and groups
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-3">
          {groups.map((g) => {
            const active = g.id === selected.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelect(g)}
                className={`w-full text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] dark:border-[#6384FF] bg-white dark:bg-[#131C31]'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{g.name}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {g.courseName} · {g.region}
                </div>
                <div className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                  {g.memberIds.length} members · Facilitator: {g.teacherName}
                </div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8 space-y-5">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {selected.name} — Shared notes
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Members: {selected.memberIds.map((id) => users.find((u) => u.id === id)?.displayName || 'Learner').join(', ')}
            </p>
            <textarea
              aria-label="Shared project notes"
              rows={4}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => onSaveNotes(selected.id, notesDraft)}
                className="px-4 py-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white text-xs font-semibold cursor-pointer"
              >
                Save notes
              </button>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
              Team discussion
            </h3>
            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {selected.messages.map((m) => (
                <div key={m.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{m.senderName}</span>
                    <span>{formatRelativeTime(m.sentAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{m.text}</p>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatText.trim()) return;
                onSendMessage(selected.id, chatText.trim());
                setChatText('');
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={`Post as ${activeUser.displayName}…`}
                aria-label="Send group message"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                Send
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

/* ---------- MEETINGS ---------- */
export const MeetingsView: React.FC<{
  meetings: MeetingRecord[];
  activeUser: UserRecord;
  effectiveRole: RoleKey;
  scopedBranchId?: string;
  onRequestMeeting: (payload: { learnerName: string; topic: string; preferredDate: string; region: Exclude<RegionName, 'All Regions'> }) => void;
  onRespondMeeting: (id: string, status: 'approved' | 'declined') => void;
}> = ({ meetings: rawMeetings, activeUser, effectiveRole, scopedBranchId = 'all', onRequestMeeting, onRespondMeeting }) => {
  const meetings = scopedBranchId === 'all' ? rawMeetings : rawMeetings.filter((m) => (m.branchId || 'br-gn') === scopedBranchId);
  const [learnerName, setLearnerName] = useState('Ava Mokoena');
  const [topic, setTopic] = useState('');
  const [date, setDate] = useState('2027-01-20');
  const canManage = isAdminRole(effectiveRole) || effectiveRole === 'teacher' || effectiveRole === 'regional_manager';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    onRequestMeeting({
      learnerName: learnerName.trim() || activeUser.displayName,
      topic: topic.trim(),
      preferredDate: date,
      region: activeUser.region,
    });
    setTopic('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduling</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Meetings
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 self-start"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Request a meeting</h2>
          <div>
            <label htmlFor="mtg-learner" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Learner
            </label>
            <input
              id="mtg-learner"
              required
              value={learnerName}
              onChange={(e) => setLearnerName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="mtg-topic" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Topic
            </label>
            <input
              id="mtg-topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Term 1 progress check-in"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="mtg-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Preferred date
            </label>
            <input
              id="mtg-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold cursor-pointer"
          >
            Submit request
          </button>
        </form>

        <section className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Scheduled and pending requests
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {meetings.map((m) => (
              <div key={m.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{m.topic}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {m.requesterName} · Learner: {m.learnerName} · {m.region} · {m.preferredDate}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      m.status === 'approved'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : m.status === 'declined'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {m.status.charAt(0).toUpperCase() + m.status.slice(1)}
                  </span>
                  {canManage && m.status === 'requested' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onRespondMeeting(m.id, 'approved')}
                        aria-label={`Approve meeting ${m.topic}`}
                        className="p-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRespondMeeting(m.id, 'declined')}
                        aria-label={`Decline meeting ${m.topic}`}
                        className="p-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

/* ---------- DIRECT MESSAGES ---------- */
export const MessagesView: React.FC<{
  messages: DirectMessage[];
  users: UserRecord[];
  activeUser: UserRecord;
  onSendMessage: (recipientId: string, subject: string, body: string) => void;
}> = ({ messages, users, activeUser, onSendMessage }) => {
  const peers = users.filter((u) => u.id !== activeUser.id);
  const [recipientId, setRecipientId] = useState(peers[0]?.id || '');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientId || !subject.trim() || !body.trim()) return;
    onSendMessage(recipientId, subject.trim(), body.trim());
    setSubject('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Communication</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Messages
        </h1>
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3.5 self-start"
        >
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">Compose message</h2>
          <div>
            <label htmlFor="msg-to" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Recipient
            </label>
            <select
              id="msg-to"
              value={recipientId}
              onChange={(e) => setRecipientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {peers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName} ({ROLE_LABELS[p.role]})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="msg-subj" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Subject
            </label>
            <input
              id="msg-subj"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Progress update"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label htmlFor="msg-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Message
            </label>
            <textarea
              id="msg-body"
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write your note…"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white py-2 text-sm font-semibold cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            Send message
          </button>
        </form>

        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-3">
            Inbox & sent thread
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {messages.map((m) => (
              <div key={m.id} className="py-3.5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    <strong className="text-slate-800 dark:text-slate-200">{m.senderName}</strong> → {m.recipientName}
                  </span>
                  <span>{formatRelativeTime(m.createdAt)}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">{m.subject}</div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{m.body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

/* ---------- BILLING & INVOICES ---------- */
export const BillingView: React.FC<{
  invoices: InvoiceRecord[];
  effectiveRole: RoleKey;
  scopedBranchId?: string;
  onCreateInvoice: (payload: { learnerName: string; courseName: string; amountZar: number; dueDate: string }) => void;
  onMarkPaid: (invoiceId: string) => void;
}> = ({ invoices: rawInvoices, effectiveRole, scopedBranchId = 'all', onCreateInvoice, onMarkPaid }) => {
  const invoices = scopedBranchId === 'all' ? rawInvoices : rawInvoices.filter((i) => (i.branchId || 'br-gn') === scopedBranchId);
  const canWrite = isAdminRole(effectiveRole) || effectiveRole === 'billing_officer';
  const [showCreate, setShowCreate] = useState(false);
  const [learnerName, setLearnerName] = useState('');
  const [courseName, setCourseName] = useState<string>(COURSES[0]);
  const [amount, setAmount] = useState('450');
  const [dueDate, setDueDate] = useState('2027-01-31');

  const paidSum = invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amountZar, 0);
  const pendingSum = invoices.filter((i) => i.status === 'pending').reduce((s, i) => s + i.amountZar, 0);
  const overdueSum = invoices.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.amountZar, 0);

  const handleExport = () => {
    const csv = toCsvString(
      ['Invoice', 'Account', 'Learner', 'Course', 'Amount (ZAR)', 'Status', 'Due Date'],
      invoices.map((i) => [i.id.toUpperCase(), i.accountCode, i.learnerName, i.courseName, i.amountZar, i.status, i.dueDate])
    );
    downloadCsvFile('steamhub-invoices.csv', csv);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Finance & tuition</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Billing and invoices
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={() => setShowCreate((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              New invoice
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Collected</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatZar(paidSum)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pending</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-600 dark:text-amber-400">{formatZar(pendingSum)}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Overdue</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">{formatZar(overdueSum)}</div>
        </div>
      </div>

      {canWrite && showCreate && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!learnerName.trim()) return;
            onCreateInvoice({
              learnerName: learnerName.trim(),
              courseName,
              amountZar: Math.max(0, Number(amount) || 0),
              dueDate,
            });
            setLearnerName('');
            setShowCreate(false);
          }}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 grid sm:grid-cols-4 gap-4"
        >
          <input required value={learnerName} onChange={(e) => setLearnerName(e.target.value)} placeholder="Learner name" aria-label="Learner name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" />
          <select value={courseName} onChange={(e) => setCourseName(e.target.value)} aria-label="Course name" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100">
            {COURSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input type="number" min="0" required value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Amount in Rand" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100" />
          <button type="submit" className="rounded-lg bg-[#3B5BDB] text-white text-xs font-semibold px-4 py-2 cursor-pointer">
            Create invoice
          </button>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Invoice</th>
              <th className="py-3 px-4">Learner</th>
              <th className="py-3 px-4">Course</th>
              <th className="py-3 px-4">Due</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4">Status</th>
              {canWrite && <th className="py-3 px-4 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{inv.id.toUpperCase()} · {inv.accountCode}</td>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{inv.learnerName}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{inv.courseName}</td>
                <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-400">{inv.dueDate}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">{formatZar(inv.amountZar)}</td>
                <td className="py-3 px-4 text-xs font-semibold">
                  <span className={inv.status === 'paid' ? 'text-emerald-600 dark:text-emerald-400' : inv.status === 'overdue' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}>
                    {inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}
                  </span>
                </td>
                {canWrite && (
                  <td className="py-3 px-4 text-right">
                    {inv.status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => onMarkPaid(inv.id)}
                        className="text-xs font-semibold text-[#3B5BDB] dark:text-[#6384FF] hover:underline cursor-pointer"
                      >
                        Mark paid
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

/* ---------- LEADERBOARD ---------- */
export const LeaderboardView: React.FC<{ users: UserRecord[] }> = ({ users }) => {
  const ranked = [...users]
    .filter((u) => u.role === 'learner')
    .sort((a, b) => b.points - a.points);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Innovation standings</p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Leaderboard
        </h1>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] divide-y divide-slate-100 dark:divide-slate-800">
        {ranked.map((u, idx) => (
          <div key={u.id} className="p-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <span className="font-mono text-sm font-semibold tabular-nums w-6 text-slate-500 dark:text-slate-400">
                #{idx + 1}
              </span>
              <Avatar name={u.displayName} emoji={u.avatarEmoji} src={u.avatarUrl} size="md" />
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  {u.displayName}
                  {idx === 0 && <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {u.region} · {u.streakDays} day streak
                </div>
              </div>
            </div>
            <div className="font-mono text-base font-semibold tabular-nums text-[#3B5BDB] dark:text-[#6384FF]">
              {u.points.toLocaleString()} pts
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};

/* ---------- AUDIT LOG ---------- */
export const AuditLogView: React.FC<{ logs: AuditLogEntry[] }> = ({ logs }) => {
  const [regionNote] = useState(REGIONS.length);
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Security & governance · {regionNote} hubs monitored
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Audit log
          </h1>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsvFile(
              'steamhub-audit-log.csv',
              toCsvString(
                ['Actor', 'Action', 'Target', 'Detail', 'Time'],
                logs.map((l) => [l.actorName, l.action, l.target, l.detail, l.createdAt])
              )
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4">Action</th>
              <th className="py-3 px-4">Target</th>
              <th className="py-3 px-4">Detail</th>
              <th className="py-3 px-4 text-right">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{l.actorName}</td>
                <td className="py-3 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">{l.action}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{l.target}</td>
                <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400">{l.detail}</td>
                <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {formatRelativeTime(l.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
};
