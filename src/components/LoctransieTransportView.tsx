import React, { useState } from 'react';
import { Bus, Navigation, MapPin, MessageSquare, AlertTriangle, ShieldCheck, Phone, CheckCircle2, Send, Radio } from 'lucide-react';
import type { UserRecord, SchoolOrganization } from '../types/steamhub';

interface LoctransieTransportViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
}

export const LoctransieTransportView: React.FC<LoctransieTransportViewProps> = ({ activeUser, activeSchool }) => {
  const [driverGpsActive, setDriverGpsActive] = useState(true);
  const [currentStatus, setCurrentStatus] = useState('En Route · North Campus Drop-Offs (Traffic Normal)');
  const [messages, setMessages] = useState<Array<{ id: string; sender: string; time: string; text: string; role: string }>>([
    { id: 'm-1', sender: 'Thandi Mokoena (Parent)', time: '07:15 AM', text: 'Ava Mokoena is home today with a cold, please skip morning pickup.', role: 'parent' },
    { id: 'm-2', sender: 'Driver Sipho (Bus #3)', time: '07:20 AM', text: 'Noted Mom, skipping pickup for Ava today. Have a speedy recovery!', role: 'driver' },
  ]);
  const [replyText, setReplyText] = useState('');
  const [breakdownAlerted, setBreakdownAlerted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const learnersOnboard = [
    { id: 'l-1', name: 'Khumalo Dlamini', grade: 'Grade 8', status: 'Onboard · Next Drop-Off: Home A' },
    { id: 'l-2', name: 'Zola Mthembu', grade: 'Grade 9', status: 'Onboard · Next Drop-Off: Home B' },
    { id: 'l-3', name: 'Thabo Naidoo', grade: 'Grade 7', status: 'Dropped Off at Home (07:45 AM)' },
  ];

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        sender: activeUser?.displayName || 'User',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        text: replyText.trim(),
        role: activeUser?.role === 'admin' || activeUser?.role === 'super_admin' ? 'driver' : 'parent',
      },
    ]);
    setReplyText('');
  };

  const handleTriggerBreakdown = () => {
    setBreakdownAlerted(true);
    setNotice('EMERGENCY BROADCAST: Bus breakdown telemetry & GPS coordinates dispatched instantly to School Administration and all Onboard Parents!');
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Bus className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            Loctransie Bus &amp; Transport Live Tracking
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time GPS bus tracking, Google Maps routing, traffic alerts, direct parent-driver communication, and emergency breakdown alerts for {activeSchool?.name || 'SteamHub'}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleTriggerBreakdown}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer shadow-xs"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            {breakdownAlerted ? 'Breakdown Alert Dispatched' : 'Report Emergency / Breakdown'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" aria-hidden="true" />
          <span className="font-semibold">{notice}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Live GPS & Route Status */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Radio className={`w-4 h-4 ${driverGpsActive ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}`} aria-hidden="true" />
              Bus #3 Telemetry &amp; GPS
            </h2>
            <button
              type="button"
              onClick={() => setDriverGpsActive(!driverGpsActive)}
              className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                driverGpsActive
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {driverGpsActive ? 'GPS Broadcasting ON' : 'GPS Offline'}
            </button>
          </div>

          <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200">
              <Navigation className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              <span>{currentStatus}</span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <div>📍 Coordinates: -25.7479° S, 28.2293° E (Pretoria Route)</div>
              <div>🚦 Traffic Feed: Google Maps AI · Light traffic on N1 highway</div>
              <div>⚡ Estimated arrival at school: 07:52 AM</div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Update Driver Status</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCurrentStatus('En Route · Picking Up Learners')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                En Route
              </button>
              <button
                type="button"
                onClick={() => setCurrentStatus('Arrived at Campus Gate')}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Arrived Campus
              </button>
            </div>
          </div>
        </div>

        {/* Learner Manifest & Drop-off Status */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
            Route Learner Manifest ({learnersOnboard.length})
          </h2>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {learnersOnboard.map((l) => (
              <div key={l.id} className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{l.name}</span>
                  <span className="text-[10px] font-mono font-semibold text-[#3B5BDB]">{l.grade}</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{l.status}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Parent-Driver Secure Chat */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 flex flex-col justify-between shadow-xs">
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              Parent-Driver &amp; School Secure Chat
            </h2>
            <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg p-3 text-xs space-y-1 ${
                    msg.role === 'driver'
                      ? 'bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 ml-4'
                      : 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mr-4'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-[11px] text-slate-700 dark:text-slate-300">
                    <span>{msg.sender}</span>
                    <span className="font-mono text-[10px] text-slate-400">{msg.time}</span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{msg.text}</p>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleSendMessage} className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <input
              required
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Message driver (e.g. child sick today)…"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white p-2.5 text-xs font-semibold cursor-pointer shadow-xs"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
